// ~/components/resources/hooks/use-resource-sync.ts

'use client'

import type {
  FieldValuesUpdatedEvent,
  RecordArchivedEvent,
  RecordChangedEntry,
  RecordCreatedEvent,
  RecordDeletedEvent,
  RecordsChangedEvent,
  RecordsInvalidatedEvent,
  RecordUpdatedEvent,
  RunCompletedEvent,
} from '@auxx/lib/realtime'
import { getInstanceId, isRecordId, type RecordId, toRecordId } from '@auxx/lib/resources/client'
import type { FieldReference, FieldValueKey } from '@auxx/types/field'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { patchParticipantsForContact } from '~/components/threads/store/participant-store'
import { useOrgChannel, useRecordChannels } from '~/realtime/hooks'
import { api } from '~/trpc/react'
import { fieldValueFetchQueue } from '../store/field-value-fetch-queue'
import { parseFieldValueKey, useFieldValueStore } from '../store/field-value-store'
import { getRecordStoreState, type RecordMeta, useRecordStore } from '../store/record-store'
import { useResourceStore } from '../store/resource-store'

/**
 * Coalesce window for the per-def subscribe callbacks. Every def channel binds
 * within a few ms of the catalog landing, so one timer turns that burst into a
 * single catch-up pass.
 */
const CATCH_UP_COALESCE_MS = 250

/**
 * Records reconciled per def. Matches `record.getByIds`' input cap, and keeps
 * the catch-up to one request per def no matter how far a list was scrolled.
 */
const CATCH_UP_RECORD_CAP = 100

/**
 * Ids the client is holding for a def, list order first (that is what is on
 * screen), then anything else in the record cache. Capped.
 */
function cachedRecordIdsForDef(entityDefinitionId: string, cap: number): string[] {
  const { lists, records } = getRecordStoreState()
  const prefix = `${entityDefinitionId}:`
  const ids: string[] = []
  const seen = new Set<string>()

  for (const [key, cache] of Object.entries(lists)) {
    if (!key.startsWith(prefix)) continue
    for (const id of cache.ids) {
      if (seen.has(id)) continue
      seen.add(id)
      ids.push(id)
      if (ids.length >= cap) return ids
    }
  }

  for (const id of records[entityDefinitionId]?.keys() ?? []) {
    if (seen.has(id)) continue
    seen.add(id)
    ids.push(id)
    if (ids.length >= cap) return ids
  }

  return ids
}

/**
 * Did this client materialize anything for the def BEFORE its channel bound?
 *
 * This is the whole reason the catch-up does not storm. A def with no rows and
 * no lists in the store has nothing that could have gone stale — whatever is
 * fetched after the channel binds is fresh by definition — so the 20–40 defs a
 * page load subscribes to cost zero requests. Only defs whose data was already
 * on the client (the route being rendered, and anything still on screen across
 * a reconnect) are reconciled.
 */
function hasMaterializedState(entityDefinitionId: string): boolean {
  const { lists, records } = getRecordStoreState()
  if ((records[entityDefinitionId]?.size ?? 0) > 0) return true
  const prefix = `${entityDefinitionId}:`
  return Object.keys(lists).some((key) => key.startsWith(prefix))
}

/** Every (record, field) pair the value store already holds for these records. */
function cachedValueRequests(
  entityDefinitionId: string,
  recordIds: Set<string>
): Array<{ recordId: RecordId; fieldRef: FieldReference }> {
  const prefix = `${entityDefinitionId}:`
  const requests: Array<{ recordId: RecordId; fieldRef: FieldReference }> = []
  for (const key of Object.keys(useFieldValueStore.getState().values)) {
    if (!key.startsWith(prefix)) continue
    const { recordId, fieldRef, entityInstanceId } = parseFieldValueKey(key as FieldValueKey)
    if (!recordIds.has(entityInstanceId)) continue
    requests.push({ recordId, fieldRef })
  }
  return requests
}

/**
 * The (record, field) pairs the value store holds for the LISTED entries only —
 * the targeted counterpart of `cachedValueRequests`. An entry with `fieldIds`
 * restricts the match to those field-ref keys (the segment after the second
 * colon of a `FieldValueKey`); without it, every cached field of that record
 * qualifies. Records/fields not already cached are never fetched.
 */
function cachedValueRequestsForEntries(
  entityDefinitionId: string,
  entries: RecordChangedEntry[]
): Array<{ recordId: RecordId; fieldRef: FieldReference }> {
  // `null` = all cached fields of the record; a set = only those field refs.
  const wantedByInstance = new Map<string, Set<string> | null>()
  for (const entry of entries) {
    wantedByInstance.set(entry.recordId, entry.fieldIds ? new Set(entry.fieldIds) : null)
  }
  const prefix = `${entityDefinitionId}:`
  const requests: Array<{ recordId: RecordId; fieldRef: FieldReference }> = []
  for (const key of Object.keys(useFieldValueStore.getState().values)) {
    if (!key.startsWith(prefix)) continue
    const { recordId, fieldRef, entityInstanceId } = parseFieldValueKey(key as FieldValueKey)
    const wanted = wantedByInstance.get(entityInstanceId)
    if (wanted === undefined) continue
    if (wanted !== null) {
      const fieldRefKey = key.slice(prefix.length + entityInstanceId.length + 1)
      if (!wanted.has(fieldRefKey)) continue
    }
    requests.push({ recordId, fieldRef })
  }
  return requests
}

/**
 * Record lane → participant store bridge (contact-name precedence): a contact
 * rename/avatar change must flip mail labels live, and this lane already
 * carries exactly that event. Instance ids are globally unique, so no def
 * check is needed — the store scan simply matches nothing for non-contacts.
 * Only keys present on the payload are forwarded (`undefined` = don't touch);
 * per-participant "usable name" normalization happens inside the store patch.
 */
function patchParticipantsForRecordMeta(record: {
  id: string
  displayName?: string
  avatarUrl?: string | null
}) {
  if (record.displayName === undefined && record.avatarUrl === undefined) return
  patchParticipantsForContact(record.id, {
    contactName: record.displayName,
    avatarUrl: record.avatarUrl,
  })
}

/**
 * Deleted/archived contacts fall back to the header/identifier label —
 * mirrors the FK `ON DELETE set null` / archived-contact semantics of the
 * fetch path. `recordId` on these events is the composite form.
 */
function clearParticipantsForRecord(recordId: RecordId | string) {
  const instanceId = isRecordId(recordId) ? getInstanceId(recordId) : recordId
  if (!instanceId) return
  patchParticipantsForContact(instanceId, { contactName: null, avatarUrl: null })
}

/**
 * Global hook that subscribes to real-time resource events and feeds data into
 * the existing Zustand stores. Mount once in the app layout.
 *
 * Two subscription lanes (plan v3/03 §8.1):
 * - **Per-def record channels** (`rooms.orgRecords`) carry the record family
 *   (`record:*`, `fieldValues:updated`, `records:invalidated`). Those payloads
 *   include raw stored field values, so each def's channel is ACL'd on
 *   `canViewEntity(defId)` server-side. We request a channel for every def in
 *   the hydrated catalog — the catalog is deliberately unfiltered (redacted
 *   relationship chips still need def metadata), and a def the member cannot
 *   view is denied at Pusher auth rather than filtered here.
 * - **The org channel** still carries def-catalog nudges (`resource:*`), which
 *   are invalidation-only and carry no record data.
 *
 * Plus a targeted catch-up when a record channel (re)binds — see
 * `handleDefSubscribed` below for why it costs nothing on a cold load.
 */
export function useResourceSync() {
  const utils = api.useUtils()

  // The def channels to subscribe to. `resources` is the full hydrated catalog
  // (system + custom); it is empty until `resource.list` lands, so nothing is
  // subscribed before then — same shape as mail waiting on `inbox.myLenses`.
  const resources = useResourceStore((s) => s.resources)
  const entityDefinitionIds = useMemo(() => resources.map((r) => r.entityDefinitionId), [resources])

  // Store actions (selectors to avoid re-renders)
  const setValues = useFieldValueStore((s) => s.setValues)
  const setAiStatesBatch = useFieldValueStore((s) => s.setAiStatesBatch)
  const invalidateResource = useFieldValueStore((s) => s.invalidateResource)
  const setRecords = useRecordStore((s) => s.setRecords)
  const updateRecord = useRecordStore((s) => s.updateRecord)
  const updateRecordsBatch = useRecordStore((s) => s.updateRecordsBatch)
  const removeRecord = useRecordStore((s) => s.removeRecord)
  const invalidateLists = useRecordStore((s) => s.invalidateLists)

  // ─── CATCH-UP ON (RE)SUBSCRIBE ──────────────────────────────────────────
  //
  // Pusher replays nothing to a channel you were not on, and a record channel
  // cannot bind until `resource.list` resolves (its key needs the def id). So
  // anything published between mount and that handshake — and between a
  // dropped connection and its resubscribe — is simply never delivered.
  //
  // The SUBSCRIBE lane is scoped by `hasMaterializedState`: only defs this client
  // had already loaded when the channel bound can hold stale data, which on a cold
  // page load is nothing at all (the list query needs the same catalog the
  // channel key does) and after that is just what is on screen. So it is one
  // def, not the 20–40 the client subscribes to.
  //
  // `records:invalidated` reuses the same three lanes without that guard — see
  // `handleRecordsInvalidated`. It is unconditional because a def with no
  // materialized state costs nothing here: lane 1 invalidates an unloaded query
  // and lanes 2–3 short-circuit on an empty id list.
  //
  // Both lanes below overwrite in place instead of dropping. Dropping is not
  // an option for values: the subscriber hooks dedupe per key for the lifetime
  // of the mount, so an invalidated cell would never be re-requested.
  const catchUpDefsRef = useRef<Set<string>>(new Set())
  const catchUpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const runCatchUp = useCallback(
    (entityDefinitionIds: string[]) => {
      // Lane 2 is collected across ALL defs in the pass and issued as chunks of
      // the input cap, not one request per def. `record.getByIds` takes mixed
      // RecordIds, so a per-def fan-out bought nothing and cost a lot: six defs
      // subscribing in the same coalesce window put six `getByIds` calls in one
      // tRPC batch, ~25KB of ids on the query string, and the dev server
      // answered 431 Request Header Fields Too Large for the whole batch
      // (driven 2026-09-01, /app/inventory/tariffs). Chunking the union is
      // ceil(total / cap) requests — never more than the fan-out, usually far
      // fewer.
      const catchUpIds: RecordId[] = []
      /** entityInstanceId -> the def it was requested under. */
      const defByInstanceId = new Map<string, string>()

      for (const entityDefinitionId of entityDefinitionIds) {
        // 1. Row membership — creates/deletes/archives/bulk invalidations. The
        //    tRPC data stays cached while it refetches, so rows do not blank.
        invalidateLists(entityDefinitionId)
        utils.record.listFiltered.invalidate({ entityDefinitionId })
        utils.record.groupSummary.invalidate({ entityDefinitionId })

        const ids = cachedRecordIdsForDef(entityDefinitionId, CATCH_UP_RECORD_CAP)
        if (ids.length === 0) continue

        for (const id of ids) {
          defByInstanceId.set(id, entityDefinitionId)
          catchUpIds.push(toRecordId(entityDefinitionId, id))
        }

        // 3. Cell values — a missed `fieldValues:updated`. Refreshes exactly
        //    the cells already in the store, in one batched request.
        const requests = cachedValueRequests(entityDefinitionId, new Set(ids))
        if (requests.length > 0) fieldValueFetchQueue.refetch(requests)
      }

      // 2. Record meta — a missed `record:updated` (display name, avatar).
      //    `updateRecord` patches rows we already hold and ignores the rest.
      for (let i = 0; i < catchUpIds.length; i += CATCH_UP_RECORD_CAP) {
        utils.record.getByIds
          .fetch({ items: catchUpIds.slice(i, i + CATCH_UP_RECORD_CAP) }, { staleTime: 0 })
          .then((data) => {
            const batch: Array<{
              entityDefinitionId: string
              id: string
              updates: Partial<RecordMeta>
            }> = []
            for (const item of Object.values(data ?? {})) {
              const entityDefinitionId = defByInstanceId.get(item.id)
              if (!entityDefinitionId) continue
              batch.push({
                entityDefinitionId,
                id: item.id,
                updates: {
                  displayName: item.displayName,
                  secondaryInfo: item.secondaryInfo,
                  avatarUrl: item.avatarUrl,
                  // A missed grant/revoke changes the row-effective rung, not the
                  // row (plan v3/03 §5.2) — so the catch-up must carry `_access`
                  // or a member whose share was revoked keeps the edit affordance
                  // until the row is evicted.
                  _access: item._access,
                  // Same lane, same reason: a missed open/close frame would
                  // otherwise leave the lock showing the wrong state.
                  edit: item.edit,
                },
              })
            }
            if (batch.length > 0) updateRecordsBatch(batch)
          })
          .catch(() => {
            /* best-effort; the next subscribe or refresh retries */
          })
      }
    },
    [invalidateLists, updateRecordsBatch, utils]
  )

  /**
   * Coalesce a def into the next catch-up pass. Two callers: a record channel
   * (re)binding, and a `records:invalidated` frame from a bulk write — both
   * mean "this def may hold stale rows AND stale cells", which is all three
   * lanes, not just the list.
   */
  const scheduleCatchUp = useCallback(
    (entityDefinitionId: string) => {
      catchUpDefsRef.current.add(entityDefinitionId)
      if (catchUpTimerRef.current) return
      catchUpTimerRef.current = setTimeout(() => {
        catchUpTimerRef.current = null
        const defIds = [...catchUpDefsRef.current]
        catchUpDefsRef.current.clear()
        runCatchUp(defIds)
      }, CATCH_UP_COALESCE_MS)
    },
    [runCatchUp]
  )

  // List-only counterpart of `scheduleCatchUp`, same coalesce window. The
  // tier-2 `records:changed` frame names its changed records, so lanes 2–3 run
  // TARGETED (listed ids only, in the handler) — only lane 1 (row membership:
  // creates/archives the id-list query must re-derive) still needs the coarse
  // per-def invalidate, coalesced so a chunked burst costs one pass.
  const listInvalidateDefsRef = useRef<Set<string>>(new Set())
  const listInvalidateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const scheduleListInvalidate = useCallback(
    (entityDefinitionId: string) => {
      listInvalidateDefsRef.current.add(entityDefinitionId)
      if (listInvalidateTimerRef.current) return
      listInvalidateTimerRef.current = setTimeout(() => {
        listInvalidateTimerRef.current = null
        const defIds = [...listInvalidateDefsRef.current]
        listInvalidateDefsRef.current.clear()
        for (const defId of defIds) {
          invalidateLists(defId)
          utils.record.listFiltered.invalidate({ entityDefinitionId: defId })
          utils.record.groupSummary.invalidate({ entityDefinitionId: defId })
        }
      }, CATCH_UP_COALESCE_MS)
    },
    [invalidateLists, utils]
  )

  // Tier-2 batched delta (plan events/03 §7b): the frame lists WHICH records
  // changed (ids only — D-18), so instead of the full per-def catch-up we run
  // the same three lanes scoped to the payload: coalesced list invalidate,
  // `getByIds` for listed ids already in the record store, and a value refetch
  // for listed (record, field) pairs already in the value store. Nothing that
  // is not cached/displayed is fetched — an un-materialized def costs only the
  // (cheap) list invalidate of an unloaded query.
  const handleRecordsChanged = useCallback(
    (raw: unknown) => {
      const data = raw as RecordsChangedEvent['data']
      const { entityDefinitionId, entries } = data
      if (entries.length === 0) return

      scheduleListInvalidate(entityDefinitionId)

      // A part's movements are table rows with no def of their own; the seam announces them on the part.
      const def = useResourceStore.getState().getResourceById(entityDefinitionId)
      if (def?.entityType === 'part') {
        for (const { recordId } of entries) {
          utils.purchasing.listMovements.invalidate({ partId: recordId })
        }
      }

      // Lane 2 — record meta, listed ids we already hold only. Each frame is
      // capped at 100 entries by the publisher, matching `getByIds`' input cap.
      const held = getRecordStoreState().records[entityDefinitionId]
      const cachedIds = entries.map((e) => e.recordId).filter((id) => held?.has(id))
      if (cachedIds.length > 0) {
        utils.record.getByIds
          .fetch(
            { items: cachedIds.map((id) => toRecordId(entityDefinitionId, id)) },
            { staleTime: 0 }
          )
          .then((result) => {
            const batch: Array<{
              entityDefinitionId: string
              id: string
              updates: Partial<RecordMeta>
            }> = []
            for (const item of Object.values(result ?? {})) {
              batch.push({
                entityDefinitionId,
                id: item.id,
                updates: {
                  displayName: item.displayName,
                  secondaryInfo: item.secondaryInfo,
                  avatarUrl: item.avatarUrl,
                  // Same reason as `runCatchUp`: the row-effective rung may have
                  // moved with the write, and only `_access` carries it.
                  _access: item._access,
                  edit: item.edit,
                },
              })
            }
            if (batch.length > 0) updateRecordsBatch(batch)
          })
          .catch(() => {
            /* best-effort; the next frame or subscribe catch-up retries */
          })
      }

      // Lane 3 — cell values, listed (record, field) pairs already cached.
      const requests = cachedValueRequestsForEntries(entityDefinitionId, entries)
      if (requests.length > 0) fieldValueFetchQueue.refetch(requests)
    },
    [scheduleListInvalidate, updateRecordsBatch, utils]
  )

  // Merge fieldValues:updated into the store. An entry with `value` present
  // goes through `setValues` (which preserves the pending-optimistic skip).
  // An entry with `aiStatus` present writes the AI marker — `null` clears it.
  const handleFieldValuesUpdated = useCallback(
    (raw: unknown) => {
      const data = raw as FieldValuesUpdatedEvent['data']
      const valueEntries = data.entries.filter((e) => e.value !== undefined) as Array<{
        key: (typeof data.entries)[number]['key']
        value: unknown
      }>
      if (valueEntries.length > 0) setValues(valueEntries)

      const aiEntries = data.entries
        .filter((e) => e.aiStatus !== undefined)
        .map((e) => ({
          key: e.key,
          status: e.aiStatus!,
          metadata: e.aiMetadata ?? null,
        }))
      if (aiEntries.length > 0) setAiStatesBatch(aiEntries)
    },
    [setValues, setAiStatesBatch]
  )

  const handleRecordCreated = useCallback(
    (raw: unknown) => {
      const data = raw as RecordCreatedEvent['data']
      // `setRecords` REPLACES the row wholesale and this payload carries no
      // `_access` stamp (it is member-relative; the publisher has no member).
      // A row we already hold is therefore left alone rather than downgraded to
      // an unknown rung — the create event only ever ADDS rows anyway.
      const known = getRecordStoreState().records[data.entityDefinitionId]?.get(data.record.id)
      setRecords(data.entityDefinitionId, [{ ...(data.record as any), _access: known?._access }])
      invalidateLists(data.entityDefinitionId)
      utils.record.listFiltered.invalidate({ entityDefinitionId: data.entityDefinitionId })
      utils.record.groupSummary.invalidate({ entityDefinitionId: data.entityDefinitionId })
      if (data.fieldValues?.length) {
        setValues(data.fieldValues)
      }
      patchParticipantsForRecordMeta(data.record)
    },
    [setRecords, invalidateLists, setValues, utils]
  )

  // Partial-update the cached record if we already have it. Merge only keys
  // present on the payload — `undefined` means "don't touch", `null` clears.
  const handleRecordUpdated = useCallback(
    (raw: unknown) => {
      const data = raw as RecordUpdatedEvent['data']
      const { displayName, secondaryDisplayValue, avatarUrl, updatedAt, edit } = data.record
      const patch: Record<string, unknown> = {}
      if (displayName !== undefined) patch.displayName = displayName
      if (secondaryDisplayValue !== undefined) patch.secondaryDisplayValue = secondaryDisplayValue
      if (avatarUrl !== undefined) patch.avatarUrl = avatarUrl
      if (updatedAt !== undefined) patch.updatedAt = updatedAt
      // `null` clears the stamp (the edit closed); absent leaves it untouched.
      if (edit !== undefined) patch.edit = edit
      if (Object.keys(patch).length === 0) return
      updateRecord(data.entityDefinitionId, data.record.id, patch)
      patchParticipantsForRecordMeta(data.record)
    },
    [updateRecord]
  )

  const handleRecordDeleted = useCallback(
    (raw: unknown) => {
      const data = raw as RecordDeletedEvent['data']
      removeRecord(data.entityDefinitionId, data.recordId)
      invalidateLists(data.entityDefinitionId)
      invalidateResource(data.recordId)
      utils.record.listFiltered.invalidate({ entityDefinitionId: data.entityDefinitionId })
      utils.record.groupSummary.invalidate({ entityDefinitionId: data.entityDefinitionId })
      clearParticipantsForRecord(data.recordId)
    },
    [removeRecord, invalidateLists, invalidateResource, utils]
  )

  const handleRecordArchived = useCallback(
    (raw: unknown) => {
      const data = raw as RecordArchivedEvent['data']
      invalidateLists(data.entityDefinitionId)
      utils.record.listFiltered.invalidate({ entityDefinitionId: data.entityDefinitionId })
      utils.record.groupSummary.invalidate({ entityDefinitionId: data.entityDefinitionId })
      clearParticipantsForRecord(data.recordId)
    },
    [invalidateLists, utils]
  )

  // Coarse refresh from a bulk write (data-connector slice, import execution).
  // Per-record realtime is suppressed for those writes, so this one frame per
  // def per slice is the only signal the client gets.
  //
  // It runs the FULL catch-up, not just the list invalidate. `listFiltered`
  // returns ids only, and `use-record-list` fetches a record solely when the id
  // is absent from the store — so a list-only refresh surfaces rows a bulk write
  // CREATED and shows nothing for the rows it UPDATED. An import whose strategy
  // is `update` matches existing records by definition, which is exactly the case
  // a list invalidate cannot see. Lanes 2 and 3 refresh the cached record meta
  // and the cached cells, which is where an update actually lands.
  const handleRecordsInvalidated = useCallback(
    (raw: unknown) => {
      const data = raw as RecordsInvalidatedEvent['data']
      scheduleCatchUp(data.entityDefinitionId)
    },
    [scheduleCatchUp]
  )

  // A resource (entity DEFINITION) was created / renamed / removed elsewhere —
  // in another tab, or by background connector provisioning. Coarse refetch: mirror
  // the acting client's `invalidateResourceDefinitions()` so a remote client reaches
  // the same freshness (sidebar/provider AND the workflow-node/picker lists that read
  // `entityDefinition.getAll`). Payload is ignored — the resource list is small.
  const handleResourceDefChanged = useCallback(() => {
    utils.resource.list.invalidate()
    utils.entityDefinition.getAll.invalidate()
    utils.entityDefinition.getBySlug.invalidate()
    utils.entityDefinition.getById.invalidate()
  }, [utils])

  // Per-def record-channel dispatcher. Bound across every def channel; the
  // payloads are identical to what the org channel used to carry.
  const onRecordEvent = useCallback(
    (event: string, payload: unknown) => {
      switch (event) {
        case 'fieldValues:updated':
          return handleFieldValuesUpdated(payload)
        case 'record:created':
          return handleRecordCreated(payload)
        case 'record:updated':
          return handleRecordUpdated(payload)
        case 'record:deleted':
          return handleRecordDeleted(payload)
        case 'record:archived':
          return handleRecordArchived(payload)
        case 'records:changed':
          return handleRecordsChanged(payload)
        case 'records:invalidated':
          return handleRecordsInvalidated(payload)
      }
    },
    [
      handleFieldValuesUpdated,
      handleRecordCreated,
      handleRecordUpdated,
      handleRecordDeleted,
      handleRecordArchived,
      handleRecordsChanged,
      handleRecordsInvalidated,
    ]
  )

  // The decision of WHETHER a def needs catching up is made here, at subscribe
  // time — not when the coalesced pass runs. Otherwise a list that resolves
  // during the coalesce window (the normal cold-load ordering) would look like
  // pre-existing state and earn a pointless re-fetch of what just arrived.
  const handleDefSubscribed = useCallback(
    (entityDefinitionId: string) => {
      if (!hasMaterializedState(entityDefinitionId)) return
      scheduleCatchUp(entityDefinitionId)
    },
    [scheduleCatchUp]
  )

  // A bulk run (connector sync / import execution) finished. `defCounts` keys
  // are canonical def ids, so they address the same catch-up the def channels
  // use. For now this is only the authoritative refetch trigger — a
  // "Import finished: N records" toast/badge layers on here later.
  const handleRunCompleted = useCallback(
    (raw: unknown) => {
      const data = raw as RunCompletedEvent['data']
      for (const entityDefinitionId of Object.keys(data.defCounts)) {
        scheduleCatchUp(entityDefinitionId)
      }
    },
    [scheduleCatchUp]
  )

  useEffect(
    () => () => {
      if (catchUpTimerRef.current) clearTimeout(catchUpTimerRef.current)
      if (listInvalidateTimerRef.current) clearTimeout(listInvalidateTimerRef.current)
    },
    []
  )

  // Org-channel dispatcher — def-catalog changes + run-completion edges.
  const onOrgEvent = useCallback(
    (event: string, payload: unknown) => {
      switch (event) {
        case 'resource:created':
        case 'resource:updated':
        case 'resource:deleted':
          return handleResourceDefChanged()
        case 'run:completed':
          return handleRunCompleted(payload)
      }
    },
    [handleResourceDefChanged, handleRunCompleted]
  )

  useRecordChannels(entityDefinitionIds, {
    onEvent: onRecordEvent,
    onDefSubscribed: handleDefSubscribed,
  })
  useOrgChannel({ onEvent: onOrgEvent })
}
