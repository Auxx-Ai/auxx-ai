// apps/homepage/src/app/builder/estimator/_components/estimate-grid.tsx
'use client'

import { ChevronRight } from 'lucide-react'
import { Fragment, useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { JOB_LINES, money, quantityText, sumCost } from './job'

const VIEWS = [
  { key: 'phase', label: 'By phase', open: '200 Concrete' },
  { key: 'element', label: 'By element', open: 'Footings' },
] as const

/** The film's estimate as a grid: regroup it, open its groups, and the total stays put. */
export default function EstimateGrid() {
  const [view, setView] = useState<(typeof VIEWS)[number]>(VIEWS[0])
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(VIEWS.map((item) => item.open)))

  const total = sumCost(JOB_LINES)
  const groups = [...new Set(JOB_LINES.map((line) => line[view.key]))].map((name) => {
    const lines = JOB_LINES.filter((line) => line[view.key] === name)
    return { name, lines, cost: sumCost(lines) }
  })

  const toggle = (name: string) =>
    setOpen((current) => {
      const next = new Set(current)
      if (!next.delete(name)) next.add(name)
      return next
    })

  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <TapeBand apps={['estimator']} className='h-1.5' />
      <div className='flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:px-6'>
        <div className='text-sm font-medium'>Harbor Workshop</div>
        <div className='bg-muted flex rounded-lg p-1 text-sm'>
          {VIEWS.map((item) => (
            <button
              key={item.key}
              type='button'
              aria-pressed={item.key === view.key}
              onClick={() => setView(item)}
              className='text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground cursor-pointer rounded-md px-3 py-1 aria-pressed:shadow-sm'>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <table className='w-full text-sm'>
        <thead className='text-muted-foreground text-left'>
          <tr className='border-b'>
            <th className='py-2.5 pl-4 font-medium sm:pl-6'>Description</th>
            <th className='hidden py-2.5 text-right font-medium sm:table-cell'>Quantity</th>
            <th className='hidden w-28 py-2.5 text-right font-medium md:table-cell'>Share</th>
            <th className='w-32 py-2.5 pr-4 text-right font-medium sm:pr-6'>Total</th>
          </tr>
        </thead>
        <tbody className='tabular-nums'>
          {groups.map((group) => {
            const expanded = open.has(group.name)
            return (
              <Fragment key={group.name}>
                <tr className='border-b font-medium'>
                  <td className='pl-2 sm:pl-4'>
                    <button
                      type='button'
                      aria-expanded={expanded}
                      onClick={() => toggle(group.name)}
                      className='flex w-full cursor-pointer items-center gap-1.5 py-2.5 text-left'>
                      <ChevronRight
                        className={cn(
                          'text-muted-foreground size-4 shrink-0 motion-safe:transition-transform',
                          expanded && 'rotate-90'
                        )}
                      />
                      {group.name}
                    </button>
                  </td>
                  <td className='text-muted-foreground hidden text-right font-normal sm:table-cell'>
                    {group.lines.length} {group.lines.length === 1 ? 'line' : 'lines'}
                  </td>
                  <td className='text-muted-foreground hidden text-right font-normal md:table-cell'>
                    {((group.cost / total) * 100).toFixed(1)}%
                  </td>
                  <td className='pr-4 text-right sm:pr-6'>{money(group.cost)}</td>
                </tr>
                {expanded &&
                  group.lines.map((line) => (
                    <tr key={line.name} className='text-muted-foreground bg-muted/40 border-b'>
                      <td className='py-2 pl-8 sm:pl-10'>{line.name}</td>
                      <td className='hidden py-2 text-right sm:table-cell'>
                        {quantityText(line.quantity)} {line.unit}
                      </td>
                      <td className='hidden md:table-cell' />
                      <td className='py-2 pr-4 text-right sm:pr-6'>{money(line.cost)}</td>
                    </tr>
                  ))}
              </Fragment>
            )
          })}
        </tbody>
        <tfoot className='tabular-nums'>
          <tr className='font-semibold'>
            <td className='py-3.5 pl-4 sm:pl-6'>Direct cost</td>
            <td className='text-muted-foreground hidden text-right font-normal sm:table-cell'>
              {JOB_LINES.length} lines
            </td>
            <td className='hidden md:table-cell' />
            <td className='pr-4 text-right sm:pr-6'>{money(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
