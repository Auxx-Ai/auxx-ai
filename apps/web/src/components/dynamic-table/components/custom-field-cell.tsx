// apps/web/src/components/dynamic-table/components/custom-field-cell.tsx

'use client'

import { isAiEligible } from '@auxx/lib/custom-fields/client'
import type { FieldOptions } from '@auxx/lib/field-values/client'
import type { RecordId } from '@auxx/lib/resources/client'
import type { AiOptions } from '@auxx/types/custom-field'
import type { FieldId, FieldPath, FieldReference, ResourceFieldId } from '@auxx/types/field'
import { Skeleton } from '@auxx/ui/components/skeleton'
import { memo, useMemo } from 'react'
import { AiCellOverlay } from '~/components/fields/ai-overlay/ai-cell-overlay'
import { ConnectorLockBadge } from '~/components/fields/connector-lock-badge'
import { useField } from '~/components/resources/hooks/use-field'
import { useFieldCellState } from '~/components/resources/hooks/use-field-values'
import { decodeColumnId } from '../utils/column-id'
import { ExpandableCell } from './expandable-cell'
import { FailedCell } from './failed-cell'
import { FormattedCell } from './formatted-cell'

interface CustomFieldCellProps {
  /** Record ID (entityDefinitionId:rowId) */
  recordId: RecordId
  /** Column ID - can be ResourceFieldId or encoded FieldPath (with ::) */
  columnId: string
  /** @deprecated Field options - now fetched via useField hook for reactivity */
  options?: FieldOptions
}

/**
 * Custom field cell - extracts FieldReference from columnId, delegates rendering to FormattedCell.
 * Handles both direct fields and paths uniformly.
 *
 * For paths, displays the terminal field value using the terminal field's type for rendering.
 * Supports has_many relationships that return arrays.
 */
export const CustomFieldCell = memo(function CustomFieldCell({
  recordId,
  columnId,
  options: propOptions,
}: CustomFieldCellProps) {
  // Decode columnId to FieldReference
  const { fieldRef, isPath } = useMemo(() => {
    const decoded = decodeColumnId(columnId)
    if (decoded.type === 'path') {
      return { fieldRef: decoded.fieldPath as FieldReference, isPath: true }
    }
    return { fieldRef: decoded.resourceFieldId as FieldReference, isPath: false }
  }, [columnId])

  // Combined cell state: value, loading, AI, and managed markers through ONE
  // canonical key + ONE store subscription (hardening plan Part 6).
  // autoFetch ensures isLoading=true on first render (queues synchronously)
  const { value, isLoading, sync, isFailed } = useFieldCellState(recordId, fieldRef, {
    autoFetch: true,
  })

  // Get target field metadata (last element for paths)
  const targetResourceFieldId = useMemo(() => {
    if (isPath) {
      const path = fieldRef as FieldPath
      return path[path.length - 1]
    }
    return fieldRef as ResourceFieldId
  }, [fieldRef, isPath])

  const field = useField(targetResourceFieldId)
  const options = field?.options ?? propOptions

  // Use effectiveFieldType for rendering (handles CALC fields automatically)
  const fieldType = field?.effectiveFieldType

  if (isLoading && value === undefined) {
    return (
      <ExpandableCell>
        <Skeleton className='h-5 w-20' />
      </ExpandableCell>
    )
  }

  if (isFailed) return <FailedCell recordId={recordId} fieldRef={fieldRef} />

  const cell = (
    <FormattedCell
      value={value}
      fieldType={fieldType}
      columnId={columnId}
      options={options}
      isFieldPath={isPath}
    />
  )

  // Wrap with AI overlay only for direct custom fields that have AI enabled.
  // Paths and non-AI-eligible types short-circuit back to the native cell.
  const aiEnabled =
    !isPath &&
    field?.id != null &&
    field.fieldType != null &&
    isAiEligible(field.fieldType) &&
    (field.options as { ai?: AiOptions } | null | undefined)?.ai?.enabled === true

  const content =
    aiEnabled && field?.id != null && field.fieldType != null ? (
      <AiCellOverlay recordId={recordId} fieldId={field.id as FieldId} fieldType={field.fieldType}>
        {cell}
      </AiCellOverlay>
    ) : (
      cell
    )

  // Contributing connector sync state, a small badge in the cell's top-right.
  // Editable cell: badge and its pause/resume menu, no read-only chrome (that's
  // owned-mode, gated at the column header / `updatable=false`). A path cell
  // gets no menu target: the bound record is the related one, not this row.
  if (!sync) return content

  return (
    <div className='relative h-full w-full'>
      {content}
      <div className='absolute top-0.5 right-0.5 z-10 opacity-60 hover:opacity-100'>
        <ConnectorLockBadge
          mode='contributing'
          sync={sync}
          recordId={isPath ? undefined : recordId}
          fieldId={isPath ? undefined : (field?.id as FieldId | undefined)}
          multi={(options as { multi?: boolean } | null | undefined)?.multi === true}
        />
      </div>
    </div>
  )
})
