// apps/homepage/src/app/builder/pdf/markup/_components/detail-board.tsx

import type { ReactNode } from 'react'
import { PlanLines, px, py } from './plan'

const POINTS = [
  'Clips are live windows onto the sheets. They show the page and its markups.',
  'Collect references reads the callouts in a clip and lists the details they point to.',
  'When a sheet is replaced, its clips offer to update or stay on the old version.',
  'Export the board as a one-page PDF or a picture.',
]

/** A detail clip on the board: a framed drawing under its number and title. */
function Clip({
  x,
  y,
  number,
  title,
  children,
}: {
  x: number
  y: number
  number: string
  title: string
  children: ReactNode
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        width={190}
        height={132}
        className='fill-background'
        stroke='currentColor'
        opacity={1}
      />
      <g fill='none' stroke='currentColor' strokeWidth={1.1}>
        {children}
      </g>
      <text y={-8} fontSize={12} fontWeight={600} fill='currentColor'>
        {number}
        <tspan dx={8} fontWeight={400} className='fill-muted-foreground'>
          {title}
        </tspan>
      </text>
    </g>
  )
}

/** A detail board drawn: the plan in the middle, three details tied to the spots they apply to. */
export default function DetailBoard() {
  const line = 'fill-none stroke-[#ef7a2a] [stroke-width:2]'
  return (
    <div>
      <div className='ring-foreground/10 bg-background overflow-x-auto rounded-2xl bg-[radial-gradient(circle,color-mix(in_oklab,var(--color-foreground)_14%,transparent)_1px,transparent_1px)] [background-size:18px_18px] ring-1'>
        <svg
          viewBox='0 0 1100 500'
          role='img'
          aria-label='A floor plan with three details beside it, each tied by a line to its place on the plan'
          className='min-w-[44rem] text-foreground w-full'>
          <g transform='translate(330 78)'>
            <rect
              x={-18}
              y={-18}
              width={436}
              height={346}
              className='fill-background'
              stroke='currentColor'
            />
            <PlanLines />
          </g>

          <Clip x={40} y={52} number='2/A-501' title='Window sill'>
            <path d='M 20 118 V 74 H 74 V 118 M 20 74 L 14 68 H 82 L 74 74 M 40 68 V 14 M 54 68 V 14 M 40 26 H 54' />
            <path
              d='M 26 118 L 68 76 M 40 118 L 74 84 M 20 104 L 50 74 M 54 118 L 74 98'
              opacity={0.4}
            />
            <path d='M 82 68 H 150 M 74 74 H 120' opacity={0.4} />
          </Clip>
          <Clip x={40} y={318} number='4/A-501' title='Door threshold'>
            <path d='M 10 92 H 180 M 10 116 H 180 M 70 92 L 78 84 H 118 L 126 92 M 88 84 V 14 M 104 84 V 14' />
            <path
              d='M 22 104 h 3 M 48 100 h 3 M 66 110 h 3 M 96 102 h 3 M 130 108 h 3 M 158 100 h 3'
              opacity={0.5}
            />
          </Clip>
          <Clip x={870} y={160} number='3/S-501' title='Opening header'>
            <path d='M 14 34 H 176 M 14 40 H 176 M 14 88 H 176 M 14 94 H 176 M 92 40 V 88 M 98 40 V 88' />
            <path d='M 80 46 H 92 V 82 H 80 Z M 98 46 H 110 V 82 H 98 Z' />
            <circle cx={86} cy={54} r={2.4} />
            <circle cx={86} cy={64} r={2.4} />
            <circle cx={86} cy={74} r={2.4} />
            <circle cx={104} cy={54} r={2.4} />
            <circle cx={104} cy={64} r={2.4} />
            <circle cx={104} cy={74} r={2.4} />
          </Clip>

          <path className={line} d={`M 230 118 H 280 V ${78 + py(20.5)} H ${330 + px(0.2)}`} />
          <path
            className={line}
            d={`M 230 384 H 288 V 436 H ${330 + px(17.5)} V ${78 + py(0.2)}`}
          />
          <path className={line} d={`M 870 226 H 800 V ${78 + py(23)} H ${330 + px(23.8)}`} />
          {[
            [330 + px(0.2), 78 + py(20.5)],
            [330 + px(17.5), 78 + py(0.2)],
            [330 + px(23.8), 78 + py(23)],
          ].map(([cx, cy]) => (
            <circle key={`${cx}`} cx={cx} cy={cy} r={5} fill='#ef7a2a' />
          ))}
        </svg>
      </div>
      <ul className='text-muted-foreground mt-8 grid gap-x-8 gap-y-5 text-sm sm:grid-cols-2 lg:grid-cols-4'>
        {POINTS.map((point) => (
          <li key={point} className='border-t pt-4'>
            {point}
          </li>
        ))}
      </ul>
    </div>
  )
}
