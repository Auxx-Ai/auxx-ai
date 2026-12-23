// apps/web/src/components/dynamic-table/components/formatted-cell.test.tsx

import { act, render } from '@testing-library/react'
import { type ReactNode, useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TableConfigProvider } from '../context/table-config-context'
import { TableIdProvider } from '../context/table-id-context'

const renderCellValue = vi.hoisted(() => vi.fn((value: unknown) => String(value)))
vi.mock('../utils/cell-renderers', () => ({ renderCellValue }))

import { FormattedCell } from './formatted-cell'

describe('FormattedCell', () => {
  beforeEach(() => renderCellValue.mockClear())

  it('does not re-render when the table config changes', () => {
    let bump = () => {}
    function Host({ children }: { children: ReactNode }) {
      const [n, setN] = useState(0)
      bump = () => setN((x) => x + 1)
      return (
        <TableIdProvider value='t'>
          <TableConfigProvider value={{ tableId: 't', footerElement: <i>{n}</i> } as never}>
            {children}
          </TableConfigProvider>
        </TableIdProvider>
      )
    }
    render(
      <Host>
        <FormattedCell value='a' fieldType='TEXT' columnId='contact:name' />
      </Host>
    )
    renderCellValue.mockClear()
    act(() => bump())
    expect(renderCellValue).not.toHaveBeenCalled()
  })

  it('renders outside a table', () => {
    const { container } = render(
      <FormattedCell value='a' fieldType='TEXT' columnId='contact:name' />
    )
    expect(container.textContent).toBe('a')
  })
})
