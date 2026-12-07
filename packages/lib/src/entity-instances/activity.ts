// packages/lib/src/entity-instances/activity.ts

import { type Database, database, schema, type Transaction } from '@auxx/database'
import { createScopedLogger } from '@auxx/logger'
import { and, eq, inArray, isNotNull, or, sql } from 'drizzle-orm'
import { getOrgCache } from '../cache/singletons'

type DbOrTx = Database | Transaction

const logger = createScopedLogger('entity-activity')

/**
 * Resolve every active linked entity for a thread: `Thread.primaryEntityInstanceId`
 * plus active (non-unlinked) `ThreadEntityLink` secondaries. Shared by the activity
 * and interaction touches so a message-store call site resolves the set once.
 */
export async function resolveThreadLinkedEntityIds(
  threadId: string,
  organizationId: string,
  tx?: DbOrTx
): Promise<string[]> {
  const db = tx ?? database

  const [primary, secondaries] = await Promise.all([
    db
      .select({ id: schema.Thread.primaryEntityInstanceId })
      .from(schema.Thread)
      .where(and(eq(schema.Thread.id, threadId), eq(schema.Thread.organizationId, organizationId)))
      .limit(1),
    db
      .select({ id: schema.ThreadEntityLink.entityInstanceId })
      .from(schema.ThreadEntityLink)
      .where(
        and(
          eq(schema.ThreadEntityLink.threadId, threadId),
          eq(schema.ThreadEntityLink.organizationId, organizationId),
          sql`${schema.ThreadEntityLink.unlinkedAt} IS NULL`
        )
      ),
  ])

  const ids = new Set<string>()
  if (primary[0]?.id) ids.add(primary[0].id)
  for (const s of secondaries) {
    if (s.id) ids.add(s.id)
  }
  return Array.from(ids)
}

/**
 * Advance `EntityInstance.lastActivityAt` for one or more entities, monotonically.
 *
 * "Monotonically" means: only writes when the new timestamp is strictly newer
 * than what's already stored. Out-of-order events (e.g. a delayed worker job
 * for an old message) cannot rewind activity.
 *
 * Caller responsibilities:
 * - Never call inside a tight loop without batching — the staleness scanner
 *   uses this column for filtering, so an unnecessary write triggers index churn.
 * - For thread-derived events (inbound message, comment), look up linked
 *   entities via Thread.primaryEntityInstanceId + ThreadEntityLink (active rows)
 *   and pass the full set in one call.
 */
export async function touchEntityActivity(
  entityInstanceIds: string[],
  organizationId: string,
  at: Date = new Date(),
  tx?: DbOrTx
): Promise<void> {
  if (entityInstanceIds.length === 0) return
  const db = tx ?? database

  try {
    // Deliberately does NOT stamp `updatedAt` (D-7): activity is bookkeeping,
    // not record content — the old `$onUpdate` auto-bump here re-dirtied
    // records into dedup rescans.
    await db
      .update(schema.EntityInstance)
      .set({ lastActivityAt: at })
      .where(
        and(
          inArray(schema.EntityInstance.id, entityInstanceIds),
          eq(schema.EntityInstance.organizationId, organizationId),
          // Monotonic guard — never rewind.
          or(
            sql`${schema.EntityInstance.lastActivityAt} IS NULL`,
            sql`${schema.EntityInstance.lastActivityAt} < ${at}`
          )
        )
      )
  } catch (error) {
    // Activity touch is a best-effort denormalized write. Don't break the
    // calling write path on failure.
    logger.warn('Failed to touch entity activity', {
      organizationId,
      entityInstanceIds,
      error: error instanceof Error ? error.message : error,
    })
  }
}

/**
 * Resolve every active linked entity for a thread (primary + secondaries) and
 * advance their `lastActivityAt`. Used by message / comment / thread hooks.
 */
export async function touchActivityForThreadLinks(
  threadId: string,
  organizationId: string,
  at: Date = new Date(),
  tx?: DbOrTx
): Promise<void> {
  const ids = await resolveThreadLinkedEntityIds(threadId, organizationId, tx)
  if (ids.length === 0) return
  await touchEntityActivity(ids, organizationId, at, tx)
}

/**
 * Stamp first/last interaction on entities, monotonically and order-independently:
 * first-wins (`IS NULL OR older`) / last-wins (`IS NULL OR newer`) on the message's
 * real `sentAt`. Backfill batches in any order, concurrent walkers, and live mail
 * all converge to the same values — no dependency on event/signal semantics.
 *
 * Narrower than `touchEntityActivity`: only real correspondence counts (the caller
 * decides what qualifies — hard-tier machine mail and unsent drafts never do).
 */
export async function touchEntityInteraction(
  entityInstanceIds: string[],
  organizationId: string,
  messageId: string,
  sentAt: Date,
  tx?: DbOrTx
): Promise<void> {
  if (entityInstanceIds.length === 0) return
  const db = tx ?? database

  try {
    // Like the activity touch, interaction stamps are bookkeeping and
    // intentionally leave `updatedAt` alone (D-7). Single atomic UPDATE so
    // first-wins and last-wins guards share one row lock and roundtrip.
    await db
      .update(schema.EntityInstance)
      .set({
        firstInteractionAt: sql`CASE WHEN ${schema.EntityInstance.firstInteractionAt} IS NULL OR ${schema.EntityInstance.firstInteractionAt} > ${sentAt} THEN ${sentAt} ELSE ${schema.EntityInstance.firstInteractionAt} END`,
        firstInteractionMessageId: sql`CASE WHEN ${schema.EntityInstance.firstInteractionAt} IS NULL OR ${schema.EntityInstance.firstInteractionAt} > ${sentAt} THEN ${messageId} ELSE ${schema.EntityInstance.firstInteractionMessageId} END`,
        lastInteractionAt: sql`CASE WHEN ${schema.EntityInstance.lastInteractionAt} IS NULL OR ${schema.EntityInstance.lastInteractionAt} < ${sentAt} THEN ${sentAt} ELSE ${schema.EntityInstance.lastInteractionAt} END`,
        lastInteractionMessageId: sql`CASE WHEN ${schema.EntityInstance.lastInteractionAt} IS NULL OR ${schema.EntityInstance.lastInteractionAt} < ${sentAt} THEN ${messageId} ELSE ${schema.EntityInstance.lastInteractionMessageId} END`,
      })
      .where(
        and(
          inArray(schema.EntityInstance.id, entityInstanceIds),
          eq(schema.EntityInstance.organizationId, organizationId),
          // Only touch rows where at least one bound actually moves — keeps
          // replays and in-between timestamps pure no-ops.
          or(
            sql`${schema.EntityInstance.firstInteractionAt} IS NULL`,
            sql`${schema.EntityInstance.firstInteractionAt} > ${sentAt}`,
            sql`${schema.EntityInstance.lastInteractionAt} IS NULL`,
            sql`${schema.EntityInstance.lastInteractionAt} < ${sentAt}`
          )
        )
      )
  } catch (error) {
    // Best-effort denormalized write — never fail ingest or send on it.
    logger.warn('Failed to touch entity interaction', {
      organizationId,
      entityInstanceIds,
      messageId,
      error: error instanceof Error ? error.message : error,
    })
  }
}

/**
 * Resolve the contacts that were actually ON a message's correspondence: its
 * non-internal participants' `Participant.entityInstanceId`. This — not thread
 * links — is how contacts attach to mail (thread primaries are tickets/quotes,
 * and `ThreadEntityLink` rows exist only for manual links/merges/workflows; a
 * manually linked record wasn't part of the correspondence and must not get
 * interaction stamps).
 */
export async function resolveMessageContactIds(
  messageId: string,
  organizationId: string,
  tx?: DbOrTx
): Promise<string[]> {
  const db = tx ?? database
  const rows = await db
    .selectDistinct({ contactId: schema.Participant.entityInstanceId })
    .from(schema.MessageParticipant)
    .innerJoin(
      schema.Participant,
      eq(schema.Participant.id, schema.MessageParticipant.participantId)
    )
    .where(
      and(
        eq(schema.MessageParticipant.messageId, messageId),
        eq(schema.Participant.organizationId, organizationId),
        eq(schema.Participant.isInternal, false),
        isNotNull(schema.Participant.entityInstanceId)
      )
    )
  return rows.map((r) => r.contactId).filter((id): id is string => Boolean(id))
}

/**
 * Interaction stamps propagate from stamped contacts to their linked companies
 * via the `contact_employer` field (maintained by
 * `ingest/companies/link-contact.ts`).
 */
async function resolveLinkedCompanyIds(
  entityInstanceIds: string[],
  organizationId: string,
  tx?: DbOrTx
): Promise<string[]> {
  if (entityInstanceIds.length === 0) return []
  const db = tx ?? database

  const { contact_employer: employerField } = await getOrgCache()
    .from(organizationId, 'customFields')
    .bySystemAttributes(['contact_employer'])
  if (!employerField) return []

  const rows = await db
    .select({ companyId: schema.FieldValue.relatedEntityId })
    .from(schema.FieldValue)
    .where(
      and(
        eq(schema.FieldValue.organizationId, organizationId),
        eq(schema.FieldValue.fieldId, employerField.id),
        inArray(schema.FieldValue.entityId, entityInstanceIds),
        isNotNull(schema.FieldValue.relatedEntityId)
      )
    )

  const ids = new Set<string>()
  for (const r of rows) {
    if (r.companyId) ids.add(r.companyId)
  }
  return Array.from(ids)
}

/**
 * Stamp first/last interaction for the contacts on a message's correspondence
 * (non-internal participants with a linked contact), plus those contacts'
 * linked companies. Call sites: ingest (`store-message.ts`, qualifying messages
 * only) and the sender (`message-sender.service.ts`, successful sends with the
 * reconciler-confirmed `sentAt`) — Auxx-sent mail never reaches ingest's
 * fresh-insert path, and the sync echo early-returns before the ingest touch.
 *
 * Pass `opts.contactIds` when the caller already holds the message's resolved
 * participants (ingest does) to skip the MessageParticipant lookup.
 */
export async function touchInteractionForMessage(
  messageId: string,
  organizationId: string,
  sentAt: Date,
  opts?: { contactIds?: string[]; tx?: DbOrTx }
): Promise<void> {
  try {
    const contactIds =
      opts?.contactIds ?? (await resolveMessageContactIds(messageId, organizationId, opts?.tx))
    if (contactIds.length === 0) return

    const companyIds = await resolveLinkedCompanyIds(contactIds, organizationId, opts?.tx)
    const all = Array.from(new Set([...contactIds, ...companyIds]))
    await touchEntityInteraction(all, organizationId, messageId, sentAt, opts?.tx)
  } catch (error) {
    // Same contract as the activity touch: log and swallow.
    logger.warn('Failed to touch interaction for message', {
      organizationId,
      messageId,
      error: error instanceof Error ? error.message : error,
    })
  }
}
