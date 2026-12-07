// packages/lib/src/resources/query-builder/entity-condition-builder.ts

import type { schema } from '@auxx/database'
import { createScopedLogger } from '@auxx/logger'
import { getValueType } from '@auxx/types'
import { getRelatedEntityDefinitionId, type RelationshipConfig } from '@auxx/types/custom-field'
import type { ResourceFieldId } from '@auxx/types/field'
import { parseResourceFieldId } from '@auxx/types/field'
import type { RecordId } from '@auxx/types/resource'
import { getInstanceId } from '@auxx/types/resource'
import { type SQL, sql } from 'drizzle-orm'
import type { Operator } from '../../conditions/operator-definitions'
import { getFieldOutputKey, type ResourceField } from '../registry/field-types'
import { type FieldOptionItem, getFieldOptions } from '../registry/option-helpers'
import { BaseType } from '../types'
import { BaseConditionBuilder, type GenericCondition } from './base-condition-builder'
import {
  buildBetweenSql,
  resolveOlderThanCutoff,
  resolveRelativeDateRange,
} from './relative-date-range'

const logger = createScopedLogger('entity-condition-builder')

/**
 * Context for entity instance queries
 */
export interface EntityQueryContext {
  /** Fields for this entity (from ResourceRegistryService) */
  fields: ResourceField[]
  /** The outer table schema (EntityInstance) for proper column references in subqueries */
  outerTable: typeof schema.EntityInstance
  /**
   * Fields for related entities (for relationship path filtering)
   *
   * Key: relatedEntityDefinitionId
   * Value: Array of ResourceField for that entity
   *
   * Only needed when conditions use relationship paths like ['product:vendor', 'vendor:name']
   */
  relatedEntityFields?: Record<string, ResourceField[]>
}

/**
 * Condition builder for custom entity instances.
 * Queries against FieldValue table using EXISTS subqueries with typed columns
 * (EntityInstance has no fieldValues column — values are in separate FieldValue table).
 *
 * ─────────────────────────────────────────────────────────────────
 * Operator × field-type semantics
 * ─────────────────────────────────────────────────────────────────
 *
 * Write-path invariant
 *   FieldValue rows always carry a real value on their primary column. Every
 *   writer deletes the row when a field is cleared (field-value converters
 *   normalize '' / null → null, field-value-mutations.setValue then deletes
 *   instead of writing a null-valued row). So for custom fields,
 *   "no usable value" ≡ "no row exists for (entity, field)".
 *
 * "is not X" (NULL-correct)
 *   Matches records where the value is ≠ X, including records that have
 *   never had a value set. Implemented in buildTypedConditionSql as:
 *     (NOT EXISTS (row)  OR  EXISTS (row AND <col != X>))
 *   To require a set value that isn't X, combine `not empty` AND `is not X`.
 *
 * "empty" / "not empty"
 *   Custom fields (FieldValue storage):
 *     empty     = NOT EXISTS (row for this entity+field)
 *     not empty = EXISTS (row for this entity+field)
 *   System fields (direct nullable columns on EntityInstance):
 *     text column:  col IS NULL OR col = ''   /   col IS NOT NULL AND col != ''
 *     other columns: col IS NULL   /   col IS NOT NULL
 */
export class EntityConditionBuilder extends BaseConditionBuilder<EntityQueryContext> {
  // ─────────────────────────────────────────────────────────────────
  // ABSTRACT IMPLEMENTATIONS
  // ─────────────────────────────────────────────────────────────────

  protected conditionToSql(
    condition: GenericCondition,
    context: EntityQueryContext
  ): SQL<unknown> | undefined {
    const fieldRef = condition.fieldId

    logger.debug(
      `Processing condition: fieldId=${Array.isArray(fieldRef) ? JSON.stringify(fieldRef) : fieldRef}, operator=${condition.operator}, value=${condition.value}`
    )

    // Case 1: Path array (preferred) - relationship traversal
    if (Array.isArray(fieldRef)) {
      const [firstSegment] = fieldRef
      if (!firstSegment) {
        logger.warn('Empty field path array')
        return undefined
      }

      // Single element array = direct field
      if (fieldRef.length === 1) {
        const { fieldId: fieldKey } = parseResourceFieldId(firstSegment)
        logger.debug(`Processing single-element array as direct field: ${fieldKey}`)
        return this.buildDirectFieldCondition(fieldKey, condition, context)
      }

      // Multi-element array = relationship path
      logger.debug(`Processing relationship path with ${fieldRef.length} elements`)
      return this.buildRelationshipPathCondition(fieldRef, condition, context)
    }

    // Case 2: String reference
    if (typeof fieldRef === 'string') {
      // Legacy dot notation - convert to path
      if (fieldRef.includes('.')) {
        const pathParts = fieldRef.split('.')
        logger.debug(`Converting dot notation '${fieldRef}' to path array`)
        return this.buildRelationshipPathCondition(pathParts, condition, context)
      }

      // Direct field reference (could be ResourceFieldId or plain key)
      const fieldKey = fieldRef.includes(':')
        ? parseResourceFieldId(fieldRef as ResourceFieldId).fieldId
        : fieldRef
      logger.debug(`Processing direct field: ${fieldKey}`)
      return this.buildDirectFieldCondition(fieldKey, condition, context)
    }

    logger.warn(`Invalid field reference type: ${typeof fieldRef}`)
    return undefined
  }

  buildOrderBySql(
    field: string,
    direction: 'asc' | 'desc',
    context: EntityQueryContext
  ): SQL<unknown>[] | undefined {
    const fieldDef = this.resolveFieldRef(field, context)
    if (!fieldDef?.capabilities.sortable || fieldDef.capabilities.hidden) {
      return undefined
    }

    // Fields with actual columns on EntityInstance (createdAt, updatedAt, displayName, etc.)
    if (fieldDef.isSystem && fieldDef.dbColumn) {
      const column = context.outerTable[fieldDef.dbColumn as keyof typeof context.outerTable]
      if (column) {
        const orderSql =
          direction === 'asc' ? sql`${column} ASC NULLS LAST` : sql`${column} DESC NULLS LAST`
        return [orderSql]
      }
      // dbColumn metadata exists but is not a real EntityInstance column
      // (for example ticket_number) — fall through to FieldValue path
    }

    // Custom fields + system fields stored in FieldValue
    const fieldIdForSql = fieldDef.id || field
    const dbFieldType = fieldDef.fieldType || 'TEXT'
    const valueColumn = this.getTypedColumnName(dbFieldType)
    const outerTableId = context.outerTable.id
    const outerOrgId = this.outerOrgIdRef(context)

    const valueSubquery = sql`(
      SELECT ${this.typedValueRef('FieldValue', valueColumn)}
      FROM "FieldValue"
      WHERE "FieldValue"."organizationId" = ${outerOrgId}
        AND "FieldValue"."entityId" = ${outerTableId}
        AND "FieldValue"."fieldId" = ${fieldIdForSql}
      ORDER BY "FieldValue"."sortKey" ASC
      LIMIT 1
    )`

    const orderSql =
      direction === 'asc'
        ? sql`${valueSubquery} ASC NULLS LAST`
        : sql`${valueSubquery} DESC NULLS LAST`

    return [orderSql]
  }

  protected getFieldType(fieldId: string, context: EntityQueryContext): string | undefined {
    const field = this.resolveFieldRef(fieldId, context)
    if (!field) return undefined
    return this.baseTypeToQueryType(field.type)
  }

  protected getFieldOptions(
    fieldId: string,
    context: EntityQueryContext
  ): FieldOptionItem[] | undefined {
    const field = this.resolveFieldRef(fieldId, context)
    return getFieldOptions(field)
  }

  // ─────────────────────────────────────────────────────────────────
  // FIELD RESOLUTION
  // ─────────────────────────────────────────────────────────────────

  /**
   * Resolve a field reference to a ResourceField.
   * Handles: resourceFieldId ("entityDefId:fieldId"), key, or plain id.
   * Public so table grouping resolves its field exactly as `buildOrderBySql` does.
   */
  resolveFieldRef(fieldRef: string, context: EntityQueryContext): ResourceField | undefined {
    // 1. By resourceFieldId (scoped lookup)
    const byRfId = context.fields.find((f) => f.resourceFieldId === fieldRef)
    if (byRfId) return byRfId

    // 2. By output key (stable identifier, e.g., "tag_parent", "contact")
    const byOutputKey = context.fields.find((f) => getFieldOutputKey(f) === fieldRef)
    if (byOutputKey) return byOutputKey

    // 3. By key (backward compat — may be display name for entity-def fields)
    const byKey = context.fields.find((f) => f.key === fieldRef)
    if (byKey) return byKey

    // 4. By id (CUID or static id)
    return context.fields.find((f) => f.id === fieldRef)
  }

  // ─────────────────────────────────────────────────────────────────
  // ENTITY-SPECIFIC HELPERS
  // ─────────────────────────────────────────────────────────────────

  /**
   * Build condition for direct field on this entity
   */
  private buildDirectFieldCondition(
    fieldKey: string,
    condition: GenericCondition,
    context: EntityQueryContext
  ): SQL<unknown> | undefined {
    const field = this.resolveFieldRef(fieldKey, context)
    if (!field) {
      const available = context.fields.map((f) => `${f.key}(${f.id})`).join(', ')
      logger.warn(`Field '${fieldKey}' not found. Available: [${available}]`)
      return undefined
    }

    logger.debug(
      `Found field: key=${field.key}, type=${field.type}, isSystem=${field.isSystem}, dbColumn=${field.dbColumn}, fieldType=${field.fieldType}`
    )

    // Extract ID from object format and transform option labels
    let rawValue = this.extractReferenceId(condition.value)
    const fieldOpts = getFieldOptions(field)
    if (field.type === BaseType.ENUM && fieldOpts.length > 0) {
      rawValue = this.labelToStoredValue(fieldOpts, rawValue)
    }

    // Only use direct column filtering if the column actually exists on EntityInstance
    if (field.isSystem && field.dbColumn) {
      const column = context.outerTable[field.dbColumn as keyof typeof context.outerTable]
      if (column) {
        logger.debug(`Building system field condition for column: ${field.dbColumn}`)
        return this.buildSystemFieldCondition(
          field.dbColumn,
          condition.operator,
          rawValue,
          field.type,
          context
        )
      }
      // dbColumn metadata exists but is not a real EntityInstance column
      // (for example ticket_number) — fall through to FieldValue path
    }

    // Custom fields + system fields stored in FieldValue table
    const fieldIdForSql = field.id || fieldKey
    const fieldType = this.baseTypeToQueryType(field.type)
    const dbFieldType = field.fieldType || 'TEXT'

    logger.debug(
      `Building custom field condition SQL: fieldIdForSql=${fieldIdForSql}, operator=${condition.operator}, value=${rawValue}, fieldType=${fieldType}, dbFieldType=${dbFieldType}`
    )

    return this.buildTypedConditionSql(
      condition.operator,
      fieldIdForSql,
      rawValue,
      fieldType,
      dbFieldType,
      context
    )
  }

  /**
   * Build condition for system fields (columns on EntityInstance table)
   * These fields are queried directly without EXISTS subquery
   */
  private buildSystemFieldCondition(
    dbColumn: string,
    operator: Operator,
    rawValue: unknown,
    fieldType: BaseType,
    context: EntityQueryContext
  ): SQL<unknown> | undefined {
    const column = context.outerTable[dbColumn as keyof typeof context.outerTable]

    if (!column) {
      logger.warn(`System column '${dbColumn}' not found on EntityInstance table`)
      return undefined
    }

    logger.debug(
      `Building SQL for system field: column=${dbColumn}, operator=${operator}, value=${rawValue}`
    )

    // Handle date operators
    if (fieldType === BaseType.DATE || fieldType === BaseType.DATETIME) {
      switch (operator) {
        case 'before':
          return sql`${column} < ${String(rawValue)}`
        case 'after':
          return sql`${column} > ${String(rawValue)}`
        case 'between':
          return buildBetweenSql(sql`${column}`, rawValue)
        case 'is':
          return sql`${column}::date = ${String(rawValue)}::date`
        case 'is not':
          // NULL-correct: "not X" includes rows where the value is unset.
          return sql`(${column} IS NULL OR ${column}::date != ${String(rawValue)}::date)`
        case 'empty':
          return sql`${column} IS NULL`
        case 'not empty':
          return sql`${column} IS NOT NULL`
        case 'today':
        case 'yesterday':
        case 'this_week':
        case 'this_month':
        case 'within_days': {
          const range = resolveRelativeDateRange(operator, rawValue)
          if (!range) return undefined
          return sql`${column} >= ${range.start.toISOString()} AND ${column} < ${range.end.toISOString()}`
        }
        case 'older_than_days': {
          const cutoff = resolveOlderThanCutoff(rawValue)
          if (!cutoff) return undefined
          return sql`${column} < ${cutoff.toISOString()}`
        }
        default:
          logger.warn(`Operator '${operator}' not supported for date system fields`)
          return undefined
      }
    }

    // Handle string operators
    if (fieldType === BaseType.STRING) {
      switch (operator) {
        case 'is':
          return rawValue === null || rawValue === undefined
            ? sql`${column} IS NULL`
            : sql`${column} = ${String(rawValue)}`
        case 'is not':
          // NULL-correct: "not X" includes rows where the value is unset.
          return rawValue === null || rawValue === undefined
            ? sql`${column} IS NOT NULL`
            : sql`(${column} IS NULL OR ${column} != ${String(rawValue)})`
        case 'contains':
          return sql`${column}::text ILIKE ${'%' + String(rawValue ?? '') + '%'}`
        case 'not contains':
          return sql`${column}::text NOT ILIKE ${'%' + String(rawValue ?? '') + '%'}`
        case 'starts with':
          return sql`${column}::text ILIKE ${String(rawValue ?? '') + '%'}`
        case 'ends with':
          return sql`${column}::text ILIKE ${'%' + String(rawValue ?? '')}`
        case 'in': {
          const values = Array.isArray(rawValue) ? rawValue : [rawValue]
          if (!values.length) return undefined
          return sql`${column} IN ${values.map((v) => String(v))}`
        }
        case 'not in': {
          const values = Array.isArray(rawValue) ? rawValue : [rawValue]
          if (!values.length) return undefined
          return sql`${column} NOT IN ${values.map((v) => String(v))}`
        }
        case 'empty':
          return sql`(${column} IS NULL OR ${column}::text = '')`
        case 'not empty':
          return sql`(${column} IS NOT NULL AND ${column}::text != '')`
        default:
          logger.warn(`Operator '${operator}' not supported for string system fields`)
          return rawValue === null || rawValue === undefined
            ? undefined
            : sql`${column} = ${String(rawValue)}`
      }
    }

    // Fallback for other types
    logger.warn(`System field type '${fieldType}' not fully implemented, using basic equality`)
    return rawValue === null || rawValue === undefined
      ? sql`${column} IS NULL`
      : sql`${column} = ${String(rawValue)}`
  }

  /**
   * Build condition for related entity's field using ResourceFieldId path array
   *
   * @param path - Field path array of ResourceFieldIds or plain keys
   *   e.g., ['product:vendor', 'vendor:name'] or ['vendor', 'name'] (legacy)
   * @param condition - The condition with operator and value
   * @param context - Entity query context
   *
   * @example
   * // Single level: products where vendor.name contains 'Peter'
   * buildRelationshipPathCondition(
   *   ['product:vendor', 'vendor:name'],
   *   { operator: 'contains', value: 'Peter' },
   *   context
   * )
   *
   * // Multi-level: products where vendor.country.code is 'US' (Phase 2)
   * buildRelationshipPathCondition(
   *   ['product:vendor', 'vendor:country', 'country:code'],
   *   { operator: 'is', value: 'US' },
   *   context
   * )
   */
  private buildRelationshipPathCondition(
    path: (ResourceFieldId | string)[],
    condition: GenericCondition,
    context: EntityQueryContext
  ): SQL<unknown> | undefined {
    logger.debug(`Building relationship path condition for path: ${JSON.stringify(path)}`)

    if (path.length < 2) {
      logger.warn(`Relationship path must have at least 2 elements, got: ${path.length}`)
      return undefined
    }

    // For Phase 1, support only 1-level nesting (2 elements: relationship + field)
    if (path.length > 2) {
      logger.warn(`Multi-level paths not yet supported. Path length: ${path.length}`)
      return undefined
    }

    const [relationshipRef, targetRef] = path
    logger.debug(`Relationship field: ${relationshipRef}, target field: ${targetRef}`)

    // Parse field keys from references (handle both ResourceFieldId and plain string)
    const relationshipFieldKey =
      typeof relationshipRef === 'string' && relationshipRef.includes(':')
        ? parseResourceFieldId(relationshipRef as ResourceFieldId).fieldId
        : relationshipRef

    const targetFieldKey =
      typeof targetRef === 'string' && targetRef.includes(':')
        ? parseResourceFieldId(targetRef as ResourceFieldId).fieldId
        : targetRef

    // Find the relationship field on the source entity
    const relationshipField = context.fields.find(
      (f) => f.key === relationshipFieldKey || (f.id && f.id === relationshipFieldKey)
    )

    if (!relationshipField) {
      logger.warn(`Relationship field '${relationshipFieldKey}' not found on entity`)
      return undefined
    }

    if (relationshipField.type !== BaseType.RELATION) {
      logger.warn(
        `Field '${relationshipFieldKey}' is not a relationship (type: ${relationshipField.type})`
      )
      return undefined
    }

    // Get related entity definition ID using helper
    const relatedEntityDefId = relationshipField.relationship
      ? getRelatedEntityDefinitionId(relationshipField.relationship as RelationshipConfig)
      : null
    if (!relatedEntityDefId) {
      logger.warn(`No related entity definition for '${relationshipFieldKey}'`)
      return undefined
    }

    logger.debug(`Found relationship pointing to entity: ${relatedEntityDefId}`)

    // Validate path if using ResourceFieldId format
    if (typeof targetRef === 'string' && targetRef.includes(':')) {
      const { entityDefinitionId: targetEntity } = parseResourceFieldId(
        targetRef as ResourceFieldId
      )
      if (relatedEntityDefId !== targetEntity) {
        logger.warn(
          `Path validation failed: relationship '${relationshipRef}' ` +
            `points to '${relatedEntityDefId}' but next step expects '${targetEntity}'`
        )
        return undefined
      }
    }

    // Get fields for the related entity
    const relatedFields = this.getRelatedEntityFields(relatedEntityDefId, context)
    if (!relatedFields) {
      logger.warn(
        `Related entity fields for '${relatedEntityDefId}' not pre-populated in context. ` +
          `This means extractRequiredRelatedEntities() missed this relationship.`
      )
      return undefined
    }

    logger.debug(`Found ${relatedFields.length} fields for related entity '${relatedEntityDefId}'`)

    const relatedField = relatedFields.find(
      (f) => f.key === targetFieldKey || (f.id && f.id === targetFieldKey)
    )

    if (!relatedField) {
      logger.warn(`Target field '${targetFieldKey}' not found on entity '${relatedEntityDefId}'`)
      return undefined
    }

    logger.debug(
      `Building nested query for relationship: ${relationshipField.key} -> ${relatedField.key}`
    )

    // Build nested EXISTS query
    return this.buildNestedRelationshipQuery(
      relationshipField,
      relatedField,
      condition.operator,
      condition.value,
      context
    )
  }

  /**
   * Build nested EXISTS query for related entity field filtering
   *
   * Generates SQL pattern:
   * EXISTS (
   *   SELECT 1 FROM FieldValue rel
   *   WHERE rel.entityId = product.id
   *     AND rel.fieldId = 'vendor_field_id'
   *     AND EXISTS (
   *       SELECT 1 FROM FieldValue related
   *       WHERE related.entityId = rel.relatedEntityId
   *         AND related.fieldId = 'name_field_id'
   *         AND related.valueText ILIKE '%peter%'
   *     )
   * )
   */
  private buildNestedRelationshipQuery(
    relationshipField: ResourceField,
    relatedField: ResourceField,
    operator: Operator,
    rawValue: unknown,
    context: EntityQueryContext
  ): SQL<unknown> | undefined {
    const outerTableId = context.outerTable.id
    const relationshipFieldId = relationshipField.id || relationshipField.key
    const relatedFieldId = relatedField.id || relatedField.key

    // Extract value and transform if needed
    let value = this.extractReferenceId(rawValue)
    const relatedFieldOpts = getFieldOptions(relatedField)
    if (relatedField.type === BaseType.ENUM && relatedFieldOpts.length > 0) {
      value = this.labelToStoredValue(relatedFieldOpts, value)
    }

    // Determine which typed column to use for related field
    const relatedFieldType = relatedField.fieldType || this.fieldTypeToDbType(relatedField.type)
    const relatedColumnName = this.getTypedColumnName(relatedFieldType)

    // Build the value condition SQL directly for the related field
    const relatedValueCondition = this.buildRelatedFieldValueCondition(
      operator,
      value,
      relatedColumnName
    )

    if (!relatedValueCondition) {
      logger.warn(`Failed to build value condition for operator '${operator}'`)
      return undefined
    }

    // Build nested EXISTS with relationship traversal
    const outerOrgId = this.outerOrgIdRef(context)
    return sql`EXISTS (
      SELECT 1 FROM "FieldValue" rel
      WHERE rel."organizationId" = ${outerOrgId}
        AND rel."entityId" = ${outerTableId}
        AND rel."fieldId" = ${relationshipFieldId}
        AND EXISTS (
          SELECT 1 FROM "FieldValue" related
          WHERE related."organizationId" = ${outerOrgId}
            AND related."entityId" = rel."relatedEntityId"
            AND related."fieldId" = ${relatedFieldId}
            AND ${relatedValueCondition}
        )
    )`
  }

  /**
   * Build value condition for related field in nested query
   * Similar to buildTypedValueCondition but uses 'related' table alias
   */
  private buildRelatedFieldValueCondition(
    operator: Operator,
    rawValue: unknown,
    columnName: string
  ): SQL<unknown> | undefined {
    const valueCol = this.typedValueRef('related', columnName)

    // Handle optionId fields (MULTI_SELECT, TAGS)
    if (columnName === 'optionId') {
      switch (operator) {
        case 'is':
          return rawValue === null || rawValue === undefined
            ? sql`${valueCol} IS NULL`
            : sql`${valueCol} = ${String(rawValue)}`
        case 'is not':
          return rawValue === null || rawValue === undefined
            ? sql`${valueCol} IS NOT NULL`
            : sql`${valueCol} != ${String(rawValue)}`
        case 'contains':
          return sql`${valueCol} = ${String(rawValue)}`
        case 'not contains':
          return sql`${valueCol} != ${String(rawValue)}`
        case 'in': {
          const values = Array.isArray(rawValue) ? rawValue : [rawValue]
          if (!values.length) return undefined
          const conditions = values.map((v) => sql`${valueCol} = ${String(v)}`)
          return conditions.length === 1 ? conditions[0] : sql`(${sql.join(conditions, sql` OR `)})`
        }
        case 'not in': {
          const values = Array.isArray(rawValue) ? rawValue : [rawValue]
          if (!values.length) return undefined
          const conditions = values.map((v) => sql`${valueCol} != ${String(v)}`)
          return conditions.length === 1
            ? conditions[0]
            : sql`(${sql.join(conditions, sql` AND `)})`
        }
        case 'not empty':
          return sql`true`
        default:
          logger.warn(`Operator '${operator}' not supported for optionId fields`)
          return undefined
      }
    }

    // Handle relatedEntityId fields (RELATIONSHIP)
    if (columnName === 'relatedEntityId') {
      rawValue = this.normalizeRelationshipValue(rawValue)
      switch (operator) {
        case 'is':
          return rawValue === null || rawValue === undefined
            ? sql`${valueCol} IS NULL`
            : sql`${valueCol} = ${String(rawValue)}`
        case 'is not':
          return rawValue === null || rawValue === undefined
            ? sql`${valueCol} IS NOT NULL`
            : sql`${valueCol} != ${String(rawValue)}`
        case 'in': {
          const values = Array.isArray(rawValue) ? rawValue : [rawValue]
          if (!values.length) return undefined
          const conditions = values.map((v) => sql`${valueCol} = ${String(v)}`)
          return conditions.length === 1 ? conditions[0] : sql`(${sql.join(conditions, sql` OR `)})`
        }
        case 'not in': {
          const values = Array.isArray(rawValue) ? rawValue : [rawValue]
          if (!values.length) return undefined
          const conditions = values.map((v) => sql`${valueCol} != ${String(v)}`)
          return conditions.length === 1
            ? conditions[0]
            : sql`(${sql.join(conditions, sql` AND `)})`
        }
        case 'not empty':
          return sql`true`
        default:
          logger.warn(`Operator '${operator}' not supported for relatedEntityId fields`)
          return undefined
      }
    }

    // Handle date columns with day-level comparison
    if (columnName === 'valueDate') {
      const dateCol = sql.raw(`related."valueDate"`)
      switch (operator) {
        case 'is':
          return rawValue === null || rawValue === undefined
            ? sql`${dateCol} IS NULL`
            : sql`${dateCol}::date = ${String(rawValue)}::date`
        case 'is not':
          return rawValue === null || rawValue === undefined
            ? sql`${dateCol} IS NOT NULL`
            : sql`${dateCol}::date != ${String(rawValue)}::date`
        case 'between':
          return buildBetweenSql(dateCol, rawValue)
        case 'today':
        case 'yesterday':
        case 'this_week':
        case 'this_month':
        case 'within_days': {
          const range = resolveRelativeDateRange(operator, rawValue)
          if (!range) return undefined
          return sql`${dateCol} >= ${range.start.toISOString()} AND ${dateCol} < ${range.end.toISOString()}`
        }
        case 'older_than_days': {
          const cutoff = resolveOlderThanCutoff(rawValue)
          if (!cutoff) return undefined
          return sql`${dateCol} < ${cutoff.toISOString()}`
        }
      }
    }

    // Handle other typed fields
    switch (operator) {
      case 'is':
        return rawValue === null || rawValue === undefined
          ? sql`${valueCol} IS NULL`
          : sql`${valueCol} = ${String(rawValue)}`
      case 'is not':
        return rawValue === null || rawValue === undefined
          ? sql`${valueCol} IS NOT NULL`
          : sql`${valueCol} != ${String(rawValue)}`
      case 'contains':
        return sql`${valueCol}::text ILIKE ${'%' + String(rawValue ?? '') + '%'}`
      case 'not contains':
        return sql`${valueCol}::text NOT ILIKE ${'%' + String(rawValue ?? '') + '%'}`
      case 'starts with':
        return sql`${valueCol}::text ILIKE ${String(rawValue ?? '') + '%'}`
      case 'ends with':
        return sql`${valueCol}::text ILIKE ${'%' + String(rawValue ?? '')}`
      case '>':
        return sql`${sql.raw(`related."valueNumber"`)} > ${Number(rawValue)}`
      case '<':
        return sql`${sql.raw(`related."valueNumber"`)} < ${Number(rawValue)}`
      case '>=':
        return sql`${sql.raw(`related."valueNumber"`)} >= ${Number(rawValue)}`
      case '<=':
        return sql`${sql.raw(`related."valueNumber"`)} <= ${Number(rawValue)}`
      case 'before': {
        logger.debug(`Building 'before' date condition for related field with value: ${rawValue}`)
        const dateCol = sql.raw(`related."valueDate"`)
        return sql`${dateCol} < ${String(rawValue)}`
      }
      case 'after': {
        logger.debug(`Building 'after' date condition for related field with value: ${rawValue}`)
        const dateCol = sql.raw(`related."valueDate"`)
        return sql`${dateCol} > ${String(rawValue)}`
      }
      case 'in': {
        const values = Array.isArray(rawValue) ? rawValue : [rawValue]
        if (!values.length) return undefined
        const conditions = values.map((v) => sql`${valueCol} = ${String(v)}`)
        return conditions.length === 1 ? conditions[0] : sql`(${sql.join(conditions, sql` OR `)})`
      }
      case 'not in': {
        const values = Array.isArray(rawValue) ? rawValue : [rawValue]
        if (!values.length) return undefined
        const conditions = values.map((v) => sql`${valueCol} != ${String(v)}`)
        return conditions.length === 1 ? conditions[0] : sql`(${sql.join(conditions, sql` AND `)})`
      }
      case 'empty':
        return sql`(${valueCol} IS NULL OR ${valueCol}::text = '')`
      case 'not empty':
        return sql`(${valueCol} IS NOT NULL AND ${valueCol}::text != '')`
      default:
        logger.warn(`Unknown operator '${operator}' for related field value condition`)
        return rawValue === null || rawValue === undefined
          ? undefined
          : sql`${valueCol} = ${String(rawValue)}`
    }
  }

  /**
   * Get fields for a related entity definition.
   * Must be provided via context.relatedEntityFields
   */
  private getRelatedEntityFields(
    relatedEntityDefId: string,
    context: EntityQueryContext
  ): ResourceField[] | undefined {
    return context.relatedEntityFields?.[relatedEntityDefId]
  }

  /**
   * Convert BaseType to database field type
   */
  private fieldTypeToDbType(baseType: BaseType): string {
    switch (baseType) {
      case BaseType.STRING:
      case BaseType.EMAIL:
      case BaseType.PHONE:
      case BaseType.URL:
        return 'TEXT'
      case BaseType.NUMBER:
      case BaseType.CURRENCY:
        return 'NUMBER'
      case BaseType.BOOLEAN:
        return 'BOOLEAN'
      case BaseType.DATE:
      case BaseType.DATETIME:
        return 'DATE'
      case BaseType.ENUM:
        return 'SINGLE_SELECT'
      case BaseType.RELATION:
        return 'RELATIONSHIP'
      case BaseType.ACTOR:
        return 'ACTOR'
      default:
        return 'TEXT'
    }
  }

  /**
   * Get the FieldValue column name for a database field type.
   *
   * IMPORTANT: For MULTI_SELECT and TAGS, each selected option is stored
   * as a SEPARATE FieldValue row with optionId. The EXISTS subquery will
   * match ANY row that satisfies the condition.
   */
  /**
   * A qualified SQL reference to a row's typed value column.
   *
   * `valueJson` is an ENVELOPE (`{ v, meta }`), so a json-typed comparison must
   * target `->'v'` — the value — never the envelope. Comparing the envelope
   * silently matches nothing, and the failure is typecheck-clean.
   */
  /**
   * Reference to the outer EntityInstance table's organizationId column for
   * scoping FieldValue subqueries to the same tenant (enables index use on
   * `(organizationId, entityId, fieldId)`).
   */
  private outerOrgIdRef(context: EntityQueryContext): SQL<unknown> {
    return context.outerTable.organizationId
      ? sql`${context.outerTable.organizationId}`
      : sql.raw('"EntityInstance"."organizationId"')
  }

  private typedValueRef(tableAlias: string, columnName: string): SQL<unknown> {
    return columnName === 'valueJson'
      ? sql.raw(`"${tableAlias}"."valueJson"->'v'`)
      : sql.raw(`"${tableAlias}"."${columnName}"`)
  }

  private getTypedColumnName(dbFieldType: string): string {
    const valueType = getValueType(dbFieldType)
    switch (valueType) {
      case 'text':
        return 'valueText'
      case 'number':
        return 'valueNumber'
      case 'boolean':
        return 'valueBoolean'
      case 'date':
        return 'valueDate'
      case 'json':
        return 'valueJson'
      case 'option':
        return 'optionId' // MULTI_SELECT, TAGS (multi-row storage)
      case 'relationship':
        return 'relatedEntityId'
      case 'actor':
        return 'actorId'
      default:
        return 'valueText'
    }
  }

  /**
   * Build SQL for entity field conditions using EXISTS subquery against FieldValue table
   * EntityInstance has no fieldValues column - values are stored in separate FieldValue table
   *
   * @param operator - The condition operator (e.g., 'is', 'contains')
   * @param fieldId - The database field ID (already resolved from field.key to field.id)
   * @param rawValue - The value to compare against
   * @param fieldType - The field type for type-specific handling
   * @param dbFieldType - The database field type (e.g., 'TEXT', 'NUMBER')
   * @param context - Query context with outer table reference
   */
  private buildTypedConditionSql(
    operator: Operator,
    fieldId: string,
    rawValue: unknown,
    fieldType: string,
    dbFieldType: string,
    context: EntityQueryContext
  ): SQL<unknown> | undefined {
    // Keep outer table as Drizzle column reference for correct alias resolution
    const outerTableId = context.outerTable.id
    const outerOrgId = this.outerOrgIdRef(context)

    // Handle 'empty' / 'not empty' for custom fields.
    // FieldValue write-path invariant: rows are deleted when their value is
    // cleared (text converters normalize '' → null → delete; select / number /
    // date / relationship paths likewise insert only when a real value is
    // present). So "empty" == "no FieldValue row exists for (entity, field)",
    // and "not empty" is its complement. No in-row NULL check needed.
    if (operator === 'empty') {
      return sql`NOT EXISTS (
        SELECT 1 FROM "FieldValue"
        WHERE "FieldValue"."organizationId" = ${outerOrgId}
          AND "FieldValue"."entityId" = ${outerTableId}
          AND "FieldValue"."fieldId" = ${fieldId}
      )`
    }
    if (operator === 'not empty') {
      return sql`EXISTS (
        SELECT 1 FROM "FieldValue"
        WHERE "FieldValue"."organizationId" = ${outerOrgId}
          AND "FieldValue"."entityId" = ${outerTableId}
          AND "FieldValue"."fieldId" = ${fieldId}
      )`
    }

    // Handle 'is not' at the outer level — the no-row case matters here.
    // "is not X" must also match records that have NO FieldValue row for this
    // field (= unset). A bare EXISTS(... AND value != X) would exclude unset
    // rows. Wrap with NOT EXISTS (...) OR EXISTS (... AND <value condition>).
    if (operator === 'is not') {
      const valueCondition = this.buildTypedValueCondition(operator, rawValue, dbFieldType)
      if (!valueCondition) return undefined
      return sql`(
        NOT EXISTS (
          SELECT 1 FROM "FieldValue"
          WHERE "FieldValue"."organizationId" = ${outerOrgId}
            AND "FieldValue"."entityId" = ${outerTableId}
            AND "FieldValue"."fieldId" = ${fieldId}
        )
        OR EXISTS (
          SELECT 1 FROM "FieldValue"
          WHERE "FieldValue"."organizationId" = ${outerOrgId}
            AND "FieldValue"."entityId" = ${outerTableId}
            AND "FieldValue"."fieldId" = ${fieldId}
            AND ${valueCondition}
        )
      )`
    }

    // Build value condition for other operators
    const valueCondition = this.buildTypedValueCondition(operator, rawValue, dbFieldType)
    if (!valueCondition) return undefined

    // Build EXISTS subquery
    return sql`EXISTS (
      SELECT 1 FROM "FieldValue"
      WHERE "FieldValue"."organizationId" = ${outerOrgId}
        AND "FieldValue"."entityId" = ${outerTableId}
        AND "FieldValue"."fieldId" = ${fieldId}
        AND ${valueCondition}
    )`
  }

  /**
   * Build value condition for FieldValue typed columns.
   *
   * IMPORTANT: For MULTI_SELECT and TAGS, each selected option is stored
   * as a SEPARATE FieldValue row with optionId. The EXISTS subquery will
   * match ANY row that satisfies the condition.
   */
  private normalizeRelationshipValue(value: unknown): unknown {
    if (Array.isArray(value)) {
      return value.map((v) =>
        typeof v === 'string' && v.includes(':') ? getInstanceId(v as RecordId) : v
      )
    }
    if (typeof value === 'string' && value.includes(':')) {
      return getInstanceId(value as RecordId)
    }
    return value
  }

  private buildTypedValueCondition(
    operator: Operator,
    rawValue: unknown,
    dbFieldType: string
  ): SQL<unknown> | undefined {
    const columnName = this.getTypedColumnName(dbFieldType)
    const valueCol = this.typedValueRef('FieldValue', columnName)

    // Strip entityDefinitionId: prefix from RecordId values for RELATIONSHIP fields
    if (columnName === 'relatedEntityId') {
      rawValue = this.normalizeRelationshipValue(rawValue)
    }

    // ========================================
    // MULTI-VALUE OPTION FIELDS (MULTI_SELECT, TAGS)
    // These store each option as a separate row with optionId
    // ========================================
    if (columnName === 'optionId') {
      switch (operator) {
        case 'is': {
          // Check if ANY row has this optionId (for single selection)
          if (rawValue === null || rawValue === undefined) {
            return sql`${valueCol} IS NULL`
          }
          return sql`${valueCol} = ${String(rawValue)}`
        }

        case 'is not': {
          // Produces the value predicate for the outer `is not` Layer B wrap
          // in buildTypedConditionSql. Rows always have a real optionId under
          // the write-path invariant, so a simple inequality is sufficient.
          if (rawValue === null || rawValue === undefined) {
            return sql`${valueCol} IS NOT NULL`
          }
          return sql`${valueCol} != ${String(rawValue)}`
        }

        case 'contains': {
          // Check if ANY row has this optionId (for multi-selection)
          return sql`${valueCol} = ${String(rawValue)}`
        }

        case 'not contains': {
          // Check if NO row has this optionId
          return sql`${valueCol} != ${String(rawValue)}`
        }

        case 'in': {
          // Check if ANY row has optionId in the list
          const values = Array.isArray(rawValue) ? rawValue : [rawValue]
          if (!values.length) return undefined
          const conditions = values.map((v) => sql`${valueCol} = ${String(v)}`)
          return conditions.length === 1 ? conditions[0] : sql`(${sql.join(conditions, sql` OR `)})`
        }

        case 'not in': {
          // Check if NO row has optionId in the list
          const values = Array.isArray(rawValue) ? rawValue : [rawValue]
          if (!values.length) return undefined
          const conditions = values.map((v) => sql`${valueCol} != ${String(v)}`)
          return conditions.length === 1
            ? conditions[0]
            : sql`(${sql.join(conditions, sql` AND `)})`
        }

        case 'empty': {
          // Unreachable — outer buildTypedConditionSql short-circuits 'empty'
          // to a bare `NOT EXISTS (row)` under the FieldValue write-path
          // invariant (cleared values delete their row).
          return sql`false`
        }

        case 'not empty': {
          // Unreachable — outer buildTypedConditionSql short-circuits.
          return sql`true`
        }

        default: {
          logger.warn(`Operator '${operator}' not supported for optionId fields`)
          return undefined
        }
      }
    }

    // ========================================
    // DATE FIELDS - use day-level comparison for is/is not
    // ========================================
    if (columnName === 'valueDate') {
      const dateCol = sql.raw(`"FieldValue"."valueDate"`)
      switch (operator) {
        case 'is':
        case 'on_date':
          return rawValue === null || rawValue === undefined
            ? sql`${dateCol} IS NULL`
            : sql`${dateCol}::date = ${String(rawValue)}::date`
        case 'is not':
        case 'not_on_date':
          // Produces the value predicate for the outer `is not` Layer B wrap.
          // Rows always have a real valueDate under the write-path invariant.
          return rawValue === null || rawValue === undefined
            ? sql`${dateCol} IS NOT NULL`
            : sql`${dateCol}::date != ${String(rawValue)}::date`
        case 'before':
          return sql`${dateCol} < ${String(rawValue)}`
        case 'after':
          return sql`${dateCol} > ${String(rawValue)}`
        case 'between':
          return buildBetweenSql(dateCol, rawValue)
        case 'today':
        case 'yesterday':
        case 'this_week':
        case 'this_month':
        case 'within_days': {
          const range = resolveRelativeDateRange(operator, rawValue)
          if (!range) return undefined
          return sql`${dateCol} >= ${range.start.toISOString()} AND ${dateCol} < ${range.end.toISOString()}`
        }
        case 'older_than_days': {
          const cutoff = resolveOlderThanCutoff(rawValue)
          if (!cutoff) return undefined
          return sql`${dateCol} < ${cutoff.toISOString()}`
        }
      }
    }

    // ===== EXISTING CODE FOR OTHER FIELD TYPES =====
    switch (operator) {
      // ===== EQUALITY =====
      case 'is': {
        if (rawValue === null || rawValue === undefined) {
          return sql`${valueCol} IS NULL`
        }
        return this.buildTypedEquality(valueCol, rawValue, dbFieldType)
      }

      case 'is not': {
        // Produces the value predicate for the outer `is not` Layer B wrap.
        // Rows always have a real value under the write-path invariant.
        if (rawValue === null || rawValue === undefined) {
          return sql`${valueCol} IS NOT NULL`
        }
        return this.buildTypedInequality(valueCol, rawValue, dbFieldType)
      }

      // ===== STRING (text columns only) =====
      case 'contains': {
        return sql`${valueCol}::text ILIKE ${'%' + String(rawValue ?? '') + '%'}`
      }

      case 'not contains': {
        return sql`${valueCol}::text NOT ILIKE ${'%' + String(rawValue ?? '') + '%'}`
      }

      case 'starts with': {
        return sql`${valueCol}::text ILIKE ${String(rawValue ?? '') + '%'}`
      }

      case 'ends with': {
        return sql`${valueCol}::text ILIKE ${'%' + String(rawValue ?? '')}`
      }

      // ===== COMPARISON (numeric columns) =====
      case '>': {
        const numCol = sql.raw(`"FieldValue"."valueNumber"`)
        return sql`${numCol} > ${Number(rawValue)}`
      }

      case '<': {
        const numCol = sql.raw(`"FieldValue"."valueNumber"`)
        return sql`${numCol} < ${Number(rawValue)}`
      }

      case '>=': {
        const numCol = sql.raw(`"FieldValue"."valueNumber"`)
        return sql`${numCol} >= ${Number(rawValue)}`
      }

      case '<=': {
        const numCol = sql.raw(`"FieldValue"."valueNumber"`)
        return sql`${numCol} <= ${Number(rawValue)}`
      }

      // ===== DATE OPERATORS =====
      case 'before': {
        logger.debug(`Building 'before' date condition with value: ${rawValue}`)
        const dateCol = sql.raw(`"FieldValue"."valueDate"`)
        return sql`${dateCol} < ${String(rawValue)}`
      }

      case 'after': {
        logger.debug(`Building 'after' date condition with value: ${rawValue}`)
        const dateCol = sql.raw(`"FieldValue"."valueDate"`)
        return sql`${dateCol} > ${String(rawValue)}`
      }

      // ===== SET =====
      case 'in': {
        const values = Array.isArray(rawValue) ? rawValue : [rawValue]
        if (!values.length) return undefined
        const conditions = values.map((v) => this.buildTypedEquality(valueCol, v, dbFieldType))
        return conditions.length === 1
          ? conditions[0]
          : sql`(${sql.join(conditions.filter(Boolean) as SQL[], sql` OR `)})`
      }

      case 'not in': {
        const values = Array.isArray(rawValue) ? rawValue : [rawValue]
        if (!values.length) return undefined
        const conditions = values.map((v) => this.buildTypedInequality(valueCol, v, dbFieldType))
        return conditions.length === 1
          ? conditions[0]
          : sql`(${sql.join(conditions.filter(Boolean) as SQL[], sql` AND `)})`
      }

      // ===== EXISTENCE =====
      case 'empty': {
        // Unreachable — outer buildTypedConditionSql short-circuits 'empty' to
        // a bare `NOT EXISTS (row)` under the FieldValue write-path invariant.
        return sql`false`
      }

      case 'not empty': {
        // Unreachable — outer buildTypedConditionSql short-circuits.
        return sql`true`
      }

      default: {
        logger.warn(`Unknown operator '${operator}' for entity field value condition`)
        if (rawValue === null || rawValue === undefined) return undefined
        return this.buildTypedEquality(valueCol, rawValue, dbFieldType)
      }
    }
  }

  /**
   * Build typed equality condition based on value type.
   */
  private buildTypedEquality(
    valueCol: ReturnType<typeof sql.raw>,
    rawValue: unknown,
    dbFieldType: string
  ): SQL<unknown> {
    const valueType = getValueType(dbFieldType)

    switch (valueType) {
      case 'number':
        return sql`${valueCol} = ${Number(rawValue)}`
      case 'boolean':
        return sql`${valueCol} = ${Boolean(rawValue)}`
      case 'date':
        return sql`${valueCol} = ${String(rawValue)}`
      default:
        return sql`${valueCol} = ${String(rawValue)}`
    }
  }

  /**
   * Build typed inequality condition based on value type.
   */
  private buildTypedInequality(
    valueCol: ReturnType<typeof sql.raw>,
    rawValue: unknown,
    dbFieldType: string
  ): SQL<unknown> {
    const valueType = getValueType(dbFieldType)

    switch (valueType) {
      case 'number':
        return sql`${valueCol} != ${Number(rawValue)}`
      case 'boolean':
        return sql`${valueCol} != ${Boolean(rawValue)}`
      case 'date':
        return sql`${valueCol} != ${String(rawValue)}`
      default:
        return sql`${valueCol} != ${String(rawValue)}`
    }
  }
}

// Export singleton instance
export const entityConditionBuilder = new EntityConditionBuilder()
