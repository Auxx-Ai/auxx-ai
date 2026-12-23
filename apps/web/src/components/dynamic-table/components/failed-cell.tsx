// apps/web/src/components/dynamic-table/components/failed-cell.tsx
'use client'

import type { RecordId } from '@auxx/lib/resources/client'
import type { FieldReference } from '@auxx/types/field'
import { fieldValueFetchQueue } from '~/components/resources/store/field-value-fetch-queue'
import { ExpandableCell } from './expandable-cell'

interface FailedCellProps {
  recordId: RecordId
  fieldRef: FieldReference
}

/** Stands in for a cell whose value could not be fetched, so it never reads as empty. */
export function FailedCell({ recordId, fieldRef }: FailedCellProps) {
  return (
    <ExpandableCell mode='static' className='gap-1 text-xs text-muted-foreground'>
      <span className='truncate'>Couldn't load</span>
      <button
        type='button'
        className='shrink-0 underline underline-offset-2 hover:text-foreground'
        // The cell underneath starts a selection on pointer down.
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          fieldValueFetchQueue.queueFetch(recordId, fieldRef)
        }}>
        Retry
      </button>
    </ExpandableCell>
  )
}
