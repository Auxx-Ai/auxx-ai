// apps/web/src/components/resources/store/field-value-fetch-queue.test.ts
// Hardening-plan Parts 0/4/7/8: O(1) Map dedupe, both-halves re-keying,
// org-reset generation guard, no timer polling, linear batch growth.

import type { RecordId } from '@auxx/lib/resources/client'
import type { FieldReference, FieldValueKey } from '@auxx/types/field'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fieldValueFetchQueue } from './field-value-fetch-queue'
import { useFieldValueStore } from './field-value-store'
import { getResourceStoreState } from './resource-store'

const WORK_ORDER_DEF = 'cmworkorderdef12345678'

const workOrderResource = {
  id: WORK_ORDER_DEF,
  type: 'custom',
  apiSlug: 'work_orders',
  entityType: 'work_order',
  entityDefinitionId: WORK_ORDER_DEF,
  organizationId: 'org_1',
  label: 'Work Order',
  plural: 'Work Orders',
  icon: 'wrench',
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

type FetchCall = { recordIds: RecordId[]; fieldReferences: FieldReference[] }

function makeFetchFn(calls: FetchCall[]) {
  return vi.fn(async (params: FetchCall) => {
    calls.push(params)
    return {
      values: params.recordIds.flatMap((recordId) =>
        params.fieldReferences.map((fieldRef) => ({
          recordId,
          fieldRef,
          value: `v:${recordId}`,
        }))
      ),
    }
  })
}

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

describe('enqueue dedupe', () => {
  it('produces exactly one entry per FieldValueKey (alias + canonical collapse)', async () => {
    getResourceStoreState().setResources([workOrderResource])
    const calls: FetchCall[] = []
    fieldValueFetchQueue.setFetchFn(makeFetchFn(calls))

    // Same cell requested via alias record, canonical record, alias fieldRef —
    // all must map to ONE canonical key and ONE request combination.
    fieldValueFetchQueue.queueFetchBatch([
      { recordId: 'work_order:r1', fieldRef: 'work_order:f1' as FieldReference },
      { recordId: `${WORK_ORDER_DEF}:r1`, fieldRef: `${WORK_ORDER_DEF}:f1` as FieldReference },
      { recordId: 'work_orders:r1', fieldRef: `${WORK_ORDER_DEF}:f1` as FieldReference },
    ])

    await vi.runAllTimersAsync()

    expect(calls).toHaveLength(1)
    expect(calls[0]!.recordIds).toEqual([`${WORK_ORDER_DEF}:r1`])
    expect(calls[0]!.fieldReferences).toEqual([`${WORK_ORDER_DEF}:f1`])
    expect(useFieldValueStore.getState().values[`${WORK_ORDER_DEF}:r1:${WORK_ORDER_DEF}:f1`]).toBe(
      `v:${WORK_ORDER_DEF}:r1`
    )
  })
})

describe('pre-hydration re-keying', () => {
  it('rekeys BOTH RecordId and fieldRef halves when the mapping arrives', async () => {
    const calls: FetchCall[] = []
    fieldValueFetchQueue.setFetchFn(makeFetchFn(calls))

    // No mapping yet — entry queues under the alias key and must NOT flush.
    fieldValueFetchQueue.queueFetch('work_order:r1', 'work_order:f1' as FieldReference)
    await vi.runAllTimersAsync()
    expect(calls).toHaveLength(0)
    // Alias fetching marker present pre-hydration (skeleton stays up)
    expect(useFieldValueStore.getState().isKeyFetching('work_order:r1:work_order:f1')).toBe(true)

    // Mapping arrives → prefix-map subscription schedules the flush.
    getResourceStoreState().setResources([workOrderResource])
    await vi.runAllTimersAsync()

    expect(calls).toHaveLength(1)
    expect(calls[0]!.recordIds).toEqual([`${WORK_ORDER_DEF}:r1`])
    expect(calls[0]!.fieldReferences).toEqual([`${WORK_ORDER_DEF}:f1`])
    // Stale alias marker swapped for the canonical one, value landed canonical
    const state = useFieldValueStore.getState()
    expect(state.isKeyFetching('work_order:r1:work_order:f1')).toBe(false)
    expect(state.values[`${WORK_ORDER_DEF}:r1:${WORK_ORDER_DEF}:f1`]).toBe(`v:${WORK_ORDER_DEF}:r1`)
  })

  it('leaves no recurring timer when resources never hydrate (no polling)', async () => {
    const calls: FetchCall[] = []
    fieldValueFetchQueue.setFetchFn(makeFetchFn(calls))
    fieldValueFetchQueue.queueFetch('work_order:r1', 'work_order:f1' as FieldReference)

    await vi.runAllTimersAsync()
    expect(calls).toHaveLength(0)
    // runAllTimersAsync would loop forever on a self-rescheduling timer; the
    // stronger assertion is that no timer remains at all:
    expect(vi.getTimerCount()).toBe(0)
  })

  it('flushes statically-canonical ids immediately even with no seed', async () => {
    const calls: FetchCall[] = []
    fieldValueFetchQueue.setFetchFn(makeFetchFn(calls))
    fieldValueFetchQueue.queueFetch('thread:t1', 'thread:subject' as FieldReference)

    await vi.runAllTimersAsync()
    expect(calls).toHaveLength(1)
    expect(calls[0]!.recordIds).toEqual(['thread:t1'])
  })
})

describe('org reset / generation guard', () => {
  it('reset cancels pending work', async () => {
    const calls: FetchCall[] = []
    fieldValueFetchQueue.setFetchFn(makeFetchFn(calls))
    fieldValueFetchQueue.queueFetch('thread:t1', 'thread:subject' as FieldReference)

    fieldValueFetchQueue.reset()
    await vi.runAllTimersAsync()
    expect(calls).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('discards an old-generation response after reset (no writes into new stores)', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    fieldValueFetchQueue.setFetchFn(async (params) => {
      await gate
      return {
        values: params.recordIds.map((recordId) => ({
          recordId,
          fieldRef: params.fieldReferences[0]!,
          value: 'stale-org-value',
        })),
      }
    })

    fieldValueFetchQueue.queueFetch('thread:t1', 'thread:subject' as FieldReference)
    await vi.advanceTimersByTimeAsync(1) // start the flush; fetch is in flight

    // Org switch mid-flight
    fieldValueFetchQueue.reset()
    useFieldValueStore.getState().clearAll()

    release()
    await vi.runAllTimersAsync()
    await Promise.resolve()

    const state = useFieldValueStore.getState()
    expect(Object.keys(state.values)).toHaveLength(0)
    expect(Object.keys(state.fetchingKeys)).toHaveLength(0)
    expect(Object.keys(state.loadingBatches)).toHaveLength(0)
  })
})

describe('batch scaling (Part 0 benchmark, operation-shape assertions)', () => {
  it('10k combinations enqueue via Map dedupe and produce one canonical request set', async () => {
    getResourceStoreState().setResources([workOrderResource])
    const calls: FetchCall[] = []
    fieldValueFetchQueue.setFetchFn(makeFetchFn(calls))

    const RECORDS = 1000
    const FIELDS = 10
    const requests: Array<{ recordId: RecordId; fieldRef: FieldReference }> = []
    for (let r = 0; r < RECORDS; r++) {
      for (let f = 0; f < FIELDS; f++) {
        requests.push({
          recordId: `work_order:r${r}`,
          fieldRef: `${WORK_ORDER_DEF}:f${f}` as FieldReference,
        })
      }
    }

    const start = performance.now()
    const queued = fieldValueFetchQueue.queueFetchBatch(requests)
    const enqueueMs = performance.now() - start
    // eslint-disable-next-line no-console
    console.log(`[benchmark] enqueue ${RECORDS * FIELDS} combinations: ${enqueueMs.toFixed(1)}ms`)

    expect(queued).toHaveLength(RECORDS * FIELDS)
    // Every key canonical, no alias slots
    expect(queued.every((k) => k.startsWith(`${WORK_ORDER_DEF}:`))).toBe(true)

    await vi.runAllTimersAsync()
    // 1000 records / BATCH_SIZE(100) = 10 chunks, all sharing the field set
    expect(calls).toHaveLength(10)
    expect(calls[0]!.fieldReferences).toHaveLength(FIELDS)
    const requestedRecords = new Set(calls.flatMap((c) => c.recordIds))
    expect(requestedRecords.size).toBe(RECORDS)
  })

  it('duplicate-heavy alias/canonical mix collapses to unique combinations', () => {
    getResourceStoreState().setResources([workOrderResource])
    fieldValueFetchQueue.setFetchFn(makeFetchFn([]))

    const requests: Array<{ recordId: RecordId; fieldRef: FieldReference }> = []
    for (let r = 0; r < 200; r++) {
      for (const prefix of ['work_order', 'work_orders', WORK_ORDER_DEF]) {
        requests.push({
          recordId: `${prefix}:r${r}`,
          fieldRef: 'work_order:f1' as FieldReference,
        })
      }
    }
    const queued = fieldValueFetchQueue.queueFetchBatch(requests)
    expect(queued).toHaveLength(200) // 600 inputs → 200 unique canonical keys
  })
})

describe('refetch (realtime catch-up)', () => {
  it('refreshes a key the store already holds — which queueFetch deliberately will not', async () => {
    getResourceStoreState().setResources([workOrderResource])
    const calls: FetchCall[] = []
    fieldValueFetchQueue.setFetchFn(makeFetchFn(calls))
    const key = `${WORK_ORDER_DEF}:r1:${WORK_ORDER_DEF}:f1` as FieldValueKey
    useFieldValueStore.getState().setValues([{ key, value: 'stale' }])

    // The normal path is a no-op for a cached key…
    fieldValueFetchQueue.queueFetch(
      `${WORK_ORDER_DEF}:r1`,
      `${WORK_ORDER_DEF}:f1` as FieldReference
    )
    await vi.runAllTimersAsync()
    expect(calls).toHaveLength(0)

    // …the catch-up path is not.
    await fieldValueFetchQueue.refetch([
      { recordId: `${WORK_ORDER_DEF}:r1`, fieldRef: `${WORK_ORDER_DEF}:f1` as FieldReference },
    ])
    await vi.runAllTimersAsync()

    expect(calls).toHaveLength(1)
    expect(useFieldValueStore.getState().values[key]).toBe(`v:${WORK_ORDER_DEF}:r1`)
  })

  it('never blanks a cell: no fetching/loading markers while the refresh is in flight', async () => {
    getResourceStoreState().setResources([workOrderResource])
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    fieldValueFetchQueue.setFetchFn(async (params) => {
      await gate
      return {
        values: params.recordIds.map((recordId) => ({
          recordId,
          fieldRef: params.fieldReferences[0]!,
          value: 'fresh',
        })),
      }
    })
    const key = `${WORK_ORDER_DEF}:r1:${WORK_ORDER_DEF}:f1` as FieldValueKey
    useFieldValueStore.getState().setValues([{ key, value: 'stale' }])

    const pending = fieldValueFetchQueue.refetch([
      { recordId: `${WORK_ORDER_DEF}:r1`, fieldRef: `${WORK_ORDER_DEF}:f1` as FieldReference },
    ])
    await vi.advanceTimersByTimeAsync(1)

    // In flight: the old value is still rendered, no skeleton.
    const inFlight = useFieldValueStore.getState()
    expect(inFlight.values[key]).toBe('stale')
    expect(inFlight.isKeyFetching(key)).toBe(false)
    expect(inFlight.isKeyLoading(key)).toBe(false)

    release()
    await pending
    expect(useFieldValueStore.getState().values[key]).toBe('fresh')
    expect(Object.keys(useFieldValueStore.getState().loadingBatches)).toHaveLength(0)
  })

  it('clears a cell the server no longer has a value for (the missed clear)', async () => {
    getResourceStoreState().setResources([workOrderResource])
    fieldValueFetchQueue.setFetchFn(async () => ({ values: [] }))
    const key = `${WORK_ORDER_DEF}:r1:${WORK_ORDER_DEF}:f1` as FieldValueKey
    useFieldValueStore.getState().setValues([{ key, value: 'stale' }])

    await fieldValueFetchQueue.refetch([
      { recordId: `${WORK_ORDER_DEF}:r1`, fieldRef: `${WORK_ORDER_DEF}:f1` as FieldReference },
    ])

    expect(useFieldValueStore.getState().values[key]).toBeNull()
  })

  it('keeps a cell whose chunk failed — a failed request is not a missed clear', async () => {
    getResourceStoreState().setResources([workOrderResource])
    fieldValueFetchQueue.setFetchFn(async () => {
      throw new Error('503')
    })
    const key = `${WORK_ORDER_DEF}:r1:${WORK_ORDER_DEF}:f1` as FieldValueKey
    useFieldValueStore.getState().setValues([{ key, value: 'kept' }])

    await fieldValueFetchQueue.refetch([
      { recordId: `${WORK_ORDER_DEF}:r1`, fieldRef: `${WORK_ORDER_DEF}:f1` as FieldReference },
    ])

    expect(useFieldValueStore.getState().values[key]).toBe('kept')
  })

  it('clears only the chunks that answered when another chunk failed', async () => {
    getResourceStoreState().setResources([workOrderResource])
    let call = 0
    fieldValueFetchQueue.setFetchFn(async () => {
      call++
      if (call === 1) throw new Error('503')
      return { values: [] }
    })
    // 101 records → two chunks of the 100-record batch size.
    const keyOf = (i: number) => `${WORK_ORDER_DEF}:r${i}:${WORK_ORDER_DEF}:f1` as FieldValueKey
    const ids = Array.from({ length: 101 }, (_, i) => i)
    useFieldValueStore.getState().setValues(ids.map((i) => ({ key: keyOf(i), value: 'stale' })))

    await fieldValueFetchQueue.refetch(
      ids.map((i) => ({
        recordId: `${WORK_ORDER_DEF}:r${i}`,
        fieldRef: `${WORK_ORDER_DEF}:f1` as FieldReference,
      }))
    )

    const values = useFieldValueStore.getState().values
    expect(values[keyOf(0)]).toBe('stale')
    expect(values[keyOf(99)]).toBe('stale')
    expect(values[keyOf(100)]).toBeNull()
  })

  it('skips ids whose prefix is not resolvable yet', async () => {
    const calls: FetchCall[] = []
    fieldValueFetchQueue.setFetchFn(makeFetchFn(calls))

    await fieldValueFetchQueue.refetch([
      { recordId: 'work_order:r1', fieldRef: 'work_order:f1' as FieldReference },
    ])

    expect(calls).toHaveLength(0)
  })
})

describe('store writes per page', () => {
  const REF = `${WORK_ORDER_DEF}:f1` as FieldReference
  const recordIdOf = (i: number) => `${WORK_ORDER_DEF}:r${i}` as RecordId
  const keyOf = (i: number) => `${recordIdOf(i)}:${REF}` as FieldValueKey

  beforeEach(() => {
    getResourceStoreState().setResources([workOrderResource])
  })

  it('merges values, AI markers and managed markers in one notification', async () => {
    const sync = { connectorId: 'c1', state: 'synced', willOverwrite: true } as any
    let respond!: (result: any) => void
    fieldValueFetchQueue.setFetchFn(() => new Promise((resolve) => (respond = resolve)))
    fieldValueFetchQueue.queueFetchBatch(
      Array.from({ length: 50 }, (_, i) => ({ recordId: recordIdOf(i), fieldRef: REF }))
    )
    await vi.runAllTimersAsync()

    const listener = vi.fn()
    const unsubscribe = useFieldValueStore.subscribe(listener)
    respond({
      values: Array.from({ length: 50 }, (_, i) => ({
        recordId: recordIdOf(i),
        fieldRef: REF,
        value: `v${i}`,
        aiStatus: 'result',
        sync,
      })),
    })
    await vi.runAllTimersAsync()
    unsubscribe()

    expect(listener).toHaveBeenCalledTimes(1)
    const state = useFieldValueStore.getState()
    expect(Object.keys(state.aiStates)).toHaveLength(50)
    expect(state.managedStates[keyOf(49)]).toBe(sync)
    expect(state.fetchingKeys).toEqual({})
    expect(state.loadingBatches).toEqual({})
  })

  it('marks a burst of queueFetch calls in one notification, before any timer', async () => {
    fieldValueFetchQueue.setFetchFn(makeFetchFn([]))
    const listener = vi.fn()
    const unsubscribe = useFieldValueStore.subscribe(listener)
    for (let i = 0; i < 100; i++) {
      expect(fieldValueFetchQueue.queueFetch(recordIdOf(i), REF)).toBe(true)
      expect(fieldValueFetchQueue.queueFetch(recordIdOf(i), REF)).toBe(false)
    }
    await Promise.resolve()
    unsubscribe()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(Object.keys(useFieldValueStore.getState().fetchingKeys)).toHaveLength(100)
  })

  it('leaves no marker behind for a value that landed first or a reset', async () => {
    fieldValueFetchQueue.setFetchFn(makeFetchFn([]))
    fieldValueFetchQueue.queueFetch(recordIdOf(1), REF)
    useFieldValueStore.getState().setValues([{ key: keyOf(1), value: 'x' }])
    await Promise.resolve()
    expect(useFieldValueStore.getState().fetchingKeys).toEqual({})

    fieldValueFetchQueue.queueFetch(recordIdOf(2), REF)
    fieldValueFetchQueue.reset()
    await vi.runAllTimersAsync()
    expect(useFieldValueStore.getState().fetchingKeys).toEqual({})
  })
})

describe('applyFetched marker semantics', () => {
  const key = 'thread:t1:thread:subject' as FieldValueKey
  const info = { connectorId: 'c1', state: 'synced', willOverwrite: true } as any

  it('keeps identities when nothing changed and clears on an authoritative null', () => {
    const { applyFetched } = useFieldValueStore.getState()
    applyFetched({ values: [], managedStates: new Map([[key, info]]) })
    const before = useFieldValueStore.getState()
    applyFetched({ values: [], managedStates: new Map([[key, { ...info }]]) })
    expect(useFieldValueStore.getState()).toBe(before)
    expect(before.managedStates[key]).toBe(info)

    applyFetched({ values: [], managedStates: new Map([[key, null]]) })
    expect(key in useFieldValueStore.getState().managedStates).toBe(false)
  })

  it('leaves pending values and pending AI markers alone', () => {
    const store = useFieldValueStore.getState()
    store.setValueOptimistic(key, 'mine')
    store.setAiStateOptimistic(key, 'generating' as any)
    store.applyFetched({
      values: [{ key, value: 'server' }],
      aiStates: [{ key, state: { status: 'result' as any } }],
    })
    const state = useFieldValueStore.getState()
    expect(state.values[key]).toBe('mine')
    expect(state.aiStates[key]?.status).toBe('generating')
    expect(key in state.pendingAiStates).toBe(true)
  })
})

describe('failed fetches', () => {
  const REF = 'thread:subject' as FieldReference
  const key = 'thread:t1:thread:subject' as FieldValueKey

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('retries twice with the marker kept, then marks the key failed and not null', async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error('network')
    })
    fieldValueFetchQueue.setFetchFn(fetchFn)
    fieldValueFetchQueue.queueFetch('thread:t1', REF)
    await vi.advanceTimersByTimeAsync(1)

    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(useFieldValueStore.getState().isKeyFetching(key)).toBe(true)

    await vi.runAllTimersAsync()
    const state = useFieldValueStore.getState()
    expect(fetchFn).toHaveBeenCalledTimes(3)
    expect(key in state.values).toBe(false)
    expect(state.failedKeys).toEqual({ [key]: true })
    expect(state.isKeyFetching(key)).toBe(false)
    expect(state.loadingBatches).toEqual({})
  })

  it('recovers when the failed key is queued again', async () => {
    fieldValueFetchQueue.setFetchFn(async () => {
      throw new Error('network')
    })
    fieldValueFetchQueue.queueFetch('thread:t1', REF)
    await vi.runAllTimersAsync()

    fieldValueFetchQueue.setFetchFn(makeFetchFn([]))
    expect(fieldValueFetchQueue.queueFetch('thread:t1', REF)).toBe(true)
    await vi.runAllTimersAsync()
    const state = useFieldValueStore.getState()
    expect(state.values[key]).toBe('v:thread:t1')
    expect(state.failedKeys).toEqual({})
  })

  it.each([
    [403, 1],
    [429, 3],
    [500, 3],
  ])('answers HTTP %i with %i attempt(s)', async (httpStatus, attempts) => {
    const fetchFn = vi.fn(async () => {
      throw Object.assign(new Error('x'), { data: { httpStatus } })
    })
    fieldValueFetchQueue.setFetchFn(fetchFn)
    fieldValueFetchQueue.queueFetch('thread:t1', REF)
    await vi.runAllTimersAsync()
    expect(fetchFn).toHaveBeenCalledTimes(attempts)
    expect(key in useFieldValueStore.getState().failedKeys).toBe(true)
  })

  it('stops retrying after a reset', async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error('network')
    })
    fieldValueFetchQueue.setFetchFn(fetchFn)
    fieldValueFetchQueue.queueFetch('thread:t1', REF)
    await vi.advanceTimersByTimeAsync(1)
    fieldValueFetchQueue.reset()
    useFieldValueStore.getState().clearAll()
    await vi.runAllTimersAsync()
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(useFieldValueStore.getState().failedKeys).toEqual({})
  })

  it('drops the failed mark on invalidation', () => {
    useFieldValueStore.getState().applyFetched({ values: [], failedKeys: [key] })
    useFieldValueStore.getState().invalidateResource('thread:t1')
    expect(useFieldValueStore.getState().failedKeys).toEqual({})
  })

  it('splits refs at 50 and fails only the ref chunk that failed', async () => {
    const calls: FetchCall[] = []
    fieldValueFetchQueue.setFetchFn(async (params) => {
      calls.push(params)
      if (params.fieldReferences.includes('thread:f0' as FieldReference)) {
        throw Object.assign(new Error('bad'), { data: { httpStatus: 400 } })
      }
      return { values: [] }
    })
    fieldValueFetchQueue.queueFetchBatch(
      Array.from({ length: 60 }, (_, i) => ({
        recordId: 'thread:t1' as RecordId,
        fieldRef: `thread:f${i}` as FieldReference,
      }))
    )
    await vi.runAllTimersAsync()

    expect(calls.map((call) => call.fieldReferences.length)).toEqual([50, 10])
    const state = useFieldValueStore.getState()
    expect(Object.keys(state.failedKeys)).toHaveLength(50)
    expect(Object.keys(state.values)).toHaveLength(10)
    expect(state.values['thread:t1:thread:f59' as FieldValueKey]).toBeNull()
  })
})
