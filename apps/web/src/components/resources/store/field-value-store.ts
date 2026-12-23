// apps/web/src/stores/custom-field-value-store.ts

import type { CellSyncInfo } from '@auxx/lib/data-connectors/client'
import type { AiStatus, AiValueMetadata } from '@auxx/lib/realtime/client'
import { type RecordId, toRecordId } from '@auxx/lib/resources/client'
import {
  type FieldReference,
  type FieldValueKey,
  fieldRefToKey,
  keyToFieldRef,
  type ResourceFieldId,
} from '@auxx/types/field'
import type { TypedFieldValue } from '@auxx/types/field-value'
import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { computeDependentCalcValues } from './calc-value-computer'

// Re-export AI types for overlay components that read from the store
export type { AiStatus, AiValueMetadata } from '@auxx/lib/realtime/client'

// Re-export FieldValueKey from @auxx/types/field for consumers that import from this file
export type { FieldValueKey } from '@auxx/types/field'

/**
 * Stored value type - can be:
 * - TypedFieldValue (single value with type discriminator)
 * - TypedFieldValue[] (multi-value like multi-select, tags)
 * - Raw value (string, number, boolean, object) during optimistic updates
 * - null (empty value)
 */
export type StoredFieldValue = TypedFieldValue | TypedFieldValue[] | unknown

/** Loading state for a fetch batch */
interface LoadingBatch {
  keys: Set<string>
  timestamp: number
}

/** Pending optimistic update state */
interface PendingUpdate {
  value: StoredFieldValue
  original: StoredFieldValue
}

/**
 * Per-cell AI generation state. Kept in a parallel slice (rather than wedged
 * onto `StoredFieldValue`, which is a value alias, not an object wrapper) so
 * cell overlays can subscribe to AI marker changes without touching the
 * value cache. `aiStatus` undefined means "not AI-generated" (no marker);
 * any non-undefined value means the cell carries AI chrome.
 */
export interface AiCellState {
  status: AiStatus
  metadata?: AiValueMetadata
}

export interface FieldValueEntry {
  key: FieldValueKey
  value: StoredFieldValue
}

/** Everything one fetch response changes; see `applyFetched`. */
export interface FetchedBatch {
  values: FieldValueEntry[]
  /** Only cells that carry a marker; a silent cell keeps the one it has. */
  aiStates?: Array<{ key: FieldValueKey; state: AiCellState }>
  /** Authoritative per answered key: `null` clears the marker. */
  managedStates?: ReadonlyMap<FieldValueKey, CellSyncInfo | null>
  /** Keys whose fetch gave up; ignored for keys that hold a value. */
  failedKeys?: FieldValueKey[]
  /** Loading batch to close in the same update. */
  finishedBatchId?: string
}

interface PendingAiState {
  state: AiCellState | undefined
  original: AiCellState | undefined
}

interface CustomFieldValueState {
  /** Cached values by composite key (use Record for Zustand reactivity) */
  values: Record<FieldValueKey, StoredFieldValue>

  /** Keys currently being fetched (for dedup) - keyed by batch ID */
  loadingBatches: Record<string, LoadingBatch>

  /** Timestamp of last update per key (for staleness checks) */
  updatedAt: Record<FieldValueKey, number>

  /** Pending optimistic updates (key → {newValue, originalValue}) */
  pendingUpdates: Record<FieldValueKey, PendingUpdate>

  /**
   * AI generation marker state per key. Parallel slice to `values` — the
   * overlay component reads this, the save hook / realtime handler write it.
   * Keys without an entry have no AI marker (treat as `initial` / `manual`).
   */
  aiStates: Record<FieldValueKey, AiCellState>

  /**
   * Contributing data-connector sync state per key (connector id, the
   * synced/edited/paused state, and whether the connector would overwrite a
   * hand edit). Parallel slice to `values`, mirroring `aiStates`. A key with an
   * entry renders the sync badge; the cell stays editable. Hydrated from the
   * `sync` field on fetched values.
   */
  managedStates: Record<FieldValueKey, CellSyncInfo>

  /** Pending optimistic AI markers (for rollback on mutation error). */
  pendingAiStates: Record<FieldValueKey, PendingAiState>

  /** Mutation version per key - incremented on each mutation initiation for race condition handling */
  mutationVersions: Record<FieldValueKey, number>

  /** Keys currently being fetched (queued or in-flight) - for immediate loading state */
  fetchingKeys: Record<FieldValueKey, true>

  /** Keys whose last fetch gave up without an answer; cleared by a value or invalidation. */
  failedKeys: Record<FieldValueKey, true>

  // ─────────────────────────────────────────────────────────────────
  // SETTERS
  // ─────────────────────────────────────────────────────────────────

  /** Set multiple values (batch update from API) */
  setValues: (entries: FieldValueEntry[]) => void

  /** Merge a fetch response (values, markers, failures) in one store update. */
  applyFetched: (batch: FetchedBatch) => void

  /** Set a single value (optimistic update on save) */
  setValue: (key: FieldValueKey, value: StoredFieldValue) => void

  /** Set value optimistically (stores original for rollback) */
  setValueOptimistic: (key: FieldValueKey, newValue: StoredFieldValue) => void

  /** Confirm optimistic update succeeded */
  confirmOptimistic: (key: FieldValueKey) => void

  /** Rollback optimistic update on error */
  rollbackOptimistic: (key: FieldValueKey) => void

  // ─────────────────────────────────────────────────────────────────
  // AI STATE SETTERS
  // ─────────────────────────────────────────────────────────────────

  /**
   * Apply a confirmed AI marker to a cell (from realtime / server result).
   * `status=null` clears the marker; otherwise sets status + metadata.
   */
  setAiState: (
    key: FieldValueKey,
    status: AiStatus | null,
    metadata?: AiValueMetadata | null
  ) => void

  /**
   * Optimistically set an AI marker while a stage-1 mutation is in flight.
   * Stores the previous marker so `rollbackAiState` can restore it if the
   * mutation errors.
   */
  setAiStateOptimistic: (key: FieldValueKey, status: AiStatus, metadata?: AiValueMetadata) => void

  /** Drop the pending marker after the mutation confirms (no value swap). */
  confirmAiStateOptimistic: (key: FieldValueKey) => void

  /** Restore the pre-optimistic AI marker (or clear if there was none). */
  rollbackAiState: (key: FieldValueKey) => void

  /** Remove any AI marker (same as `setAiState(key, null)`). */
  clearAiState: (key: FieldValueKey) => void

  /**
   * Apply the contributing data-connector sync state to a cell. `info=null`
   * clears it; otherwise records the connector id, state and overwrite flag.
   */
  setManagedState: (key: FieldValueKey, info: CellSyncInfo | null) => void

  /** Mark a batch of keys as loading */
  startLoading: (batchId: string, keys: FieldValueKey[]) => void

  /** Clear loading state for a batch */
  finishLoading: (batchId: string) => void

  /** Mark keys as being fetched (called when queued, cleared when values arrive) */
  markFetching: (keys: FieldValueKey[]) => void

  /** Remove fetching markers without writing values (stale keys after re-normalization) */
  clearFetching: (keys: FieldValueKey[]) => void

  /**
   * Atomically swap fetching markers: remove stale (alias) keys and add their
   * canonical replacements in ONE store update, so subscribers never observe
   * the intermediate no-marker state during flush re-keying.
   */
  replaceFetching: (staleKeys: FieldValueKey[], newKeys: FieldValueKey[]) => void

  // ─────────────────────────────────────────────────────────────────
  // INVALIDATION (crucial for correctness)
  // ─────────────────────────────────────────────────────────────────

  /** Invalidate a single resource (after updating a contact/ticket/entity) */
  invalidateResource: (recordId: RecordId) => void

  /** Invalidate a specific field reference across all resources (after field definition change) */
  invalidateField: (fieldRef: FieldReference) => void

  /** Invalidate multiple resources (after bulk update) */
  invalidateResources: (recordIds: RecordId[]) => void

  /** Invalidate all values for an entity definition (nuclear option) */
  invalidateByDefinition: (entityDefinitionId: string) => void

  /** Clear everything (on logout, org switch, etc.) */
  clearAll: () => void

  // ─────────────────────────────────────────────────────────────────
  // GETTERS (for imperative access)
  // ─────────────────────────────────────────────────────────────────

  /** Check if a key is currently being fetched (legacy - checks loadingBatches) */
  isKeyLoading: (key: FieldValueKey) => boolean

  /** Check if a key is being fetched (checks fetchingKeys - use this for loading state) */
  isKeyFetching: (key: FieldValueKey) => boolean

  /** Check if a value exists in cache */
  hasValue: (key: FieldValueKey) => boolean

  // ─────────────────────────────────────────────────────────────────
  // MUTATION VERSION TRACKING (for race condition handling)
  // ─────────────────────────────────────────────────────────────────

  /** Increment mutation version for a key, returns the new version */
  incrementMutationVersion: (key: FieldValueKey) => number

  /** Get current mutation version for a key (returns 0 if not set) */
  getMutationVersion: (key: FieldValueKey) => number
}

// ─────────────────────────────────────────────────────────────────
// KEY HELPERS
// ─────────────────────────────────────────────────────────────────

// Re-export shared key helpers from @auxx/types/field for consumers that import from this file
export { buildFieldValueKey, normalizeFieldRef } from '@auxx/types/field'

/**
 * Parse a field value key back to RecordId and FieldReference.
 * Use parseRecordId() on the returned recordId if you need entityDefinitionId/entityInstanceId.
 */
export function parseFieldValueKey(key: FieldValueKey): {
  recordId: RecordId
  fieldRef: FieldReference
  entityDefinitionId: string
  entityInstanceId: string
} {
  // Format: entityDefId:entityInstId:fieldRefKey
  // fieldRefKey can be:
  // - ResourceFieldId (e.g., "contact:email") - contains single colon
  // - FieldPath (e.g., "product:vendor::vendor:name") - contains ::
  const firstColon = key.indexOf(':')
  const secondColon = key.indexOf(':', firstColon + 1)

  if (firstColon === -1 || secondColon === -1) {
    console.error('[parseFieldValueKey] Malformed key:', key)
    return {
      recordId: key as unknown as RecordId,
      fieldRef: key as ResourceFieldId,
      entityDefinitionId: '',
      entityInstanceId: '',
    }
  }

  const entityDefinitionId = key.slice(0, firstColon)
  const entityInstanceId = key.slice(firstColon + 1, secondColon)
  const fieldRefKey = key.slice(secondColon + 1)

  const recordId = toRecordId(entityDefinitionId, entityInstanceId)
  const fieldRef = keyToFieldRef(fieldRefKey)

  return { recordId, fieldRef, entityDefinitionId, entityInstanceId }
}

/**
 * Check if a key matches a resource (any field on that resource).
 */
export function fieldValueKeyMatchesResource(key: FieldValueKey, recordId: RecordId): boolean {
  return key.startsWith(`${recordId}:`)
}

/**
 * Check if a key matches a specific field reference (on any resource).
 */
export function fieldValueKeyMatchesField(key: FieldValueKey, fieldRef: FieldReference): boolean {
  const refKey = fieldRefToKey(fieldRef)
  return key.endsWith(`:${refKey}`)
}

// ─────────────────────────────────────────────────────────────────
// MERGE HELPERS (all return the input map when nothing changes)
// ─────────────────────────────────────────────────────────────────

function omitKeys<T>(
  map: Record<FieldValueKey, T>,
  keys: Iterable<FieldValueKey>
): Record<FieldValueKey, T> {
  let next = map
  for (const key of keys) {
    if (!(key in next)) continue
    if (next === map) next = { ...map }
    delete next[key]
  }
  return next
}

function sameManagedInfo(a: CellSyncInfo | undefined, b: CellSyncInfo): boolean {
  return (
    a !== undefined &&
    a.connectorId === b.connectorId &&
    a.state === b.state &&
    a.willOverwrite === b.willOverwrite &&
    a.removedUpstreamAt === b.removedUpstreamAt
  )
}

function mergeManagedStates(
  current: Record<FieldValueKey, CellSyncInfo>,
  incoming: FetchedBatch['managedStates']
): Record<FieldValueKey, CellSyncInfo> {
  let next = current
  for (const [key, info] of incoming ?? []) {
    if (info === null ? !(key in next) : sameManagedInfo(next[key], info)) continue
    if (next === current) next = { ...current }
    if (info === null) delete next[key]
    else next[key] = info
  }
  return next
}

function mergeAiStates(
  state: Pick<CustomFieldValueState, 'aiStates' | 'pendingAiStates'>,
  incoming: FetchedBatch['aiStates']
): Record<FieldValueKey, AiCellState> {
  const current = state.aiStates
  let next = current
  for (const { key, state: aiState } of incoming ?? []) {
    // An in-flight generation owns the marker until it confirms or rolls back.
    if (key in state.pendingAiStates) continue
    const existing = next[key]
    if (existing && JSON.stringify(existing) === JSON.stringify(aiState)) continue
    if (next === current) next = { ...current }
    next[key] = aiState
  }
  return next
}

/** Drop every cached trace of the matching cells, including markers and failures. */
function dropCells(state: CustomFieldValueState, matches: (key: FieldValueKey) => boolean) {
  const keys = (Object.keys(state.values) as FieldValueKey[]).filter(matches)
  const failed = (Object.keys(state.failedKeys) as FieldValueKey[]).filter(matches)
  return {
    values: omitKeys(state.values, keys),
    updatedAt: omitKeys(state.updatedAt, keys),
    aiStates: omitKeys(state.aiStates, keys),
    managedStates: omitKeys(state.managedStates, keys),
    failedKeys: omitKeys(state.failedKeys, failed),
  }
}

// ─────────────────────────────────────────────────────────────────
// STORE
// ─────────────────────────────────────────────────────────────────

export const useFieldValueStore = create<CustomFieldValueState>()(
  subscribeWithSelector((set, get) => ({
    values: {},
    loadingBatches: {},
    updatedAt: {},
    pendingUpdates: {},
    aiStates: {},
    pendingAiStates: {},
    managedStates: {},
    mutationVersions: {},
    fetchingKeys: {},
    failedKeys: {},

    // ─── SETTERS ────────────────────────────────────────────────────

    setValues: (entries) => get().applyFetched({ values: entries }),

    applyFetched: (batch) => {
      const now = Date.now()

      set((state) => {
        const next: Partial<CustomFieldValueState> = {}

        if (batch.values.length > 0) {
          const values = { ...state.values }
          const updatedAt = { ...state.updatedAt }
          const appliedKeys: FieldValueKey[] = []

          for (const { key, value } of batch.values) {
            // The mutation flow owns a pending key until it confirms or rolls back.
            if (state.pendingUpdates[key]) continue
            values[key] = value
            updatedAt[key] = now
            appliedKeys.push(key)
          }

          const calcValues = computeDependentCalcValues(appliedKeys, values)
          for (const [calcKey, calcValue] of Object.entries(calcValues)) {
            if (state.pendingUpdates[calcKey as FieldValueKey]) continue
            values[calcKey as FieldValueKey] = calcValue
            updatedAt[calcKey as FieldValueKey] = now
          }
          next.values = values
          next.updatedAt = updatedAt
        }

        const settled = batch.values.map((entry) => entry.key)
        let failedKeys = omitKeys(state.failedKeys, settled)
        const newlyFailed = (batch.failedKeys ?? []).filter(
          (key) => (next.values ?? state.values)[key] === undefined && !(key in failedKeys)
        )
        if (newlyFailed.length > 0) {
          failedKeys = { ...failedKeys }
          for (const key of newlyFailed) failedKeys[key] = true
        }

        next.failedKeys = failedKeys
        next.fetchingKeys = omitKeys(state.fetchingKeys, [...settled, ...(batch.failedKeys ?? [])])
        next.aiStates = mergeAiStates(state, batch.aiStates)
        next.managedStates = mergeManagedStates(state.managedStates, batch.managedStates)
        if (batch.finishedBatchId && batch.finishedBatchId in state.loadingBatches) {
          const { [batch.finishedBatchId]: _, ...rest } = state.loadingBatches
          next.loadingBatches = rest
        }

        const changed = (Object.keys(next) as Array<keyof CustomFieldValueState>).some(
          (slice) => next[slice] !== state[slice]
        )
        return changed ? next : state
      })
    },

    setValue: (key, value) => {
      set((state) => {
        const now = Date.now()
        const newValues: Record<FieldValueKey, StoredFieldValue> = {
          ...state.values,
          [key]: value,
        }
        const newUpdatedAt: Record<FieldValueKey, number> = { ...state.updatedAt, [key]: now }

        // Compute dependent CALC values
        const calcValues = computeDependentCalcValues([key], newValues)
        for (const [calcKey, calcValue] of Object.entries(calcValues)) {
          newValues[calcKey as FieldValueKey] = calcValue
          newUpdatedAt[calcKey as FieldValueKey] = now
        }

        return { values: newValues, updatedAt: newUpdatedAt }
      })
    },

    setValueOptimistic: (key, newValue) => {
      set((state) => {
        const now = Date.now()
        const original = state.values[key]
        const newValues: Record<FieldValueKey, StoredFieldValue> = {
          ...state.values,
          [key]: newValue,
        }
        const newUpdatedAt: Record<FieldValueKey, number> = { ...state.updatedAt, [key]: now }

        // Compute dependent CALC values
        const calcValues = computeDependentCalcValues([key], newValues)
        for (const [calcKey, calcValue] of Object.entries(calcValues)) {
          newValues[calcKey as FieldValueKey] = calcValue
          newUpdatedAt[calcKey as FieldValueKey] = now
        }

        return {
          values: newValues,
          pendingUpdates: {
            ...state.pendingUpdates,
            [key]: { value: newValue, original },
          },
          updatedAt: newUpdatedAt,
        }
      })
    },

    confirmOptimistic: (key) => {
      set((state) => {
        const { [key]: _, ...rest } = state.pendingUpdates
        return { pendingUpdates: rest }
      })
    },

    rollbackOptimistic: (key) => {
      set((state) => {
        const pending = state.pendingUpdates[key]
        if (!pending) return state

        const { [key]: _, ...restPending } = state.pendingUpdates
        return {
          values: { ...state.values, [key]: pending.original },
          pendingUpdates: restPending,
          updatedAt: { ...state.updatedAt, [key]: Date.now() },
        }
      })
    },

    // ─── AI STATE ───────────────────────────────────────────────────

    setAiState: (key, status, metadata) => {
      set((state) => {
        if (status === null) {
          if (!(key in state.aiStates)) return state
          const { [key]: _, ...rest } = state.aiStates
          return { aiStates: rest }
        }
        return {
          aiStates: {
            ...state.aiStates,
            [key]: { status, metadata: metadata ?? undefined },
          },
        }
      })
    },

    setAiStateOptimistic: (key, status, metadata) => {
      set((state) => {
        const original = state.aiStates[key]
        const next: AiCellState = { status, metadata }
        return {
          aiStates: { ...state.aiStates, [key]: next },
          pendingAiStates: {
            ...state.pendingAiStates,
            [key]: { state: next, original },
          },
        }
      })
    },

    confirmAiStateOptimistic: (key) => {
      set((state) => {
        if (!(key in state.pendingAiStates)) return state
        const { [key]: _, ...rest } = state.pendingAiStates
        return { pendingAiStates: rest }
      })
    },

    rollbackAiState: (key) => {
      set((state) => {
        const pending = state.pendingAiStates[key]
        if (!pending) return state
        const { [key]: _, ...restPending } = state.pendingAiStates
        const newAiStates = { ...state.aiStates }
        if (pending.original) {
          newAiStates[key] = pending.original
        } else {
          delete newAiStates[key]
        }
        return { aiStates: newAiStates, pendingAiStates: restPending }
      })
    },

    clearAiState: (key) => {
      set((state) => {
        if (!(key in state.aiStates)) return state
        const { [key]: _, ...rest } = state.aiStates
        return { aiStates: rest }
      })
    },

    setManagedState: (key, info) => {
      set((state) => {
        if (info === null) {
          if (!(key in state.managedStates)) return state
          const { [key]: _, ...rest } = state.managedStates
          return { managedStates: rest }
        }
        if (sameManagedInfo(state.managedStates[key], info)) return state
        return { managedStates: { ...state.managedStates, [key]: info } }
      })
    },

    startLoading: (batchId, keys) => {
      set((state) => ({
        loadingBatches: {
          ...state.loadingBatches,
          [batchId]: { keys: new Set(keys), timestamp: Date.now() },
        },
      }))
    },

    finishLoading: (batchId) => {
      set((state) => {
        if (!(batchId in state.loadingBatches)) return state
        const { [batchId]: _, ...rest } = state.loadingBatches
        return { loadingBatches: rest }
      })
    },

    markFetching: (keys) => {
      set((state) => {
        if (keys.every((key) => key in state.fetchingKeys)) return state
        const newFetchingKeys = { ...state.fetchingKeys }
        for (const key of keys) {
          newFetchingKeys[key] = true
        }
        return { fetchingKeys: newFetchingKeys }
      })
    },

    clearFetching: (keys) => {
      set((state) => {
        const newFetchingKeys = { ...state.fetchingKeys }
        for (const key of keys) {
          delete newFetchingKeys[key]
        }
        return { fetchingKeys: newFetchingKeys }
      })
    },

    replaceFetching: (staleKeys, newKeys) => {
      if (staleKeys.length === 0 && newKeys.length === 0) return
      set((state) => {
        const newFetchingKeys = { ...state.fetchingKeys }
        for (const key of staleKeys) {
          delete newFetchingKeys[key]
        }
        for (const key of newKeys) {
          newFetchingKeys[key] = true
        }
        return { fetchingKeys: newFetchingKeys }
      })
    },

    // ─── INVALIDATION ───────────────────────────────────────────────

    invalidateResource: (recordId) => {
      set((state) => dropCells(state, (key) => fieldValueKeyMatchesResource(key, recordId)))
    },

    invalidateField: (fieldRef) => {
      set((state) => dropCells(state, (key) => fieldValueKeyMatchesField(key, fieldRef)))
    },

    invalidateResources: (recordIds) => {
      const recordIdSet = new Set(recordIds)
      set((state) => dropCells(state, (key) => recordIdSet.has(parseFieldValueKey(key).recordId)))
    },

    invalidateByDefinition: (entityDefinitionId) => {
      const prefix = `${entityDefinitionId}:`
      set((state) => dropCells(state, (key) => key.startsWith(prefix)))
    },

    clearAll: () => {
      set({
        values: {},
        loadingBatches: {},
        updatedAt: {},
        pendingUpdates: {},
        aiStates: {},
        pendingAiStates: {},
        managedStates: {},
        mutationVersions: {},
        fetchingKeys: {},
        failedKeys: {},
      })
    },

    // ─── GETTERS ────────────────────────────────────────────────────

    isKeyLoading: (key) => {
      const { loadingBatches } = get()
      for (const batch of Object.values(loadingBatches)) {
        if (batch.keys.has(key)) return true
      }
      return false
    },

    isKeyFetching: (key) => key in get().fetchingKeys,

    hasValue: (key) => {
      return key in get().values
    },

    // ─── MUTATION VERSION TRACKING ──────────────────────────────────

    incrementMutationVersion: (key) => {
      const current = get().mutationVersions[key] ?? 0
      const next = current + 1
      set((state) => ({
        mutationVersions: { ...state.mutationVersions, [key]: next },
      }))
      return next
    },

    getMutationVersion: (key) => {
      return get().mutationVersions[key] ?? 0
    },
  }))
)

// ─────────────────────────────────────────────────────────────────
// TYPE EXPORT (for internal use by hooks)
// ─────────────────────────────────────────────────────────────────
export type { CustomFieldValueState }

// ─────────────────────────────────────────────────────────────────
// RE-EXPORTS for convenience
// ─────────────────────────────────────────────────────────────────
export { parseRecordId, type RecordId, toRecordId } from '@auxx/lib/resources/client'
export {
  type FieldPath,
  type FieldReference,
  fieldRefToKey,
  isFieldPath,
  keyToFieldRef,
  type ResourceFieldId,
} from '@auxx/types/field'
