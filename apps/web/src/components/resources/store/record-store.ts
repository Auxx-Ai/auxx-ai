// apps/web/src/components/resources/store/record-store.ts

import '~/lib/immer-config' // Enables Map/Set support for immer
import type { Rung } from '@auxx/database/enums'
import type { ConditionGroup } from '@auxx/lib/conditions/client'
import {
  type DroppedFilterNotice,
  type EditStamp,
  parseRecordId,
  type RecordId,
  type RecordSourceChip,
  toRecordId,
} from '@auxx/lib/resources/client'
import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import {
  getNormalizedDefinitionId,
  getNormalizedRecordId,
  tryNormalizeRecordId,
} from '../utils/normalize-record-id'

// ─────────────────────────────────────────────────────────────────
// BATCHING CONSTANTS
// ─────────────────────────────────────────────────────────────────

const BATCH_DELAY = 50 // ms to wait before processing batch
const MAX_BATCH_SIZE = 100 // max records per batch request

/** Single module-level batch timer for all resource types (kept out of Zustand/Immer state) */
let batchTimer: ReturnType<typeof setTimeout> | null = null

function scheduleBatchTimer() {
  if (!batchTimer) {
    batchTimer = setTimeout(() => {
      batchTimer = null
      // Provider picks up via subscription to pendingFetchIds.size
    }, BATCH_DELAY)
  }
}

/**
 * Record metadata from RecordPickerItem
 * Contains full resource data including display fields and database row
 */
export interface RecordMeta {
  id: string
  recordId?: RecordId
  /** Nullable, not just optional — server payloads send `null` for an unset display field. */
  displayName?: string | null
  secondaryInfo?: string | null
  avatarUrl?: string | null
  createdAt: string | Date
  updatedAt: string | Date
  /**
   * App-origin identity chips derived from the `RecordIdentity` index. Drives
   * the record-grain "Synced from <app>" source badge. Absent for records with
   * no app identity.
   */
  sources?: RecordSourceChip[]
  /**
   * **The row-effective access rung** (plan v3/03 §5.2) — `max(def level, max
   * rung across the member's grant rows on THIS row)`, resolved server-side in
   * the same query that produced the row.
   *
   * This is what makes edit/delete/share affordances per-ROW instead of per-def.
   * A member can hold `edit` on one row of a definition they otherwise cannot
   * see at all, and the def-level `canEditEntity` has no right answer for that
   * row — see `useRecordAccess` / `useRecordDrawerReadOnly`.
   *
   * **Absent means "unknown", never "allowed".** It is absent on rows that
   * arrived from a lane that does not stamp (`record.listAll`, the realtime
   * `record:created` payload, an optimistic seed), so every reader must decide
   * its own fallback explicitly rather than treating `undefined` as a rung.
   */
  _access?: Rung
  /**
   * **The open edit-in-place on this row** (74-D1 §1.2.1), resolved server-side
   * in the same batch that produced the row: a stamp while an edit is open,
   * `null` once the lane stamped and found none.
   *
   * **Absent means "unknown", never "not editing"** — the same rule `_access`
   * documents. It is absent on rows from a lane that does not stamp
   * (`record.listAll`, the realtime `record:created` payload, an optimistic
   * seed), and `useRecordEditState` reports that as `isKnown: false`, locked.
   */
  edit?: EditStamp | null
  /** Additional database fields from the specific resource table */
  [key: string]: unknown
}

/**
 * Cached list state
 */
interface ListCache {
  /** Ordered record IDs matching this filter/sort combo */
  ids: string[]
  /** Group key per id, index-aligned with `ids`; present only for a grouped list. */
  groupKeys?: Array<string | null>
  /** Total count from server */
  total: number
  /** When this cache was created */
  fetchedAt: number
  /** Presence marker for "more pages exist" (the real cursor is the page offset) */
  nextCursor: string | null
  /**
   * Filters the server could not compile and therefore did NOT apply, from
   * `record.listFiltered`. Cached alongside the ids on purpose: this cache is
   * served *instead of* the query for 5 minutes, so leaving the notice on the
   * query response alone would make the warning vanish on the next mount while
   * the list stayed just as wrong.
   */
  droppedConditions?: DroppedFilterNotice[]
  /** Uncapped total behind {@link ListCache.droppedConditions}. */
  droppedConditionCount?: number
}

export interface RecordStoreState {
  // ─────────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────────

  /** Record metadata cache: entityDefinitionId → id → metadata */
  records: Record<string, Map<string, RecordMeta>>

  /** List cache: listKey → cached state */
  lists: Record<string, ListCache>

  /** RecordIds pending fetch (unified across all resource types) */
  pendingFetchIds: Set<RecordId>

  /** RecordIds currently being fetched */
  loadingIds: Set<RecordId>

  /** RecordIds that were requested but not found (deleted/invalid) */
  notFoundIds: Set<RecordId>

  /** RecordIds we've attempted to load at least once (found or not-found). Distinguishes "never fetched" from "fetched, empty". */
  attemptedIds: Set<RecordId>

  // ─────────────────────────────────────────────────────────────────
  // RECORD ACTIONS
  // ─────────────────────────────────────────────────────────────────

  /** Set multiple records (from list fetch) */
  setRecords: (entityDefinitionId: string, records: RecordMeta[]) => void

  /** Update a single record (optimistic update) */
  updateRecord: (entityDefinitionId: string, id: string, updates: Partial<RecordMeta>) => void

  /** Batch-update multiple records in a single store update */
  updateRecordsBatch: (
    entries: Array<{ entityDefinitionId: string; id: string; updates: Partial<RecordMeta> }>
  ) => void

  /** Remove a record (after deletion) */
  removeRecord: (entityDefinitionId: string, id: string) => void

  // ─────────────────────────────────────────────────────────────────
  // LIST ACTIONS
  // ─────────────────────────────────────────────────────────────────

  /** Set list cache (from fetch) */
  setList: (key: string, cache: ListCache) => void

  /** Append IDs to list (for infinite scroll) */
  appendToList: (
    key: string,
    ids: string[],
    nextCursor: string | null,
    groupKeys?: Array<string | null>
  ) => void

  /**
   * Append a single freshly-created record's id to a cached list (the phantom
   * draft "no refresh()" path) — bumps `total`, leaves `nextCursor` untouched.
   * No-ops if the list isn't cached yet (a subsequent fetch will include it
   * naturally) or the id is already present. On a grouped list the id lands
   * after the last loaded row of `groupKey` (falling back to the end).
   */
  appendCreatedRecord: (key: string, id: string, groupKey?: string | null) => void

  // ─────────────────────────────────────────────────────────────────
  // BATCHED RECORD FETCHING (unified across resource types)
  // ─────────────────────────────────────────────────────────────────

  /** Queue a record for batch fetching */
  requestRecord: (recordId: RecordId) => void

  /** Queue multiple records for batch fetching in a single store update */
  requestRecords: (recordIds: RecordId[]) => void

  /** Process all pending items into a batch (called by provider) */
  /**
   * Re-queue every LOADED record so its `_access` stamp is recomputed.
   *
   * 🔴 **`_access` is the one field on a row that can go stale without the row
   * itself changing.** It is not a property of the record — it is the viewer's
   * row-effective rung, folded server-side per query
   * (`foldRecordAccess(defRung, grantRank)`), and this store is the ONLY cache
   * of that fold anywhere in the system (the server deliberately keeps none —
   * plan v3/03 §4). So when a share, an approved access request, a role change
   * or a seat change moves a member's access, every already-loaded row keeps
   * the rung it was stamped with at first fetch.
   *
   * Nothing else recovers from that: `requestRecord` returns early for a row
   * already in `records`, `record.getByIds` is `staleTime: Infinity`, and
   * `capabilities:changed` refetches the capabilities BLOB only — which is why
   * def-level surfaces (nav, New) updated live while the drawer and the grid
   * stayed read-only until a full reload.
   *
   * Skips rows already pending/loading; leaves the existing rows in place so
   * the UI never blanks mid-refresh. Caller must invalidate the
   * `record.getByIds` query cache first — see `useRecordAccessRefresh`.
   */
  requestAccessRefresh: () => void

  startBatch: () => RecordId[]

  /** Mark batch as complete */
  completeBatch: (recordIds: RecordId[]) => void

  /** Mark RecordIds as not found (deleted/invalid) */
  setNotFound: (recordIds: RecordId[]) => void

  // ─────────────────────────────────────────────────────────────────
  // HELPERS
  // ─────────────────────────────────────────────────────────────────

  /** Check if a record exists in cache */
  hasRecord: (recordId: RecordId) => boolean

  /** Check if a RecordId is loading */
  isLoading: (recordId: RecordId) => boolean

  /** Check if a RecordId was not found */
  isNotFound: (recordId: RecordId) => boolean

  /** Check if a RecordId has been fetched at least once (found or not-found) */
  hasLoadedOnce: (recordId: RecordId) => boolean

  // ─────────────────────────────────────────────────────────────────
  // INVALIDATION
  // ─────────────────────────────────────────────────────────────────

  /** Invalidate a single record */
  invalidateRecord: (entityDefinitionId: string, id: string) => void

  /** Invalidate all lists for an entity definition (after create/delete) */
  invalidateLists: (entityDefinitionId: string) => void

  /** Invalidate specific list (after filter data changes) */
  invalidateList: (key: string) => void

  /** Invalidate all data for an entity definition */
  invalidateResourceType: (entityDefinitionId: string) => void

  /** Clear everything (logout, org switch) */
  clearAll: () => void
}

// ─────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────

/** The grouping inputs that change a list's rows or order (see `createListKey`). */
export interface ListGroupingKey {
  groupBy?: { fieldId: string; desc?: boolean; dateGranularity?: string }
  timezone?: string
  excludeGroupKeys?: string[]
}

/**
 * Index to insert a new id of `groupKey` at: after the last loaded row of that key,
 * else the end. `groupKeys` is index-aligned with the list's ids.
 */
export function groupInsertIndex(groupKeys: ReadonlyArray<string | null>, groupKey: string | null) {
  const last = groupKeys.lastIndexOf(groupKey)
  return last === -1 ? groupKeys.length : last + 1
}

/**
 * Create a stable key for list cache.
 *
 * `search` is part of the key, not decoration: it is a separate query axis from
 * `filters` (plan decision 0.3), so leaving it out would let a searched list and
 * the unsearched list of the same definition collide on one cache entry — the
 * table would render whichever landed first.
 */
export function createListKey(
  entityDefinitionId: string,
  filters: ConditionGroup[],
  sorting: Array<{ id: string; desc: boolean }>,
  search?: string,
  grouping?: ListGroupingKey
): string {
  // Grouping joins the hash only when present, so ungrouped keys stay byte-identical.
  const config = JSON.stringify(
    grouping
      ? { f: filters, s: sorting, q: search ?? '', g: grouping }
      : { f: filters, s: sorting, q: search ?? '' }
  )
  // Simple hash for shorter keys
  let hash = 5381
  for (let i = 0; i < config.length; i++) {
    hash = (hash * 33) ^ config.charCodeAt(i)
  }
  return `${entityDefinitionId}:${Math.abs(hash).toString(36)}`
}

/**
 * Check if cache is stale (5 minute TTL)
 */
export function isListStale(cache: ListCache | undefined): boolean {
  if (!cache) return true
  return Date.now() - cache.fetchedAt > 5 * 60 * 1000
}

// ─────────────────────────────────────────────────────────────────
// STABLE DEFAULTS (avoid infinite loops from new [] {} references)
// ─────────────────────────────────────────────────────────────────

export const EMPTY_FILTERS: ConditionGroup[] = []
export const EMPTY_SORTING: Array<{ id: string; desc: boolean }> = []

// ─────────────────────────────────────────────────────────────────
// STORE (with immer for structural sharing)
// ─────────────────────────────────────────────────────────────────

export const useRecordStore = create<RecordStoreState>()(
  subscribeWithSelector(
    immer((set, get) => ({
      records: {},
      lists: {},
      pendingFetchIds: new Set<RecordId>(),
      loadingIds: new Set<RecordId>(),
      notFoundIds: new Set<RecordId>(),
      attemptedIds: new Set<RecordId>(),

      // ─── RECORD ACTIONS ────────────────────────────────────────────
      // With immer: direct mutations, structural sharing preserved
      //
      // Every action canonicalizes its definition prefix / RecordId at entry
      // (UUID | entityType | apiSlug → EntityDefinition UUID) so alias-form
      // callers can never create or miss a cache slot. No-op before a
      // translation source exists — the batch flush gate covers that window.

      setRecords: (rawEntityDefinitionId, records) => {
        const entityDefinitionId = getNormalizedDefinitionId(rawEntityDefinitionId)
        set((state) => {
          if (!state.records[entityDefinitionId]) {
            state.records[entityDefinitionId] = new Map()
          }
          const map = state.records[entityDefinitionId]
          for (const record of records) {
            map.set(record.id, record)
            state.attemptedIds.add(toRecordId(entityDefinitionId, record.id))
          }
        })
      },

      updateRecord: (rawEntityDefinitionId, id, updates) => {
        const entityDefinitionId = getNormalizedDefinitionId(rawEntityDefinitionId)
        set((state) => {
          const record = state.records[entityDefinitionId]?.get(id)
          if (record) {
            // Direct mutation - immer handles immutability
            Object.assign(record, updates)
          }
        })
      },

      updateRecordsBatch: (entries) => {
        if (entries.length === 0) return
        set((state) => {
          for (const entry of entries) {
            const entityDefinitionId = getNormalizedDefinitionId(entry.entityDefinitionId)
            const record = state.records[entityDefinitionId]?.get(entry.id)
            if (record) {
              // Direct mutation - immer handles immutability
              Object.assign(record, entry.updates)
            }
          }
        })
      },

      removeRecord: (rawEntityDefinitionId, id) => {
        const entityDefinitionId = getNormalizedDefinitionId(rawEntityDefinitionId)
        const recordId = toRecordId(entityDefinitionId, id)
        set((state) => {
          // Remove from records
          state.records[entityDefinitionId]?.delete(id)

          // Mark as resolved-and-gone so future useRecord() calls don't re-fetch
          state.attemptedIds.add(recordId)
          state.notFoundIds.add(recordId)

          // Remove from all lists for this entity definition
          for (const [key, cache] of Object.entries(state.lists)) {
            if (key.startsWith(`${entityDefinitionId}:`)) {
              const idx = cache.ids.indexOf(id)
              if (idx !== -1) {
                cache.ids.splice(idx, 1)
                cache.groupKeys?.splice(idx, 1)
                cache.total--
              }
            }
          }
        })
      },

      // ─── LIST ACTIONS ──────────────────────────────────────────────

      setList: (key, cache) => {
        set((state) => {
          state.lists[key] = cache
        })
      },

      appendToList: (key, ids, nextCursor, groupKeys) => {
        set((state) => {
          const cache = state.lists[key]
          if (cache) {
            cache.ids.push(...ids)
            cache.groupKeys?.push(...(groupKeys ?? ids.map(() => null)))
            cache.nextCursor = nextCursor
          }
        })
      },

      appendCreatedRecord: (key, id, groupKey) => {
        set((state) => {
          const cache = state.lists[key]
          if (!cache || cache.ids.includes(id)) return
          if (cache.groupKeys) {
            const index =
              groupKey === undefined
                ? cache.groupKeys.length
                : groupInsertIndex(cache.groupKeys, groupKey)
            cache.ids.splice(index, 0, id)
            cache.groupKeys.splice(index, 0, groupKey ?? null)
          } else {
            cache.ids.push(id)
          }
          cache.total += 1
        })
      },

      // ─── BATCHED RECORD FETCHING (unified across resource types) ───

      requestRecord: (rawRecordId) => {
        // Canonicalize BEFORE the dedupe checks so post-hydration callers
        // dedupe against the canonical slot. Pre-hydration this is a no-op;
        // the flush gate + startBatch normalization cover that window.
        const recordId = getNormalizedRecordId(rawRecordId)
        const state = get()
        const { entityDefinitionId, entityInstanceId } = parseRecordId(recordId)

        // Skip if already cached, pending, loading, or known not-found
        if (state.records[entityDefinitionId]?.has(entityInstanceId)) return
        if (state.pendingFetchIds.has(recordId)) return
        if (state.loadingIds.has(recordId)) return
        if (state.notFoundIds.has(recordId)) return

        set((state) => {
          state.pendingFetchIds.add(recordId)
        })

        // Schedule batch processing (single timer for all types)
        scheduleBatchTimer()
      },

      requestRecords: (rawRecordIds) => {
        if (rawRecordIds.length === 0) return
        const state = get()
        const toQueue: RecordId[] = []

        for (const rawRecordId of rawRecordIds) {
          const recordId = getNormalizedRecordId(rawRecordId)
          const { entityDefinitionId, entityInstanceId } = parseRecordId(recordId)

          // Skip if already cached, pending, loading, or known not-found
          if (state.records[entityDefinitionId]?.has(entityInstanceId)) continue
          if (state.pendingFetchIds.has(recordId)) continue
          if (state.loadingIds.has(recordId)) continue
          if (state.notFoundIds.has(recordId)) continue

          toQueue.push(recordId)
        }

        if (toQueue.length === 0) return

        set((state) => {
          for (const recordId of toQueue) {
            state.pendingFetchIds.add(recordId)
          }
        })

        scheduleBatchTimer()
      },

      requestAccessRefresh: () => {
        // Every LOADED row, re-queued past `requestRecord`'s presence dedupe.
        // The rows stay in the store while the refetch is in flight, so nothing
        // blanks and no consumer sees an intermediate `_access: undefined`.
        const state = get()
        const stale: RecordId[] = []
        for (const [entityDefinitionId, map] of Object.entries(state.records)) {
          for (const entityInstanceId of map.keys()) {
            const recordId = toRecordId(entityDefinitionId, entityInstanceId)
            if (state.pendingFetchIds.has(recordId)) continue
            if (state.loadingIds.has(recordId)) continue
            stale.push(recordId)
          }
        }
        if (stale.length === 0) return

        set((state) => {
          for (const recordId of stale) state.pendingFetchIds.add(recordId)
        })

        scheduleBatchTimer()
      },

      startBatch: () => {
        const pending = get().pendingFetchIds
        if (pending.size === 0) return []

        // Single authority for draining canonicalizable records (per-id gate):
        // normalize each queued id ONCE, select up to MAX_BATCH_SIZE unique
        // canonical ids (dedupe BEFORE capacity so `work_order:X` + `<uuid>:X`
        // never consume two slots), drain every queued form that maps to a
        // selected id, and leave unresolved prefixes pending — they release
        // when the prefix map changes.
        const canonicalByQueued = new Map<RecordId, RecordId | null>()
        for (const queuedId of pending) {
          canonicalByQueued.set(queuedId, tryNormalizeRecordId(queuedId))
        }

        const recordIds: RecordId[] = []
        const selected = new Set<RecordId>()
        for (const canonicalId of canonicalByQueued.values()) {
          if (!canonicalId || selected.has(canonicalId)) continue
          if (recordIds.length >= MAX_BATCH_SIZE) break
          selected.add(canonicalId)
          recordIds.push(canonicalId)
        }
        if (recordIds.length === 0) return []

        set((state) => {
          // Drain every queued alias/canonical form of a selected id; move
          // only canonical ids into loadingIds and the request.
          for (const [queuedId, canonicalId] of canonicalByQueued) {
            if (canonicalId && selected.has(canonicalId)) {
              state.pendingFetchIds.delete(queuedId)
            }
          }
          for (const recordId of recordIds) {
            state.loadingIds.add(recordId)
          }
        })

        return recordIds
      },

      completeBatch: (recordIds) => {
        set((state) => {
          for (const recordId of recordIds) {
            state.loadingIds.delete(recordId)
            state.attemptedIds.add(recordId)
          }
        })
      },

      setNotFound: (recordIds) => {
        set((state) => {
          for (const recordId of recordIds) {
            state.notFoundIds.add(recordId)
            state.loadingIds.delete(recordId)
            state.attemptedIds.add(recordId)
          }
        })
      },

      // ─── HELPERS ───────────────────────────────────────────────────

      hasRecord: (rawRecordId) => {
        const { entityDefinitionId, entityInstanceId } = parseRecordId(
          getNormalizedRecordId(rawRecordId)
        )
        return get().records[entityDefinitionId]?.has(entityInstanceId) ?? false
      },

      isLoading: (rawRecordId) => {
        const recordId = getNormalizedRecordId(rawRecordId)
        return get().loadingIds.has(recordId) || get().pendingFetchIds.has(recordId)
      },

      isNotFound: (rawRecordId) => {
        return get().notFoundIds.has(getNormalizedRecordId(rawRecordId))
      },

      hasLoadedOnce: (rawRecordId) => {
        return get().attemptedIds.has(getNormalizedRecordId(rawRecordId))
      },

      // ─── INVALIDATION ──────────────────────────────────────────────

      invalidateRecord: (rawEntityDefinitionId, id) => {
        const entityDefinitionId = getNormalizedDefinitionId(rawEntityDefinitionId)
        const recordId = toRecordId(entityDefinitionId, id)
        set((state) => {
          state.records[entityDefinitionId]?.delete(id)
          state.attemptedIds.delete(recordId)
          state.notFoundIds.delete(recordId)
        })
      },

      invalidateLists: (rawEntityDefinitionId) => {
        const entityDefinitionId = getNormalizedDefinitionId(rawEntityDefinitionId)
        set((state) => {
          const prefix = `${entityDefinitionId}:`
          for (const key of Object.keys(state.lists)) {
            if (key.startsWith(prefix)) {
              delete state.lists[key]
            }
          }
        })
      },

      invalidateList: (key) => {
        set((state) => {
          delete state.lists[key]
        })
      },

      invalidateResourceType: (rawEntityDefinitionId) => {
        const entityDefinitionId = getNormalizedDefinitionId(rawEntityDefinitionId)
        set((state) => {
          delete state.records[entityDefinitionId]
          const prefix = `${entityDefinitionId}:` as const
          for (const key of Object.keys(state.lists)) {
            if (key.startsWith(prefix)) {
              delete state.lists[key]
            }
          }
          const toDropAttempted = [...state.attemptedIds].filter((rid) => rid.startsWith(prefix))
          for (const rid of toDropAttempted) state.attemptedIds.delete(rid)
          const toDropNotFound = [...state.notFoundIds].filter((rid) => rid.startsWith(prefix))
          for (const rid of toDropNotFound) state.notFoundIds.delete(rid)
        })
      },

      clearAll: () => {
        // Clear any pending timer
        if (batchTimer) {
          clearTimeout(batchTimer)
          batchTimer = null
        }
        set((state) => {
          state.records = {}
          state.lists = {}
          state.pendingFetchIds.clear()
          state.loadingIds.clear()
          state.notFoundIds.clear()
          state.attemptedIds.clear()
        })
      },
    }))
  )
)

// ─────────────────────────────────────────────────────────────────
// IMPERATIVE ACCESS (for mutations outside React)
// ─────────────────────────────────────────────────────────────────

export const getRecordStoreState = () => useRecordStore.getState()
