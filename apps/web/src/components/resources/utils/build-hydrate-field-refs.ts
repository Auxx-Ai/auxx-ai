// apps/web/src/components/resources/utils/build-hydrate-field-refs.ts

import { type FieldReference, fieldRefToKey } from '@auxx/types/field'
import { decodeColumnId } from '~/components/dynamic-table/utils/column-id'
import { canonicalizeFieldRef } from './canonicalize-field-ref'
import { resolveSourceRefs } from './computed-source-refs'

/** Server cap on field references per request (`fieldValue.batchGet`, `listFiltered.hydrate`). */
export const MAX_FIELD_REFS = 50

/** Field refs the visible columns read, primary column first, capped at {@link MAX_FIELD_REFS}. */
export function buildHydrateFieldRefs(
  columnIds: string[],
  columnVisibility: Record<string, boolean>,
  primaryColumnId?: string
): FieldReference[] {
  const visible = columnIds.filter((columnId) => columnVisibility[columnId] !== false)
  const refs = new Map<string, FieldReference>()
  for (const columnId of primaryColumnId ? [primaryColumnId, ...visible] : visible) {
    const decoded = decodeColumnId(columnId)
    const ref = canonicalizeFieldRef(
      decoded.type === 'path' ? decoded.fieldPath : decoded.resourceFieldId
    )
    for (const source of resolveSourceRefs(ref)) refs.set(fieldRefToKey(source), source)
  }
  return [...refs.values()].slice(0, MAX_FIELD_REFS)
}
