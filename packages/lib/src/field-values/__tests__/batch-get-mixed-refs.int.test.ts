// packages/lib/src/field-values/__tests__/batch-get-mixed-refs.int.test.ts
//
// `batchGetValues` with direct and path references in one call: query counts, and equality with
// one call per reference.

import { type Database, schema } from '@auxx/database'
import { ResourcePermission } from '@auxx/database/enums'
import { getTestDb } from '@auxx/test-utils'
import type { FieldReference } from '@auxx/types/field'
import type { RecordId } from '@auxx/types/resource'
import { and, eq } from 'drizzle-orm'
import pg from 'pg'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getOrgCache } from '../../cache'
import {
  type BuildFixture,
  seedBuildOrg,
} from '../../inventory/builds/__tests__/support/build-fixture'
import { CapabilitySet } from '../../permissions/capabilities/capability-set'
import { Area, expandLevelsToKeys, Level } from '../../permissions/capabilities/registry'
import { toRecordId } from '../../resources/resource-id'
import { createFieldValueContext } from '../field-value-helpers'
import { batchGetValues } from '../field-value-queries'
import type { TypedFieldValueResult } from '../types'

vi.mock('../../events/publisher', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  publisher: { publish: async () => {}, publishLater: async () => {} },
}))
vi.mock('../../dedup/enqueue-scan', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../dedup/enqueue-scan')>()),
  enqueueDuplicateScan: async () => {},
}))
vi.mock('../../realtime', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../realtime')>()),
  getRealtimeService: () => ({ publish: async () => true }),
}))

const db = () => getTestDb() as unknown as Database

let f: BuildFixture
let subparts: RecordId[]
let parts: RecordId[]
let fieldId: Record<string, string>

const sub = (attr: string) => `${f.subpartDefId}:${fieldId[attr]}`
const part = (attr: string) => `${f.partDefId}:${fieldId[attr]}`

beforeEach(async () => {
  f = await seedBuildOrg({ components: 3 })
  const attrs = [
    'part_title',
    'part_sku',
    'part_kind',
    'part_subparts',
    'subpart_quantity',
    'subpart_parent_part',
    'subpart_child_part',
  ] as const
  const cached = await getOrgCache()
    .from(f.organizationId, 'customFields')
    .bySystemAttributes([...attrs])
  fieldId = Object.fromEntries(attrs.map((attr) => [attr, cached[attr]!.id]))
  const rows = await db()
    .select({ id: schema.EntityInstance.id })
    .from(schema.EntityInstance)
    .where(eq(schema.EntityInstance.entityDefinitionId, f.subpartDefId))
  subparts = rows.map((row) => toRecordId(f.subpartDefId, row.id))
  parts = [f.producedPartId, ...f.componentPartIds].map((id) => toRecordId(f.partDefId, id))
})

function read(
  recordIds: RecordId[],
  fieldReferences: unknown[],
  options: { capabilities?: CapabilitySet; db?: unknown } = {}
) {
  const ctx = createFieldValueContext(
    f.organizationId,
    f.userId,
    (options.db ?? db()) as Database,
    undefined,
    { capabilities: options.capabilities }
  )
  return batchGetValues(ctx, { recordIds, fieldReferences: fieldReferences as FieldReference[] })
}

/** SELECTs on FieldValue while `fn` ran, plus the most that were in flight at once. */
async function countReads<T>(fn: () => Promise<T>) {
  let fieldValue = 0
  let inFlight = 0
  let peak = 0
  const original = pg.Client.prototype.query
  const spy = vi.spyOn(pg.Client.prototype, 'query').mockImplementation(function (
    this: pg.Client,
    ...args: unknown[]
  ) {
    const q = args[0]
    const text = (typeof q === 'string' ? q : ((q as { text?: string })?.text ?? '')).trim()
    const counted = /^(select|with)\b/i.test(text) && text.includes('from "FieldValue"')
    if (counted) {
      fieldValue += 1
      inFlight += 1
      peak = Math.max(peak, inFlight)
      const last = args.at(-1)
      if (typeof last === 'function') {
        args[args.length - 1] = (...a: unknown[]) => {
          inFlight -= 1
          return (last as (...a: unknown[]) => unknown)(...a)
        }
      }
    }
    const result = (original as (...a: unknown[]) => unknown).apply(this, args)
    if (counted && typeof args.at(-1) !== 'function') {
      const done = () => {
        inFlight -= 1
      }
      ;(result as Promise<unknown>).then(done, done)
    }
    return result
  } as never)
  try {
    const result = await fn()
    return { result, fieldValue, peak }
  } finally {
    spy.mockRestore()
  }
}

/** Order-free form; column-backed values are stamped with the read time, so those are dropped. */
function comparable(values: TypedFieldValueResult[]) {
  const strip = (value: unknown) => {
    if (!value || typeof value !== 'object') return value
    const { createdAt: _c, updatedAt: _u, ...rest } = value as Record<string, unknown>
    return rest
  }
  return values
    .map((v) => ({ ...v, value: Array.isArray(v.value) ? v.value.map(strip) : strip(v.value) }))
    .sort((a, b) =>
      `${a.recordId}|${JSON.stringify(a.fieldRef)}`.localeCompare(
        `${b.recordId}|${JSON.stringify(b.fieldRef)}`
      )
    )
}

async function readOneByOne(recordIds: RecordId[], refs: unknown[], capabilities?: CapabilitySet) {
  const values: TypedFieldValueResult[] = []
  for (const ref of refs) values.push(...(await read(recordIds, [ref], { capabilities })).values)
  return values
}

const cell = (values: TypedFieldValueResult[], recordId: string, ref: unknown) =>
  values.find((v) => v.recordId === recordId && JSON.stringify(v.fieldRef) === JSON.stringify(ref))

describe('batchGetValues with direct and path references', () => {
  it('reads every direct ref in one FieldValue query and returns what per-ref calls return', async () => {
    const direct = [
      sub('subpart_quantity'),
      sub('subpart_parent_part'),
      sub('subpart_child_part'),
      `${f.subpartDefId}:createdAt`,
    ]
    const paths = [[sub('subpart_child_part'), part('part_title')]]

    const { result, fieldValue } = await countReads(() => read(subparts, [...direct, ...paths]))

    // One for the direct refs, two for the path (hop, terminal).
    expect(fieldValue).toBe(3)
    expect(cell(result.values, subparts[0]!, direct[0])?.value).toBeTruthy()
    expect(cell(result.values, subparts[0]!, direct[3])?.value).toMatchObject({ type: 'date' })
    expect(cell(result.values, subparts[0]!, paths[0])?.value).toBeTruthy()
    expect(comparable(result.values)).toEqual(
      comparable(await readOneByOne(subparts, [...direct, ...paths]))
    )
  })

  it('echoes a single-hop path as sent and reads it with the direct refs', async () => {
    const ref = sub('subpart_quantity')
    const { result, fieldValue } = await countReads(() =>
      read(subparts, [ref, [ref], [sub('subpart_child_part'), part('part_title')]])
    )

    expect(fieldValue).toBe(3)
    const plain = cell(result.values, subparts[0]!, ref)
    const single = cell(result.values, subparts[0]!, [ref])
    expect(plain?.value).toBeTruthy()
    expect(single).toEqual({ ...plain, fieldRef: [ref] })
  })

  it('keeps AI status and connector provenance on a direct ref beside a path', async () => {
    const ref = sub('subpart_quantity')
    const [entityId] = subparts[0]!.split(':').slice(1)
    await db()
      .update(schema.FieldValue)
      .set({ aiStatus: 'result' })
      .where(
        and(
          eq(schema.FieldValue.entityId, entityId!),
          eq(schema.FieldValue.fieldId, fieldId.subpart_quantity!)
        )
      )

    const { values } = await read(subparts, [ref, [sub('subpart_child_part'), part('part_title')]])

    expect(cell(values, subparts[0]!, ref)).toMatchObject({
      aiStatus: 'result',
      managedByConnectorId: null,
    })
  })

  it('reads each definition of a mixed batch by its own fields, whichever comes first', async () => {
    const refs = [
      sub('subpart_quantity'),
      part('part_title'),
      `${f.subpartDefId}:createdAt`,
      `${f.partDefId}:createdAt`,
    ]
    const expected = comparable([
      ...(await read(subparts, [refs[0], refs[2]])).values,
      ...(await read(parts, [refs[1], refs[3]])).values,
    ])
    expect(expected).toHaveLength(2 * (subparts.length + parts.length))

    for (const recordIds of [
      [...subparts, ...parts],
      [...parts, ...subparts],
    ]) {
      const { result, fieldValue } = await countReads(() => read(recordIds, refs))
      expect(fieldValue).toBe(1)
      expect(comparable(result.values)).toEqual(expected)
    }
  })

  it('runs paths side by side on the pool, bounded, and one at a time in a transaction', async () => {
    const paths = ['part_title', 'part_sku', 'part_kind'].flatMap((attr) => [
      [sub('subpart_child_part'), part(attr)],
      [sub('subpart_parent_part'), part(attr)],
    ])

    const pooled = await countReads(() => read(subparts, paths))
    expect(pooled.fieldValue).toBe(12)
    expect(pooled.peak).toBeGreaterThan(1)
    expect(pooled.peak).toBeLessThanOrEqual(4)

    const inTx = await countReads(() => db().transaction((tx) => read(subparts, paths, { db: tx })))
    expect(inTx.peak).toBe(1)
    expect(comparable(inTx.result.values)).toEqual(comparable(pooled.result.values))
  })
})

describe('batchGetValues for a member who cannot view the related definition', () => {
  const restricted = () =>
    new CapabilitySet(
      new Set(expandLevelsToKeys({ [Area.records]: Level.Edit })),
      { [f.subpartDefId]: ResourcePermission.edit },
      'USER',
      'full',
      (id) => id,
      new Set([f.partDefId]),
      (id) => id
    )

  it('redacts a direct relationship beside a path, and drops paths into that definition', async () => {
    const link = sub('subpart_child_part')
    const refs = [link, sub('subpart_quantity'), [link, part('part_title')]]
    const { values } = await read(subparts, [...refs, [sub('subpart_quantity')]], {
      capabilities: restricted(),
    })

    expect(values.some((v) => Array.isArray(v.fieldRef) && v.fieldRef.length > 1)).toBe(false)
    expect(cell(values, subparts[0]!, sub('subpart_quantity'))?.value).toBeTruthy()
    for (const id of parts) expect(JSON.stringify(values)).not.toContain(id)
    expect(JSON.stringify(cell(values, subparts[0]!, link))).toContain('"redactedCount":1')
  })
})
