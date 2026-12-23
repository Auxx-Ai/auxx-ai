// packages/lib/src/entity-instances/update-entity-instance.ts

import { type Database, database, schema, type Transaction } from '@auxx/database'
import { fromDatabase } from '@auxx/services/shared/utils'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { PgTransaction } from 'drizzle-orm/pg-core'
import { err, ok } from 'neverthrow'
import { withAccountingCommitLock } from '../accounting/ledger/post/accounting-commit-lock'
// Leaf-file import on purpose: the crud barrel pulls in UnifiedCrudHandler,
// which imports this package's barrel — write-session-als itself only touches
// node:async_hooks, so no runtime cycle this way.
import { getAmbientWriteDb, getAmbientWriteSession } from '../resources/crud/write-session-als'

/**
 * `EntityDefinition.entityType` slugs that participate in accounting, ledger
 * posting, money movement, purchasing/sales documents, or inventory/COGS
 * valuation. Mutations (archive/restore/delete) on these types acquire the
 * per-org {@link withAccountingCommitLock}; non-accounting entities (contacts,
 * companies, tickets, threads, meetings, articles, custom entities, etc.) skip
 * the org-wide advisory lock.
 */
export const ACCOUNTING_ENTITY_TYPES: ReadonlySet<string> = new Set([
  // Sales & billing documents
  'invoice',
  'order',
  'quote',
  'work_order',
  'line_item',
  'credit_memo',
  'credit_memo_line',
  'credit_memo_application',
  'tax_line',
  // Purchasing documents
  'purchase_order',
  'purchase_order_line',
  'vendor_bill',
  'vendor_bill_line',
  'vendor_credit',
  'vendor_credit_line',
  'vendor_credit_application',
  // General ledger
  'gl_account',
  'journal_entry',
  'journal_entry_line',
  // Money, banking & payouts
  'customer_transaction',
  'processor_balance_entry',
  'bank_deposit',
  'payout',
  'bank_account',
  'bank_transaction',
  'payment_gateway',
  // Inventory, fulfillment & returns (stock movements / COGS)
  'part',
  'product',
  'vendor_part',
  'subpart',
  'fulfillment',
  'fulfillment_line',
  'return',
  'return_line',
  'return_part_line',
])

const ACCOUNTING_ENTITY_TYPE_LIST = [...ACCOUNTING_ENTITY_TYPES]

/** Whether an entity type participates in accounting and requires the org commit lock. */
export function isAccountingEntityType(entityType: string | null | undefined): boolean {
  return entityType != null && ACCOUNTING_ENTITY_TYPES.has(entityType)
}

async function hasAccountingEntity(
  db: Transaction,
  organizationId: string,
  ids: readonly string[]
): Promise<boolean> {
  if (ids.length === 0 || typeof db.select !== 'function') return false
  const rows = await db
    .select({ id: schema.EntityInstance.id })
    .from(schema.EntityInstance)
    .innerJoin(
      schema.EntityDefinition,
      eq(schema.EntityDefinition.id, schema.EntityInstance.entityDefinitionId)
    )
    .where(
      and(
        inArray(schema.EntityInstance.id, [...ids]),
        eq(schema.EntityInstance.organizationId, organizationId),
        inArray(schema.EntityDefinition.entityType, ACCOUNTING_ENTITY_TYPE_LIST)
      )
    )
    .limit(1)
  return rows.length > 0
}

/** Parameters for updating an entity instance */
export interface UpdateEntityInstanceParams {
  id: string
  organizationId: string
  db?: Database | Transaction
  data: {
    /** `EntityInstance.archivedAt` is a `timestamp` column — a `Date`, never a string. */
    archivedAt?: Date | null
  }
}

/**
 * Update entity instance metadata (archive/restore)
 * Field values should be updated separately using the custom field value service
 */
export async function updateEntityInstance(params: UpdateEntityInstanceParams) {
  const db = params.db ?? getAmbientWriteDb() ?? database
  if (db instanceof PgTransaction) return updateEntityInstanceInTx({ ...params, db })
  return db.transaction((tx) => updateEntityInstanceInTx({ ...params, db: tx }))
}

async function updateEntityInstanceInTx(params: UpdateEntityInstanceParams & { db: Transaction }) {
  const { id, organizationId, data, db } = params
  if (await hasAccountingEntity(db, organizationId, [id])) {
    await withAccountingCommitLock(db, organizationId)
  }

  const now = new Date()
  const updateData: Record<string, unknown> = {
    // D-7 explicit content stamp: archive/restore is a record content change,
    // and `updatedAt` no longer auto-bumps (`$onUpdate` removed).
    updatedAt: now,
  }
  if ('archivedAt' in data) {
    updateData.archivedAt = data.archivedAt
    // Archive/restore is meaningful activity — advance lastActivityAt so the
    // staleness scanner doesn't flag a freshly-restored entity as stale.
    // EXCEPT under a seed write session: seeded data is not activity (door
    // matrix, lastActivityAt × seed = off). The updatedAt content stamp above
    // still applies (updatedAtStamp × seed = per-record).
    if (getAmbientWriteSession()?.origin.kind !== 'seed') {
      updateData.lastActivityAt = now
    }
  }

  const dbResult = await fromDatabase(
    db
      .update(schema.EntityInstance)
      .set(updateData)
      .where(
        and(
          eq(schema.EntityInstance.id, id),
          eq(schema.EntityInstance.organizationId, organizationId)
        )
      )
      .returning(),
    'update-entity-instance'
  )

  if (dbResult.isErr()) {
    return err(dbResult.error)
  }

  const updated = dbResult.value[0]
  if (!updated) {
    return err({
      code: 'ENTITY_INSTANCE_NOT_FOUND' as const,
      message: `Entity instance not found: ${id}`,
      entityInstanceId: id,
    })
  }

  return ok(updated)
}

/** Parameters for {@link archiveEntityInstances}. */
export interface ArchiveEntityInstancesParams {
  /** Ids to archive. Duplicates tolerated; unknown ids are no-ops. */
  ids: readonly string[]
  organizationId: string
  db?: Database | Transaction
}

/**
 * Archive a SET of entity instances in one statement.
 *
 * The set-based twin of {@link updateEntityInstance}'s archive branch, and it
 * reproduces that branch's two stamps exactly:
 *
 * - `updatedAt` always (D-7: archive is a record content change, and `$onUpdate`
 *   was removed from the column).
 * - `lastActivityAt` unless the ambient write session is a SEED — seeded data is
 *   not activity, per the door matrix.
 *
 * ⚠️ **Only rows that are not already archived are touched**, and the returned
 * ids are exactly the rows that changed. `archiveEntity` reads through
 * `getEntityInstance` without `includeArchived` and throws for an archived row,
 * which `bulkArchiveEntities` swallows — so an already-archived id has never
 * counted toward a bulk archive, and it must not start counting now. This is
 * also what keeps the tier-2 `records:changed` frame honest: it announces the
 * rows that actually moved.
 */
export async function archiveEntityInstances(params: ArchiveEntityInstancesParams) {
  const db = params.db ?? getAmbientWriteDb() ?? database
  if (db instanceof PgTransaction) return archiveEntityInstancesInTx({ ...params, db })
  return db.transaction((tx) => archiveEntityInstancesInTx({ ...params, db: tx }))
}

async function archiveEntityInstancesInTx(
  params: ArchiveEntityInstancesParams & { db: Transaction }
) {
  const { organizationId, db } = params
  const ids = [...new Set(params.ids)]
  if (ids.length === 0) return ok([] as string[])
  if (await hasAccountingEntity(db, organizationId, ids)) {
    await withAccountingCommitLock(db, organizationId)
  }

  const now = new Date()
  const updateData: Record<string, unknown> = { updatedAt: now, archivedAt: now }
  if (getAmbientWriteSession()?.origin.kind !== 'seed') {
    updateData.lastActivityAt = now
  }

  const dbResult = await fromDatabase(
    db
      .update(schema.EntityInstance)
      .set(updateData)
      .where(
        and(
          inArray(schema.EntityInstance.id, ids),
          eq(schema.EntityInstance.organizationId, organizationId),
          isNull(schema.EntityInstance.archivedAt)
        )
      )
      .returning({ id: schema.EntityInstance.id }),
    'archive-entity-instances'
  )

  if (dbResult.isErr()) return err(dbResult.error)

  return ok(dbResult.value.map((row) => row.id))
}
