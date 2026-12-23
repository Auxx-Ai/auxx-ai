// apps/worker/scripts/profile-field-values.ts
/**
 * Read & query-builder census for field-values and custom-fields.
 *
 * Complements `profile-update-record.ts` by measuring SQL query counts and wall
 * time for read-heavy hot paths (`batchGetValues` direct vs mixed path,
 * `listFiltered` sorted/grouped) with optional JSON baseline save & compare.
 *
 * Run (from repo root):
 *   node --conditions source --env-file .env --import tsx/esm \
 *     apps/worker/scripts/profile-field-values.ts
 *
 * Save / compare baselines:
 *   ... profile-field-values.ts --save /tmp/fv-baseline.json
 *   ... profile-field-values.ts --compare /tmp/fv-baseline.json
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { database, schema } from '@auxx/database'
import { FieldValueService } from '@auxx/lib/field-values'
import { UnifiedCrudHandler } from '@auxx/lib/resources'
import type { FieldReference } from '@auxx/types/field'
import type { RecordId } from '@auxx/types/resource'
import { and, desc, eq, isNull } from 'drizzle-orm'

interface ScenarioMetrics {
  queries: number
  txQueries: number
  sqlMs: number
  wallMs: number
  rows: number
}

type BaselineSnapshot = Record<string, ScenarioMetrics>

const args = process.argv.slice(2)
const saveIdx = args.indexOf('--save')
const compareIdx = args.indexOf('--compare')
const savePath = saveIdx >= 0 ? args[saveIdx + 1] : undefined
const comparePath = compareIdx >= 0 ? args[compareIdx + 1] : undefined

// ── pg-client census ───────────────────────────────────────────────────────────

let totalQueries = 0
let txQueries = 0
let totalSqlMs = 0

function wrapClient(client: any) {
  if (client.__fvProfileWrapped) return client
  client.__fvProfileWrapped = true
  client.__inTx = false
  const orig = client.query.bind(client)
  client.query = (...qArgs: any[]) => {
    const first = qArgs[0]
    const text = typeof first === 'string' ? first : (first?.text ?? String(first))
    const lowered = String(text).trim().toLowerCase()
    if (lowered.startsWith('begin')) client.__inTx = true
    const inTx = client.__inTx
    if (lowered.startsWith('commit') || lowered.startsWith('rollback')) client.__inTx = false
    const started = performance.now()
    const record = () => {
      totalQueries++
      if (inTx) txQueries++
      totalSqlMs += performance.now() - started
    }
    const out = orig(...qArgs)
    if (out && typeof out.then === 'function') return out.finally(record)
    record()
    return out
  }
  return client
}

function installPoolWrapper() {
  const pool: any = (database as any).$client
  const origConnect = pool.connect.bind(pool)
  pool.connect = (...cArgs: any[]) => {
    if (typeof cArgs[0] === 'function') {
      const cb = cArgs[0]
      return origConnect((e: any, c: any, r: any) => cb(e, c ? wrapClient(c) : c, r))
    }
    return origConnect(...cArgs).then((c: any) => (c ? wrapClient(c) : c))
  }
}

async function measure<T>(
  fn: () => Promise<{ rows: number; value?: T }>
): Promise<ScenarioMetrics> {
  totalQueries = 0
  txQueries = 0
  totalSqlMs = 0
  const started = performance.now()
  const { rows } = await fn()
  const wallMs = performance.now() - started
  return {
    queries: totalQueries,
    txQueries,
    sqlMs: Number(totalSqlMs.toFixed(1)),
    wallMs: Number(wallMs.toFixed(1)),
    rows,
  }
}

function formatDelta(before: number, after: number, unit = ''): string {
  const diff = after - before
  const pct = before === 0 ? 0 : Math.round((diff / before) * 100)
  const sign = diff > 0 ? '+' : ''
  return `${before}${unit} -> ${after}${unit} (${sign}${pct}%)`
}

async function main() {
  installPoolWrapper()

  const orgId =
    process.env.PROFILE_ORG ??
    (await database.select({ id: schema.Organization.id }).from(schema.Organization).limit(1))[0]
      ?.id

  if (!orgId) {
    console.error('No organization found. Set PROFILE_ORG=<orgId>.')
    process.exit(1)
  }

  // Pick the entity definition with the most active instances for realistic numbers.
  const defs = await database
    .select({ id: schema.EntityDefinition.id, apiSlug: schema.EntityDefinition.apiSlug })
    .from(schema.EntityDefinition)
    .where(
      and(
        eq(schema.EntityDefinition.organizationId, orgId),
        isNull(schema.EntityDefinition.archivedAt)
      )
    )

  let bestDef: { id: string; apiSlug: string; instanceIds: string[] } | null = null
  for (const def of defs) {
    const insts = await database
      .select({ id: schema.EntityInstance.id })
      .from(schema.EntityInstance)
      .where(
        and(
          eq(schema.EntityInstance.organizationId, orgId),
          eq(schema.EntityInstance.entityDefinitionId, def.id),
          isNull(schema.EntityInstance.archivedAt)
        )
      )
      .orderBy(desc(schema.EntityInstance.updatedAt))
      .limit(50)
    if (!bestDef || insts.length > bestDef.instanceIds.length) {
      bestDef = { id: def.id, apiSlug: def.apiSlug, instanceIds: insts.map((i) => i.id) }
    }
  }

  if (!bestDef || bestDef.instanceIds.length === 0) {
    console.error(`No active EntityInstance rows found for org ${orgId}.`)
    process.exit(1)
  }

  const fields = await database
    .select()
    .from(schema.CustomField)
    .where(
      and(
        eq(schema.CustomField.organizationId, orgId),
        eq(schema.CustomField.entityDefinitionId, bestDef.id)
      )
    )

  const directFields = fields.filter((f) => f.type !== 'RELATIONSHIP').slice(0, 8)
  const relField = fields.find((f) => f.type === 'RELATIONSHIP' && f.relatedEntityDefinitionId)
  const relTargetField = relField?.relatedEntityDefinitionId
    ? (
        await database
          .select()
          .from(schema.CustomField)
          .where(
            and(
              eq(schema.CustomField.organizationId, orgId),
              eq(schema.CustomField.entityDefinitionId, relField.relatedEntityDefinitionId)
            )
          )
          .limit(1)
      )[0]
    : undefined

  const recordIds = bestDef.instanceIds.map((id) => `${bestDef!.id}:${id}` as RecordId)
  const directRefs = directFields.map((f) => `${bestDef!.id}:${f.id}` as FieldReference)
  const fvService = new FieldValueService(orgId, undefined, database)
  const handler = new UnifiedCrudHandler(orgId)

  const results: BaselineSnapshot = {}

  if (directRefs.length > 0) {
    results['batchGet:direct'] = await measure(async () => {
      const res = await fvService.batchGetValues({ recordIds, fieldReferences: directRefs })
      return { rows: res.values.length }
    })
  }

  if (directRefs.length > 0 && relField && relTargetField) {
    const pathRef = [
      `${bestDef.id}:${relField.id}`,
      `${relField.relatedEntityDefinitionId}:${relTargetField.id}`,
    ] as FieldReference
    results['batchGet:mixed'] = await measure(async () => {
      const res = await fvService.batchGetValues({
        recordIds,
        fieldReferences: [...directRefs, pathRef],
      })
      return { rows: res.values.length }
    })
  }

  const sortField = directFields[0]
  if (sortField) {
    results['listFiltered:sorted'] = await measure(async () => {
      const res: any = await handler.listFiltered({
        entityDefinitionId: bestDef!.id,
        limit: 50,
        sorting: [{ field: sortField.id, direction: 'asc' }],
      })
      return { rows: res.items?.length ?? res.recordIds?.length ?? res.records?.length ?? 0 }
    })
  }

  const groupCandidates = fields.filter((f) =>
    ['SINGLE_SELECT', 'CHECKBOX', 'ACTOR', 'RELATIONSHIP'].includes(f.type)
  )
  for (const groupField of groupCandidates) {
    try {
      results['listFiltered:grouped'] = await measure(async () => {
        const res: any = await handler.listFiltered({
          entityDefinitionId: bestDef!.id,
          limit: 50,
          groupBy: { fieldId: groupField.id, direction: 'asc' },
        })
        return { rows: res.items?.length ?? res.recordIds?.length ?? res.records?.length ?? 0 }
      })
      break
    } catch {
      // Skip non-groupable candidates (e.g. multi-valued relationships)
    }
  }

  console.log(
    `\nField-Value Census (org=${orgId}, def=${bestDef.apiSlug}, sample=${recordIds.length})`
  )
  console.log('─'.repeat(78))
  for (const [name, m] of Object.entries(results)) {
    console.log(
      `${name.padEnd(24)} SQL: ${String(m.queries).padStart(3)} (${m.txQueries} tx) | sqlMs: ${String(m.sqlMs).padStart(6)} | wallMs: ${String(m.wallMs).padStart(6)} | rows: ${m.rows}`
    )
  }

  if (savePath) {
    writeFileSync(savePath, `${JSON.stringify(results, null, 2)}\n`, 'utf8')
    console.log(`\nSaved baseline to ${savePath}`)
  }

  if (comparePath) {
    const baseline = JSON.parse(readFileSync(comparePath, 'utf8')) as BaselineSnapshot
    console.log(`\nComparison vs ${comparePath}`)
    console.log('─'.repeat(78))
    for (const [name, after] of Object.entries(results)) {
      const before = baseline[name]
      if (!before) continue
      console.log(
        `${name.padEnd(24)} SQL: ${formatDelta(before.queries, after.queries).padEnd(24)} wall: ${formatDelta(before.wallMs, after.wallMs, 'ms')}`
      )
    }
  }

  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
