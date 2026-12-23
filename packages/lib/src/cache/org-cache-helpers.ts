// packages/lib/src/cache/org-cache-helpers.ts

import type { CustomFieldEntity } from '@auxx/database/types'
import { isEntityDefinitionType } from '@auxx/types/resource'
import type { KbCatalogEntry } from '../kb/catalog/kb-catalog'
import type { CachedMailFilter } from '../mail-filters/types'
import type { CachedPermissionProfile } from '../permissions/profiles/types'
import type { CachedRecordRule } from '../record-rules/types'
import type { ResourceField } from '../resources/registry/field-types'
import type { Resource } from '../resources/registry/types'
import type {
  CachedAgent,
  CachedGroup,
  CachedInstalledApp,
  CachedKnowledgeBase,
  CachedProviderChart,
  DehydratedOrgProfile,
  OrgMemberInfo,
} from './org-cache-keys'
import { resolveOrgSystemRules } from './org-system-rules'
import { getOrgCache } from './singletons'

interface ResourceIndex {
  byId: Map<string, Resource>
  byAnyKey: Map<string, Resource>
}

/**
 * Memoized per cached `resources` array identity so `getCachedResource` and
 * `findCachedResource` perform O(1) lookups instead of linear scans.
 */
const resourceIndexCache = new WeakMap<readonly Resource[], ResourceIndex>()

function getResourceIndex(resources: readonly Resource[]): ResourceIndex {
  let index = resourceIndexCache.get(resources)
  if (!index) {
    const byId = new Map<string, Resource>()
    const byAnyKey = new Map<string, Resource>()
    for (const r of resources) {
      if (!byId.has(r.id)) byId.set(r.id, r)
      if (!byAnyKey.has(r.id)) byAnyKey.set(r.id, r)
      if (r.entityType && !byAnyKey.has(r.entityType)) byAnyKey.set(r.entityType, r)
      if (r.apiSlug && !byAnyKey.has(r.apiSlug)) byAnyKey.set(r.apiSlug, r)
    }
    index = { byId, byAnyKey }
    resourceIndexCache.set(resources, index)
  }
  return index
}

/**
 * Get a cached resource by ID (system TableId or custom entity UUID).
 * Uses a WeakMap-memoized index keyed by the cached `resources` array identity.
 */
export async function getCachedResource(
  orgId: string,
  resourceId: string
): Promise<Resource | null> {
  const resources = await getOrgCache().get(orgId, 'resources')
  return getResourceIndex(resources).byId.get(resourceId) ?? null
}

/**
 * Find a cached resource by ID, entityType, or apiSlug.
 * Useful when the input could be any of these (e.g., 'contact', a CUID, or 'contacts').
 */
export async function findCachedResource(orgId: string, key: string): Promise<Resource | null> {
  const resources = await getOrgCache().get(orgId, 'resources')
  return getResourceIndex(resources).byAnyKey.get(key) ?? null
}

/**
 * Get all cached resources for an organization.
 */
export async function getCachedResources(orgId: string): Promise<Resource[]> {
  return getOrgCache().get(orgId, 'resources')
}

/**
 * Build a synchronous resolver that normalizes the definition part of a
 * RecordId (a system slug like 'contact', an apiSlug, or a custom-entity cuid)
 * to the actual `entityDefinitionId` — the value FKs to `EntityDefinition.id`
 * expect for entity-definition-backed types, and the slug for old static
 * system types (thread, user, …) that have no `EntityDefinition` row.
 *
 * Reads the `resources` cache once; resolve any number of RecordIds against
 * the returned closure in memory. Unknown keys pass through unchanged.
 */
export async function getEntityDefIdResolver(orgId: string): Promise<(slugOrId: string) => string> {
  const resources = await getCachedResources(orgId)
  const defIdByKey = new Map<string, string>()
  for (const r of resources) {
    defIdByKey.set(r.id, r.entityDefinitionId)
    if (r.entityType) defIdByKey.set(r.entityType, r.entityDefinitionId)
    defIdByKey.set(r.apiSlug, r.entityDefinitionId)
  }
  return (slugOrId) => defIdByKey.get(slugOrId) ?? slugOrId
}

/**
 * Get cached fields for a resource by ID.
 */
export async function getCachedResourceFields(
  orgId: string,
  resourceId: string
): Promise<ResourceField[]> {
  const resource = await getCachedResource(orgId, resourceId)
  return resource?.fields ?? []
}

/**
 * Get cached custom fields for an entity definition.
 */
export async function getCachedCustomFields(
  orgId: string,
  entityDefId: string
): Promise<CustomFieldEntity[]> {
  const customFields = await getOrgCache().get(orgId, 'customFields')
  return customFields[entityDefId] ?? []
}

const EMPTY_FIELD_MAP = new Map<string, CustomFieldEntity>()

/**
 * Memoized per cached `customFields` object identity (nested by `entityDefId`)
 * so repeated `getCachedFieldMap` calls reuse the same `Map` instance.
 */
const fieldMapsByCustomFields = new WeakMap<
  Record<string, CustomFieldEntity[]>,
  Map<string, Map<string, CustomFieldEntity>>
>()

/**
 * Get all custom fields for an entity definition as a Map keyed by field ID.
 * Single cache read — ideal for batch operations that need multiple fields from the same entity.
 *
 * The returned Map is memoized per cached `customFields` object identity — treat it as read-only.
 */
export async function getCachedFieldMap(
  orgId: string,
  entityDefId: string
): Promise<Map<string, CustomFieldEntity>> {
  const customFields = await getOrgCache().get(orgId, 'customFields')
  let byDef = fieldMapsByCustomFields.get(customFields)
  if (!byDef) {
    byDef = new Map()
    fieldMapsByCustomFields.set(customFields, byDef)
  }
  let map = byDef.get(entityDefId)
  if (!map) {
    const fields = customFields[entityDefId]
    if (!fields || fields.length === 0) return EMPTY_FIELD_MAP
    map = new Map(fields.map((f) => [f.id, f]))
    byDef.set(entityDefId, map)
  }
  return map
}

/**
 * Get all cached custom fields across all entity definitions.
 */
export async function getAllCachedCustomFields(orgId: string): Promise<CustomFieldEntity[]> {
  const customFields = await getOrgCache().get(orgId, 'customFields')
  return Object.values(customFields).flat()
}

/**
 * Get all record rules for an organization (enabled + disabled; dispatch filters).
 *
 * The DB rules come from the cache; the code-declared system rules are resolved
 * FRESH on every call and unioned in here. This is the only seam that performs
 * that union — `recordRules` has no cache accessor for exactly that reason. See
 * `resolveOrgSystemRules` for why the union is never cached.
 */
export async function getCachedRecordRules(orgId: string): Promise<CachedRecordRule[]> {
  const [dbRules, systemRules] = await Promise.all([
    getOrgCache().get(orgId, 'recordRules'),
    resolveOrgSystemRules(orgId),
  ])
  return [...dbRules, ...systemRules]
}

/**
 * Get all mail filters for an organization (enabled + disabled; the
 * `message:received` gate filters by inbox and `enabled` in memory).
 *
 * Read this rather than querying `MailFilter` — the gate's cheapest early exit
 * (§4.1 step 3) depends on it staying a pure cache read.
 */
export async function getCachedMailFilters(orgId: string): Promise<CachedMailFilter[]> {
  return getOrgCache().get(orgId, 'mailFilters')
}

/**
 * Resolve an entityType to its entityDefinitionId using the cache.
 * Returns undefined if not found.
 */
export async function getCachedEntityDefId(
  orgId: string,
  entityType: string
): Promise<string | undefined> {
  const entityDefs = await getOrgCache().get(orgId, 'entityDefs')
  return entityDefs[entityType]
}

/**
 * Normalize an `entityDefinitionId` value to the org's EntityDefinition id,
 * tolerating either keyspace this column is written in.
 *
 * Values arrive in two forms: the per-org CUID (what the resource picker,
 * `toCustomResourceBase` and `toRecordId` write) and, for the legacy
 * `ticket:*` / `contact:*` event family, the bare entityType slug — those
 * events are the only ones whose payload omits the definition id. Every
 * consumer compares with strict equality, so an unnormalized slug matches
 * nothing and the trigger silently never fires.
 *
 * The gate is `isEntityDefinitionType`, **not** "the entityDefs cache resolved
 * it": `thread` and `article` have an EntityDefinition row in every org but are
 * table-backed system resources that stay slug-keyed everywhere (`thread:<id>`
 * RecordIds), because canonicalization is gated on the same predicate.
 * Resolving those would break references that work today.
 *
 * A CUID, a tier-A slug, or an unresolvable value is returned unchanged.
 */
export async function canonicalizeEntityDefinitionId(
  orgId: string,
  value: string
): Promise<string> {
  if (!isEntityDefinitionType(value)) return value
  return (await getCachedEntityDefId(orgId, value)) ?? value
}

/**
 * Resolve an entityType to its entityDefinitionId using the cache.
 * Throws if not found.
 */
export async function requireCachedEntityDefId(orgId: string, entityType: string): Promise<string> {
  const id = await getCachedEntityDefId(orgId, entityType)
  if (!id) {
    throw new Error(`EntityDefinition not found for entityType: ${entityType}`)
  }
  return id
}

// ── AI default model cache helpers ──

/** Get a single cached default model by type. Returns null if not configured. */
export async function getCachedDefaultModel(
  orgId: string,
  modelType: string
): Promise<{ provider: string; model: string } | null> {
  const defaults = await getOrgCache().get(orgId, 'aiDefaultModels')
  const entry = defaults[modelType]
  return entry ? { provider: entry.provider, model: entry.model } : null
}

// ── Member cache helpers ──

/**
 * Get cached org members, optionally filtered by status and roles.
 */
export async function getCachedMembers(
  orgId: string,
  options?: { status?: string; roles?: string[] }
): Promise<OrgMemberInfo[]> {
  const members = await getOrgCache().get(orgId, 'members')
  let filtered = members

  if (options?.status) {
    filtered = filtered.filter((m) => m.status === options.status)
  }
  if (options?.roles?.length) {
    filtered = filtered.filter((m) => options.roles!.includes(m.role))
  }

  return filtered
}

/**
 * Get cached org members by user IDs.
 */
export async function getCachedMembersByUserIds(
  orgId: string,
  userIds: string[]
): Promise<OrgMemberInfo[]> {
  const members = await getOrgCache().get(orgId, 'members')
  const idSet = new Set(userIds)
  return members.filter((m) => idSet.has(m.userId))
}

/**
 * Check whether a user is a member of an organization (cached).
 */
export async function isOrgMember(orgId: string, userId: string): Promise<boolean> {
  const members = await getOrgCache().get(orgId, 'members')
  return members.some((m) => m.userId === userId)
}

/**
 * Whether the org has ANY PermissionGrant rows (cached). Composition reads this
 * to skip the grant query for orgs that never customized (§6.1).
 */
export async function getCachedHasPermissionGrants(orgId: string): Promise<boolean> {
  return getOrgCache().get(orgId, 'hasPermissionGrants')
}

/**
 * The org-wide set of entity definitions carrying ≥1 type-level `ResourceAccess`
 * grant (cached). Read-path enforcement (§0) uses this as the "absent =
 * unrestricted" signal: a def NOT in this set is visible to everyone.
 */
export async function getCachedRestrictedEntityDefIds(orgId: string): Promise<string[]> {
  return getOrgCache().get(orgId, 'restrictedEntityDefIds')
}

/**
 * The org-wide set of instance ids whose access is GOVERNED by `ResourceAccess`
 * rows (cached, §1.3) — a `role:org_member` baseline at any permission, or any
 * `permission = 'none'` marker. See
 * {@link import('./providers/governing-instance-ids-provider').governingInstanceIdsProvider}
 * for why this is NOT "carries ≥1 row for anyone".
 *
 * An instance NOT in this set is unrestricted: the member's own row wins if they
 * hold one, otherwise the area's base L2 level applies.
 */
export async function getCachedGoverningInstanceIds(orgId: string): Promise<string[]> {
  return getOrgCache().get(orgId, 'governingInstanceIds')
}

// ── Permission profile cache helpers ──

/**
 * Every permission profile for an organization (system + custom), cached. This is
 * what keeps `computeUserCapabilities` at its existing three DB round-trips —
 * `profileId → base/ceiling` and the `systemProfileFor` null-binding fallback both
 * resolve from here (doc 19 §8.1).
 */
export async function getCachedPermissionProfiles(
  orgId: string
): Promise<CachedPermissionProfile[]> {
  return getOrgCache().get(orgId, 'profiles')
}

/**
 * Find one cached permission profile by its reserved system slug (`'member'`,
 * `'field_tech'`, …). Returns `null` when the org has not been seeded — callers
 * must fall back to `ROLE_DEFAULTS` rather than failing (§5.2).
 */
export async function getCachedPermissionProfileBySlug(
  orgId: string,
  slug: string
): Promise<CachedPermissionProfile | null> {
  const profiles = await getOrgCache().get(orgId, 'profiles')
  return profiles.find((p) => p.slug === slug) ?? null
}

// ── Group cache helpers ──

/**
 * Get all cached groups for an organization.
 */
export async function getCachedGroups(orgId: string): Promise<CachedGroup[]> {
  return getOrgCache().get(orgId, 'groups')
}

/**
 * Get the group instance IDs a user belongs to (memberType='user' edges), cached.
 * Includes archived groups — same semantics as the raw EntityGroupMember queries
 * this replaces.
 */
export async function getCachedUserGroupIds(orgId: string, userId: string): Promise<string[]> {
  const groupMembers = await getOrgCache().get(orgId, 'groupMembers')
  return groupMembers[userId] ?? []
}

// ── KB catalog helpers ──

/**
 * Get the org's KB catalog — published, AI-enabled articles per knowledge
 * base, in tree order. Rendered into agent prompts via `renderKbCatalog`.
 */
export async function getCachedKbCatalog(orgId: string): Promise<KbCatalogEntry[]> {
  return getOrgCache().get(orgId, 'kbCatalog')
}

/**
 * Every knowledge base in the org as `{ id, kind }` — the allow-list input for
 * article visibility (plan v3/06 §5.3). ALL kinds, including `source` and
 * `learned`; the `kind` policy belongs to the reader.
 *
 * Deliberately a separate key from {@link getCachedKbCatalog}, which carries the
 * same two columns but is invalidated on every article save.
 */
export async function getCachedKnowledgeBases(orgId: string): Promise<CachedKnowledgeBase[]> {
  return getOrgCache().get(orgId, 'knowledgeBases')
}

// ── Agent cache helpers ──

/**
 * Get all cached agents for an organization (active only by default — filters archivedAt).
 */
export async function getCachedAgents(orgId: string): Promise<CachedAgent[]> {
  const agents = await getOrgCache().get(orgId, 'agents')
  return agents.filter((a) => !a.archivedAt)
}

/**
 * Get every cached agent for an organization, including archived rows.
 * Use when admin tooling needs to surface archived agents.
 */
export async function getAllCachedAgents(orgId: string): Promise<CachedAgent[]> {
  return getOrgCache().get(orgId, 'agents')
}

/**
 * Find a single cached agent by id within an org, including archived rows.
 * Returns null when the agent does not belong to the org or does not exist.
 */
export async function getCachedAgentById(
  orgId: string,
  agentId: string
): Promise<CachedAgent | null> {
  const agents = await getOrgCache().get(orgId, 'agents')
  return agents.find((a) => a.id === agentId) ?? null
}

/**
 * Get cached agents matching the given backing-user IDs.
 * Includes archived agents so historical attributions resolve correctly.
 */
export async function getCachedAgentsByUserIds(
  orgId: string,
  userIds: string[]
): Promise<CachedAgent[]> {
  const agents = await getOrgCache().get(orgId, 'agents')
  const idSet = new Set(userIds)
  // `userId` is nullable — an agent with no backing user can never match.
  return agents.filter((a) => a.userId !== null && idSet.has(a.userId))
}

/**
 * Get cached agents by `Agent.id`. Includes archived rows so historical
 * actor references (e.g. `agent:<id>` stored in a comment) still resolve.
 */
export async function getCachedAgentsByIds(
  orgId: string,
  agentIds: string[]
): Promise<CachedAgent[]> {
  const agents = await getOrgCache().get(orgId, 'agents')
  const idSet = new Set(agentIds)
  return agents.filter((a) => idSet.has(a.id))
}

/**
 * Check whether the given user id is the synthetic user of an agent in this org.
 */
export async function isAgentUser(orgId: string, userId: string): Promise<boolean> {
  const agents = await getOrgCache().get(orgId, 'agents')
  return agents.some((a) => a.userId === userId)
}

// ── Installed-apps cache helpers ──

/**
 * Get the org's installed apps (cached). Includes the synthetic built-in `auxx`
 * row plus every third-party installation with its catalog projections.
 */
export async function getCachedInstalledApps(orgId: string): Promise<CachedInstalledApp[]> {
  return getOrgCache().get(orgId, 'installedApps')
}

/**
 * Resolve an `appInstallationId` to its app slug + title via the installed-apps
 * cache. Returns null when no live installation matches (uninstalled / unknown).
 */
export async function getCachedAppByInstallationId(
  orgId: string,
  installationId: string
): Promise<{ slug: string; title: string } | null> {
  const apps = await getCachedInstalledApps(orgId)
  const match = apps.find((a) => a.installationId === installationId)
  return match ? { slug: match.app.slug, title: match.app.title } : null
}

/**
 * The page-URL template an app declares on one identity field, or null when it
 * declares none — the eager `linkable` flag and `resolveExternalLink` both key
 * off this. `source` is the app slug as stored on `RecordIdentity.source`.
 */
export async function getCachedIdentityLink(
  orgId: string,
  source: string,
  appFieldKey: string | null
): Promise<string | null> {
  if (!appFieldKey) return null
  const apps = await getCachedInstalledApps(orgId)
  const app = apps.find((a) => a.app.slug === source)
  return app?.identityLinks?.find((l) => l.appFieldKey === appFieldKey)?.link ?? null
}

/** The active book's provider chart, inactive accounts included; `null` when no book is active. */
export async function getCachedProviderChart(orgId: string): Promise<CachedProviderChart | null> {
  return getOrgCache().get(orgId, 'providerChart')
}

// ── Channel cache helpers ──

/**
 * Returns true when the org has at least one enabled chat integration with an
 * active widget. Derived from the existing `channels` cache, so no new key.
 *
 * Used to gate Phase 4c chat-duty UI (nav-user toggle, handoff banner copy,
 * assignee-picker filter) — features only surface once chat is set up.
 */
export async function getCachedOrgHasActiveChat(orgId: string): Promise<boolean> {
  const channels = await getOrgCache().get(orgId, 'channels')
  return channels.some((c) => c.provider === 'chat' && c.enabled && c.chatWidget?.isActive === true)
}

// ── Org profile cache helper ──

/**
 * Get the dehydrated org profile (name, website, domains, handle, …) from the
 * org cache. Returns null when the profile has not been hydrated for this org
 * (rare — onboarding hydrates it).
 */
export async function getCachedOrgProfile(orgId: string): Promise<DehydratedOrgProfile | null> {
  const profile = await getOrgCache().get(orgId, 'orgProfile')
  return profile ?? null
}
