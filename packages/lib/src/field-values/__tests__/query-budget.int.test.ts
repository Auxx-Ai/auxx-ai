// packages/lib/src/field-values/__tests__/query-budget.int.test.ts
//
// Real-Postgres SQL query-budget regression tests for field-value read, write,
// bulk, and display-value hot paths.
//
// Run (requires local Postgres `auxx_test`):
//   cd packages/lib && pnpm exec vitest run --config vitest.integration.config.ts \
//     src/field-values/__tests__/query-budget.int.test.ts

import { type Database, schema } from '@auxx/database'
import { createTestOrganization, getTestDb, measureQueries } from '@auxx/test-utils'
import type { FieldReference } from '@auxx/types/field'
import type { RecordId } from '@auxx/types/resource'
import { describe, expect, it, vi } from 'vitest'
import { batchUpdateDisplayValues } from '../../entity-instances/batch-update-display-values'
import { createFieldValueContext } from '../field-value-helpers'
import { setBulkValues, setValuesForEntity } from '../field-value-mutations'
import { batchGetValues } from '../field-value-queries'

const db = () => getTestDb() as never as Database

// ── Mocks (side channels + cache backed by test DB) ────────────────────────────

vi.mock('../../realtime/publish-helpers', () => ({
  publishFieldValueUpdates: vi.fn(async () => {}),
}))

vi.mock('../../field-hooks/registry', () => ({
  hasEntityFieldChangeHooks: vi.fn(() => false),
  hasFieldTypeChangeHooks: vi.fn(() => false),
  hasFieldPreHooks: vi.fn(() => false),
  getEntityFieldChangeHooks: vi.fn((): unknown[] => []),
  getFieldTypeChangeHooks: vi.fn((): unknown[] => []),
  getFieldPreHooks: vi.fn((): unknown[] => []),
}))

vi.mock('../../field-hooks/collect-triggers', () => ({
  collectTriggeredFields: vi.fn(async () => []),
  deduplicateBySystemAttribute: vi.fn((fields: unknown[]) => fields),
}))

vi.mock('../../cache', () => {
  const tdb = () => getTestDb() as never as Database
  const { eq: eqOp, and: andOp } = require('drizzle-orm')

  const fieldsForOrg = async (orgId: string) =>
    await tdb()
      .select()
      .from(schema.CustomField)
      .where(eqOp(schema.CustomField.organizationId, orgId))

  const resourceFor = async (orgId: string, defId: string) => {
    const [def] = await tdb()
      .select()
      .from(schema.EntityDefinition)
      .where(
        andOp(
          eqOp(schema.EntityDefinition.id, defId),
          eqOp(schema.EntityDefinition.organizationId, orgId)
        )
      )
    if (!def) return null
    const fields = await tdb()
      .select()
      .from(schema.CustomField)
      .where(
        andOp(
          eqOp(schema.CustomField.organizationId, orgId),
          eqOp(schema.CustomField.entityDefinitionId, defId)
        )
      )
    return {
      id: def.id,
      entityDefinitionId: def.id,
      apiSlug: def.apiSlug,
      entityType: def.entityType,
      fields: fields.map((f) => ({
        id: f.id,
        key: f.id,
        name: f.name,
        fieldType: f.type,
        storage: 'field_value',
        customFieldId: f.id,
        options: f.options,
      })),
      display: { primaryDisplayField: null, secondaryDisplayField: null, avatarField: null },
    }
  }

  return {
    getOrgCache: () => ({
      from: (orgId: string) => ({
        all: async () => {
          const grouped: Record<string, unknown[]> = {}
          for (const f of await fieldsForOrg(orgId)) {
            const key = f.entityDefinitionId ?? '_'
            grouped[key] = grouped[key] ?? []
            grouped[key]!.push(f)
          }
          return grouped
        },
        byId: async (fieldId: string) =>
          (await fieldsForOrg(orgId)).find((f) => f.id === fieldId) ?? null,
        bySystemAttribute: async (attr: string) =>
          (await fieldsForOrg(orgId)).find((f) => f.systemAttribute === attr) ?? null,
      }),
    }),
    getCachedResource: resourceFor,
    findCachedResource: resourceFor,
    getCachedResources: async () => [],
    getCachedFieldMap: async (orgId: string) =>
      new Map((await fieldsForOrg(orgId)).map((f) => [f.id, f])),
    getCachedEntityDefId: async (_orgId: string, slugOrId: string) => slugOrId,
    requireCachedEntityDefId: async (_orgId: string, slugOrId: string) => slugOrId,
    getAllCachedCustomFields: fieldsForOrg,
    getCachedRecordRules: async () => [],
    getCachedResourceFields: async () => [],
    getCachedUserInstanceGrants: async () => [],
    getCachedMembersByUserIds: async () => [],
    getCachedAgentsByUserIds: async () => [],
  }
})

// ── Fixtures ───────────────────────────────────────────────────────────────────

async function seedDef(orgId: string, slug = 'contacts') {
  const [def] = await db()
    .insert(schema.EntityDefinition)
    .values({
      organizationId: orgId,
      entityType: slug,
      apiSlug: slug,
      singular: slug,
      plural: slug,
      updatedAt: new Date(),
    })
    .returning()
  return def!
}

async function seedTextField(orgId: string, defId: string, name: string, sortOrder: string) {
  const [field] = await db()
    .insert(schema.CustomField)
    .values({
      organizationId: orgId,
      entityDefinitionId: defId,
      modelType: 'contact',
      name,
      type: 'TEXT' as never,
      sortOrder,
      isCustom: true,
      updatedAt: new Date(),
    })
    .returning()
  return field!
}

async function seedInstances(orgId: string, defId: string, count: number) {
  const rows = Array.from({ length: count }, (_, i) => ({
    organizationId: orgId,
    entityDefinitionId: defId,
    displayName: `Record ${i + 1}`,
    updatedAt: new Date(),
  }))
  return await db().insert(schema.EntityInstance).values(rows).returning()
}

const recordIdFor = (defId: string, instanceId: string) => `${defId}:${instanceId}` as RecordId

// ── Query-budget suites ────────────────────────────────────────────────────────

describe('field-value SQL query budgets', () => {
  it('batchGetValues executes a constant number of FieldValue queries regardless of direct field count', async () => {
    const org = await createTestOrganization()
    const def = await seedDef(org.id)
    const fields = await Promise.all([
      seedTextField(org.id, def.id, 'Field 1', 'a1'),
      seedTextField(org.id, def.id, 'Field 2', 'a2'),
      seedTextField(org.id, def.id, 'Field 3', 'a3'),
      seedTextField(org.id, def.id, 'Field 4', 'a4'),
      seedTextField(org.id, def.id, 'Field 5', 'a5'),
    ])
    const instances = await seedInstances(org.id, def.id, 10)
    const ctx = createFieldValueContext(org.id, undefined, db())

    await setBulkValues(ctx, {
      recordIds: instances.map((i) => recordIdFor(def.id, i.id)),
      values: fields.map((f, idx) => ({ fieldId: f.id, value: `val-${idx}` })),
    })

    const census = await measureQueries(db() as { $client?: unknown }, () =>
      batchGetValues(ctx, {
        recordIds: instances.map((i) => recordIdFor(def.id, i.id)),
        fieldReferences: fields.map((f) => `${def.id}:${f.id}` as FieldReference),
      })
    )

    expect(census.result.values.length).toBeGreaterThan(0)
    // All 5 direct custom fields should be fetched in a single FieldValue SELECT.
    expect(
      census.countMatching(/SELECT .* FROM "FieldValue"/i),
      census.formatSummary()
    ).toBeLessThanOrEqual(1)
  })

  it('setValuesForEntity idempotent no-op performs zero FieldValue writes', async () => {
    const org = await createTestOrganization()
    const def = await seedDef(org.id)
    const f1 = await seedTextField(org.id, def.id, 'City', 'a1')
    const f2 = await seedTextField(org.id, def.id, 'Region', 'a2')
    const [inst] = await seedInstances(org.id, def.id, 1)
    const ctx = createFieldValueContext(org.id, undefined, db())

    const values = [
      { fieldId: f1.id, value: 'Portland' },
      { fieldId: f2.id, value: 'OR' },
    ]
    await setValuesForEntity(ctx, { recordId: recordIdFor(def.id, inst!.id), values })

    const noopCensus = await measureQueries(db() as { $client?: unknown }, () =>
      setValuesForEntity(ctx, { recordId: recordIdFor(def.id, inst!.id), values })
    )

    expect(
      noopCensus.countMatching(/^(INSERT|UPDATE|DELETE) .*"FieldValue"/i),
      noopCensus.formatSummary()
    ).toBe(0)
    expect(noopCensus.countMatching(/^UPDATE "EntityInstance"/i), noopCensus.formatSummary()).toBe(
      0
    )
  })

  it('batchUpdateDisplayValues updates N records in a single set-based SQL statement', async () => {
    const org = await createTestOrganization()
    const def = await seedDef(org.id)
    const instances = await seedInstances(org.id, def.id, 10)
    const updates = new Map(instances.map((inst, i) => [inst.id, `Updated ${i + 1}`]))

    const census = await measureQueries(db() as { $client?: unknown }, () =>
      batchUpdateDisplayValues({ organizationId: org.id, column: 'displayName', updates })
    )

    // Set-based UPDATE ... FROM (VALUES ...) executes 1 UPDATE per 500-row chunk.
    expect(
      census.countMatching(/^UPDATE "EntityInstance"/i),
      census.formatSummary()
    ).toBeLessThanOrEqual(1)
  })
})
