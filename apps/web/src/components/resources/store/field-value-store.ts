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

  // ─────────────────────────────────────────────────────────────────
  // SETTERS
  // ─────────────────────────────────────────────────────────────────

  /** Set multiple values (batch update from API) */
  setValues: (entries: Array<{ key: FieldValueKey; value: StoredFieldValue }>) => void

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
   * Apply confirmed AI markers to multiple cells in a single store update.
   * `status=null` clears the marker; otherwise sets status + metadata.
   */
  setAiStatesBatch: (
    entries: Array<{
      key: FieldValueKey
      status: AiStatus | null
      metadata?: AiValueMetadata | null
    }>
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

  /**
   * Apply contributing data-connector sync states to multiple cells in a single store update.
   */
  setManagedStatesBatch: (entries: Array<{ key: FieldValueKey; info: CellSyncInfo | null }>) => void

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

    // ─── SETTERS ────────────────────────────────────────────────────

    setValues: (entries) => {
      const now = Date.now()

      set((state) => {
        const newValues = { ...state.values }
        const newUpdatedAt = { ...state.updatedAt }
        const newFetchingKeys = { ...state.fetchingKeys }

        // Track which keys were actually applied (for CALC recomputation)
        const appliedKeys: FieldValueKey[] = []

        for (const { key, value } of entries) {
          delete newFetchingKeys[key]

          // Skip keys with pending optimistic updates — the mutation
          // confirmation flow owns these keys until confirmed/rolled back
          if (state.pendingUpdates[key]) continue

          newValues[key] = value
          newUpdatedAt[key] = now
          appliedKeys.push(key)
        }

        // Only recompute CALCs for keys that were actually applied
        const calcValues = computeDependentCalcValues(appliedKeys, newValues)
        for (const [calcKey, calcValue] of Object.entries(calcValues)) {
          // Also skip CALC keys that have pending updates
          if (state.pendingUpdates[calcKey as FieldValueKey]) continue
          newValues[calcKey as FieldValueKey] = calcValue
          newUpdatedAt[calcKey as FieldValueKey] = now
        }

        return { values: newValues, updatedAt: newUpdatedAt, fetchingKeys: newFetchingKeys }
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

        const now = Date.now()
        const { [key]: _, ...restPending } = state.pendingUpdates
        const newValues: Record<FieldValueKey, StoredFieldValue> = {
          ...state.values,
          [key]: pending.original,
        }
        const newUpdatedAt: Record<FieldValueKey, number> = { ...state.updatedAt, [key]: now }

        // Recompute dependent CALC values from the restored original value
        const calcValues = computeDependentCalcValues([key], newValues)
        for (const [calcKey, calcValue] of Object.entries(calcValues)) {
          newValues[calcKey as FieldValueKey] = calcValue
          newUpdatedAt[calcKey as FieldValueKey] = now
        }

        return {
          values: newValues,
          pendingUpdates: restPending,
          updatedAt: newUpdatedAt,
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

    setAiStatesBatch: (entries) => {
      if (entries.length === 0) return
      set((state) => {
        let next: Record<FieldValueKey, AiCellState> | null = null
        for (const { key, status, metadata } of entries) {
          const current = (next ?? state.aiStates)[key]
          if (status === null) {
            if (current === undefined) continue
            if (!next) next = { ...state.aiStates }
            delete next[key]
          } else {
            const nextMeta = metadata ?? undefined
            if (current && current.status === status && current.metadata === nextMeta) continue
            if (!next) next = { ...state.aiStates }
            next[key] = { status, metadata: nextMeta }
          }
        }
        return next ? { aiStates: next } : state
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
        const current = state.managedStates[key]
        if (
          current &&
          current.connectorId === info.connectorId &&
          current.state === info.state &&
          current.willOverwrite === info.willOverwrite
        ) {
          return state
        }
        return { managedStates: { ...state.managedStates, [key]: info } }
      })
    },

    setManagedStatesBatch: (entries) => {
      if (entries.length === 0) return
      set((state) => {
        let next: Record<FieldValueKey, CellSyncInfo> | null = null
        for (const { key, info } of entries) {
          const current = (next ?? state.managedStates)[key]
          if (info === null) {
            if (current === undefined) continue
            if (!next) next = { ...state.managedStates }
            delete next[key]
          } else {
            if (
              current &&
              current.connectorId === info.connectorId &&
              current.state === info.state &&
              current.willOverwrite === info.willOverwrite
            ) {
              continue
            }
            if (!next) next = { ...state.managedStates }
            next[key] = info
          }
        }
        return next ? { managedStates: next } : state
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
        const { [batchId]: _, ...rest } = state.loadingBatches
        return { loadingBatches: rest }
      })
    },

    markFetching: (keys) => {
      set((state) => {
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
      set((state) => {
        const newValues = { ...state.values }
        const newUpdatedAt = { ...state.updatedAt }
        const newAiStates = { ...state.aiStates }
        const newManagedStates = { ...state.managedStates }

        for (const key of Object.keys(newValues)) {
          if (fieldValueKeyMatchesResource(key as FieldValueKey, recordId)) {
            delete newValues[key as FieldValueKey]
            delete newUpdatedAt[key as FieldValueKey]
            delete newAiStates[key as FieldValueKey]
            delete newManagedStates[key as FieldValueKey]
          }
        }

        return {
          values: newValues,
          updatedAt: newUpdatedAt,
          aiStates: newAiStates,
          managedStates: newManagedStates,
        }
      })
    },

    invalidateField: (fieldRef) => {
      set((state) => {
        const newValues = { ...state.values }
        const newUpdatedAt = { ...state.updatedAt }
        const newAiStates = { ...state.aiStates }
        const newManagedStates = { ...state.managedStates }

        for (const key of Object.keys(newValues)) {
          if (fieldValueKeyMatchesField(key as FieldValueKey, fieldRef)) {
            delete newValues[key as FieldValueKey]
            delete newUpdatedAt[key as FieldValueKey]
            delete newAiStates[key as FieldValueKey]
            delete newManagedStates[key as FieldValueKey]
          }
        }

        return {
          values: newValues,
          updatedAt: newUpdatedAt,
          aiStates: newAiStates,
          managedStates: newManagedStates,
        }
      })
    },

    invalidateResources: (recordIds) => {
      set((state) => {
        const newValues = { ...state.values }
        const newUpdatedAt = { ...state.updatedAt }
        const newAiStates = { ...state.aiStates }
        const newManagedStates = { ...state.managedStates }
        const recordIdSet = new Set(recordIds)

        for (const key of Object.keys(newValues)) {
          const { recordId } = parseFieldValueKey(key as FieldValueKey)
          if (recordIdSet.has(recordId)) {
            delete newValues[key as FieldValueKey]
            delete newUpdatedAt[key as FieldValueKey]
            // Drop provenance markers too, else a marker the server has since
            // removed lingers (rehydration only re-applies non-null markers).
            delete newAiStates[key as FieldValueKey]
            delete newManagedStates[key as FieldValueKey]
          }
        }

        return {
          values: newValues,
          updatedAt: newUpdatedAt,
          aiStates: newAiStates,
          managedStates: newManagedStates,
        }
      })
    },

    invalidateByDefinition: (entityDefinitionId) => {
      set((state) => {
        const prefix = `${entityDefinitionId}:`
        const newValues = { ...state.values }
        const newUpdatedAt = { ...state.updatedAt }
        const newAiStates = { ...state.aiStates }
        const newManagedStates = { ...state.managedStates }

        for (const key of Object.keys(newValues)) {
          if (key.startsWith(prefix)) {
            delete newValues[key as FieldValueKey]
            delete newUpdatedAt[key as FieldValueKey]
            delete newAiStates[key as FieldValueKey]
            delete newManagedStates[key as FieldValueKey]
          }
        }

        return {
          values: newValues,
          updatedAt: newUpdatedAt,
          aiStates: newAiStates,
          managedStates: newManagedStates,
        }
      })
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
