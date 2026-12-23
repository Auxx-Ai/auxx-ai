// apps/web/src/components/resources/hooks/use-field-cell-state.test.ts

import type { FieldValueKey, ResourceFieldId } from '@auxx/types/field'
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { computedFieldRegistry } from '../store/computed-field-registry'
import { useFieldValueStore } from '../store/field-value-store'
import { useFieldCellState } from './use-field-values'

const KEY = 'thread:t1:thread:subject' as FieldValueKey

beforeEach(() => useFieldValueStore.getState().clearAll())
afterEach(() => computedFieldRegistry.clear())

describe('useFieldCellState failure', () => {
  it.each([
    'thread:subject',
    'thread:total',
  ] as ResourceFieldId[])('reports %s failed, loading while retried, then recovered', (ref) => {
    computedFieldRegistry.register('thread:total' as ResourceFieldId, {
      expression: '{s}',
      sourceFields: { s: 'subject' },
      resultFieldType: 'TEXT',
    })
    const { result } = renderHook(() => useFieldCellState('thread:t1', ref))
    const store = useFieldValueStore.getState()

    act(() => store.applyFetched({ values: [], failedKeys: [KEY] }))
    expect(result.current).toMatchObject({ isFailed: true, isLoading: false })

    act(() => store.markFetching([KEY]))
    expect(result.current).toMatchObject({ isFailed: false, isLoading: true })

    act(() => store.setValues([{ key: KEY, value: { type: 'text', value: 'x' } }]))
    expect(result.current).toMatchObject({ isFailed: false, isLoading: false })
    expect(result.current.value).toBeDefined()
  })
})
