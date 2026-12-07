// apps/web/src/components/resources/store/field-value-perf-budget.test.ts
//
// Performance & store-notification budget tests for `useFieldValueStore`,
// `FieldValueFetchQueue`, and `useRecordStore`.
//
// Run:
//   cd apps/web && pnpm exec vitest run src/components/resources/store/field-value-perf-budget.test.ts

import type { RecordId } from '@auxx/lib/resources/client'
import type { FieldReference, FieldValueKey } from '@auxx/types/field'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fieldValueFetchQueue } from './field-value-fetch-queue'
import { useFieldValueStore } from './field-value-store'
import { getResourceStoreState } from './resource-store'

const DEF_A = 'cmperfbudgetdefa123456'

const resourceA = {
  id: DEF_A,
  type: 'custom',
  apiSlug: 'contacts',
  entityType: 'contact',
  entityDefinitionId: DEF_A,
  organizationId: 'org_1',
  label: 'Contact',
  plural: 'Contacts',
  icon: 'user',
  color: 'blue',
  isVisible: true,
  fields: [],
  display: {
    primaryDisplayField: null,
    secondaryDisplayField: null,
    avatarField: null,
    defaultSortField: 'updatedAt',
    defaultSortDirection: 'desc',
    orgScopingStrategy: 'direct',
  },
} as any

beforeEach(() => {
  vi.useFakeTimers()
  fieldValueFetchQueue.reset()
  fieldValueFetchQueue.setDebounceMs(0)
  getResourceStoreState().reset()
  useFieldValueStore.getState().clearAll()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('field-value store notification budgets', () => {
  it('setValues notifies subscribers exactly once for 100 cells', () => {
    let notifications = 0
    const unsubscribe = useFieldValueStore.subscribe(() => {
      notifications++
    })

    const entries = Array.from({ length: 100 }, (_, i) => ({
      key: `${DEF_A}:r${i}:${DEF_A}:f1` as FieldValueKey,
      value: { value: `val-${i}` },
    }))

    useFieldValueStore.getState().setValues(entries)
    unsubscribe()

    expect(notifications).toBe(1)
  })

  it('tracks Zustand notification count when hydrating 20 records x 5 fields via FieldValueFetchQueue', async () => {
    getResourceStoreState().setResources([resourceA])
    fieldValueFetchQueue.setFetchFn(async ({ recordIds, fieldReferences }) => ({
      values: recordIds.flatMap((recordId) =>
        fieldReferences.map((fieldRef) => ({
          recordId,
          fieldRef,
          value: `v:${recordId}:${fieldRef}`,
        }))
      ),
    }))

    let notifications = 0
    const unsubscribe = useFieldValueStore.subscribe(() => {
      notifications++
    })

    const batch = Array.from({ length: 20 }, (_, r) =>
      Array.from({ length: 5 }, (_, f) => ({
        recordId: `${DEF_A}:r${r}` as RecordId,
        fieldRef: `${DEF_A}:f${f}` as FieldReference,
      }))
    ).flat()

    fieldValueFetchQueue.queueFetchBatch(batch)
    await vi.runAllTimersAsync()
    unsubscribe()

    // Verify all 100 cells hydrated.
    expect(Object.keys(useFieldValueStore.getState().values)).toHaveLength(100)
    // Batched updates: markFetching + startLoading + setValues (+ optional AI/managed batch) + finishLoading.
    expect(notifications).toBeLessThanOrEqual(5)
  })
})
