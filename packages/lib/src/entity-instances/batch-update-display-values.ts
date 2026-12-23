// packages/lib/src/entity-instances/batch-update-display-values.ts

import { database, schema } from '@auxx/database'
import { fromDatabase } from '@auxx/services/shared/utils'
import { and, eq, sql } from 'drizzle-orm'
import { err, ok } from 'neverthrow'

/**
 * Input for batch updating display values on EntityInstances.
 */
export interface BatchUpdateDisplayValuesInput {
  organizationId: string
  /** Map of instanceId -> display value */
  updates: Map<string, string | null>
  /** Which column to update */
  column: 'displayName' | 'secondaryDisplayValue' | 'avatarUrl'
}

/**
 * Batch update display values for multiple EntityInstances.
 * Thin DB operation - business logic lives in lib package.
 *
 * Deliberately does NOT stamp `updatedAt` (D-7): callers are definition-level
 * display-field reconfigurations (`display-field-service.ts`) recomputing a
 * derived column across every instance — the records' own content didn't
 * change, and stamping would re-dirty the whole definition into a dedup rescan.
 */
export async function batchUpdateDisplayValues(input: BatchUpdateDisplayValuesInput) {
  const { organizationId, updates, column } = input

  if (updates.size === 0) {
    return ok({ updated: 0 })
  }

  let updated = 0

  // Update in chunks using a single set-based UPDATE ... FROM (VALUES ...) per chunk
  const entries = Array.from(updates.entries())
  const CHUNK_SIZE = 500

  for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
    const chunk = entries.slice(i, i + CHUNK_SIZE)
    const values = chunk.map(([instanceId, value]) => sql`(${instanceId}::text, ${value}::text)`)

    const result = await fromDatabase(
      database.execute(
        sql`UPDATE "EntityInstance" AS ei
          SET ${sql.identifier(column)} = v.val
          FROM (VALUES ${sql.join(values, sql`, `)}) AS v(id, val)
          WHERE ei.id = v.id AND ei."organizationId" = ${organizationId}`
      ),
      'batch-update-display-values'
    )

    if (result.isErr()) {
      return err(result.error)
    }

    updated += result.value.rowCount ?? chunk.length
  }

  return ok({ updated })
}

/**
 * Input for clearing display values on all instances of an entity definition.
 */
export interface ClearDisplayValuesInput {
  entityDefinitionId: string
  organizationId: string
  column: 'displayName' | 'secondaryDisplayValue' | 'avatarUrl'
}

/**
 * Clear display values for all instances of an entity definition.
 * Used when display field is set to null.
 *
 * No `updatedAt` stamp — same D-7 rationale as `batchUpdateDisplayValues`.
 */
export async function clearDisplayValues(input: ClearDisplayValuesInput) {
  const { entityDefinitionId, organizationId, column } = input

  const result = await fromDatabase(
    database
      .update(schema.EntityInstance)
      .set({ [column]: null })
      .where(
        and(
          eq(schema.EntityInstance.entityDefinitionId, entityDefinitionId),
          eq(schema.EntityInstance.organizationId, organizationId)
        )
      ),
    'clear-display-values'
  )

  if (result.isErr()) {
    return err(result.error)
  }

  return ok({ cleared: true })
}
