// packages/lib/src/field-values/__tests__/batch-get-values-fast-path.test.ts

/**
 * Regression tests for:
 * 1. `batchGetValues` partitioning direct refs vs relationship path refs so
 *    direct columns never fall off the batched fast path (and keep aiStatus,
 *    aiMetadata, managedByConnectorId, sync metadata) when a path column is
 *    also requested, while resolving path refs in parallel.
 * 2. `batchGetAllDirectFieldValues` running independent fetch buckets in
 *    parallel via `Promise.all`.
 * 3. `batchGetAllDirectFieldValues` folding linked NAME fields' part ids into
 *    the single `FieldValue` query and composing in memory (zero extra SELECTs).
 */

import { schema } from '@auxx/database'
import { toFieldPath, toResourceFieldId } from '@auxx/types/field'
import { toRecordId } from '@auxx/types/resource'

const { findCachedResource, getCachedUserInstanceGrants, listItemBindingsForInstances } =
  vi.hoisted(() => ({
    findCachedResource: vi.fn(),
    getCachedUserInstanceGrants: vi.fn(),
    listItemBindingsForInstances: vi.fn(),
  }))

vi.mock('../../cache/org-cache-helpers', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  findCachedResource,
}))
vi.mock('../../cache/user-cache-helpers', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getCachedUserInstanceGrants,
}))
vi.mock('../../data-connectors/item-bindings', () => ({ listItemBindingsForInstances }))

import type { InstanceConnectorBinding } from '../../data-connectors/sync-state'
import type { FieldValueContext } from '../field-value-helpers'
import { batchGetValues } from '../field-value-queries'

const ORG = 'org_1'
const CONTACT_DEF = 'def_contact'
const COMPANY_DEF = 'def_company'
const C1_ID = 'con_1'
const COMP1_ID = 'cmp_1'
const C1 = toRecordId(CONTACT_DEF, C1_ID)
const COMP1 = toRecordId(COMPANY_DEF, COMP1_ID)

const EMAIL = 'fld_email'
const PHONE = 'fld_phone'
const TITLE = 'fld_title'
const COMPANY_REL = 'fld_company'
const FULL_NAME = 'fld_fullName'
const UNLINKED_NAME = 'fld_unlinkedName'
const FIRST_NAME = 'fld_firstName'
const LAST_NAME = 'fld_lastName'
const CREATED_AT = 'fld_createdAt'
const COMPANY_NAME = 'fld_companyName'
const COMPANY_DOMAIN = 'fld_companyDomain'

const SHOPIFY = 'dc_shopify'

const CONTACT_RESOURCE = {
  id: CONTACT_DEF,
  fields: [
    { id: EMAIL, key: 'email', fieldType: 'TEXT', options: {} },
    { id: PHONE, key: 'phone', fieldType: 'TEXT', options: {} },
    { id: TITLE, key: 'title', fieldType: 'TEXT', options: {} },
    { id: COMPANY_REL, key: 'company', fieldType: 'RELATIONSHIP', options: {} },
    {
      id: FULL_NAME,
      key: 'full_name',
      fieldType: 'NAME',
      options: { name: { firstNameFieldId: FIRST_NAME, lastNameFieldId: LAST_NAME } },
    },
    { id: UNLINKED_NAME, key: 'unlinked_name', fieldType: 'NAME', options: {} },
    { id: FIRST_NAME, key: 'first_name', fieldType: 'TEXT', options: {} },
    { id: LAST_NAME, key: 'last_name', fieldType: 'TEXT', options: {} },
    {
      id: CREATED_AT,
      key: 'created_at',
      fieldType: 'DATETIME',
      dbColumn: 'createdAt',
      options: {},
    },
  ],
}

const COMPANY_RESOURCE = {
  id: COMPANY_DEF,
  fields: [
    { id: COMPANY_NAME, key: 'name', fieldType: 'TEXT', options: {} },
    { id: COMPANY_DOMAIN, key: 'domain', fieldType: 'TEXT', options: {} },
  ],
}

function textRow(
  entityId: string,
  fieldId: string,
  value: string,
  extra: Record<string, unknown> = {}
) {
  return {
    id: `fv_${entityId}_${fieldId}`,
    entityId,
    fieldId,
    sortKey: 'a0',
    valueText: value,
    valueJson: null,
    aiStatus: null,
    managedByConnectorId: null,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    ...extra,
  }
}

function relRow(entityId: string, fieldId: string, targetDefId: string, targetId: string) {
  return {
    id: `fv_${entityId}_${fieldId}_${targetId}`,
    entityId,
    fieldId,
    sortKey: 'a0',
    valueText: null,
    valueJson: null,
    relatedEntityDefinitionId: targetDefId,
    relatedEntityId: targetId,
    aiStatus: null,
    managedByConnectorId: null,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  }
}

/**
 * Fake DB that dispatches queries by their `select(cols)` shape so concurrent
 * `Promise.all` queries resolve deterministically regardless of scheduling order.
 */
function fakeDb(
  dispatch: (cols: Record<string, unknown> | undefined, callIndex: number) => Promise<unknown[]>
) {
  let issued = 0

  const db = {
    select: (cols?: Record<string, unknown>) => {
      const chain: Record<string, unknown> = {}
      chain.from = () => chain
      chain.innerJoin = () => chain
      chain.where = () => {
        const run = () => {
          const idx = issued++
          return dispatch(cols, idx)
        }
        return {
          orderBy: () => run(),
          // biome-ignore lint/suspicious/noThenProperty: Drizzle query builder is thenable
          then: (resolve: (v: unknown[]) => unknown, reject?: (e: unknown) => unknown) =>
            run().then(resolve, reject),
        }
      }
      return chain
    },
  }

  return {
    db: db as unknown as FieldValueContext['db'],
    queriesIssued: () => issued,
  }
}

function context(db: FieldValueContext['db']): FieldValueContext {
  return {
    db,
    organizationId: ORG,
    fieldCache: new Map(),
    batchRelationshipValidationCache: new Map(),
    validator: {} as FieldValueContext['validator'],
    bypassFieldGuards: new Set(),
  }
}

beforeEach(() => {
  findCachedResource.mockReset().mockImplementation(async (_org: string, key: string) => {
    if (key === CONTACT_DEF) return CONTACT_RESOURCE
    if (key === COMPANY_DEF) return COMPANY_RESOURCE
    return null
  })
  getCachedUserInstanceGrants.mockReset().mockResolvedValue({ userId: 'user_1' })
  listItemBindingsForInstances.mockReset().mockResolvedValue(new Map())
})

describe('batchGetValues — direct + path partitioning', () => {
  it('keeps direct fields on the single batched fast path and preserves metadata alongside a path ref', async () => {
    const binding: InstanceConnectorBinding = {
      connectorId: SHOPIFY,
      managedFields: [`${CONTACT_DEF}:${EMAIL}`],
      pinnedFields: [],
      bindings: [{ targetFieldRef: `${CONTACT_DEF}:${EMAIL}`, mergeStrategy: 'overwrite' }],
    }
    listItemBindingsForInstances.mockResolvedValue(new Map([[C1_ID, [binding]]]))

    const { db, queriesIssued } = fakeDb(async (cols) => {
      if (cols && 'relatedEntityId' in cols && !('valueText' in cols)) {
        return [relRow(C1_ID, COMPANY_REL, COMPANY_DEF, COMP1_ID)]
      }
      return [
        textRow(C1_ID, EMAIL, 'ada@acme.com', {
          aiStatus: 'result',
          valueJson: { meta: { ai: { promptVersion: 'v1' } } },
          managedByConnectorId: SHOPIFY,
        }),
        textRow(C1_ID, PHONE, '+15551234567'),
        textRow(C1_ID, TITLE, 'CTO'),
        textRow(COMP1_ID, COMPANY_NAME, 'Acme Corp'),
      ]
    })

    const emailRef = toResourceFieldId(CONTACT_DEF, EMAIL)
    const phoneRef = toResourceFieldId(CONTACT_DEF, PHONE)
    const titleRef = toResourceFieldId(CONTACT_DEF, TITLE)
    const companyNamePath = toFieldPath([
      toResourceFieldId(CONTACT_DEF, COMPANY_REL),
      toResourceFieldId(COMPANY_DEF, COMPANY_NAME),
    ])

    const { values } = await batchGetValues(context(db), {
      recordIds: [C1],
      fieldReferences: [emailRef, phoneRef, titleRef, companyNamePath],
    })

    // 1 batched query for all 3 direct fields + 2 queries for the 2-hop path = 3 total
    // (previously: 3 sequential direct queries + 2 path queries = 5 total).
    expect(queriesIssued()).toBe(3)

    const emailCell = values.find((v) => v.fieldRef === emailRef)
    expect(emailCell?.value).toMatchObject({ type: 'text', value: 'ada@acme.com' })
    expect(emailCell?.aiStatus).toBe('result')
    expect(emailCell?.managedByConnectorId).toBe(SHOPIFY)
    expect(emailCell?.sync).toEqual({
      connectorId: SHOPIFY,
      state: 'synced',
      willOverwrite: true,
    })

    expect(values.find((v) => v.fieldRef === phoneRef)?.value).toMatchObject({
      type: 'text',
      value: '+15551234567',
    })
    expect(values.find((v) => v.fieldRef === titleRef)?.value).toMatchObject({
      type: 'text',
      value: 'CTO',
    })

    const pathCell = values.find((v) => Array.isArray(v.fieldRef))
    expect(pathCell?.recordId).toBe(C1)
    expect(pathCell?.fieldRef).toEqual(companyNamePath)
    expect(pathCell?.value).toMatchObject({ type: 'text', value: 'Acme Corp' })
  })

  it('resolves multiple relationship path refs concurrently', async () => {
    let activeHops = 0
    let maxConcurrentHops = 0
    const releaseHops: Array<() => void> = []

    const delayedHop = () =>
      new Promise<unknown[]>((resolve) => {
        activeHops++
        maxConcurrentHops = Math.max(maxConcurrentHops, activeHops)
        releaseHops.push(() => {
          activeHops--
          resolve([relRow(C1_ID, COMPANY_REL, COMPANY_DEF, COMP1_ID)])
        })
        if (releaseHops.length === 2) {
          for (const release of releaseHops) release()
        }
      })

    let terminalCalls = 0
    const { db } = fakeDb((cols) => {
      if (cols && 'relatedEntityId' in cols && !('valueText' in cols)) {
        return delayedHop()
      }
      terminalCalls++
      return Promise.resolve([
        terminalCalls === 1
          ? textRow(COMP1_ID, COMPANY_NAME, 'Acme Corp')
          : textRow(COMP1_ID, COMPANY_DOMAIN, 'acme.com'),
      ])
    })

    const path1 = toFieldPath([
      toResourceFieldId(CONTACT_DEF, COMPANY_REL),
      toResourceFieldId(COMPANY_DEF, COMPANY_NAME),
    ])
    const path2 = toFieldPath([
      toResourceFieldId(CONTACT_DEF, COMPANY_REL),
      toResourceFieldId(COMPANY_DEF, COMPANY_DOMAIN),
    ])

    const { values } = await batchGetValues(context(db), {
      recordIds: [C1],
      fieldReferences: [path1, path2],
    })

    // Both path hops were in flight at the same time (Promise.all, not sequential for-loop).
    expect(maxConcurrentHops).toBe(2)
    expect(values).toHaveLength(2)
    expect(COMP1).toBeTruthy()
  })
})

describe('batchGetAllDirectFieldValues — parallel buckets', () => {
  it('runs FieldValue and EntityInstance fetch buckets concurrently', async () => {
    // Vitest's global setup mocks `schema.EntityInstance` as `{}` so `dbColumn in schema.EntityInstance`
    // would be false unless we expose the `createdAt` column on the mock table for this test.
    const eiTable = schema.EntityInstance as unknown as Record<string, unknown>
    eiTable.createdAt = { name: 'created_at' }
    eiTable.id = { name: 'id' }
    eiTable.organizationId = { name: 'organization_id' }

    try {
      let activeQueries = 0
      let maxConcurrentQueries = 0
      const releaseQueue: Array<() => void> = []

      const { db } = fakeDb((cols) => {
        const isFieldValueQuery = Boolean(cols && 'aiStatus' in cols)
        return new Promise((resolve) => {
          activeQueries++
          maxConcurrentQueries = Math.max(maxConcurrentQueries, activeQueries)
          releaseQueue.push(() => {
            activeQueries--
            resolve(
              isFieldValueQuery
                ? [textRow(C1_ID, EMAIL, 'ada@acme.com')]
                : [{ id: C1_ID, created_at: new Date('2026-09-01T00:00:00.000Z') }]
            )
          })
          if (releaseQueue.length === 2) {
            for (const release of releaseQueue) release()
          }
        })
      })

      const emailRef = toResourceFieldId(CONTACT_DEF, EMAIL)
      const createdAtRef = toResourceFieldId(CONTACT_DEF, CREATED_AT)

      const { values } = await batchGetValues(context(db), {
        recordIds: [C1],
        fieldReferences: [emailRef, createdAtRef],
      })

      // Both the FieldValue bucket and EntityInstance bucket were in flight concurrently.
      expect(maxConcurrentQueries).toBe(2)
      expect(values.find((v) => v.fieldRef === emailRef)?.value).toMatchObject({
        type: 'text',
        value: 'ada@acme.com',
      })
      expect(values.find((v) => v.fieldRef === createdAtRef)).toBeDefined()
    } finally {
      delete eiTable.createdAt
      delete eiTable.id
      delete eiTable.organizationId
    }
  })
})

describe('batchGetAllDirectFieldValues — folded NAME composition', () => {
  it('composes a linked NAME field in the same single FieldValue query without leaking unrequested parts', async () => {
    const { db, queriesIssued } = fakeDb(async () => [
      textRow(C1_ID, EMAIL, 'ada@acme.com'),
      textRow(C1_ID, FIRST_NAME, 'Ada'),
      textRow(C1_ID, LAST_NAME, 'Lovelace'),
    ])

    const emailRef = toResourceFieldId(CONTACT_DEF, EMAIL)
    const nameRef = toResourceFieldId(CONTACT_DEF, FULL_NAME)

    const { values } = await batchGetValues(context(db), {
      recordIds: [C1],
      fieldReferences: [emailRef, nameRef],
    })

    // Single FieldValue SELECT — no extra per-NAME query.
    expect(queriesIssued()).toBe(1)
    expect(values).toHaveLength(2)
    expect(values.find((v) => v.fieldRef === emailRef)?.value).toMatchObject({
      type: 'text',
      value: 'ada@acme.com',
    })
    expect(values.find((v) => v.fieldRef === nameRef)?.value).toMatchObject({
      type: 'json',
      value: { firstName: 'Ada', lastName: 'Lovelace' },
    })
  })

  it('emits an explicitly requested part field AND reuses it for NAME composition in one query', async () => {
    const { db, queriesIssued } = fakeDb(async () => [
      textRow(C1_ID, FIRST_NAME, 'Ada'),
      textRow(C1_ID, LAST_NAME, 'Lovelace'),
    ])

    const firstRef = toResourceFieldId(CONTACT_DEF, FIRST_NAME)
    const nameRef = toResourceFieldId(CONTACT_DEF, FULL_NAME)

    const { values } = await batchGetValues(context(db), {
      recordIds: [C1],
      fieldReferences: [firstRef, nameRef],
    })

    expect(queriesIssued()).toBe(1)
    expect(values).toHaveLength(2)
    expect(values.find((v) => v.fieldRef === firstRef)?.value).toMatchObject({
      type: 'text',
      value: 'Ada',
    })
    expect(values.find((v) => v.fieldRef === nameRef)?.value).toMatchObject({
      type: 'json',
      value: { firstName: 'Ada', lastName: 'Lovelace' },
    })
  })

  it('skips item-bindings query when only a linked NAME field is requested', async () => {
    const { db, queriesIssued } = fakeDb(async () => [
      textRow(C1_ID, FIRST_NAME, 'Ada'),
      textRow(C1_ID, LAST_NAME, 'Lovelace'),
    ])

    const nameRef = toResourceFieldId(CONTACT_DEF, FULL_NAME)
    const { values } = await batchGetValues(context(db), {
      recordIds: [C1],
      fieldReferences: [nameRef],
    })

    expect(queriesIssued()).toBe(1)
    expect(listItemBindingsForInstances).not.toHaveBeenCalled()
    expect(values).toHaveLength(1)
    expect(values[0]?.value).toMatchObject({
      type: 'json',
      value: { firstName: 'Ada', lastName: 'Lovelace' },
    })
  })

  it('emits nothing and issues zero queries for an unlinked NAME field', async () => {
    const { db, queriesIssued } = fakeDb(async () => [])
    const unlinkedRef = toResourceFieldId(CONTACT_DEF, UNLINKED_NAME)

    const { values } = await batchGetValues(context(db), {
      recordIds: [C1],
      fieldReferences: [unlinkedRef],
    })

    expect(queriesIssued()).toBe(0)
    expect(values).toEqual([])
  })
})
