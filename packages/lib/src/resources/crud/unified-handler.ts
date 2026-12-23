// packages/lib/src/resources/crud/unified-handler.ts

import type { Database, Transaction } from '@auxx/database'
import { database as defaultDatabase, schema } from '@auxx/database'
import type { Rung } from '@auxx/database/enums'
import { createScopedLogger } from '@auxx/logger'
import { ModelTypes } from '@auxx/types/custom-field'
import { isEntityDefinitionType } from '@auxx/types/resource'
import type { SystemAttribute } from '@auxx/types/system-attribute'
import { and, eq } from 'drizzle-orm'
import type { Result } from 'neverthrow'
import { findCachedResource, getCachedCustomFields, getCachedResources } from '../../cache'
import { type ConditionGroup, resolveConditionContext } from '../../conditions'
import { checkUniqueValue } from '../../custom-fields'
import { getEntityInstance, listEntityInstances } from '../../entity-instances'
import { ForbiddenError, UniqueValueConflictError, UnprocessableEntityError } from '../../errors'
import { publisher } from '../../events/publisher'
import type { RecordFieldChange } from '../../events/types'
import { FieldValueService } from '../../field-values'
import { upsertRecordIdentity } from '../../identity'
import { systemTableVisibilityScope } from '../../permissions/capabilities/article-visibility-scope'
import type { CapabilityView } from '../../permissions/capabilities/capability-view'
import {
  assertRequestScoped,
  type RecordVisibilityScope,
  recordAccessRankSql,
  recordScopeArmFor,
  resolveRecordVisibilityScope,
} from '../../permissions/capabilities/record-visibility-scope'
import { buildDefIdToSlug } from '../../permissions/capabilities/resolve-capability-inputs'
import { runWithDirtyParents } from '../../reconcilers/dirty-parents'
import { resolveResourceAccessGrantees } from '../../resource-access/grantee-resolution'
import { noteMeteredRecordsCreated } from '../../usage/records-count'
import { assertRecordRoom } from '../../usage/records-limit'
import { queryEntityGroupSummary } from '../grouping/group-summary'
import type { GroupAggregatesInput, GroupSummaryResult } from '../grouping/types'
import { runSystemPreHooks } from '../hooks'
import {
  type LookupByFieldResult,
  type LookupCandidate,
  lookupEntitiesByFieldValue,
  parseExternalIdentity,
} from '../lookup'
import { RecordPickerService } from '../picker'
import { isMailLensTableId, MAIL_LENS_REFUSAL } from '../picker/mail-lens-tables'
import type { RecordPickerItem } from '../picker/types'
import { isSystemResourceId } from '../registry'
import type { TableId } from '../registry/field-registry'
import { parseRecordId, type RecordId, toRecordId } from '../resource-id'
import { batchCreateLane, canBatchCreate } from './create-entities-batch'
import { assertFinancialRecordCanDelete } from './financial-record-binding'
import { assertRecordRowsEditable } from './record-row-access'
import { flushTxWriteScope } from './tx-write-flush'
import { runInTxWrite } from './tx-write-scope'
import type { ReadOptions, RecordNode, ResolvedEntityDefinition } from './types'
import {
  archiveEntity,
  type BulkDeleteResult,
  bulkArchiveEntities,
  bulkCreateEntities,
  bulkDeleteEntities,
  bulkSetFieldValue,
  bulkUpdateEntities,
  type CreateEntityResult,
  type CrudOptions,
  createEntity,
  createWithValues as createWithValuesImpl,
  deleteEntity,
  type FieldWriteFailure,
  type FieldWriteOutcome,
  type MutationContext,
  mergeEntities,
  restoreEntity,
  type SetFieldValuesOptions,
  updateEntity,
  updateValues as updateValuesImpl,
} from './unified-handler-mutations'
import {
  isSystemResource,
  type ListAllInput,
  type ListAllResult,
  type ListFilteredResult,
  type ListGroupingParams,
  listAll as listAllQuery,
  matchEntityInstanceIds,
  queryEntityInstanceIdsPaged,
  querySystemResourceIdsPaged,
  resolveEntityIdFromCache,
} from './unified-handler-queries'
import { type RecordReadContext, readRecords } from './whole-record-read'
import { interactiveSession, sessionLane, type WriteSession } from './write-origin'
import {
  getAmbientWriteDb,
  getAmbientWriteSession,
  runWithWriteDb,
  runWithWriteSession,
} from './write-session-als'

type EntityInstanceEntity = typeof schema.EntityInstance.$inferSelect

const lookupLogger = createScopedLogger('unified-handler-lookup')

// Lookup core extracted to `../lookup` — re-exported here so existing importers
// of the crud barrel keep working.
export type { LookupByFieldResult, LookupCandidate, LookupMatch } from '../lookup'

/**
 * Helper to unwrap neverthrow Result and throw on error.
 *
 * Typed against `Result`, not structurally: an `Err` carries no `value` and an
 * `Ok` carries no `error`, so a `{ isErr, error, value }` parameter matches
 * neither arm and silently degraded `T` to `unknown`.
 */
function unwrapResult<T, E extends { message: string }>(result: Result<T, E>): T {
  if (result.isErr()) {
    throw new Error(result.error.message)
  }
  return result.value
}

// Re-export CrudOptions for backwards compatibility
export type { CrudOptions } from './unified-handler-mutations'

/**
 * Unified CRUD handler for ALL entity types.
 * Replaces EntityInstanceService, ContactService, TicketService.
 *
 * Features:
 * - Works with both system entities (contact, ticket) and custom entities
 * - Integrates system hooks for validation and normalization
 * - Provides findByField and findOrCreate methods
 * - Handles bulk operations efficiently
 * - Manages events and field values consistently
 *
 * @example
 * ```typescript
 * const handler = new UnifiedCrudHandler(organizationId, userId, db)
 *
 * // Create a contact
 * const contact = await handler.create('contact', {
 *   primary_email: 'john@example.com',
 *   first_name: 'John',
 *   last_name: 'Doe'
 * })
 *
 * // Update a contact
 * const recordId = toRecordId('contact', contact.id)
 * await handler.update(recordId, {
 *   first_name: 'Jane'
 * })
 *
 * // Find or create
 * const { instance, created } = await handler.findOrCreate(
 *   'contact',
 *   { primary_email: 'jane@example.com' },
 *   { first_name: 'Jane', last_name: 'Smith' }
 * )
 * ```
 */
/** Optional construction options for `UnifiedCrudHandler`. */
export interface UnifiedCrudHandlerOptions {
  /**
   * SystemAttributes the caller is authorized to write even when a
   * registered field pre-hook would normally drop or reject them. Forwarded
   * to the internal `FieldValueService`.
   */
  bypassFieldGuards?: ReadonlySet<SystemAttribute>
  /**
   * Request-scoped {@link CapabilityView} for entity-def enforcement. Present ⇒
   * read methods gate each def through `canViewEntity` (v2 §2) AND mutation
   * methods gate through `assertEditEntity` (v2 phase 4 §2). **Absent ⇒ no
   * enforcement** — so internal/system callers (seeders, workers, record-rules)
   * stay unrestricted with no change. Request paths must thread `ctx.capabilities`
   * (resolved once via `capabilityProcedure`).
   */
  capabilities?: CapabilityView
  /**
   * Marks a REQUEST-path construction (plan v3/03 §5.1).
   *
   * `capabilities: undefined` legitimately means "internal caller, no
   * enforcement" — workers, seeders and record-rules depend on it. The hazard is
   * that the same absence on a request path is indistinguishable at runtime and
   * reads the whole org silently. Request paths therefore say so, and
   * {@link assertRequestScoped} turns the silent read into a loud 403.
   */
  requestPath?: boolean
  /**
   * The write session this handler's mutations run under (plan 03 §4b S1).
   * Resolution order: this explicit option → the ambient session from
   * {@link getAmbientWriteSession} (a hook or nested lib call inheriting its
   * parent's session) → a default `interactive` session built from the
   * constructor's `userId` + `socketId`.
   */
  session?: WriteSession
  /**
   * Refuse creates of counted records past the org's `recordsHard`. Set ONLY at
   * user-initiated doors: the session origin cannot say that, because system writers
   * (auto-invoice, chat-widget contacts, workflows) default to `interactive` too.
   * Not inherited by nested handlers. See plans/billing/06-records-limit.md.
   */
  enforceRecordLimit?: boolean
}

export class UnifiedCrudHandler {
  fieldValueService: FieldValueService
  private db: Database | Transaction
  private bypassFieldGuards: ReadonlySet<SystemAttribute>
  /** Request-scoped read enforcement; undefined for internal/system callers. */
  private capabilities?: CapabilityView
  /** Per-handler memo of {@link recordScope}, keyed by canonical def id. */
  private scopeCache = new Map<string, Promise<RecordVisibilityScope>>()
  /**
   * The write session this handler's mutations run under (plan 03 §4b S1).
   * Every public write method enters `runWithWriteSession(this.session, …)`,
   * so hooks that construct their own handler mid-write inherit it ambiently.
   */
  private session: WriteSession
  private enforceRecordLimit: boolean

  constructor(
    private organizationId: string,
    private userId: string,
    db?: Database | Transaction,
    private socketId?: string,
    options: UnifiedCrudHandlerOptions = {}
  ) {
    // Resolution: explicit connection, then the connection of the write in
    // flight (a hook building a handler inside a transaction-scoped write
    // joins that transaction), then the pool.
    // The same `tx as Database` shape every transaction-scoped caller already
    // hands the constructor.
    this.db = db ?? getAmbientWriteDb() ?? defaultDatabase
    this.bypassFieldGuards = options.bypassFieldGuards ?? new Set()
    // S1 resolution: explicit option → ambient (hook re-entry inherits its
    // parent's session) → default interactive from the constructor identity.
    this.session =
      options.session ?? getAmbientWriteSession() ?? interactiveSession(userId, socketId)
    // §5.1: a request-path construction that forgot to thread `ctx.capabilities`
    // would read the whole org unscoped. Fail loudly instead.
    if (options.requestPath) assertRequestScoped(options.capabilities, 'UnifiedCrudHandler')
    this.capabilities = options.capabilities
    this.enforceRecordLimit = options.enforceRecordLimit ?? false
    this.fieldValueService = new FieldValueService(organizationId, userId, this.db, socketId, {
      bypassFieldGuards: this.bypassFieldGuards,
      // S4: the field-value layer carries the session for later phases; no
      // behavior gate reads it yet.
      session: this.session,
      // Forwarded since plan v3/03 §5.4. Without it this handler enforced
      // `canViewEntity` on its OWN reads while the FieldValueService it owns ran
      // unenforced — so `batchGetValues`' def/path filter and the relationship
      // REDACTION (`redactedCount`, and the `RestrictedRelationshipChip` it
      // feeds) were dead on every record read in the app. `RecordPickerService`
      // below already got them; that asymmetry was the bug.
      capabilities: this.capabilities,
    })
  }

  /** Bind this handler's identity, permissions and write session to an existing transaction. */
  withDatabase(db: Database | Transaction): UnifiedCrudHandler {
    const ambientMode = getAmbientWriteSession()?.mode
    const session =
      ambientMode?.kind === 'buffered' && sessionLane(this.session) !== 'silent'
        ? { ...this.session, mode: ambientMode }
        : this.session
    if (db === this.db && session === this.session) return this
    const handler = new UnifiedCrudHandler(this.organizationId, this.userId, db, this.socketId, {
      bypassFieldGuards: this.bypassFieldGuards,
      capabilities: this.capabilities,
      session,
      enforceRecordLimit: this.enforceRecordLimit,
    })
    return handler
  }

  /**
   * Create mutation context for delegating to mutation functions
   */
  private getMutationContext(): MutationContext {
    return {
      db: this.db,
      organizationId: this.organizationId,
      userId: this.userId,
      socketId: this.socketId,
      session: this.session,
      bypassFieldGuards: this.bypassFieldGuards,
      fieldValueService: this.fieldValueService,
      resolveEntityDefinition: this.resolveEntityDefinition.bind(this),
      getFields: this.getCustomFieldsCached.bind(this),
      runPreHooks: this.runPreHooks.bind(this),
      validateUniqueFields: this.validateUniqueFields.bind(this),
      setFieldValues: this.setFieldValues.bind(this),
    }
  }

  /**
   * Enter this handler's write session for the duration of one public write
   * method (plan 03 §4b S1). Everything downstream — including hooks that
   * construct their own `UnifiedCrudHandler` mid-write — reads the ambient
   * session via `getAmbientWriteSession()` and so inherits it without any
   * signature change. Read methods stay unwrapped.
   */
  private inWriteSession<T>(fn: () => Promise<T>): Promise<T> {
    // The dirty-parent scope wraps the session, not the other way round: hooks
    // fired inside the write mark their parents, and the drain runs once the
    // write method is done (plan 08 §5). Nesting joins, so a hook that builds
    // its own handler still produces ONE drain.
    return runWithDirtyParents(this.organizationId, this.userId, () =>
      runWithWriteSession(this.session, () => runWithWriteDb(this.db, fn))
    )
  }

  /**
   * Pre-warm caches for bulk operations.
   * Now backed by org cache — triggers cache population if not already loaded.
   *
   * @param entityDefinitionId - Entity definition ID to cache
   */
  async warmCache(entityDefinitionId: string): Promise<void> {
    await this.resolveEntityDefinition(entityDefinitionId)
  }

  /**
   * Pre-warm every DISTINCT definition a batch touches.
   *
   * The bulk methods used to warm `recordIds[0]`'s definition only, so a batch
   * spanning several definitions ran all but the first one cold — and a bulk
   * delete spanning six definitions is the normal case when tearing down a data
   * connector's synced records.
   */
  private async warmCacheForRecords(recordIds: readonly RecordId[]): Promise<void> {
    const defIds = new Set(recordIds.map((recordId) => parseRecordId(recordId).entityDefinitionId))
    for (const defId of defIds) await this.warmCache(defId)
  }

  /**
   * The §5.1 per-record visibility scope for one def, memoized per handler so a
   * request that lists and then stamps pays the (cache-only) grantee resolution
   * once.
   *
   * Keyed by the CANONICAL `EntityDefinition.id` — that is the
   * `ResourceAccess.entityDefinitionId` keyspace, and passing a slug would
   * correlate the subquery against rows that do not exist, i.e. hide everything.
   */
  private async recordScope(entityDefinitionId: string): Promise<RecordVisibilityScope> {
    // System-table resources (`user`, `inbox`, `dataset`, …) have no
    // `EntityInstance` rows, so there is nothing for this predicate to correlate
    // against and they short-circuit to arm 1 — the same answer
    // `canViewEntity`'s mail-infra pass-through already gives them.
    //
    // Arm 1 here is "the record lane has no per-row policy for this table",
    // NOT "the caller may read every row". For `thread` / `message` that
    // distinction is the whole bug: their policy is the mail lens, which lives
    // in `mail-query/` and cannot be expressed as a record-grant predicate. The
    // read entry points refuse them outright instead of relying on this answer —
    // see `listFiltered` above and `assertNotMailLensTable` in
    // `unified-handler-queries.ts`.
    //
    // `article` is the THIRD such case (plan v3/06 §2.1) and its per-row
    // policy — its KB's instance grants — IS expressible as SQL. But the
    // predicate is qualified to `"Article"`, so it is only valid on the
    // system-table query lane. **This method serves the `EntityInstance` lane**
    // (`getById`, `lookupByField`, `listAll`, the picker's instance fetch), where
    // ANDing it in would raise `missing FROM-clause entry for table "Article"`.
    // Arm 1 remains the right — and behaviourally identical — answer here: an
    // article has no `EntityInstance` row for those queries to return (verified:
    // zero rows org-wide). {@link systemTableScope} is the system-lane twin, and
    // `listFiltered` is its only caller.
    if (isSystemResource(entityDefinitionId)) return { arm: 'all' }

    // ARMS 1 AND 4 COST NOTHING, and that ordering is the point (§5.1): the arm
    // is decided from the in-memory capability view on the RAW def key, so a
    // member who can see the whole def — and a member who can see none of it —
    // pays no def normalization, no org-cache read and no grantee resolution.
    // Only the two SQL-bearing arms below reach for either.
    const arm = recordScopeArmFor(this.capabilities, entityDefinitionId)
    if (arm === 'all' || arm === 'none') return { arm }

    const defId = await this.canonicalDefId(entityDefinitionId)
    const cached = this.scopeCache.get(defId)
    if (cached) return cached
    const pending = resolveRecordVisibilityScope({
      organizationId: this.organizationId,
      userId: this.userId,
      entityDefinitionId: defId,
      capabilities: this.capabilities,
    })
    this.scopeCache.set(defId, pending)
    return pending
  }

  /**
   * The visibility scope for the SYSTEM-TABLE query lane (plan v3/06 W1).
   *
   * Arm `all` for every table but `article`, which inherits its KB's instance
   * grants, and `kb` / `dataset`, which ARE instance-access grant targets and
   * resolve to a direct id filter off the composed blob. Memoized per handler
   * under the table id — the underlying read is org-cache-only (and zero-I/O for
   * the two grant targets), but a list that also counts asks twice.
   *
   * Kept textually parallel with `RecordPickerService.systemTableScope`: the
   * picker is a second entry point into the SAME lane, not a second policy. Both
   * are one-line delegations to `systemTableVisibilityScope` so they cannot
   * drift.
   */
  private async systemTableScope(tableId: string): Promise<RecordVisibilityScope> {
    const cached = this.scopeCache.get(`system:${tableId}`)
    if (cached) return cached
    const pending = systemTableVisibilityScope({
      organizationId: this.organizationId,
      tableId,
      capabilities: this.capabilities,
    })
    this.scopeCache.set(`system:${tableId}`, pending)
    return pending
  }

  /**
   * Any def form (slug, apiSlug, entity type, id) → the canonical
   * `EntityDefinition.id`, i.e. the `ResourceAccess.entityDefinitionId`
   * keyspace. Falls back to the input when nothing resolves, so an unknown key
   * yields a predicate that simply matches no grant rows (fail-closed) rather
   * than throwing on a read path.
   */
  private async canonicalDefId(entityDefinitionId: string): Promise<string> {
    const resource = await findCachedResource(this.organizationId, entityDefinitionId)
    return resource?.entityDefinitionId ?? resource?.id ?? entityDefinitionId
  }

  /**
   * The grantee-union `max(rung)` subquery for the current member on one def —
   * the grant half of the `_access` stamp (§5.2), resolved in the SAME query as
   * the row it describes.
   */
  private async recordAccessRank(entityDefinitionId: string) {
    const defId = await this.canonicalDefId(entityDefinitionId)
    const grantees = await resolveResourceAccessGrantees(this.organizationId, this.userId)
    return recordAccessRankSql({
      organizationId: this.organizationId,
      entityDefinitionId: defId,
      grantees,
    })
  }

  /**
   * **The PER-ROW write gate** (plan v3/03 §5.3) — every row-addressed mutation
   * on this handler goes through it, single and bulk alike.
   *
   * Replaces the old `assertEditDistinctDefs`, which asserted `assertEditEntity`
   * once per DISTINCT def. That gate made a per-record `edit` grant **inert**:
   * the member could read the row through §5.1's arm 3 and then be refused every
   * write on it by a def-level question the row is not governed by.
   *
   * The def gate still runs FIRST and short-circuits, so the ordinary
   * all-def-editable batch pays exactly what it paid before — zero I/O. Only the
   * ids the def gate refuses are stamped and re-judged, plus the
   * `ALWAYS_PER_ROW_DEF_SLUGS` carve-out. See {@link assertRecordRowsEditable}
   * for the missing-row/missing-stamp rule.
   *
   * A no-op when `capabilities` is absent (internal/system callers) — which is
   * also why the resolver is only built when there is a member to judge.
   */
  private async assertEditRows(recordIds: readonly RecordId[]): Promise<void> {
    const capabilities = this.capabilities
    if (!capabilities) return
    // `ALWAYS_PER_ROW_DEF_SLUGS` is slug-keyed and a RecordId's def part may be
    // the definition CUID, so the carve-out needs the same org-cache resolver
    // `getCapabilities` uses. The blob is already warm — `capabilityProcedure`
    // read `resources` on the way in.
    const defIdToSlug = buildDefIdToSlug(await getCachedResources(this.organizationId))
    return assertRecordRowsEditable(
      capabilities,
      recordIds,
      (ids) => this.getByIds(ids),
      defIdToSlug
    )
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // SINGLE RECORD OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Create entity instance with field values and system hooks.
   * Returns the created instance, recordId, and all processed values
   * (including auto-generated values like ticket_number).
   *
   * @param entityDefinitionId - 'contact', 'ticket', or UUID for custom entities
   * @param values - Field values to set (map of fieldId -> value)
   * @param options - Optional CRUD options (skipEvents)
   * @returns CreateEntityResult with instance, recordId, and all field values
   */
  async create(
    entityDefinitionId: string,
    values: Record<string, unknown>,
    options: CrudOptions = {}
  ): Promise<CreateEntityResult> {
    return this.inWriteSession(async () => {
      // Write enforcement (§2): absent capabilities ⇒ internal caller ⇒ unrestricted.
      this.capabilities?.assertEditEntity(entityDefinitionId)
      const room = await this.assertRecordRoom(entityDefinitionId, 1)
      await this.warmCache(entityDefinitionId)
      // The `external_id` ARRAY attribute is retired (contact/company). Its writers
      // (browser extension) still send it under `values` as an array; peel it off
      // and mirror each entry into the `RecordIdentity` index (app-less link)
      // instead of a FieldValue. Gated on Array to leave `thread`'s scalar
      // `external_id` dbColumn — a plain string — on the normal write path.
      const isRetiredArray = Array.isArray(values.external_id)
      const { external_id, ...rest } = values
      const result = await createEntity(
        this.getMutationContext(),
        entityDefinitionId,
        isRetiredArray ? rest : values,
        options
      )
      if (isRetiredArray) {
        await this.mirrorExternalIdentities(result.instance, external_id)
      }
      if (room.metered) await noteMeteredRecordsCreated(this.organizationId, 1)
      return result
    })
  }

  /** The records-limit gate, a no-op unless this handler was built with `enforceRecordLimit`. */
  private async assertRecordRoom(
    entityDefinitionId: string,
    quantity: number
  ): Promise<{ metered: boolean }> {
    if (!this.enforceRecordLimit) return { metered: false }
    return assertRecordRoom(this.db as Database, this.organizationId, {
      entityDefinitionId,
      quantity,
    })
  }

  /**
   * Mirror one or more retired-`external_id` values into `RecordIdentity` as
   * app-less links (`source=<prefix>`, no app/connection/field). Best-effort:
   * a malformed value or unique-key clash is skipped, never fails the create.
   */
  private async mirrorExternalIdentities(
    instance: EntityInstanceEntity,
    external_id: unknown
  ): Promise<void> {
    const raws = Array.isArray(external_id) ? external_id : [external_id]
    for (const raw of raws) {
      const parsed = parseExternalIdentity(raw)
      if (!parsed) continue
      const result = await upsertRecordIdentity(
        {
          organizationId: this.organizationId,
          entityInstanceId: instance.id,
          entityDefinitionId: instance.entityDefinitionId,
          source: parsed.source,
          externalId: parsed.externalId,
          appInstallationId: null,
          connectionId: null,
          appFieldKey: null,
          fieldId: null,
        },
        this.db
      )
      if (!result.ok) {
        lookupLogger.warn('Failed to mirror external_id into RecordIdentity', {
          organizationId: this.organizationId,
          entityInstanceId: instance.id,
          source: parsed.source,
        })
      }
    }
  }

  /**
   * Update entity instance field values
   *
   * @param recordId - RecordId in format "entityDefinitionId:instanceId"
   * @param values - Field values to update (map of fieldId -> value)
   * @param options - Optional CRUD options (skipEvents)
   */
  async update(
    recordId: RecordId,
    values: Record<string, unknown>,
    modes?: Record<string, 'set' | 'add' | 'remove'>,
    options: CrudOptions = {}
  ): Promise<EntityInstanceEntity> {
    return this.inWriteSession(async () => {
      const { entityDefinitionId } = parseRecordId(recordId)
      await this.assertEditRows([recordId])
      await this.warmCache(entityDefinitionId)
      return updateEntity(this.getMutationContext(), recordId, values, modes, options)
    })
  }

  /**
   * Get entity instance by ID, carrying the `_access` stamp (plan v3/03 §5.2).
   *
   * On an enforced read this is ONE query: the §5.1 visibility predicate in the
   * `WHERE`, the grantee-union `max(rung)` aggregate in the projection. No cache
   * read, no post-filter, no second roundtrip.
   *
   * An unauthorized id returns `null` → the router's 404, matching the existing
   * non-enumeration behaviour: the member cannot tell "does not exist" from
   * "exists and is not mine".
   *
   * Unenforced callers (`capabilities: undefined` — workers, seeders,
   * record-rules) keep the original `getEntityInstance` path verbatim and get no
   * stamp, because `_access` is a member-relative value and there is no member.
   *
   * @param recordId - RecordId in format "entityDefinitionId:instanceId"
   */
  async getById(recordId: RecordId): Promise<(EntityInstanceEntity & { _access?: Rung }) | null> {
    const { entityDefinitionId, entityInstanceId } = parseRecordId(recordId)
    const caps = this.capabilities
    if (!caps) {
      const result = await getEntityInstance({
        id: entityInstanceId,
        organizationId: this.organizationId,
      })
      return result.isOk() ? result.value : null
    }

    const scope = await this.recordScope(entityDefinitionId)
    // Arm 4 — nothing is reachable. Return without querying at all.
    if (scope.arm === 'none') return null

    const rows = await this.db
      .select({
        instance: schema.EntityInstance,
        grantRank: await this.recordAccessRank(entityDefinitionId),
      })
      .from(schema.EntityInstance)
      .where(
        and(
          eq(schema.EntityInstance.id, entityInstanceId),
          eq(schema.EntityInstance.organizationId, this.organizationId),
          scope.where
        )
      )
      .limit(1)

    const row = rows[0]
    if (!row) return null
    return { ...row.instance, _access: caps.recordAccessAt(entityDefinitionId, row.grantRank) }
  }

  /**
   * Find entity by field value (e.g., find contact by email).
   * Back-compat wrapper around `lookupByField` — routes through the same
   * column-aware + normalization pipeline so callers (findOrCreate, etc.)
   * pick up EMAIL lowercasing, URL protocol normalization, etc. for free.
   *
   * @param entityDefinitionId - 'contact', 'ticket', or UUID for custom entities
   * @param fieldSystemAttribute - System attribute like 'primary_email'
   * @param value - Value to search for
   */
  async findByField(entityDefinitionId: string, fieldSystemAttribute: string, value: unknown) {
    const { items } = await this.lookupByField({
      entityDefinitionId,
      candidates: [{ systemAttribute: fieldSystemAttribute, value }],
      limit: 1,
    })
    if (items.length === 0) return null
    return this.getById(items[0]!.recordId)
  }

  /**
   * Lookup record IDs by one or more `(systemAttribute, value)` candidates,
   * tried in priority order. Thin wrapper over
   * {@link lookupEntitiesByFieldValue} — see its docs for candidate handling,
   * normalization and determinism.
   *
   * Does not filter on archived records: re-capture of an archived contact
   * should link to the same row rather than create a duplicate. Callers
   * needing only-active records should post-filter via `record.getById` (or
   * use the core with `excludeArchived`).
   */
  async lookupByField(params: {
    entityDefinitionId: string
    candidates: LookupCandidate[]
    limit: number
  }): Promise<LookupByFieldResult> {
    // Read enforcement (§5.1): arm 4 yields no matches without a query; the two
    // middle arms narrow both lookup queries in the core (both inner-join
    // EntityInstance, so the predicate correlates directly).
    const lookupScope = await this.recordScope(params.entityDefinitionId)
    if (lookupScope.arm === 'none') return { items: [], hasMore: false }
    const entityDef = await this.resolveEntityDefinition(params.entityDefinitionId)

    const result = await lookupEntitiesByFieldValue(this.db, {
      organizationId: this.organizationId,
      entityDefinitionId: entityDef.id,
      candidates: params.candidates,
      limit: params.limit,
      scopeWhere: lookupScope.where,
      // A generic "find me candidates" call, its callers render or pick.
      // Erroring on two matches would turn an ordinary duplicate into a failed
      // request. The CSV importer, which must never pick arbitrarily, passes
      // `'error'` at its own call site instead.
      onAmbiguous: 'first',
    })
    if (result.isErr()) throw result.error
    return result.value
  }

  /**
   * Find or create entity
   *
   * @param entityDefinitionId - 'contact', 'ticket', or UUID for custom entities
   * @param findBy - Fields to search by (e.g., { primary_email: 'test@example.com' })
   * @param createValues - Additional values to set if creating
   */
  async findOrCreate(
    entityDefinitionId: string,
    findBy: Record<string, unknown>,
    createValues: Record<string, unknown> = {}
  ): Promise<{ instance: EntityInstanceEntity; created: boolean }> {
    return this.inWriteSession(async () => {
      // Try to find by the findBy fields first
      const [fieldKey, fieldValue] = Object.entries(findBy)[0]!
      const existing = await this.findByField(entityDefinitionId, fieldKey, fieldValue)

      if (existing) {
        return { instance: existing, created: false }
      }

      const result = await this.create(entityDefinitionId, { ...findBy, ...createValues })
      return { instance: result.instance, created: true }
    })
  }

  /**
   * Archive entity instance (soft delete)
   *
   * @param recordId - RecordId in format "entityDefinitionId:instanceId"
   * @param options - Optional CRUD options (skipEvents)
   */
  async archive(recordId: RecordId, options: CrudOptions = {}) {
    await assertFinancialRecordCanDelete(this.db, this.organizationId, recordId)
    return this.inWriteSession(async () => {
      const { entityDefinitionId } = parseRecordId(recordId)
      // Soft delete is an edit (§0.1) — judged at the row, not the def (§5.3).
      await this.assertEditRows([recordId])
      await this.warmCache(entityDefinitionId)
      return archiveEntity(this.getMutationContext(), recordId, options)
    })
  }

  /**
   * Restore archived entity instance
   *
   * @param recordId - RecordId in format "entityDefinitionId:instanceId"
   * @param options - Optional CRUD options (skipEvents)
   */
  async restore(recordId: RecordId, options: CrudOptions = {}) {
    return this.inWriteSession(async () => {
      const { entityDefinitionId } = parseRecordId(recordId)
      await this.assertEditRows([recordId])
      await this.warmCache(entityDefinitionId)
      return restoreEntity(this.getMutationContext(), recordId, options)
    })
  }

  /**
   * Permanently delete entity instance
   *
   * @param recordId - RecordId in format "entityDefinitionId:instanceId"
   * @param options - Optional CRUD options (skipEvents)
   */
  async delete(recordId: RecordId, options: CrudOptions = {}): Promise<void> {
    await assertFinancialRecordCanDelete(this.db, this.organizationId, recordId)
    return this.inWriteSession(async () => {
      const { entityDefinitionId } = parseRecordId(recordId)
      // Record delete is a write (§0.1); the router additionally asserts the
      // per-row DELETE rule (`assertCanDeleteRows`) before it gets here. The edit
      // floor must be read at the ROW too, or a row the router's stamp just
      // cleared for deletion would be refused here by the def gate.
      await this.assertEditRows([recordId])
      await this.warmCache(entityDefinitionId)
      return deleteEntity(this.getMutationContext(), recordId, options)
    })
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // BULK OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Bulk create entities
   *
   * @param entityDefinitionId - 'contact', 'ticket', or UUID for custom entities
   * @param items - Array of field value maps to create
   * @param options - Optional CRUD options (skipEvents)
   */
  async supportsBulkCreate(entityDefinitionId: string): Promise<boolean> {
    const entityDef = await this.resolveEntityDefinition(entityDefinitionId)
    if (!batchCreateLane(this.session)) return false
    return canBatchCreate(this.organizationId, entityDef.id)
  }

  /** Create records using the registered storage binding's batching behavior. */
  async bulkCreate(
    entityDefinitionId: string,
    items: Record<string, unknown>[],
    options: CrudOptions = {}
  ): Promise<{ created: EntityInstanceEntity[]; errors: Array<{ index: number; error: string }> }> {
    if (items.length === 0) return { created: [], errors: [] }
    return this.inWriteSession(async () => {
      this.capabilities?.assertEditEntity(entityDefinitionId)
      const room = await this.assertRecordRoom(entityDefinitionId, items.length)
      await this.warmCache(entityDefinitionId)
      const result = await bulkCreateEntities(
        this.getMutationContext(),
        entityDefinitionId,
        items,
        options
      )
      if (room.metered) await noteMeteredRecordsCreated(this.organizationId, result.created.length)
      return result
    })
  }

  /**
   * Bulk update entities
   *
   * @param updates - Array of { recordId, values } to update
   * @param options - Optional CRUD options (skipEvents)
   */
  async bulkUpdate(
    updates: Array<{ recordId: RecordId; values: Record<string, unknown> }>,
    options: CrudOptions = {}
  ): Promise<{ updated: number; errors: Array<{ recordId: RecordId; error: string }> }> {
    if (updates.length === 0) return { updated: 0, errors: [] }
    return this.inWriteSession(async () => {
      await this.assertEditRows(updates.map((u) => u.recordId))
      const { entityDefinitionId } = parseRecordId(updates[0]!.recordId)
      await this.warmCache(entityDefinitionId)
      return bulkUpdateEntities(this.getMutationContext(), updates, options)
    })
  }

  /**
   * Bulk archive entities (soft delete)
   *
   * @param recordIds - Array of RecordIds to archive
   * @param options - Optional CRUD options (skipEvents)
   */
  async bulkArchive(recordIds: RecordId[], options: CrudOptions = {}): Promise<{ count: number }> {
    if (recordIds.length === 0) return { count: 0 }
    return this.inWriteSession(async () => {
      await this.assertEditRows(recordIds)
      await this.warmCacheForRecords(recordIds)
      return bulkArchiveEntities(this.getMutationContext(), recordIds, options)
    })
  }

  /**
   * Bulk delete entities (hard delete)
   *
   * @param recordIds - Array of RecordIds to delete
   * @param options - Optional CRUD options (skipEvents)
   */
  async bulkDelete(recordIds: RecordId[], options: CrudOptions = {}): Promise<BulkDeleteResult> {
    if (recordIds.length === 0) return { count: 0, errors: [] }
    return this.inWriteSession(async () => {
      await this.assertEditRows(recordIds)
      await this.warmCacheForRecords(recordIds)
      return bulkDeleteEntities(this.getMutationContext(), recordIds, options)
    })
  }

  /**
   * Bulk set field value across multiple entities
   *
   * @param recordIds - Array of RecordIds to update
   * @param fieldId - Field ID to set
   * @param value - Value to set
   */
  async bulkSetFieldValue(
    recordIds: RecordId[],
    fieldId: string,
    value: unknown
  ): Promise<{ count: number }> {
    if (recordIds.length === 0) return { count: 0 }
    return this.inWriteSession(async () => {
      await this.assertEditRows(recordIds)
      return bulkSetFieldValue(this.getMutationContext(), recordIds, fieldId, value)
    })
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // QUERY OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * List entities with pagination
   *
   * @param entityDefinitionId - 'contact', 'ticket', or UUID for custom entities
   * @param options - List options (filters, sorting, pagination)
   */
  async list(
    entityDefinitionId: string,
    options?: {
      includeArchived?: boolean
      limit?: number
      cursor?: string
    }
  ): Promise<{ items: EntityInstanceEntity[]; nextCursor?: string }> {
    const entityDef = await this.resolveEntityDefinition(entityDefinitionId)

    const result = await listEntityInstances({
      organizationId: this.organizationId,
      entityDefinitionId: entityDef.id,
      includeArchived: options?.includeArchived,
      limit: options?.limit,
      cursor: options?.cursor,
    })

    return unwrapResult(result)
  }

  /**
   * Resolve entityDefinitionId or apiSlug to actual entityDefinitionId UUID.
   * Delegates to standalone function for reusability.
   *
   * @param params - Must provide either entityDefinitionId or apiSlug
   */
  async resolveEntityId(params: {
    entityDefinitionId?: string
    apiSlug?: string
  }): Promise<string> {
    return resolveEntityIdFromCache(this.organizationId, params)
  }

  /**
   * List all entities with field values for small datasets (no pagination).
   * Suitable for tags, inboxes, and other small entity collections.
   * Delegates to standalone function.
   *
   * @param params - List all parameters (entityDefinitionId or apiSlug required)
   */
  async listAll(params: ListAllInput): Promise<ListAllResult> {
    // Read enforcement (§5.1): arm 4 yields an empty list without a query; the
    // two middle arms narrow the `findMany` in `listAllQuery`.
    const defKey = params.entityDefinitionId ?? params.apiSlug
    const scope = defKey ? await this.recordScope(defKey) : { arm: 'all' as const }
    if (scope.arm === 'none') {
      return { items: [], entityDefinitionId: params.entityDefinitionId ?? '', fields: {} }
    }
    return listAllQuery(
      {
        db: this.db,
        organizationId: this.organizationId,
        userId: this.userId,
        capabilities: this.capabilities,
        visibilityWhere: scope.where,
      },
      params
    )
  }

  /**
   * List record IDs with server-side filtering, paged straight from SQL.
   *
   * One page = one `SELECT id ... LIMIT n + 1 OFFSET m`; `hasMore` is the probe row.
   * `COUNT(*)` runs on the first page only (or when `includeTotal` is forced), so an
   * infinite scroll doesn't pay a count per tick — see plan v3/02 §2.2.
   *
   * **This lane fails open on a filter it cannot compile** — the condition is
   * dropped and the query runs wider — because saved views, the mail list, unread
   * counts and the workflow Find node all depend on `baseScope` for the genuine
   * empty-filter case. That is deliberate, but it used to be *invisible*. Both
   * branches below now return {@link ListFilteredResult.droppedConditions}, so a
   * caller can say "1 filter was ignored" instead of quietly showing more rows.
   * Ignoring the field leaves behaviour byte-identical.
   *
   * @param params - Filter parameters
   */
  async listFiltered(
    params: {
      entityDefinitionId: string
      filters?: ConditionGroup[]
      /**
       * Free-text search — a separate axis from `filters` (plan decision 0.3):
       * conditions narrow, the typed text IS the search. Ranked and typo-tolerant
       * on the EntityInstance path.
       *
       * **On the system-resource path it is honoured only for tables that have a
       * ranked binding** in `resources/search/system-search-bindings.ts` — today
       * `article`, and nothing else. For every other `TableId` (`user`, `inbox`,
       * `dataset`, …) it is silently ignored: the filters still apply and the
       * ordering is unchanged, so a table can be adopted by adding a corpus
       * column, two GIN indexes and one registry entry, without a flag day.
       *
       * `thread` / `message` are excluded on purpose rather than pending — mail
       * content is governed by the member lens and is blocked from this path
       * entirely (`resources/picker/mail-lens-tables.ts`); it binds the same
       * builder under its own scopes in `mail-query/thread-search-sql.ts`.
       */
      search?: string
      sorting?: Array<{ id: string; desc: boolean }>
      limit?: number
      /** Pagination offset. `cursor.offset` wins when both are given. */
      offset?: number
      cursor?: { offset: number }
      /** Force the `COUNT(*)`. Defaults to `offset === 0`. */
      includeTotal?: boolean
    } & ListGroupingParams
  ): Promise<ListFilteredResult> {
    const { entityDefinitionId, sorting = [], limit = 100, cursor } = params

    // Step 0.1 — the mail-content tables are refused BEFORE anything else on
    // this path. `recordScope` answers `{ arm: 'all' }` for every system table
    // and `querySystemResourceIdsPaged` scopes on `organizationId` alone, so a
    // `thread` list here returned every thread id in the org — and a `total`
    // counting the whole org's mailbox — to anyone who could reach the caller
    // (a dashboard `recordList` widget with `source: {kind:'system',
    // tableId:'thread'}` is exactly that). The lens lives in `mail-query/` and
    // nowhere else, so this lane refuses rather than growing a second copy of
    // it; `assertNotMailLensTable` carries the full reasoning.
    if (isMailLensTableId(entityDefinitionId)) throw new ForbiddenError(MAIL_LENS_REFUSAL)

    const isSystem = isSystemResource(entityDefinitionId)
    // Grouping is EntityInstance-lane only (plans/table/group-by-plan.md §1); refuse, never ignore.
    if (isSystem && params.groupBy) {
      throw new UnprocessableEntityError('Grouping is not supported for this resource')
    }

    // Read enforcement (§5.1). Arm 4 returns an empty page WITHOUT querying;
    // arms 2/3 join their predicate into `baseWhere`, which the page query and
    // the `COUNT(*)` share — so `total` describes the visible set.
    //
    // The two lanes resolve their scope from DIFFERENT sources and must: the
    // EntityInstance lane correlates `ResourceAccess` against
    // `"EntityInstance"."id"`, the system lane (plan v3/06 W1) correlates
    // `ArticlePlacement` against `"Article"."id"`. Each predicate is qualified to
    // its own table and is invalid in the other's query.
    const scope = isSystem
      ? await this.systemTableScope(entityDefinitionId)
      : await this.recordScope(entityDefinitionId)
    if (scope.arm === 'none') {
      return { ids: [], total: 0, hasMore: false }
    }

    // Resolve valueSource placeholders (e.g. currentUser) into the filters before
    // they reach the WHERE clause.
    const filters = resolveConditionContext(params.filters ?? [], {
      currentUserId: this.userId,
    })

    const offset = Math.max(cursor?.offset ?? params.offset ?? 0, 0)
    const includeTotal = params.includeTotal ?? offset === 0

    if (isSystem) {
      return querySystemResourceIdsPaged({
        db: this.db,
        tableId: entityDefinitionId as TableId,
        organizationId: this.organizationId,
        filters: filters as ConditionGroup[],
        search: params.search,
        sorting,
        limit,
        offset,
        includeTotal,
        // W1b — without this forward the system-table scope produces SQL nobody
        // reads and W1 is a no-op.
        visibilityWhere: scope.where,
      })
    }

    return queryEntityInstanceIdsPaged({
      db: this.db,
      entityDefinitionId: isEntityDefinitionType(entityDefinitionId)
        ? (await this.resolveEntityDefinition(entityDefinitionId)).id
        : entityDefinitionId,
      organizationId: this.organizationId,
      filters: filters as ConditionGroup[],
      search: params.search,
      sorting,
      limit,
      offset,
      includeTotal,
      visibilityWhere: scope.where,
      groupBy: params.groupBy,
      timezone: params.timezone,
      excludeGroupKeys: params.excludeGroupKeys,
    })
  }

  /**
   * Per-group counts and column aggregates for a grouped table. Mirrors
   * {@link listFiltered}'s preamble (mail-lens refusal, visibility scope,
   * `valueSource` resolution) so the counts describe exactly the list's rows.
   */
  async groupSummary(params: {
    entityDefinitionId: string
    filters?: ConditionGroup[]
    search?: string
    groupBy: NonNullable<ListGroupingParams['groupBy']>
    timezone?: string
    aggregates?: GroupAggregatesInput
  }): Promise<GroupSummaryResult> {
    const { entityDefinitionId } = params
    if (isMailLensTableId(entityDefinitionId)) throw new ForbiddenError(MAIL_LENS_REFUSAL)
    if (isSystemResource(entityDefinitionId)) {
      throw new UnprocessableEntityError('Grouping is not supported for this resource')
    }

    const scope = await this.recordScope(entityDefinitionId)
    if (scope.arm === 'none') return { groups: [], hasMoreGroups: false }

    const filters = resolveConditionContext(params.filters ?? [], {
      currentUserId: this.userId,
    })

    const result = await queryEntityGroupSummary(this.db, {
      entityDefinitionId: isEntityDefinitionType(entityDefinitionId)
        ? (await this.resolveEntityDefinition(entityDefinitionId)).id
        : entityDefinitionId,
      organizationId: this.organizationId,
      filters: filters as ConditionGroup[],
      search: params.search,
      groupBy: params.groupBy,
      timezone: params.timezone,
      aggregates: params.aggregates,
      visibilityWhere: scope.where,
    })
    if (result.isErr()) throw result.error
    return result.value
  }

  /**
   * Which of `recordIds` a {@link listFiltered} call with the same `filters` /
   * `search` would return — regardless of sort position or page.
   *
   * Exists because "is the record I just created actually in this list?" cannot
   * be answered on the client: a record missing from the loaded pages is either
   * filtered out or at sort position 4,000, and the seeded client copy predates
   * every server-side default, hook and record rule. This asks the question with
   * the same compiled predicate the list itself uses, so the two can never
   * disagree.
   *
   * Mirrors `listFiltered`'s preamble deliberately — the mail-lens refusal, the
   * scope resolution and the `valueSource` resolution are all correctness, not
   * ceremony, and a second read path that skipped any of them would be a hole.
   *
   * System resources answer `{ matchedIds: [] }`: they run a different query
   * lane (`querySystemResourceIdsPaged`) and no create surface needs this for
   * them yet. Silence is the safe answer — the caller renders nothing.
   */
  async matchesFilters(params: {
    entityDefinitionId: string
    filters?: ConditionGroup[]
    search?: string
    recordIds: string[]
  }): Promise<{ matchedIds: string[] }> {
    const { entityDefinitionId, recordIds } = params
    if (recordIds.length === 0) return { matchedIds: [] }

    if (isMailLensTableId(entityDefinitionId)) throw new ForbiddenError(MAIL_LENS_REFUSAL)
    if (isSystemResource(entityDefinitionId)) return { matchedIds: [] }

    const scope = await this.recordScope(entityDefinitionId)
    if (scope.arm === 'none') return { matchedIds: [] }

    const filters = resolveConditionContext(params.filters ?? [], {
      currentUserId: this.userId,
    })

    return matchEntityInstanceIds({
      db: this.db,
      entityDefinitionId: isEntityDefinitionType(entityDefinitionId)
        ? (await this.resolveEntityDefinition(entityDefinitionId)).id
        : entityDefinitionId,
      organizationId: this.organizationId,
      filters: filters as ConditionGroup[],
      search: params.search,
      recordIds,
      visibilityWhere: scope.where,
    })
  }

  /**
   * Get multiple records by RecordIds (batch)
   *
   * @param recordIds - Array of RecordIds to fetch
   */
  async getByIds(recordIds: RecordId[]): Promise<Record<RecordId, RecordPickerItem>> {
    if (recordIds.length === 0) return {}

    const service = new RecordPickerService(
      this.organizationId,
      this.userId,
      this.db,
      this.capabilities
    )
    return service.getResourcesByIds(recordIds)
  }

  /**
   * Read whole records — values plus expanded `include` relationships — under
   * this handler's own scope (plans/apps/outbound/01-records-api.md §1). A
   * record the principal can't see is absent from the result, never `null`
   * (same non-enumeration contract as {@link getByIds}); a `fields`/`include`
   * key a def doesn't have is simply absent on that node.
   *
   * @param recordIds - RecordIds to read, may span definitions
   * @param opts - One selection applied to every id in the call
   */
  async getRecords(
    recordIds: RecordId[],
    opts: ReadOptions = {}
  ): Promise<Record<RecordId, RecordNode>> {
    return readRecords(this.recordReadContext(), recordIds, opts)
  }

  /** {@link getRecords} for one id. `null` when the principal can't see it. */
  async getRecord(recordId: RecordId, opts?: ReadOptions): Promise<RecordNode | null> {
    const nodes = await this.getRecords([recordId], opts)
    return nodes[recordId] ?? null
  }

  private recordReadContext(): RecordReadContext {
    return {
      db: this.db,
      organizationId: this.organizationId,
      getByIds: (recordIds) => this.getByIds(recordIds),
      batchGetValues: (params) => this.fieldValueService.batchGetValues(params),
      getCustomFields: (entityDefinitionId) => this.getCustomFieldsCached(entityDefinitionId),
    }
  }

  /**
   * Search records with optional global search support.
   * Handles resolution of apiSlug and system entity names to actual entityDefinitionIds.
   *
   * @param params - Search parameters
   */
  async search(params: {
    query?: string
    apiSlug?: string
    entityDefinitionId?: string
    entityDefinitionIds?: string[]
    limit?: number
    cursor?: string
  }) {
    const { query, apiSlug, limit, cursor, entityDefinitionIds } = params
    let { entityDefinitionId } = params

    // Resolve apiSlug or entityDefinitionId to actual UUID via cache
    const key = apiSlug ?? entityDefinitionId
    if (key && !entityDefinitionId) {
      const resource = await findCachedResource(this.organizationId, key)
      entityDefinitionId = resource?.entityDefinitionId ?? resource?.id
    } else if (entityDefinitionId) {
      const resource = await findCachedResource(this.organizationId, entityDefinitionId)
      entityDefinitionId = resource?.entityDefinitionId ?? resource?.id ?? entityDefinitionId
    }

    // Also resolve entityDefinitionIds if provided
    let resolvedEntityDefinitionIds = entityDefinitionIds
    if (entityDefinitionIds && entityDefinitionIds.length > 0) {
      resolvedEntityDefinitionIds = await Promise.all(
        entityDefinitionIds.map(async (id) => {
          const resource = await findCachedResource(this.organizationId, id)
          return resource?.entityDefinitionId ?? resource?.id ?? id
        })
      )
    }

    // Read enforcement (§2.2): a scoped def the member can't view yields nothing.
    if (
      this.capabilities &&
      entityDefinitionId &&
      !this.capabilities.canViewEntity(entityDefinitionId)
    ) {
      return {
        items: [],
        nextCursor: null,
        hasMore: false,
        processingTimeMs: 0,
        query: query ?? '',
      }
    }

    const service = new RecordPickerService(
      this.organizationId,
      this.userId,
      this.db,
      this.capabilities
    )

    // System table types (thread, message, etc.) don't have EntityInstance rows.
    // Route to getResources() which queries the actual table via RESOURCE_TABLE_MAP.
    if (entityDefinitionId && isSystemResourceId(entityDefinitionId)) {
      const result = await service.getResources({
        entityDefinitionId,
        limit: limit ?? 25,
        cursor,
        search: query,
      })
      return {
        ...result,
        hasMore: !!result.nextCursor,
        processingTimeMs: 0,
        query: query ?? '',
      }
    }

    return service.search({
      query: query ?? '',
      entityDefinitionId,
      entityDefinitionIds: resolvedEntityDefinitionIds,
      limit,
      cursor,
    })
  }

  /**
   * Invalidate cache for a resource type or specific record
   *
   * @param entityDefinitionId - Resource type to invalidate
   * @param id - Optional specific record ID
   */
  async invalidateCache(entityDefinitionId: string, id?: string): Promise<void> {
    const service = new RecordPickerService(this.organizationId, this.userId, this.db)

    if (id) {
      await service.invalidateCacheById(entityDefinitionId, id)
    } else {
      await service.invalidateCacheByTable(entityDefinitionId)
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MERGE OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Merge multiple entity instances into a single target
   * Delegates to EntityMergeService for actual merge logic
   *
   * @param targetRecordId - RecordId of the target instance
   * @param sourceRecordIds - RecordIds of instances to merge into target
   */
  async merge(targetRecordId: RecordId, sourceRecordIds: RecordId[]) {
    return this.inWriteSession(async () => {
      // Merge writes the survivor and removes the sources — the edit floor is
      // asserted per ROW (§5.3) on the target and every source; the router's
      // `assertCanDeleteRows` carries the destruction half.
      await this.assertEditRows([targetRecordId, ...sourceRecordIds])
      return mergeEntities(this.getMutationContext(), targetRecordId, sourceRecordIds)
    })
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WORKFLOW-COMPATIBLE WRAPPERS
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Create entity instance with field values (workflow-compatible)
   * Wraps create() to match EntityInstanceService.createWithValues() signature
   *
   * @param entityDefinitionId - Entity definition ID
   * @param values - Field values (fieldId -> value)
   */
  async createWithValues(entityDefinitionId: string, values: Record<string, unknown>) {
    return this.inWriteSession(async () => {
      this.capabilities?.assertEditEntity(entityDefinitionId)
      const room = await this.assertRecordRoom(entityDefinitionId, 1)
      await this.warmCache(entityDefinitionId)
      const created = await createWithValuesImpl(
        this.getMutationContext(),
        entityDefinitionId,
        values
      )
      if (room.metered) await noteMeteredRecordsCreated(this.organizationId, 1)
      return created
    })
  }

  /**
   * Update entity instance field values (workflow-compatible)
   * Wraps update() to match EntityInstanceService.updateValues() signature
   *
   * @param instanceId - Entity instance ID (not RecordId)
   * @param values - Field values to update (fieldId -> value)
   */
  async updateValues(instanceId: string, values: Record<string, unknown>) {
    return this.inWriteSession(async () => {
      // Only the instanceId is known here, so resolve its def to enforce — but
      // solely when a request-scoped CapabilityView is present (internal callers
      // skip the extra lookup entirely).
      if (this.capabilities) {
        const instance = await getEntityInstance({
          id: instanceId,
          organizationId: this.organizationId,
        })
        // Per row (§5.3), not per def — the RecordId is reconstructible once the
        // def is known, so this lane gets the same gate as `update`.
        if (instance.isOk()) {
          await this.assertEditRows([toRecordId(instance.value.entityDefinitionId, instanceId)])
        }
      }
      return updateValuesImpl(this.getMutationContext(), instanceId, values)
    })
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FIELD VALUE OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Set single field value
   *
   * @param recordId - RecordId in format "entityDefinitionId:instanceId"
   * @param fieldId - Field ID to set
   * @param value - Value to set
   */
  async setFieldValue(recordId: RecordId, fieldId: string, value: unknown): Promise<void> {
    return this.inWriteSession(async () => {
      const { entityDefinitionId, entityInstanceId } = parseRecordId(recordId)
      const entityDef = await this.resolveEntityDefinition(entityDefinitionId)

      // Use FieldValueService with RecordId (no modelType needed)
      await this.fieldValueService.setValueWithBuiltIn({
        recordId,
        fieldId,
        value,
      })

      await this.publishEvent('updated', entityDef, entityInstanceId, { [fieldId]: value })
    })
  }

  /**
   * Get field values for entity
   *
   * @param recordId - RecordId in format "entityDefinitionId:instanceId"
   * @param fieldIds - Optional array of field IDs to fetch
   */
  async getFieldValues(recordId: RecordId, fieldIds?: string[]) {
    // Use FieldValueService with RecordId
    return this.fieldValueService.getValues({ recordId, fieldIds })
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PRIVATE HELPERS
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Resolve entity definition by ID, entityType, or apiSlug.
   * Reads from the org `resources` cache — no DB fetch. Cache is invalidated
   * by the `entity-def.*` events in the invalidation graph.
   *
   * @param entityDefinitionId - 'contact', 'ticket', 'tag', apiSlug, or UUID
   * @returns Narrow `{ id, entityType, apiSlug }` — the only fields mutations and hooks consume
   */
  async resolveEntityDefinition(entityDefinitionId: string): Promise<ResolvedEntityDefinition> {
    const resource = await findCachedResource(this.organizationId, entityDefinitionId)
    if (!resource) {
      throw new Error(`Entity definition not found: ${entityDefinitionId}`)
    }
    return {
      id: resource.entityDefinitionId ?? resource.id,
      entityType: resource.entityType ?? null,
      apiSlug: resource.apiSlug,
    }
  }

  /**
   * Get custom fields for an entity definition from org cache
   *
   * @param entityDefinitionId - Entity definition UUID
   */
  private async getCustomFieldsCached(entityDefinitionId: string) {
    return getCachedCustomFields(this.organizationId, entityDefinitionId)
  }

  /**
   * Set field values for an entity using RecordId.
   *
   * @param recordId - RecordId in format "entityDefinitionId:instanceId"
   * @param values - Map of fieldId -> value
   * @param modes - Optional per-field write mode. Fields not listed default
   *   to `'set'`. `'add'` / `'remove'` route to the multi-value primitives;
   *   they throw `BadRequestError` on single-value fields.
   *
   * D-7 note: the explicit `EntityInstance.updatedAt` content stamp for the
   * `set` lane lives inside `setValuesForEntity` (one stamp per record write,
   * only when at least one field reported `changed`). The `add`/`remove`
   * lanes don't stamp — dedup's `GREATEST(ei.updatedAt, max(fv.updatedAt))`
   * watermark covers additions via `FieldValue.updatedAt`, matching the
   * pre-D-7 behavior for those paths.
   */
  /**
   * Write a record's values, bucketed by mode.
   *
   * Returns the SET-lane writes that failed. `setValuesForEntity` swallows a
   * per-field throw so the other fields still land, which is right for an edit
   * and wrong for a create that just lost a required field; `createEntity`
   * reads this list to tell the two apart.
   */
  private async setFieldValues(
    recordId: RecordId,
    values: Record<string, unknown>,
    modes?: Record<string, 'set' | 'add' | 'remove'>,
    opts?: SetFieldValuesOptions
  ): Promise<FieldWriteOutcome> {
    const { entityDefinitionId } = parseRecordId(recordId)

    // Get cached fields and build key → id map for all entity types
    // Uses systemAttribute (e.g., 'title', 'tag_parent') as key, falls back to name for custom fields
    const fields = await this.getCustomFieldsCached(entityDefinitionId)
    const keyToIdMap = new Map(fields.map((f) => [f.systemAttribute ?? f.name, f.id]))

    // Resolve each entry to (fieldId, value, mode) so we can bucket below.
    // Any key that doesn't match a known systemAttribute/name is passed
    // through as-is — callers sometimes address fields by UUID directly.
    type Entry = { key: string; fieldId: string; value: unknown; mode: 'set' | 'add' | 'remove' }
    const entries: Entry[] = []
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) continue
      const fieldId = keyToIdMap.get(key) ?? key
      // modes map is keyed the same way the caller keyed `values` — accept
      // either systemAttribute or UUID. Prefer an explicit UUID match so
      // callers mixing keys in one call still work.
      const mode = modes?.[key] ?? modes?.[fieldId] ?? 'set'
      entries.push({ key, fieldId, value, mode })
    }

    const setEntries = entries.filter((e) => e.mode === 'set')
    const addEntries = entries.filter((e) => e.mode === 'add')
    const removeEntries = entries.filter((e) => e.mode === 'remove')

    // Bulk writes (connector sync, importer, seeder) pass publishEvents:false
    // so this whole path stays silent — no fieldValues:updated realtime and no
    // per-record field triggers. Default true preserves interactive-edit behavior.
    const publishEvents = opts?.publishEvents ?? true

    const failures: FieldWriteFailure[] = []
    const changes: RecordFieldChange[] = []
    let changed = false
    let instance: FieldWriteOutcome['instance'] = null
    if (setEntries.length > 0) {
      // A CREATE writes the fields of a row nothing else can see yet, so it
      // takes the batched insert path; an UPDATE reconciles per field.
      const write = opts?.isCreate
        ? this.fieldValueService.createValuesForEntity.bind(this.fieldValueService)
        : this.fieldValueService.writeValuesForEntity.bind(this.fieldValueService)
      const written = await write({
        recordId,
        values: setEntries.map((e) => ({ fieldId: e.fieldId, value: e.value })),
        publishEvents,
        isCreate: opts?.isCreate,
        freshInstance: opts?.freshInstance,
        precomputedDisplay: opts?.precomputedDisplay,
        // The per-field bus events land here; `updateEntity` publishes them
        // as ONE record-level event (`createEntity` announces via `:created`).
        collectFieldChanges: changes,
      })
      instance = written.instance
      for (const result of written.results) {
        if (result.changed) changed = true
        if (result.state === 'failed') {
          failures.push({ fieldId: result.fieldId, error: result.error ?? 'Write failed' })
        }
      }
    }

    // The add/remove lanes announce per field themselves (no idempotency
    // signal exists for them, so they count as a change when present).
    for (const e of addEntries) {
      await this.fieldValueService.addValues({
        recordId,
        fieldId: e.fieldId,
        values: Array.isArray(e.value) ? e.value : [e.value],
        skipPublishEvents: !publishEvents,
      })
      changed = true
    }

    for (const e of removeEntries) {
      await this.fieldValueService.removeValues({
        recordId,
        fieldId: e.fieldId,
        values: Array.isArray(e.value) ? e.value : [e.value],
        skipPublishEvents: !publishEvents,
      })
      changed = true
    }

    return { failures, changed, changes, instance }
  }

  /**
   * Emit an `entity:*` bus event for a single-field write.
   *
   * The payload has to match `EntityInstance*Event['data']` exactly: every downstream handler
   * (`createTimelineEvent`, `triggerResourceDispatch`, `handleRecordRules`) keys off `recordId`
   * and reads the changed values out of `eventData`.
   */
  private async publishEvent(
    action: 'created' | 'updated' | 'deleted',
    entityDef: ResolvedEntityDefinition,
    instanceId: string,
    values: Record<string, unknown>
  ): Promise<void> {
    publisher.publishLater({
      type: `entity:${action}`,
      data: {
        recordId: toRecordId(entityDef.id, instanceId),
        entityDefinitionId: entityDef.id,
        entitySlug: entityDef.apiSlug,
        organizationId: this.organizationId,
        userId: this.userId,
        eventData: values,
      },
    })
  }

  private async runPreHooks(
    operation: 'create' | 'update',
    entityDef: ResolvedEntityDefinition,
    values: Record<string, unknown>,
    existingInstance?: EntityInstanceEntity
  ): Promise<Record<string, unknown>> {
    return runSystemPreHooks({
      operation,
      entityDef,
      values,
      existingInstance,
      organizationId: this.organizationId,
      userId: this.userId,
      allFields: await this.getCustomFieldsCached(entityDef.id),
    })
  }

  private async validateUniqueFields(
    entityDefinitionId: string,
    values: Record<string, unknown>,
    excludeEntityId?: string
  ): Promise<void> {
    const fields = await this.getCustomFieldsCached(entityDefinitionId)
    const uniqueFields = fields.filter((f) => f.isUnique)
    if (uniqueFields.length === 0) return

    const checks: Array<{ field: (typeof uniqueFields)[number]; candidate: unknown }> = []
    for (const field of uniqueFields) {
      // 🛑 Values reach here keyed by fieldId OR by systemAttribute, and this
      // check has to accept both or it is a no-op for half its callers.
      // `setFieldValues` resolves both (it builds a `keyToIdMap` off
      // `systemAttribute ?? name`) and `runPreHooks` tests both, for the reason
      // its own comment gives: *"a systemAttribute-keyed update would silently
      // bypass update hooks"*. This function sat between those two doing
      // neither, so a caller keying by systemAttribute - `chart-write.ts` with
      // `gl_account_code`, ingest with `primary_email` - skipped the gate
      // entirely.
      //
      // ⚠️ What that produced was NOT a silent success. The field-value layer
      // has its own uniqueness gate and it throws. But `setValuesForEntity`
      // catches per field, records `state: 'failed'` (which nothing reads) and
      // carries on, so the record wrote without the field and the caller was
      // told it worked. `addValues` has no such catch, so the SAME logical
      // write propagated or vanished depending on whether the field happened to
      // be multi-value. Checking here, before any write, is what makes the two
      // agree.
      //
      // Precedence matches `setFieldValues`: an explicit UUID key wins, so a
      // caller mixing both shapes in one call behaves identically in both.
      const key = field.id in values ? field.id : (field.systemAttribute ?? field.name)
      const value = values[key]
      if (value === undefined || value === null || value === '') continue

      // Multi-value fields (`options.multi`) arrive as arrays — check each
      // value individually; passing the array through would silently pass
      // (`normalizeValueForComparison` can't stringify it).
      const candidates = Array.isArray(value) ? value : [value]
      for (const candidate of candidates) {
        if (candidate === undefined || candidate === null || candidate === '') continue
        checks.push({ field, candidate })
      }
    }

    if (checks.length === 0) return

    const results = await Promise.all(
      checks.map(({ field, candidate }) =>
        checkUniqueValue({
          fieldId: field.id,
          value: candidate,
          organizationId: this.organizationId,
          modelType: ModelTypes.ENTITY,
          entityDefinitionId,
          excludeEntityId,
        })
      )
    )

    for (let i = 0; i < results.length; i++) {
      const result = results[i]
      const check = checks[i]
      if (!result || !check) continue
      if (result.isErr()) {
        const { field, candidate } = check
        const violation = result.error
        throw new UniqueValueConflictError({
          message: `${field.name} must be unique: value already exists`,
          conflictingValue: typeof candidate === 'string' ? candidate : String(candidate),
          fieldId: field.id,
          existingEntityId: violation.existingEntityId,
        })
      }
    }
  }
}
