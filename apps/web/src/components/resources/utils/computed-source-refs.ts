// apps/web/src/components/resources/utils/computed-source-refs.ts

import {
  type FieldReference,
  isResourceFieldId,
  parseResourceFieldId,
  type ResourceFieldId,
  toResourceFieldId,
} from '@auxx/types/field'
import { computedFieldRegistry } from '../store/computed-field-registry'

/** The stored fields behind a computed (CALC/NAME) ref, or the ref itself when it is not computed. */
export function resolveSourceRefs(
  ref: FieldReference,
  seen: Set<string> = new Set()
): FieldReference[] {
  if (typeof ref !== 'string') return [ref]
  const config = computedFieldRegistry.getConfig(ref as ResourceFieldId)
  if (!config) return [ref]
  if (seen.has(ref)) return []
  seen.add(ref)

  const { entityDefinitionId } = parseResourceFieldId(ref as ResourceFieldId)
  return Object.values(config.sourceFields).flatMap((source) =>
    resolveSourceRefs(
      isResourceFieldId(source) ? source : toResourceFieldId(entityDefinitionId, source),
      seen
    )
  )
}
