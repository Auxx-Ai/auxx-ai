// apps/homepage/src/app/builder/drawings/_components/hero-drawings.tsx

import type { ReactNode } from 'react'
import { StackCard } from '../../_components/hero-tiles'
import { DOORS, feet } from './building'
import { PlanDrawing } from './plan-drawing'
import { SectionDrawing } from './section-drawing'

/** A drawing over the title line a sheet gives it: number, name and scale. */
function Titled({
  number,
  title,
  note,
  children,
}: {
  number: number
  title: string
  note: string
  children: ReactNode
}) {
  return (
    <div className='flex h-full flex-col'>
      <div className='flex flex-1 items-center'>{children}</div>
      <div className='mt-4 flex items-center gap-2.5'>
        <span className='ring-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium ring-1'>
          {number}
        </span>
        <div className='min-w-0'>
          <div className='border-foreground border-b pr-6 pb-0.5 text-sm font-semibold'>
            {title}
          </div>
          <div className='text-muted-foreground pt-0.5 text-xs'>{note}</div>
        </div>
      </div>
    </div>
  )
}

/** Three drawings of one small building: its plan, a section through it and its doors. */
export const HERO_TILES: [ReactNode, ReactNode, ReactNode] = [
  <StackCard key='plan' className='h-full'>
    <Titled number={1} title='Level 1 plan' note='Doors, windows and rooms tagged'>
      <PlanDrawing />
    </Titled>
  </StackCard>,
  <StackCard key='section' className='h-full'>
    <Titled number={2} title='Section A–A' note='Cut 10 ft in from the south wall'>
      <SectionDrawing />
    </Titled>
  </StackCard>,
  <StackCard key='schedule' className='h-full'>
    <Titled number={3} title='Door schedule' note='Counted from the model'>
      <DoorTable />
    </Titled>
  </StackCard>,
]

function DoorTable() {
  const rows = [
    ...Object.values(DOORS).map((door) => ({ ...door, level: 'Level 1' })),
    { ...DOORS.D1!, mark: 'D5', level: 'Level 2' },
  ]
  return (
    <table className='w-full border-collapse text-[13px] tabular-nums [&_td]:border [&_td]:px-2 [&_td]:py-1.5 [&_th]:border [&_th]:px-2 [&_th]:py-1.5'>
      <thead>
        <tr className='bg-muted/60 text-left'>
          <th className='font-medium'>Name</th>
          <th className='text-right font-medium'>Width</th>
          <th className='text-right font-medium'>Height</th>
          <th className='font-medium'>Level</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.mark}>
            <td>{row.mark}</td>
            <td className='text-right'>{feet(row.width)}</td>
            <td className='text-right'>{feet(row.height)}</td>
            <td>{row.level}</td>
          </tr>
        ))}
        <tr className='font-medium'>
          <td colSpan={4}>Total: {rows.length}</td>
        </tr>
      </tbody>
    </table>
  )
}
