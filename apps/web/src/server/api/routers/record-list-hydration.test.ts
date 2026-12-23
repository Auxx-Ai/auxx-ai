// apps/web/src/server/api/routers/record-list-hydration.test.ts

import { ResourcePermission } from '@auxx/database/enums'
import { Area, expandLevelsToKeys, Level } from '@auxx/lib/permissions/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * `record.listFiltered`'s `hydrate` against the two endpoints it stands in for. The lib doubles
 * apply the real `CapabilitySet` they are constructed with, so a dropped `capabilities` shows up
 * as extra data.
 */

const ORG_ID = 'org_hydrate00000000000000'
const USER_ID = 'usr_hydrate00000000000000'
const OPEN_DEF = 'edfopen00000000000000000'
const SECRET_DEF = 'edfsecret000000000000000'

const { state } = vi.hoisted(() => ({
  state: {
    ids: [] as string[],
    /** Rows the member's per-row scope admits. */
    visible: new Set<string>(),
    recordsError: null as Error | null,
    valuesError: null as Error | null,
    recordReads: [] as string[][],
    valueReads: [] as Array<{ recordIds: string[]; fieldReferences: unknown[] }>,
  },
}))

type Caps = { hasDefPresence(id: string): boolean; canViewEntity(id: string): boolean }
const defOf = (id: string) => id.split(':')[0]!

vi.mock('@auxx/logger', async () => (await import('~/test/logger-mock')).mockAuxxLogger())
vi.mock('@auxx/lib/resources', () => ({
  RESOURCE_TABLE_REGISTRY: [],
  UnifiedCrudHandler: class {
    constructor(
      _org: string,
      _user: string,
      _db: unknown,
      _socket: unknown,
      readonly options: { capabilities?: Caps }
    ) {}
    async listFiltered() {
      return { ids: state.ids, total: state.ids.length, hasMore: false }
    }
    async getByIds(recordIds: string[]) {
      state.recordReads.push(recordIds)
      if (state.recordsError) throw state.recordsError
      const caps = this.options.capabilities
      return Object.fromEntries(
        recordIds
          .filter((id) => !caps || (caps.hasDefPresence(defOf(id)) && state.visible.has(id)))
          .map((id) => [id, { recordId: id }])
      )
    }
  },
}))
vi.mock('@auxx/lib/field-values', () => ({
  getDescendantIds: vi.fn(async () => []),
  FieldValueService: class {
    constructor(
      _org: string,
      _user: string,
      _db: unknown,
      _socket: unknown,
      readonly options?: { capabilities?: Caps }
    ) {}
    async batchGetValues(input: { recordIds: string[]; fieldReferences: (string | string[])[] }) {
      state.valueReads.push(input)
      if (state.valuesError) throw state.valuesError
      const caps = this.options?.capabilities
      const refs = input.fieldReferences.filter(
        (ref) => !caps || !Array.isArray(ref) || ref.every((seg) => caps.canViewEntity(defOf(seg)))
      )
      return {
        values: input.recordIds
          .filter((id) => !caps || caps.hasDefPresence(defOf(id)))
          .flatMap((recordId) => refs.map((fieldRef) => ({ recordId, fieldRef, value: null }))),
      }
    }
  },
}))
vi.mock('@auxx/lib/cache', () => ({
  getCachedResources: vi.fn(async () => []),
  getCachedResource: vi.fn(async () => undefined),
}))
vi.mock('@auxx/lib/identity', () => ({ getRecordIdentityViews: vi.fn(async () => []) }))
vi.mock('@auxx/lib/conditions', async () => {
  const { z } = await import('zod')
  return {
    conditionGroupSchema: z.any(),
    groupByConfigSchema: z.any(),
    columnAggregateOpSchema: z.any(),
  }
})
// The barrel hangs under vitest; the guards come from their own modules.
vi.mock('@auxx/lib/permissions', async () => {
  const registry = await import('@auxx/lib/permissions/capabilities/registry')
  const instanceAccess = await import('@auxx/lib/permissions/capabilities/instance-access')
  return {
    PermissionKey: registry.PermissionKey,
    isInstanceAccessKey: instanceAccess.isInstanceAccessKey,
  }
})
vi.mock('~/server/lib/field-value-host-access', () => ({ assertFieldValueHostsWritable: vi.fn() }))
vi.mock('~/server/lib/thread-tag-reroute', () => ({ rerouteThreadTagSet: vi.fn() }))
vi.mock('~/server/api/trpc', async () => {
  const { initTRPC } = await import('@trpc/server')
  const t = initTRPC.context<Record<string, unknown>>().create()
  return {
    createTRPCRouter: t.router,
    capabilityProcedure: t.procedure,
    protectedProcedure: t.procedure,
    isAuxxError: () => false,
  }
})

const { CapabilitySet } = await import('@auxx/lib/permissions/capabilities/capability-set')
const { recordRouter } = await import('./record')
const { fieldValueRouter } = await import('./fieldValue')

const restricted = () =>
  new CapabilitySet(
    new Set(expandLevelsToKeys({ [Area.records]: Level.Read })),
    { [OPEN_DEF]: ResourcePermission.view },
    'USER',
    'full',
    (id) => id,
    new Set([SECRET_DEF]),
    (id) => id
  )

const context = (capabilities: unknown) =>
  ({
    db: {},
    headers: new Headers(),
    capabilities,
    session: { organizationId: ORG_ID, userId: USER_ID, user: { id: USER_ID } },
  }) as never

const REFS = [`${OPEN_DEF}:title`, [`${OPEN_DEF}:owner`, `${SECRET_DEF}:name`]]
const list = (
  hydrate?: { fieldReferences: unknown[] },
  entityDefinitionId = OPEN_DEF,
  limit = 100
) =>
  recordRouter
    .createCaller(context(restricted()))
    .listFiltered({ entityDefinitionId, limit, ...(hydrate && { hydrate }) } as never)

beforeEach(() => {
  state.ids = ['r1', 'r2']
  state.visible = new Set([`${OPEN_DEF}:r1`])
  state.recordsError = null
  state.valuesError = null
  state.recordReads = []
  state.valueReads = []
})

describe('record.listFiltered hydrate', () => {
  it('gives a restricted member exactly what the separate endpoints give', async () => {
    const hydrated = await list({ fieldReferences: REFS })

    const recordIds = [`${OPEN_DEF}:r1`, `${OPEN_DEF}:r2`]
    const records = await recordRouter
      .createCaller(context(restricted()))
      .getByIds({ items: recordIds } as never)
    const { values } = await fieldValueRouter
      .createCaller(context(restricted()))
      .batchGet({ recordIds, fieldReferences: REFS } as never)

    expect(hydrated.records).toEqual(records)
    expect(hydrated.fieldValues).toEqual(values)
    expect(Object.keys(records)).toEqual([`${OPEN_DEF}:r1`])
    expect(JSON.stringify(hydrated)).not.toContain(SECRET_DEF)
  })

  it('returns nothing for a definition the member cannot reach', async () => {
    const hydrated = await list({ fieldReferences: [`${SECRET_DEF}:name`] }, SECRET_DEF)
    expect(hydrated.records).toEqual({})
    expect(hydrated.fieldValues).toEqual([])
  })

  it.each(['recordsError', 'valuesError'] as const)('falls back to the list on %s', async (key) => {
    state[key] = new Error('boom')
    expect(await list({ fieldReferences: REFS })).toEqual({
      ids: ['r1', 'r2'],
      total: 2,
      hasMore: false,
    })
  })

  it('leaves the response and the reads alone without hydrate', async () => {
    expect(await list()).toEqual({ ids: ['r1', 'r2'], total: 2, hasMore: false })
    expect(state.recordReads).toEqual([])
    expect(state.valueReads).toEqual([])
  })

  it('skips an empty page and a page over 100 ids', async () => {
    state.ids = []
    expect(await list({ fieldReferences: REFS })).not.toHaveProperty('records')
    state.ids = Array.from({ length: 101 }, (_, i) => `r${i}`)
    const wide = await list({ fieldReferences: REFS }, OPEN_DEF, 500)
    expect(wide.ids).toHaveLength(101)
    expect(wide).not.toHaveProperty('fieldValues')
    expect(state.valueReads).toEqual([])
  })
})
