// apps/web/src/components/dynamic-table/components/failed-cell.test.tsx

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { fieldValueFetchQueue } from '~/components/resources/store/field-value-fetch-queue'
import { FailedCell } from './failed-cell'

describe('FailedCell', () => {
  it('re-queues the value on retry without reaching the row', () => {
    const queueFetch = vi.spyOn(fieldValueFetchQueue, 'queueFetch').mockReturnValue(true)
    const onRowClick = vi.fn()
    render(
      <div onClick={onRowClick}>
        <FailedCell recordId={'contact:1' as never} fieldRef={'contact:name' as never} />
      </div>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(queueFetch).toHaveBeenCalledWith('contact:1', 'contact:name')
    expect(onRowClick).not.toHaveBeenCalled()
  })
})
