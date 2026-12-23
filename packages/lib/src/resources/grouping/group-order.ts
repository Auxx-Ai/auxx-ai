// packages/lib/src/resources/grouping/group-order.ts

import { type SQL, sql } from 'drizzle-orm'
import { getCachedAgents, getCachedGroups, getCachedMembers } from '../../cache'
import type { GroupDateGranularity } from '../../conditions/view-config'
import { UnprocessableEntityError } from '../../errors'
import { bucketExpr } from '../aggregate/date-buckets'
import type { EntityQueryContext } from '../query-builder/entity-condition-builder'
import { entityConditionBuilder } from '../query-builder/entity-condition-builder'
import type { ResourceField } from '../registry/field-types'
import { buildOptionIndex, getFieldOptions, optionKey } from '../registry/option-helpers'
import { EMPTY_GROUP_KEY, isGroupableField } from './client'
import type { GroupByInput } from './types'

/** Storage kind that decides a group's key and rank expressions. */
type GroupKind = 'select' | 'relationship' | 'actor' | 'checkbox' | 'date' | 'datetime'

/** The SQL a grouped query needs: optional lateral joins, the raw text key, and the ORDER BY that keeps groups contiguous. */
export interface GroupOrder {
  field: ResourceField
  /**
   * Optional `LEFT JOIN LATERAL` / `LEFT JOIN` fragments that evaluate the
   * `"FieldValue"` lookup (and related `"EntityInstance"` for relationships)
   * once per row. Empty for direct `EntityInstance` columns. Must be attached
   * to any query that references `keyExpr` or `orderBy`.
   */
  joins: SQL[]
  /** Text group key per row; `NULL` is the "No value" group. */
  keyExpr: SQL
  /** `[rank, key]` (or `[key]`), NULLS LAST under both directions. */
  orderBy: SQL[]
  /** The same order over an already-computed key (the summary's grouped subquery). */
  orderByKey: (key: SQL) => SQL[]
}

function groupKind(field: ResourceField): GroupKind | undefined {
  switch (field.fieldType) {
    case 'SINGLE_SELECT':
      return 'select'
    case 'RELATIONSHIP':
      return 'relationship'
    case 'ACTOR':
      return 'actor'
    case 'CHECKBOX':
      return 'checkbox'
    case 'DATE':
      return 'date'
    case 'DATETIME':
      return 'datetime'
    default:
      return undefined
  }
}

/**
 * Resolve the group field the way `buildOrderBySql` resolves a sort id, refusing
 * anything the table would not offer rather than silently ungrouping.
 */
export function resolveGroupField(fieldId: string, context: EntityQueryContext): ResourceField {
  if (fieldId.includes('::')) {
    throw new UnprocessableEntityError('Grouping by a related-record path is not supported')
  }
  const field = entityConditionBuilder.resolveFieldRef(fieldId, context)
  if (!field) throw new UnprocessableEntityError(`Unknown group field '${fieldId}'`)
  // CALC values are computed on read and never stored, so SQL cannot group on them.
  if (!isGroupableField(field) || !groupKind(field)) {
    throw new UnprocessableEntityError(`Field '${field.label ?? fieldId}' cannot be grouped by`)
  }
  return field
}

/** Refuse a zone Postgres would reject mid-query (which would surface as a 500). */
export function assertValidTimezone(timezone: string): void {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone })
  } catch {
    throw new UnprocessableEntityError(`Unknown timezone '${timezone}'`)
  }
}

/** A text[] literal from bind params; drizzle would otherwise expand a JS array to `($1, $2)`. */
export function textArray(values: readonly string[]): SQL {
  if (values.length === 0) return sql`ARRAY[]::text[]`
  return sql`ARRAY[${sql.join(
    values.map((v) => sql`${v}`),
    sql`, `
  )}]::text[]`
}

/** Every option key in option order, `id` and `value` both — stored keys may be either. */
export function optionOrderKeys(field: ResourceField): string[] {
  const keys: string[] = []
  const seen = new Set<string>()
  for (const option of getFieldOptions(field)) {
    for (const key of [option?.id, option?.value]) {
      if (key && !seen.has(key)) {
        seen.add(key)
        keys.push(key)
      }
    }
  }
  return keys
}

/** Folds every stored option key onto the option's write key (`id ?? value`), so one option is one group. */
function canonicalOptionKey(stored: SQL, field: ResourceField): SQL {
  const index = buildOptionIndex(getFieldOptions(field))
  const from: string[] = []
  const to: string[] = []
  for (const [key, option] of index) {
    const canonical = optionKey(option)
    if (canonical && canonical !== key) {
      from.push(key)
      to.push(canonical)
    }
  }
  if (from.length === 0) return stored
  return sql`COALESCE((${textArray(to)})[array_position(${textArray(from)}, ${stored})], ${stored})`
}

/**
 * Actor ids (users, agents and agent users, groups) sorted by display name — the
 * bounded key set an ACTOR group ranks against. Mirrors `resolveGroupLabels`' naming.
 */
export async function loadActorGroupOrder(organizationId: string): Promise<string[]> {
  const [members, agents, groups] = await Promise.all([
    getCachedMembers(organizationId),
    getCachedAgents(organizationId),
    getCachedGroups(organizationId),
  ])
  const nameById = new Map<string, string>()
  for (const group of groups) if (group.displayName) nameById.set(group.id, group.displayName)
  for (const agent of agents) {
    if (!agent.name) continue
    nameById.set(agent.id, agent.name)
    if (agent.userId) nameById.set(agent.userId, agent.name)
  }
  for (const member of members) {
    const name = member.user?.name || member.user?.email
    if (member.user?.id && name) nameById.set(member.user.id, name)
  }
  return [...nameById.entries()]
    .sort(
      ([aId, a], [bId, b]) =>
        a.localeCompare(b, undefined, { sensitivity: 'base' }) || aId.localeCompare(bId)
    )
    .map(([id]) => id)
}

/** Reference to the outer EntityInstance's organizationId column for tenant-scoped FieldValue lookups. */
function outerOrgIdRef(context: EntityQueryContext): SQL {
  return context.outerTable.organizationId
    ? sql`${context.outerTable.organizationId}`
    : sql.raw('"EntityInstance"."organizationId"')
}

/**
 * Lateral join computing the row's single stored value for a custom field once
 * per row, so SELECT, WHERE (`excludeGroupKeys`), and ORDER BY all reference
 * `"_grp_fv"` directly instead of repeating correlated subqueries.
 */
function fieldValueLateralJoin(column: SQL, fieldId: string, context: EntityQueryContext): SQL {
  return sql`LEFT JOIN LATERAL (
      SELECT ${column}
      FROM "FieldValue"
      WHERE "FieldValue"."organizationId" = ${outerOrgIdRef(context)}
        AND "FieldValue"."entityId" = ${context.outerTable.id}
        AND "FieldValue"."fieldId" = ${fieldId}
      ORDER BY "FieldValue"."sortKey" ASC
      LIMIT 1
    ) AS "_grp_fv" ON true`
}

/** The real `EntityInstance` column behind a system field, when it has one (else FieldValue). */
export function directColumn(field: ResourceField, context: EntityQueryContext) {
  if (!field.isSystem || !field.dbColumn) return undefined
  const column = context.outerTable[field.dbColumn as keyof typeof context.outerTable]
  return column && typeof column === 'object' && 'name' in column ? column : undefined
}

function buildGroupSource(
  field: ResourceField,
  kind: GroupKind,
  context: EntityQueryContext
): { raw: SQL; joins: SQL[]; relDisplayNameExpr?: SQL } {
  const column = directColumn(field, context)
  if (column && kind === 'select') {
    return { raw: canonicalOptionKey(sql`(${column})::text`, field), joins: [] }
  }
  if (column) {
    // A naive `timestamp` column holds UTC; make it a timestamptz before bucketing.
    const withTimezone = (column as { withTimezone?: boolean }).withTimezone
    if ((kind === 'date' || kind === 'datetime') && withTimezone === false) {
      return { raw: sql`(${column} AT TIME ZONE 'UTC')`, joins: [] }
    }
    return { raw: sql`${column}`, joins: [] }
  }
  const fieldId = field.id || field.key
  switch (kind) {
    case 'select':
      return {
        raw: sql`"_grp_fv"."val"`,
        joins: [
          fieldValueLateralJoin(
            sql`${canonicalOptionKey(sql`"FieldValue"."optionId"`, field)} AS "val"`,
            fieldId,
            context
          ),
        ],
      }
    case 'relationship':
      return {
        raw: sql`"_grp_fv"."relatedEntityId"`,
        joins: [
          fieldValueLateralJoin(
            sql`"FieldValue"."relatedEntityId" AS "relatedEntityId"`,
            fieldId,
            context
          ),
          sql`LEFT JOIN "EntityInstance" "_grp_rel" ON "_grp_rel"."id" = "_grp_fv"."relatedEntityId" AND "_grp_rel"."organizationId" = ${outerOrgIdRef(context)}`,
        ],
        relDisplayNameExpr: sql`"_grp_rel"."displayName"`,
      }
    case 'actor':
      return {
        raw: sql`"_grp_fv"."val"`,
        joins: [
          fieldValueLateralJoin(
            sql`COALESCE("FieldValue"."actorId", "FieldValue"."relatedEntityId") AS "val"`,
            fieldId,
            context
          ),
        ],
      }
    case 'checkbox':
      return {
        raw: sql`"_grp_fv"."val"`,
        joins: [fieldValueLateralJoin(sql`"FieldValue"."valueBoolean" AS "val"`, fieldId, context)],
      }
    case 'date':
    case 'datetime':
      return {
        raw: sql`"_grp_fv"."val"`,
        joins: [fieldValueLateralJoin(sql`"FieldValue"."valueDate" AS "val"`, fieldId, context)],
      }
  }
}

/**
 * Build the group key + ORDER BY for a resolved group field. Pure: `actorOrder`
 * must be supplied for ACTOR fields (see {@link loadActorGroupOrder}).
 *
 * DATE fields are calendar days stored at UTC midnight, so they bucket in UTC;
 * only DATETIME buckets in the viewer's `timezone`.
 */
export function buildGroupOrderBy(params: {
  field: ResourceField
  groupBy: GroupByInput
  context: EntityQueryContext
  timezone: string
  actorOrder?: readonly string[]
  organizationId?: string
}): GroupOrder {
  const { field, groupBy, context } = params
  const kind = groupKind(field)
  if (!kind) throw new UnprocessableEntityError(`Field '${field.label}' cannot be grouped by`)

  const { raw, joins, relDisplayNameExpr } = buildGroupSource(field, kind, context)
  const granularity: GroupDateGranularity = groupBy.dateGranularity ?? 'day'
  const keyExpr =
    kind === 'date'
      ? bucketExpr(raw, granularity, 'UTC')
      : kind === 'datetime'
        ? bucketExpr(raw, granularity, params.timezone)
        : sql`(${raw})::text`

  const dir = groupBy.desc ? sql.raw('DESC') : sql.raw('ASC')
  const ordered = (expr: SQL) => sql`${expr} ${dir} NULLS LAST`

  const rankFor = (key: SQL): SQL | undefined => {
    switch (kind) {
      case 'select':
        return sql`array_position(${textArray(optionOrderKeys(field))}, ${key})`
      case 'actor':
        return sql`array_position(${textArray(params.actorOrder ?? [])}, ${key})`
      case 'relationship':
        return params.organizationId
          ? sql`(SELECT "grp_ei"."displayName" FROM "EntityInstance" "grp_ei" WHERE "grp_ei"."id" = ${key} AND "grp_ei"."organizationId" = ${params.organizationId})`
          : sql`(SELECT "grp_ei"."displayName" FROM "EntityInstance" "grp_ei" WHERE "grp_ei"."id" = ${key})`
      default:
        // Checkbox ('false' < 'true') and date buckets ('YYYY-MM-DD') order by the key itself.
        return undefined
    }
  }

  // The raw key always closes the order so equal ranks (two records named alike) never interleave.
  const orderByKey = (key: SQL): SQL[] => {
    const rank = rankFor(key)
    return rank ? [ordered(rank), ordered(key)] : [ordered(key)]
  }

  // For RELATIONSHIP with a joined `_grp_rel`, rank directly on `"_grp_rel"."displayName"`
  // instead of running a correlated subquery per row.
  const orderBy = relDisplayNameExpr
    ? [ordered(relDisplayNameExpr), ordered(keyExpr)]
    : orderByKey(keyExpr)

  return { field, joins, keyExpr, orderBy, orderByKey }
}

/**
 * Resolve, validate and build a group order in one step: the entry point both
 * the list and the summary use, so the two can never order groups differently.
 */
export async function resolveGroupOrder(params: {
  organizationId: string
  groupBy: GroupByInput
  context: EntityQueryContext
  timezone?: string
}): Promise<GroupOrder> {
  const { groupBy, context } = params
  const field = resolveGroupField(groupBy.fieldId, context)
  const kind = groupKind(field)

  const timezone = params.timezone ?? 'UTC'
  if (kind === 'datetime') {
    if (!params.timezone) {
      throw new UnprocessableEntityError('A timezone is required to group by a date-time field')
    }
    assertValidTimezone(timezone)
  }

  const actorOrder = kind === 'actor' ? await loadActorGroupOrder(params.organizationId) : undefined
  return buildGroupOrderBy({
    field,
    groupBy,
    context,
    timezone,
    actorOrder,
    organizationId: params.organizationId,
  })
}

/**
 * `WHERE` fragment dropping collapsed groups. `NOT (k = ANY(...))` alone would also
 * drop the null group (NULL comparisons are never true), hence the explicit arms.
 */
export function excludeGroupKeysWhere(keyExpr: SQL, keys: readonly string[]): SQL | undefined {
  if (keys.length === 0) return undefined
  const excludeEmpty = keys.includes(EMPTY_GROUP_KEY)
  const realKeys = [...new Set(keys.filter((k) => k !== EMPTY_GROUP_KEY))]
  if (realKeys.length === 0) return sql`(${keyExpr}) IS NOT NULL`
  const notIn = sql`NOT ((${keyExpr}) = ANY(${textArray(realKeys)}))`
  return excludeEmpty
    ? sql`((${keyExpr}) IS NOT NULL AND ${notIn})`
    : sql`((${keyExpr}) IS NULL OR ${notIn})`
}
