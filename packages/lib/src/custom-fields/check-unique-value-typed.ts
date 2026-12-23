// packages/lib/src/custom-fields/check-unique-value-typed.ts

import { type Database, database, schema, type Transaction } from '@auxx/database'
import type { TypedFieldValueInput } from '@auxx/types'
import { and, eq, inArray, isNull, ne, or, type SQL, sql } from 'drizzle-orm'
import { UniqueValueConflictError } from '../errors'
import { parseRecordId } from '../resources/resource-id'

function formatConflictingValue(value: TypedFieldValueInput): string {
  if (value.type === 'option') return value.optionId
  if (value.type === 'relationship') return value.recordId
  if ('value' in value) return String(value.value)
  return JSON.stringify(value)
}

/**
 * Input for checking if a value is unique for a field.
 *
 * `FieldValue.fieldId` is an FK to `CustomField.id` (a primary key), so
 * `fieldId` + `organizationId` alone pin the exact field. The check
 * deliberately takes NO `modelType`/`entityDefinitionId` scope: seeded
 * system fields carry their entity type as `CustomField.modelType`
 * (e.g. `'contact'`) while callers deriving a scope from the record's
 * def id get `'entity'` — a mismatched predicate silently emptied the
 * query and let duplicates through the `fieldValue.set` door.
 */
export interface CheckUniqueValueTypedInput {
  fieldId: string
  value: TypedFieldValueInput | TypedFieldValueInput[] | null
  organizationId: string
  excludeEntityId?: string
}

/**
 * Check if a typed field value is unique within its scope.
 * Uses the new FieldValue table with typed columns.
 *
 * Array inputs (multi-value fields, `options.multi`) are checked PER VALUE —
 * every element must be unique org-wide. Archived records are excluded (merge
 * archives sources whose FieldValue rows survive; counting them would
 * false-conflict edits of the surviving record).
 *
 * @param input - Check parameters
 * @returns True if value is unique, throws {@link UniqueValueConflictError} if not
 */
export async function checkUniqueValueTyped(
  input: CheckUniqueValueTypedInput,
  db: Database | Transaction = database
): Promise<boolean> {
  const { fieldId, value, organizationId, excludeEntityId } = input

  // Null values are always allowed (no uniqueness constraint)
  if (value === null) {
    return true
  }

  // Multi-value fields: batch elements per typed column into a single `inArray`
  // query instead of N sequential queries. This is the panel/bulk-edit door's
  // ONLY uniqueness gate for arrays — returning true here would let a claimed
  // email in via `fieldValue.set`.
  const elements = Array.isArray(value) ? value : [value]
  if (elements.length === 0) {
    return true
  }

  const byType = new Map<TypedFieldValueInput['type'], TypedFieldValueInput[]>()
  for (const element of elements) {
    const group = byType.get(element.type) ?? []
    group.push(element)
    byType.set(element.type, group)
  }

  for (const [type, group] of byType) {
    let valueCondition: SQL | undefined
    let matchedColumn:
      | typeof schema.FieldValue.valueText
      | typeof schema.FieldValue.valueNumber
      | typeof schema.FieldValue.valueBoolean
      | typeof schema.FieldValue.valueDate
      | typeof schema.FieldValue.optionId
      | typeof schema.FieldValue.relatedEntityId
      | typeof schema.FieldValue.valueJson
      | undefined
    let recordIdByInstanceId: Map<string, string> | undefined

    switch (type) {
      case 'text': {
        const vals = [
          ...new Set(
            group.map((v) => (v as Extract<TypedFieldValueInput, { type: 'text' }>).value)
          ),
        ]
        valueCondition =
          vals.length === 1
            ? eq(schema.FieldValue.valueText, vals[0]!)
            : inArray(schema.FieldValue.valueText, vals)
        matchedColumn = schema.FieldValue.valueText
        break
      }
      case 'number': {
        const vals = [
          ...new Set(
            group.map((v) => (v as Extract<TypedFieldValueInput, { type: 'number' }>).value)
          ),
        ]
        valueCondition =
          vals.length === 1
            ? eq(schema.FieldValue.valueNumber, vals[0]!)
            : inArray(schema.FieldValue.valueNumber, vals)
        matchedColumn = schema.FieldValue.valueNumber
        break
      }
      case 'boolean': {
        const vals = [
          ...new Set(
            group.map((v) => (v as Extract<TypedFieldValueInput, { type: 'boolean' }>).value)
          ),
        ]
        valueCondition =
          vals.length === 1
            ? eq(schema.FieldValue.valueBoolean, vals[0]!)
            : inArray(schema.FieldValue.valueBoolean, vals)
        matchedColumn = schema.FieldValue.valueBoolean
        break
      }
      case 'date': {
        const vals = [
          ...new Set(
            group.map((v) => {
              const raw = (v as Extract<TypedFieldValueInput, { type: 'date' }>).value
              return typeof raw === 'string' ? raw : raw.toISOString()
            })
          ),
        ]
        valueCondition =
          vals.length === 1
            ? eq(schema.FieldValue.valueDate, vals[0]!)
            : inArray(schema.FieldValue.valueDate, vals)
        matchedColumn = schema.FieldValue.valueDate
        break
      }
      case 'option': {
        const vals = [
          ...new Set(
            group.map((v) => (v as Extract<TypedFieldValueInput, { type: 'option' }>).optionId)
          ),
        ]
        valueCondition =
          vals.length === 1
            ? eq(schema.FieldValue.optionId, vals[0]!)
            : inArray(schema.FieldValue.optionId, vals)
        matchedColumn = schema.FieldValue.optionId
        break
      }
      case 'relationship': {
        // The input carries a RecordId (`entityDefinitionId:entityInstanceId`); the
        // column stores the bare instance id. Mirrors `typedColumnMatch`, which is
        // the canonical (column, value) mapping for the write path.
        recordIdByInstanceId = new Map()
        for (const v of group) {
          const recordId = (v as Extract<TypedFieldValueInput, { type: 'relationship' }>).recordId
          recordIdByInstanceId.set(parseRecordId(recordId).entityInstanceId, recordId)
        }
        const vals = [...recordIdByInstanceId.keys()]
        valueCondition =
          vals.length === 1
            ? eq(schema.FieldValue.relatedEntityId, vals[0]!)
            : inArray(schema.FieldValue.relatedEntityId, vals)
        matchedColumn = schema.FieldValue.relatedEntityId
        break
      }
      case 'json': {
        // JSON fields are not typically unique, but support it anyway.
        // `valueJson` is an envelope — compare `->'v'` (the value), and compare it
        // as jsonb rather than ::text so key order does not decide equality.
        const jsonChecks = group.map((v) => {
          const raw = (v as Extract<TypedFieldValueInput, { type: 'json' }>).value
          return sql`${schema.FieldValue.valueJson}->'v' = ${JSON.stringify(raw)}::jsonb`
        })
        valueCondition = jsonChecks.length === 1 ? jsonChecks[0] : or(...jsonChecks)
        matchedColumn = schema.FieldValue.valueJson
        break
      }
    }

    if (!valueCondition) {
      continue
    }

    // Query for existing values with the same value. The EntityInstance join
    // excludes archived records from the check. No CustomField join: fieldId
    // is the CustomField PK, so any extra modelType/entityDefinitionId
    // predicate can only wrongly EXCLUDE the conflicting row (fail open).
    const query = db
      .select({
        entityId: schema.FieldValue.entityId,
        displayName: schema.EntityInstance.displayName,
        ...(matchedColumn ? { matchedValue: matchedColumn } : {}),
      })
      .from(schema.FieldValue)
      .innerJoin(schema.EntityInstance, eq(schema.EntityInstance.id, schema.FieldValue.entityId))
      .where(
        and(
          eq(schema.FieldValue.fieldId, fieldId),
          eq(schema.FieldValue.organizationId, organizationId),
          isNull(schema.EntityInstance.archivedAt),
          excludeEntityId ? ne(schema.FieldValue.entityId, excludeEntityId) : undefined,
          valueCondition
        )
      )
      .limit(1)

    const result = await query

    const existing = result[0]
    if (existing) {
      let conflictingValue: string
      if (existing.matchedValue != null) {
        if (type === 'relationship' && recordIdByInstanceId) {
          conflictingValue =
            recordIdByInstanceId.get(String(existing.matchedValue)) ?? String(existing.matchedValue)
        } else if (type === 'json') {
          conflictingValue = JSON.stringify(existing.matchedValue)
        } else {
          conflictingValue = String(existing.matchedValue)
        }
      } else {
        conflictingValue = formatConflictingValue(group[0]!)
      }
      const owner = existing.displayName ? ` on "${existing.displayName}"` : ''
      throw new UniqueValueConflictError({
        message: `Value already exists${owner}: ${conflictingValue}`,
        conflictingValue,
        fieldId,
        existingEntityId: existing.entityId,
      })
    }
  }

  return true
}
