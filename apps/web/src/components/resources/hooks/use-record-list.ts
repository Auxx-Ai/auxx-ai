// apps/web/src/components/resources/hooks/use-record-list.ts

import type { ConditionGroup, GroupByConfig } from '@auxx/lib/conditions/client'
import { type DroppedFilterNotice, type RecordId, toRecordId } from '@auxx/lib/resources/client'
import type { FieldReference } from '@auxx/types/field'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { api } from '~/trpc/react'
import { fieldValueFetchQueue } from '../store/field-value-fetch-queue'
import { ingestListPage } from '../store/ingest-list-page'
import {
  createListKey,
  EMPTY_FILTERS,
  EMPTY_SORTING,
  groupInsertIndex,
  isListStale,
  type ListGroupingKey,
  type RecordMeta,
  type RecordStoreState,
  useRecordStore,
} from '../store/record-store'
import { MAX_FIELD_REFS } from '../utils/build-hydrate-field-refs'
import { useNormalizedDefinitionId } from '../utils/normalize-record-id'

/** Stable empty array for default return */
const EMPTY_IDS: string[] = []

/** Stable empty array so a clean list never hands consumers a fresh identity. */
const EMPTY_DROPPED: DroppedFilterNotice[] = []

const EMPTY_GROUP_KEYS: Array<string | null> = []
const EMPTY_GROUP_KEY_MAP = new Map<string, string | null>()

const EMPTY_RECORDS: RecordMeta[] = []
const EMPTY_RECORD_IDS: RecordId[] = []

/** The hydrate refs each list was last queried with; they are part of its query key. */
const hydrateRefsByList = new Map<string, FieldReference[]>()

/** Selects the loaded records of `ids`, keeping the array identity until one of them changes. */
function createRecordsSelector(entityDefinitionId: string, ids: string[]) {
  let lastCache: Map<string, RecordMeta> | undefined
  let last = EMPTY_RECORDS
  return (state: RecordStoreState): RecordMeta[] => {
    const cache = state.records[entityDefinitionId]
    if (cache === lastCache) return last
    lastCache = cache
    const next = ids.flatMap((id) => cache?.get(id) ?? [])
    const isSame = next.length === last.length && next.every((record, i) => record === last[i])
    if (!isSame) last = next
    return last
  }
}

/** True when a cached list query's input equals `input` apart from collapsed groups and hydration. */
function sameExceptExcluded(
  queryKey: readonly unknown[] | undefined,
  input: Record<string, unknown>
): boolean {
  const previous = (queryKey?.[1] as { input?: Record<string, unknown> } | undefined)?.input
  if (!previous) return false
  const strip = ({
    excludeGroupKeys: _excluded,
    hydrate: _hydrate,
    ...rest
  }: Record<string, unknown>) => JSON.stringify(rest)
  return strip(previous) === strip(input)
}

function insertAt<V>(list: V[], index: number, value: V): V[] {
  return [...list.slice(0, index), value, ...list.slice(index)]
}

function removeAt<V>(list: V[], index: number): V[] {
  return [...list.slice(0, index), ...list.slice(index + 1)]
}

interface UseRecordListOptions {
  /** EntityDefinition UUID. Alias forms (entityType/apiSlug) are normalized internally. */
  entityDefinitionId: string
  /** Filter conditions - pass undefined or stable reference, NOT [] */
  filters?: ConditionGroup[]
  /**
   * Free-text search — a separate axis from {@link filters} (plan decision 0.3).
   * Conditions narrow; this IS the search, and the server ranks by relevance
   * unless `sorting` is set.
   */
  search?: string
  /** Sorting config - pass undefined or stable reference, NOT [] */
  sorting?: Array<{ id: string; desc: boolean }>
  /** Items per page */
  limit?: number
  /** Disable fetching */
  enabled?: boolean
  /** Group rows by one field; the server orders by it and returns a key per id. */
  groupBy?: GroupByConfig
  /** IANA zone for date-time group buckets. Only sent with `groupBy`. */
  timezone?: string
  /** Collapsed group keys (`'__empty__'` = no value), left out of the rows and `total`. */
  excludeGroupKeys?: string[]
  /**
   * Have each page carry its records and these field values. Read once per list: the refs join
   * the query key, so later changes load through the fetch queue instead of refetching the list.
   */
  hydrateFieldRefs?: FieldReference[]
}

interface UseRecordListResult<T = RecordMeta> {
  /** Record IDs for current page - rows use useRecord(id) individually */
  recordIds: string[]
  /**
   * Filter conditions the server could not compile and therefore did NOT apply.
   * Empty in the normal case.
   *
   * **Non-empty means this list is WIDER than the filters say it is.** The query
   * lane fails open on purpose so a saved view naming a retired field still
   * renders; this is the channel that stops that being invisible. Render it
   * quietly — it is not an error state and there is nothing for the user to fix.
   */
  droppedConditions: DroppedFilterNotice[]
  /** Uncapped total behind {@link droppedConditions} (the array is server-capped). */
  droppedConditionCount: number
  /** Resolved records from record store (may be partial while loading) */
  records: T[]
  /** Group key per id, index-aligned with {@link recordIds}; empty when not grouped. */
  groupKeys: Array<string | null>
  /** Group key by record id; resolves `records` without relying on index alignment. */
  groupKeyById: ReadonlyMap<string, string | null>
  /** True if records are still being fetched */
  isLoadingRecords: boolean
  /** The list key (for cache reference) */
  listKey: string
  /** Total matching count */
  total: number
  /** Loading initial data */
  isLoading: boolean
  /** Loading more data */
  isFetchingNextPage: boolean
  /** More pages available */
  hasNextPage: boolean
  /** Load next page */
  fetchNextPage: () => void
  /** Force refresh */
  refresh: () => void
  /** `dataUpdatedAt` of the last full refetch (pages replaced, not appended); 0 until one happens. */
  listRefetchedAt: number
  /**
   * Add a freshly-created record to this list's caches — BOTH the record store
   * and the tRPC query pages. The acting tab is excluded from its own
   * `record:created` realtime frame, so this is its only path; writing just one
   * cache makes the row revert on the next remount.
   */
  appendCreated: (instanceId: string, groupKey?: string | null) => void
  /**
   * Optimistically drop a record from this list's caches. Does the full store
   * eviction (`removeRecord`) as well — do not pair it with a separate
   * `removeRecord` call.
   */
  removeFromList: (instanceId: string) => void
  /** Data came from cache */
  isCached: boolean
  /** The list query's error, if its last fetch failed. */
  error: unknown
}

/**
 * Hook to fetch and cache a filtered/sorted list of record IDs.
 * Returns record IDs - each row should use useRecord(id) for its data.
 *
 * Uses useInfiniteQuery for offset pagination — each page is its own
 * `LIMIT n + 1 OFFSET m` query. The cursor is a typed object { offset }.
 *
 * This pattern enables row-level reactivity:
 * - Only the row whose record changed will re-render
 * - Other rows maintain stable references via immer
 *
 * IMPORTANT: Do NOT pass [] or {} as defaults - use undefined instead.
 */
export function useRecordList<T extends RecordMeta = RecordMeta>({
  entityDefinitionId: rawEntityDefinitionId,
  filters,
  search,
  sorting,
  limit = 50,
  enabled = true,
  groupBy,
  timezone,
  excludeGroupKeys,
  hydrateFieldRefs,
}: UseRecordListOptions): UseRecordListResult<T> {
  // Canonicalize the definition prefix once — listKey, requestRecord, and all
  // records[...] reads below key by the EntityDefinition UUID.
  const entityDefinitionId = useNormalizedDefinitionId(rawEntityDefinitionId)

  // Use stable empty defaults to prevent infinite loops
  const stableFilters = filters ?? EMPTY_FILTERS
  const stableSorting = sorting ?? EMPTY_SORTING

  const excludeKey = excludeGroupKeys?.length ? excludeGroupKeys.join('\u0000') : ''
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on field values so a fresh-but-equal groupBy / exclude array does not refetch.
  const grouping = useMemo<ListGroupingKey | undefined>(
    () =>
      groupBy
        ? {
            groupBy: {
              fieldId: groupBy.fieldId,
              desc: groupBy.desc,
              dateGranularity: groupBy.dateGranularity,
            },
            timezone,
            excludeGroupKeys: excludeGroupKeys?.length ? excludeGroupKeys : undefined,
          }
        : undefined,
    [groupBy?.fieldId, groupBy?.desc, groupBy?.dateGranularity, timezone, excludeKey]
  )

  // Create stable list key for store caching
  const listKey = useMemo(
    () => createListKey(entityDefinitionId, stableFilters, stableSorting, search, grouping),
    [entityDefinitionId, stableFilters, stableSorting, search, grouping]
  )

  // ─── SELECTORS ─────────────────────────────────────────────────────
  // Check if we have a valid cache before fetching

  const listCache = useRecordStore((s) => s.lists[listKey])

  // 🛑 A cached list is only usable by a reader whose own first page it could
  // have satisfied — being fresh is not enough.
  //
  // `createListKey` hashes (def, filters, sorting, search) and deliberately
  // NOT `limit`, so readers of the same rows share one entry. But a PRESENCE
  // check writes under that shared key too: `part-costing-card` and
  // `part-family-card` both ask `subpart` with `limit: 1` and filters that are
  // byte-identical to `part-subparts-tab`'s, and they are OVERVIEW cards, so
  // they run first. Without the length test the tab mounts, finds a two-second-
  // old one-id list, and is served it — `shouldFetch` goes false, so its query
  // never runs at all, `hasNextPage` is false (a disabled query has no pages to
  // continue from) and the drain effect cannot save it. The Subparts and Used In
  // sections render ONE row of a twelve-row BOM until the page is reloaded.
  //
  // A complete list (`nextCursor === null`) is always usable — it is the whole
  // answer, whatever limit produced it — which is what keeps the deliberate
  // sharing in `line-builder` / `use-purchase-order-lines` / this tab intact.
  const cachedList =
    listCache &&
    !isListStale(listCache) &&
    (listCache.nextCursor === null || listCache.ids.length >= limit)
      ? listCache
      : undefined

  // Select action functions (stable references)
  const setList = useRecordStore((s) => s.setList)

  // ─── INFINITE QUERY ────────────────────────────────────────────────
  // Offset pagination with typed cursor object { offset }

  const shouldFetch = enabled && !cachedList

  const utils = api.useUtils()

  // Stable query input to prevent infinite loops
  const baseInput = useMemo(
    () => ({
      entityDefinitionId,
      filters: stableFilters.length > 0 ? stableFilters : undefined,
      search: search || undefined,
      sorting: stableSorting.length > 0 ? stableSorting : undefined,
      limit,
      ...(grouping
        ? {
            groupBy: grouping.groupBy as GroupByConfig,
            timezone: grouping.timezone,
            excludeGroupKeys: grouping.excludeGroupKeys,
          }
        : {}),
    }),
    [entityDefinitionId, stableFilters, search, stableSorting, limit, grouping]
  )

  const hydrateKey = `${limit}|${listKey}`
  // biome-ignore lint/correctness/useExhaustiveDependencies: frozen per list, see `hydrateFieldRefs`.
  const hydration = useMemo(() => {
    if (!enabled || !hydrateFieldRefs?.length) return undefined
    const { getInfiniteData } = utils.record.listFiltered
    const previous = hydrateRefsByList.get(hydrateKey)
    // A warm store list disables the query, so losing its cached pages would end pagination.
    const canReuse =
      previous && getInfiniteData({ ...baseInput, hydrate: { fieldReferences: previous } })
    if (!canReuse && getInfiniteData(baseInput)) return undefined
    const fieldReferences = canReuse ? previous : hydrateFieldRefs.slice(0, MAX_FIELD_REFS)
    hydrateRefsByList.set(hydrateKey, fieldReferences)
    return { fieldReferences, generation: fieldValueFetchQueue.getGeneration() }
  }, [hydrateKey, enabled])

  const queryInput = useMemo(
    () =>
      hydration
        ? { ...baseInput, hydrate: { fieldReferences: hydration.fieldReferences } }
        : baseInput,
    [baseInput, hydration]
  )

  // Partial input matching every `record.groupSummary` query of this list (any aggregates).
  const summaryInput = useMemo(
    () =>
      grouping
        ? {
            entityDefinitionId,
            filters: baseInput.filters,
            search: baseInput.search,
            groupBy: grouping.groupBy as GroupByConfig,
            timezone: grouping.timezone,
          }
        : undefined,
    [grouping, entityDefinitionId, baseInput]
  )

  const {
    data,
    dataUpdatedAt,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage: fetchNextPageRaw,
    refetch,
    error,
    isPlaceholderData,
  } = api.record.listFiltered.useInfiniteQuery(queryInput, {
    enabled: shouldFetch,
    staleTime: 30_000,
    // Collapsing a group only changes `excludeGroupKeys`: keep the rows on screen until the
    // narrowed list lands (the body hides the collapsed group's rows meanwhile).
    placeholderData: (previous, previousQuery) =>
      grouping && sameExceptExcluded(previousQuery?.queryKey, queryInput) ? previous : undefined,
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage.hasMore) return undefined
      // Calculate total IDs fetched so far across all pages
      const totalFetched = allPages.reduce((sum, page) => sum + page.ids.length, 0)
      return { offset: totalFetched }
    },
  })

  // Get request action for batch fetching
  const requestRecord = useRecordStore((s) => s.requestRecord)

  // A layout effect, so rows and cells find their data before anything requests it.
  useLayoutEffect(() => {
    if (!hydration || !data || isPlaceholderData) return
    // An org switch cleared the stores after these pages were asked for.
    if (hydration.generation !== fieldValueFetchQueue.getGeneration()) return
    for (const page of data.pages) ingestListPage(page, hydration.fieldReferences)
  }, [data, hydration, isPlaceholderData])

  // ─── SYNC QUERY PAGES TO STORE ───────────────────────────────────
  //
  // 🛑 `data` is frequently React Query's CACHE, not a fresh response — this
  // query is DISABLED whenever the store cache is warm (`shouldFetch` above), so
  // an already-mounted observer keeps handing back the pages it fetched minutes
  // ago. Two rules follow, and the list stops self-healing without either:
  //
  //   1. stamp `fetchedAt` with the query's real `dataUpdatedAt`, never
  //      `Date.now()`. Stamping "now" re-arms the 5-minute TTL on a stale
  //      snapshot, so `shouldFetch` never flips back to true and the only repair
  //      left is a full page reload.
  //   2. never overwrite a store list that already reflects this same server
  //      snapshot. Equal timestamps are the NORMAL case (the store list was
  //      written FROM these pages and has since taken optimistic appends /
  //      removals), which is why the guard is `>=` and not `>`.
  useEffect(() => {
    if (!data?.pages?.length || isPlaceholderData) return

    const existing = useRecordStore.getState().lists[listKey]
    if (existing && existing.fetchedAt >= dataUpdatedAt) return

    // Flatten all pages into IDs with deduplication (preserves order)
    const seenIds = new Set<string>()
    const allIds: string[] = []
    const grouped = data.pages.some((page) => page.groupKeys)
    const allGroupKeys: Array<string | null> = []

    for (const page of data.pages) {
      if (page.ids) {
        page.ids.forEach((id, index) => {
          if (!seenIds.has(id)) {
            seenIds.add(id)
            allIds.push(id)
            if (grouped) allGroupKeys.push(page.groupKeys?.[index] ?? null)
          }
        })
      }
    }

    const lastPage = data.pages[data.pages.length - 1]

    // Store uses nextCursor to track if more pages exist (value doesn't matter, just presence)
    const nextCursor = lastPage?.hasMore ? 'more' : null

    setList(listKey, {
      ids: allIds,
      groupKeys: grouped ? allGroupKeys : undefined,
      // `total` rides on the first page only — later pages omit the COUNT.
      total: data.pages[0]?.total ?? allIds.length,
      fetchedAt: dataUpdatedAt,
      nextCursor,
      // Same story as `total`: every page carries the identical drop diagnostics
      // (they come from the same filter build), so the first page is the source.
      droppedConditions: data.pages[0]?.droppedConditions,
      droppedConditionCount: data.pages[0]?.droppedConditionCount,
    })
  }, [data, dataUpdatedAt, listKey, setList, isPlaceholderData])

  // A refetch replaces the pages; pagination appends one. Only the former means the
  // rows changed underneath a grouped view, so only it is exposed as a stamp.
  const [listRefetchedAt, setListRefetchedAt] = useState(0)
  const lastPageCountRef = useRef(0)
  useEffect(() => {
    const pageCount = data?.pages?.length ?? 0
    if (dataUpdatedAt && pageCount > 0 && pageCount <= lastPageCountRef.current) {
      setListRefetchedAt(dataUpdatedAt)
    }
    lastPageCountRef.current = pageCount
  }, [data, dataUpdatedAt])

  // ─── FETCH NEXT PAGE ────────────────────────────────────────────────

  const fetchNextPage = useCallback(() => {
    if (!isFetchingNextPage && hasNextPage) {
      fetchNextPageRaw()
    }
  }, [fetchNextPageRaw, isFetchingNextPage, hasNextPage])

  // ─── REFRESH ───────────────────────────────────────────────────────

  const refresh = useCallback(() => {
    useRecordStore.getState().invalidateList(listKey)
    refetch()
    if (grouping) void utils.record.groupSummary.invalidate({ entityDefinitionId })
  }, [listKey, refetch, grouping, utils, entityDefinitionId])

  /** Optimistic `count ± 1` on one group's summary entry, then a real refetch. */
  const bumpGroupCount = useCallback(
    (groupKey: string | null, delta: 1 | -1) => {
      if (!summaryInput) return
      utils.record.groupSummary.setQueriesData(summaryInput, {}, (prev) => {
        if (!prev) return prev
        return {
          ...prev,
          groups: prev.groups.map((group) =>
            group.key === groupKey ? { ...group, count: Math.max(0, group.count + delta) } : group
          ),
        }
      })
      void utils.record.groupSummary.invalidate({ entityDefinitionId })
    },
    [summaryInput, utils, entityDefinitionId]
  )

  // ─── OPTIMISTIC MEMBERSHIP (BOTH CACHES) ───────────────────────────
  //
  // 🛑 `record.create` / `record.delete` deliberately exclude the originating
  // socket from their realtime events (`unified-handler-mutations.ts`), so the
  // acting tab never receives the `record:created` / `record:deleted` frame that
  // makes every OTHER tab invalidate. Seeding is the actor's only instant path —
  // and it has to reach BOTH caches, because either one can be the display
  // source (see `recordIds` below). Writing only the store means the row is
  // visible until the next remount and then silently reverts to the query's
  // pre-write pages.
  //
  // This hook is the only place that holds both halves — the `listKey` (store)
  // and the query inputs (React Query) — which is why the mutation lives here
  // rather than in `useSeedCreatedRecord`, whose `listKey` is an opaque hash.

  type PagesUpdater = Parameters<typeof utils.record.listFiltered.setInfiniteData>[1]

  /** Update this list's cached pages, both the plain and the hydrated query's. */
  const updatePages = useCallback(
    (updater: PagesUpdater) => {
      const { setInfiniteData } = utils.record.listFiltered
      setInfiniteData(baseInput, updater)
      const refs = new Set([hydration?.fieldReferences, hydrateRefsByList.get(hydrateKey)])
      for (const fieldReferences of refs) {
        if (fieldReferences) {
          setInfiniteData({ ...baseInput, hydrate: { fieldReferences } }, updater)
        }
      }
    },
    [utils, baseInput, hydration, hydrateKey]
  )

  /** Add a freshly-created record to both caches for this list. */
  const appendCreated = useCallback(
    (instanceId: string, groupKey?: string | null) => {
      useRecordStore.getState().appendCreatedRecord(listKey, instanceId, groupKey)
      updatePages((prev) => {
        // 🛑 Never fabricate a page. `undefined` means "never fetched"; inventing
        // one here reads as loaded data and would suppress the first real fetch
        // forever — strictly worse than the bug this exists to fix.
        if (!prev?.pages.length) return prev
        if (prev.pages.some((page) => page.ids.includes(instanceId))) return prev
        // Grouped: after the last loaded row of the key (else the last page's end).
        let targetPage = prev.pages.length - 1
        let targetIndex = prev.pages[targetPage]!.ids.length
        if (groupKey !== undefined && prev.pages.some((page) => page.groupKeys)) {
          for (let p = prev.pages.length - 1; p >= 0; p--) {
            const keys = prev.pages[p]!.groupKeys ?? []
            if (keys.includes(groupKey)) {
              targetPage = p
              targetIndex = groupInsertIndex(keys, groupKey)
              break
            }
          }
        }
        return {
          ...prev,
          pages: prev.pages.map((page, i) => {
            const isTarget = i === targetPage
            return {
              ...page,
              ids: isTarget ? insertAt(page.ids, targetIndex, instanceId) : page.ids,
              groupKeys:
                isTarget && page.groupKeys
                  ? insertAt(page.groupKeys, targetIndex, groupKey ?? null)
                  : page.groupKeys,
              // `total` rides on the first page only — bumping it on every page
              // would drift the count by the number of pages loaded. An absent
              // total stays absent rather than being invented as 1.
              total: i === 0 && page.total !== undefined ? page.total + 1 : page.total,
            }
          }),
        }
      })
      if (groupKey !== undefined) bumpGroupCount(groupKey, 1)
    },
    [listKey, updatePages, bumpGroupCount]
  )

  /**
   * Drop a record from both caches (optimistic delete).
   *
   * The store half is `removeRecord`, which does the full job — evicts the
   * `RecordMeta`, marks the id not-found so `requestRecord` will not resurrect
   * it, and splices it out of every cached list for this definition. Call sites
   * should NOT also call `removeRecord` themselves.
   */
  const removeFromList = useCallback(
    (instanceId: string) => {
      const cached = useRecordStore.getState().lists[listKey]
      const cachedIndex = cached?.ids.indexOf(instanceId) ?? -1
      let groupKey: string | null | undefined =
        cachedIndex === -1 ? undefined : cached?.groupKeys?.[cachedIndex]
      useRecordStore.getState().removeRecord(entityDefinitionId, instanceId)
      updatePages((prev) => {
        if (!prev?.pages.length) return prev
        if (!prev.pages.some((page) => page.ids.includes(instanceId))) return prev
        return {
          ...prev,
          pages: prev.pages.map((page, i) => {
            const index = page.ids.indexOf(instanceId)
            if (index !== -1 && groupKey === undefined) groupKey = page.groupKeys?.[index]
            return {
              ...page,
              ids: index === -1 ? page.ids : removeAt(page.ids, index),
              groupKeys:
                index === -1 || !page.groupKeys ? page.groupKeys : removeAt(page.groupKeys, index),
              total: i === 0 && page.total !== undefined ? Math.max(0, page.total - 1) : page.total,
            }
          }),
        }
      })
      if (groupKey !== undefined) bumpGroupCount(groupKey, -1)
    },
    [entityDefinitionId, listKey, updatePages, bumpGroupCount]
  )

  // ─── RETURN ────────────────────────────────────────────────────────
  // Return IDs and resolved items from record store

  // Prefer cached data if available. Memoized so the array keeps a stable
  // identity across unrelated re-renders (e.g. a selection toggle). `records`
  // below depends on it, and an unstable `records` becomes an unstable `data`
  // prop to TanStack — whose core row model is memoized on `data` identity, so a
  // new array rebuilds every row + cell object and re-renders every visible cell
  // (the whole-table flash on select-all). The inline `flatMap` returned a fresh
  // array each render whenever the list cache was absent/stale.
  const recordIds = useMemo(
    () => cachedList?.ids ?? (data?.pages?.flatMap((p: { ids: string[] }) => p.ids) || EMPTY_IDS),
    [cachedList, data]
  )
  const total = cachedList?.total ?? data?.pages?.[0]?.total ?? 0

  const groupKeys = useMemo(() => {
    if (!grouping) return EMPTY_GROUP_KEYS
    if (cachedList) return cachedList.groupKeys ?? EMPTY_GROUP_KEYS
    return data?.pages?.flatMap((p) => p.groupKeys ?? p.ids.map(() => null)) ?? EMPTY_GROUP_KEYS
  }, [grouping, cachedList, data])

  const groupKeyById = useMemo(() => {
    if (groupKeys.length === 0) return EMPTY_GROUP_KEY_MAP
    const map = new Map<string, string | null>()
    recordIds.forEach((id, index) => {
      if (!map.has(id)) map.set(id, groupKeys[index] ?? null)
    })
    return map
  }, [recordIds, groupKeys])

  // Read through the store cache exactly like `ids`/`total` do — the cache is
  // served INSTEAD of the query for 5 minutes, so sourcing this from `data` alone
  // would drop the warning on remount while the list stayed just as wide.
  const droppedConditions =
    (cachedList ? cachedList.droppedConditions : data?.pages?.[0]?.droppedConditions) ??
    EMPTY_DROPPED
  const droppedConditionCount =
    (cachedList ? cachedList.droppedConditionCount : data?.pages?.[0]?.droppedConditionCount) ??
    droppedConditions.length

  // ─── QUEUE RECORD FETCHES ──────────────────────────────────────────
  //
  // Keyed on the DISPLAYED ids, not on `data`. The store cache is served instead
  // of the query for 5 minutes, so queueing from the query response alone means a
  // list served from cache queues nothing at all — a row whose `RecordMeta` was
  // evicted (or was never fetched, e.g. an optimistically appended id) renders as
  // a hole with no repair path short of a reload. `requestRecord` dedupes against
  // records / pending / loading / notFound, so this is cheap and idempotent.
  useEffect(() => {
    if (!recordIds.length) return
    const cache = useRecordStore.getState().records[entityDefinitionId]
    for (const id of recordIds) {
      if (!cache?.has(id)) requestRecord(toRecordId(entityDefinitionId, id))
    }
  }, [recordIds, entityDefinitionId, requestRecord])

  // ─── RESOLVE RECORDS FROM RECORD STORE ─────────────────────────────────
  const selectRecords = useMemo(
    () => createRecordsSelector(entityDefinitionId, recordIds),
    [entityDefinitionId, recordIds]
  )
  const records = useRecordStore(selectRecords) as T[]

  const missingIds = useMemo(() => {
    if (records.length >= recordIds.length) return EMPTY_RECORD_IDS
    const loaded = new Set(records.map((record) => record.id))
    return recordIds.filter((id) => !loaded.has(id)).map((id) => toRecordId(entityDefinitionId, id))
  }, [records, recordIds, entityDefinitionId])

  const isLoadingRecords = useRecordStore((s) =>
    missingIds.some((id) => s.loadingIds.has(id) || s.pendingFetchIds.has(id))
  )

  return {
    recordIds,
    droppedConditions,
    droppedConditionCount,
    records,
    groupKeys,
    groupKeyById,
    isLoadingRecords,
    listKey,
    total,
    isLoading: shouldFetch && isLoading,
    isFetchingNextPage,
    hasNextPage: hasNextPage ?? cachedList?.nextCursor !== null,
    fetchNextPage,
    refresh,
    listRefetchedAt,
    appendCreated,
    removeFromList,
    isCached: !!cachedList,
    error: error ?? null,
  }
}
