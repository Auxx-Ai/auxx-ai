// packages/lib/src/field-values/relationship-validators.ts

import { type Database, schema, type Transaction } from '@auxx/database'
import { isSelfReferentialRelationship, type RelationshipConfig } from '@auxx/types/custom-field'
import { sql } from 'drizzle-orm'

// ============================================================================
// CONSTANTS & TYPES
// ============================================================================

/** Safety cap for recursive hierarchy traversal to prevent runaway queries */
const MAX_TRAVERSAL_DEPTH = 100

/** Context for validation operations */
export interface ValidationContext {
  db: Database | Transaction
  organizationId: string
}

/** Result of a validation check */
export interface ValidationResult {
  valid: boolean
  error?: string
}

interface AncestorInfo {
  depth: number
  hasCycle: boolean
}

interface DescendantInfo {
  ids: Set<string>
  maxDepth: number
}

// ============================================================================
// RECURSIVE CTE HELPERS
// ============================================================================

/**
 * Walk ancestors upward from `startEntityId` in a single `WITH RECURSIVE` query.
 * Returns the ancestor depth of `startEntityId` and whether a cycle (or
 * `targetEntityId`, if provided) is encountered along the chain.
 */
async function getAncestorInfo(
  ctx: ValidationContext,
  startEntityId: string,
  parentFieldId: string,
  targetEntityId: string | null = null
): Promise<AncestorInfo> {
  const cyclePredicate = targetEntityId
    ? sql`COALESCE(BOOL_OR(is_cycle OR ancestor_id = ${targetEntityId}), false)`
    : sql`COALESCE(BOOL_OR(is_cycle), false)`

  const result = await ctx.db.execute(sql`
    WITH RECURSIVE ancestors AS (
      SELECT
        fv."relatedEntityId" AS ancestor_id,
        1 AS depth,
        ARRAY[${startEntityId}::text, fv."relatedEntityId"] AS path,
        (fv."relatedEntityId" = ${startEntityId}) AS is_cycle
      FROM ${schema.FieldValue} fv
      WHERE fv."entityId" = ${startEntityId}
        AND fv."fieldId" = ${parentFieldId}
        AND fv."organizationId" = ${ctx.organizationId}
        AND fv."relatedEntityId" IS NOT NULL

      UNION ALL

      SELECT
        fv."relatedEntityId" AS ancestor_id,
        a.depth + 1 AS depth,
        a.path || fv."relatedEntityId",
        (fv."relatedEntityId" = ANY(a.path)) AS is_cycle
      FROM ancestors a
      JOIN ${schema.FieldValue} fv
        ON fv."entityId" = a.ancestor_id
       AND fv."fieldId" = ${parentFieldId}
       AND fv."organizationId" = ${ctx.organizationId}
       AND fv."relatedEntityId" IS NOT NULL
      WHERE NOT a.is_cycle
        AND a.depth < ${MAX_TRAVERSAL_DEPTH}
    )
    SELECT
      COALESCE(MAX(depth) FILTER (WHERE NOT is_cycle), 0)::int AS max_depth,
      ${cyclePredicate} AS has_cycle
    FROM ancestors
  `)

  const row = result.rows[0] as { max_depth?: number; has_cycle?: boolean } | undefined
  return {
    depth: Number(row?.max_depth ?? 0),
    hasCycle: Boolean(row?.has_cycle ?? false),
  }
}

/**
 * Walk descendants downward from `entityId` in a single `WITH RECURSIVE` query.
 * Returns all reachable descendant entity IDs and the maximum depth below `entityId`.
 */
async function getDescendantInfo(
  ctx: ValidationContext,
  entityId: string,
  parentFieldId: string
): Promise<DescendantInfo> {
  const result = await ctx.db.execute(sql`
    WITH RECURSIVE descendants AS (
      SELECT
        fv."entityId" AS entity_id,
        1 AS depth,
        ARRAY[${entityId}::text, fv."entityId"] AS path
      FROM ${schema.FieldValue} fv
      WHERE fv."relatedEntityId" = ${entityId}
        AND fv."fieldId" = ${parentFieldId}
        AND fv."organizationId" = ${ctx.organizationId}
        AND fv."entityId" <> ${entityId}

      UNION ALL

      SELECT
        fv."entityId" AS entity_id,
        d.depth + 1 AS depth,
        d.path || fv."entityId"
      FROM descendants d
      JOIN ${schema.FieldValue} fv
        ON fv."relatedEntityId" = d.entity_id
       AND fv."fieldId" = ${parentFieldId}
       AND fv."organizationId" = ${ctx.organizationId}
      WHERE NOT (fv."entityId" = ANY(d.path))
        AND d.depth < ${MAX_TRAVERSAL_DEPTH}
    )
    SELECT
      entity_id,
      MAX(depth)::int AS max_depth
    FROM descendants
    GROUP BY entity_id
  `)

  const rows = result.rows as { entity_id: string; max_depth: number }[]
  const ids = new Set<string>()
  let maxDepth = 0

  for (const row of rows) {
    ids.add(row.entity_id)
    const depth = Number(row.max_depth)
    if (depth > maxDepth) {
      maxDepth = depth
    }
  }

  return { ids, maxDepth }
}

// ============================================================================
// CIRCULAR REFERENCE DETECTION
// ============================================================================

/**
 * Detect circular reference in a self-referential relationship.
 * Traverses up the parent chain to check if we'd create a cycle.
 *
 * @param ctx - Database context
 * @param entityId - The entity being updated
 * @param newParentId - The proposed new parent ID
 * @param parentFieldId - The CustomField ID of the parent relationship field
 * @returns true if setting this parent would create a cycle
 */
export async function hasCircularReference(
  ctx: ValidationContext,
  entityId: string,
  newParentId: string | null,
  parentFieldId: string
): Promise<boolean> {
  if (!newParentId) return false
  if (entityId === newParentId) return true // Self-reference

  const { hasCycle } = await getAncestorInfo(ctx, newParentId, parentFieldId, entityId)
  return hasCycle
}

// ============================================================================
// DEPTH CALCULATION
// ============================================================================

/**
 * Calculate the depth of an entity in a hierarchy.
 * Counts the number of ancestors from this entity to the root.
 *
 * @param ctx - Database context
 * @param entityId - The entity to calculate depth for
 * @param parentFieldId - The CustomField ID of the parent relationship field
 * @returns The depth (0 = root, 1 = first level, etc.)
 */
export async function calculateDepth(
  ctx: ValidationContext,
  entityId: string,
  parentFieldId: string
): Promise<number> {
  const { depth } = await getAncestorInfo(ctx, entityId, parentFieldId)
  return depth
}

// ============================================================================
// DESCENDANT RETRIEVAL
// ============================================================================

/**
 * Get all descendant IDs of an entity in a hierarchy.
 * Uses a recursive CTE to find all children, grandchildren, etc.
 *
 * @param ctx - Database context
 * @param entityId - The root entity
 * @param parentFieldId - The CustomField ID of the parent relationship field
 * @returns Set of all descendant entity IDs
 */
export async function getDescendantIds(
  ctx: ValidationContext,
  entityId: string,
  parentFieldId: string
): Promise<Set<string>> {
  const { ids } = await getDescendantInfo(ctx, entityId, parentFieldId)
  return ids
}

// ============================================================================
// MAIN VALIDATION FUNCTIONS
// ============================================================================

/**
 * Validate a self-referential relationship change.
 * Checks constraints like circular references and max depth.
 *
 * @param ctx - Database context
 * @param params - Validation parameters
 * @returns ValidationResult with valid flag and optional error message
 */
export async function validateSelfReferentialChange(
  ctx: ValidationContext,
  params: {
    entityId: string
    entityDefinitionId: string
    fieldId: string
    newRelatedId: string | null
    relationship: RelationshipConfig
  }
): Promise<ValidationResult> {
  const { entityId, entityDefinitionId, fieldId, newRelatedId, relationship } = params

  // Check if this is a self-referential relationship
  if (!isSelfReferentialRelationship(entityDefinitionId, relationship)) {
    return { valid: true } // Not self-referential, no special validation
  }

  if (!newRelatedId) {
    return { valid: true }
  }

  const constraints = relationship.constraints ?? {}

  // Default: prevent circular references unless explicitly disabled
  const preventCircular = constraints.preventCircular !== false
  const hasMaxDepth = constraints.maxDepth !== undefined

  if (preventCircular && entityId === newRelatedId) {
    return {
      valid: false,
      error: 'This would create a circular reference',
    }
  }

  if (!preventCircular && !hasMaxDepth) {
    return { valid: true }
  }

  // Single recursive CTE computes both circularity and parent depth
  const ancestorInfo = await getAncestorInfo(
    ctx,
    newRelatedId,
    fieldId,
    preventCircular ? entityId : null
  )

  if (preventCircular && ancestorInfo.hasCycle) {
    return {
      valid: false,
      error: 'This would create a circular reference',
    }
  }

  // Check max depth constraint
  if (constraints.maxDepth !== undefined) {
    const newDepth = ancestorInfo.depth + 1

    if (newDepth > constraints.maxDepth) {
      return {
        valid: false,
        error: `Maximum hierarchy depth of ${constraints.maxDepth} exceeded`,
      }
    }

    // Single recursive CTE computes descendant set + max descendant depth
    const { maxDepth: descendantMaxDepth } = await getDescendantInfo(ctx, entityId, fieldId)
    const totalDepth = newDepth + descendantMaxDepth

    if (totalDepth > constraints.maxDepth) {
      return {
        valid: false,
        error: `Moving this item would cause descendants to exceed maximum depth of ${constraints.maxDepth}`,
      }
    }
  }

  return { valid: true }
}
