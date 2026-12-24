// apps/homepage/src/app/builder/drawings/_components/live-schedule.tsx
'use client'

import { useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { DOORS, feet, ROOMS, WINDOWS } from './building'
import { PlanDrawing } from './plan-drawing'

interface Schedule {
  id: string
  name: string
  columns: [string, string, string]
  rows: { mark: string; cells: [string, string] }[]
  total: string
  first: string
}

const openings = (from: typeof DOORS) =>
  Object.values(from).map((item) => ({
    mark: item.mark,
    cells: [feet(item.width), feet(item.height)] as [string, string],
  }))

const SCHEDULES: Schedule[] = [
  {
    id: 'doors',
    name: 'Doors',
    columns: ['Name', 'Width', 'Height'],
    rows: openings(DOORS),
    total: 'Total: 4',
    first: 'D4',
  },
  {
    id: 'windows',
    name: 'Windows',
    columns: ['Name', 'Width', 'Height'],
    rows: openings(WINDOWS),
    total: 'Total: 8',
    first: 'W4',
  },
  {
    id: 'rooms',
    name: 'Rooms',
    columns: ['Number', 'Name', 'Area'],
    rows: ROOMS.map((room) => ({
      mark: room.number,
      cells: [room.name, `${room.area.toFixed(2)} ft²`],
    })),
    total: `Total: ${ROOMS.reduce((sum, room) => sum + room.area, 0).toFixed(2)} ft²`,
    first: '102',
  },
]

/** The Level 1 plan beside its schedules: picking a row selects its item on the plan. */
export function LiveSchedule() {
  const [schedule, setSchedule] = useState(SCHEDULES[0]!)
  const [active, setActive] = useState(schedule.first)
  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <div className='grid lg:grid-cols-[1.25fr_1fr]'>
        <div className='flex items-center border-b p-6 md:p-10 lg:border-r lg:border-b-0'>
          <PlanDrawing active={active} />
        </div>
        <div className='flex flex-col p-6 md:p-8'>
          <div className='flex gap-1' role='group' aria-label='Schedule'>
            {SCHEDULES.map((item) => (
              <button
                key={item.id}
                type='button'
                aria-pressed={item.id === schedule.id}
                onClick={() => {
                  setSchedule(item)
                  setActive(item.first)
                }}
                className={cn(
                  'rounded-full px-3 py-1 text-sm',
                  item.id === schedule.id
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:text-foreground'
                )}>
                {item.name}
              </button>
            ))}
          </div>
          <table className='mt-5 w-full text-sm tabular-nums'>
            <thead>
              <tr className='text-muted-foreground border-b text-left'>
                {schedule.columns.map((column, i) => (
                  <th
                    key={column}
                    className={cn(
                      'px-2 py-2 font-medium',
                      i > 0 && !(schedule.id === 'rooms' && i === 1) && 'text-right'
                    )}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {schedule.rows.map((row) => (
                <tr
                  key={row.mark}
                  onClick={() => setActive(row.mark)}
                  onMouseEnter={() => setActive(row.mark)}
                  className={cn(
                    'cursor-pointer border-b transition-colors',
                    row.mark === active && 'bg-blue-500/10'
                  )}>
                  <td className='px-2 py-2'>
                    <button
                      type='button'
                      aria-pressed={row.mark === active}
                      onFocus={() => setActive(row.mark)}
                      className={cn(
                        'font-medium',
                        row.mark === active && 'text-blue-600 dark:text-blue-400'
                      )}>
                      {row.mark}
                    </button>
                  </td>
                  <td className={cn('px-2 py-2', schedule.id !== 'rooms' && 'text-right')}>
                    {row.cells[0]}
                  </td>
                  <td className='px-2 py-2 text-right'>{row.cells[1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className='px-2 pt-3 text-sm font-medium tabular-nums'>{schedule.total}</div>
          <p className='text-muted-foreground mt-auto pt-6 text-sm'>
            Pick a row to find it on the plan. In Builder, the row selects the item in the model.
          </p>
        </div>
      </div>
      <TapeBand className='h-1.5' />
    </div>
  )
}
