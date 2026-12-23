// packages/lib/src/cache/providers/custom-fields-provider.ts

import { schema } from '@auxx/database'
import type { CustomFieldEntity } from '@auxx/database/types'
import { eq } from 'drizzle-orm'
import { ArrayAccessor, NestedRecordAccessor } from '../accessors'
import type { CacheProvider } from '../org-cache-provider'

interface CustomFieldsIndex {
  byId: Map<string, CustomFieldEntity>
  bySystemAttribute: Map<string, CustomFieldEntity>
  byEntityDefSystemAttribute: Map<string, Map<string, CustomFieldEntity>>
}

/**
 * Memoized per cached `customFields` object identity so repeated `byId` /
 * `bySystemAttribute` lookups are O(1) instead of scanning every entity def.
 */
const customFieldsIndexCache = new WeakMap<Record<string, CustomFieldEntity[]>, CustomFieldsIndex>()

function getCustomFieldsIndex(data: Record<string, CustomFieldEntity[]>): CustomFieldsIndex {
  let index = customFieldsIndexCache.get(data)
  if (!index) {
    const byId = new Map<string, CustomFieldEntity>()
    const bySystemAttribute = new Map<string, CustomFieldEntity>()
    const byEntityDefSystemAttribute = new Map<string, Map<string, CustomFieldEntity>>()

    for (const [entityDefId, fields] of Object.entries(data)) {
      let defAttrMap: Map<string, CustomFieldEntity> | undefined
      for (const f of fields) {
        if (!byId.has(f.id)) byId.set(f.id, f)
        if (f.systemAttribute) {
          if (!bySystemAttribute.has(f.systemAttribute)) {
            bySystemAttribute.set(f.systemAttribute, f)
          }
          if (!defAttrMap) {
            defAttrMap = new Map()
            byEntityDefSystemAttribute.set(entityDefId, defAttrMap)
          }
          if (!defAttrMap.has(f.systemAttribute)) {
            defAttrMap.set(f.systemAttribute, f)
          }
        }
      }
    }

    index = { byId, bySystemAttribute, byEntityDefSystemAttribute }
    customFieldsIndexCache.set(data, index)
  }
  return index
}

/** Computes custom fields grouped by entityDefId for an organization */
export const customFieldsProvider: CacheProvider<Record<string, CustomFieldEntity[]>> = {
  async compute(orgId, db) {
    // Fetch all custom fields for this org (returns [] for empty orgs)
    const fields = await db
      .select()
      .from(schema.CustomField)
      .where(eq(schema.CustomField.organizationId, orgId))

    // Group by entityDefinitionId
    const grouped: Record<string, CustomFieldEntity[]> = {}
    for (const field of fields) {
      const edId = field.entityDefinitionId
      if (!edId) continue
      if (!grouped[edId]) grouped[edId] = []
      grouped[edId].push(field)
    }

    return grouped
  },

  createAccessor(dataFn: () => Promise<Record<string, CustomFieldEntity[]>>) {
    const accessor = new NestedRecordAccessor(dataFn)

    return Object.assign(accessor, {
      // Override .in() to return enhanced group accessor with bySystemAttribute
      in(entityDefId: string) {
        const groupAccessor = new ArrayAccessor<CustomFieldEntity>(async () => {
          const data = await dataFn()
          return data[entityDefId] ?? []
        })
        return Object.assign(groupAccessor, {
          async bySystemAttribute(attr: string): Promise<CustomFieldEntity | null> {
            const data = await dataFn()
            return (
              getCustomFieldsIndex(data).byEntityDefSystemAttribute.get(entityDefId)?.get(attr) ??
              null
            )
          },
        })
      },
      // Deep sugar: O(1) lookup by systemAttribute across all entities
      async bySystemAttribute(attr: string): Promise<CustomFieldEntity | null> {
        const data = await dataFn()
        return getCustomFieldsIndex(data).bySystemAttribute.get(attr) ?? null
      },
      // Batch resolve: O(k) lookup against the memoized systemAttribute index
      async bySystemAttributes<T extends string>(
        attrs: T[]
      ): Promise<Record<T, CustomFieldEntity | null>> {
        const data = await dataFn()
        const { bySystemAttribute } = getCustomFieldsIndex(data)
        const result = {} as Record<T, CustomFieldEntity | null>
        for (const attr of attrs) {
          result[attr] = bySystemAttribute.get(attr) ?? null
        }
        return result
      },
      // Deep sugar: O(1) lookup by field ID across all entities
      async byId(fieldId: string): Promise<CustomFieldEntity | null> {
        const data = await dataFn()
        return getCustomFieldsIndex(data).byId.get(fieldId) ?? null
      },
    })
  },
}
