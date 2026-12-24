// apps/homepage/src/app/builder/pdf/markup/_components/look-bench.tsx

import type { ReactNode } from 'react'

const LINES: { name: string; dash?: string; cap?: 'round' }[] = [
  { name: 'Solid' },
  { name: 'Dashed', dash: '14 7' },
  { name: 'Dotted', dash: '0.1 7', cap: 'round' },
  { name: 'Dash-dot', dash: '16 6 2 6' },
  { name: 'Hidden', dash: '6 4' },
]

const ENDS: { name: string; mark: ReactNode }[] = [
  { name: 'None', mark: null },
  { name: 'Open arrow', mark: <path d='M 58 5 L 72 14 L 58 23' /> },
  { name: 'Closed arrow', mark: <path d='M 56 6 L 72 14 L 56 22 Z' className='fill-background' /> },
  { name: 'Circle', mark: <circle cx={66} cy={14} r={6} className='fill-background' /> },
  {
    name: 'Square',
    mark: <rect x={60} y={8} width={12} height={12} className='fill-background' />,
  },
  {
    name: 'Diamond',
    mark: <path d='M 58 14 L 66 6 L 74 14 L 66 22 Z' className='fill-background' />,
  },
  { name: 'Slash', mark: <path d='M 66 23 L 74 5' /> },
]

/** One repeating tile of each hatch: its size, its strokes and an optional turn. */
const HATCHES: { name: string; size: [number, number]; d: string; turn?: number; dot?: true }[] = [
  { name: 'Diagonal', size: [7, 7], d: 'M 0 0 H 7', turn: -45 },
  { name: 'Cross-hatch', size: [8, 8], d: 'M 0 0 H 8 M 0 0 V 8', turn: -45 },
  { name: 'Horizontal', size: [7, 7], d: 'M 0 3.5 H 7' },
  { name: 'Vertical', size: [7, 7], d: 'M 3.5 0 V 7' },
  { name: 'Grid', size: [9, 9], d: 'M 0 4.5 H 9 M 4.5 0 V 9' },
  { name: 'Dots', size: [7, 7], d: 'M 3.5 3.5 h 0.01', dot: true },
  {
    name: 'Concrete',
    size: [36, 36],
    d: 'M 3 4 L 7 6 L 4 9 Z M 21 2 L 25 5 L 20 7 Z M 11 19 L 16 18 L 14 24 Z M 28 26 L 32 28 L 29 31 Z M 12 4 h 1 M 30 13 h 1 M 4 24 h 1 M 21 32 h 1 M 8 31 h 1 M 23 16 h 1',
  },
  { name: 'Brick', size: [20, 14], d: 'M 0 0 H 20 M 0 7 H 20 M 0 0 V 7 M 10 7 V 14' },
  { name: 'Block', size: [30, 20], d: 'M 0 0 H 30 M 0 10 H 30 M 0 0 V 10 M 15 10 V 20' },
  {
    name: 'Wood',
    size: [32, 16],
    d: 'M 0 1.5 L 8 2 L 16 1 L 24 2 L 32 1.5 M 0 6.5 L 8 5 L 16 7 L 24 6 L 32 6.5 M 0 11 L 8 12 L 16 11 L 24 12 L 32 11',
  },
  { name: 'Tiles', size: [12, 12], d: 'M 0 0 H 12 M 0 0 V 12' },
  {
    name: 'Earth',
    size: [28, 28],
    d: 'M 1 7 L 7 1 M 4 10 L 10 4 M 7 13 L 13 7 M 15 7 L 21 13 M 18 4 L 24 10 M 21 1 L 27 7 M 1 21 L 7 27 M 4 18 L 10 24 M 7 15 L 13 21 M 15 21 L 21 15 M 18 24 L 24 18 M 21 27 L 27 21',
  },
]

function Row({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <div className='grid gap-x-8 gap-y-5 py-7 lg:grid-cols-[13rem_1fr]'>
      <div>
        <h3 className='font-semibold'>{title}</h3>
        <p className='text-muted-foreground mt-1 text-sm'>{note}</p>
      </div>
      {children}
    </div>
  )
}

/** Every line pattern, line end and hatch a markup can take, drawn. */
export default function LookBench() {
  return (
    <div className='divide-y border-y'>
      <Row title='Lines' note='Any width and color, with its own opacity.'>
        <ul className='grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-5'>
          {LINES.map((line) => (
            <li key={line.name} className='text-muted-foreground text-xs'>
              <svg
                viewBox='0 0 120 14'
                aria-hidden
                preserveAspectRatio='none'
                className='mb-2 h-3.5 w-full'>
                <path
                  d='M 2 7 H 118'
                  stroke='#dc2626'
                  strokeWidth={3}
                  strokeDasharray={line.dash}
                  strokeLinecap={line.cap}
                />
              </svg>
              {line.name}
            </li>
          ))}
        </ul>
      </Row>
      <Row title='Line ends' note='One for each end, sized to the line or to a size you type.'>
        <ul className='grid grid-cols-3 gap-x-6 gap-y-5 sm:grid-cols-7'>
          {ENDS.map((end) => (
            <li key={end.name} className='text-muted-foreground text-xs'>
              <svg viewBox='0 0 78 28' aria-hidden className='mb-1.5 h-7'>
                <g fill='none' stroke='#2563eb' strokeWidth={2.2} strokeLinejoin='round'>
                  <path d='M 2 14 H 70' />
                  {end.mark}
                </g>
              </svg>
              {end.name}
            </li>
          ))}
        </ul>
      </Row>
      <Row
        title='Hatches'
        note='Twelve patterns over any fill color. Set spacing and angle; neighbors line up.'>
        <ul className='grid grid-cols-3 gap-4 sm:grid-cols-6'>
          {HATCHES.map((hatch) => {
            const id = `markup-hatch-${hatch.name.toLowerCase()}`
            const [width, height] = hatch.size
            return (
              <li key={hatch.name} className='text-muted-foreground text-xs'>
                <svg
                  aria-hidden
                  className='text-foreground/75 mb-2 h-16 w-full rounded-sm border border-[#16a34a] bg-[#22c55e]/10'>
                  <defs>
                    <pattern
                      id={id}
                      width={width}
                      height={height}
                      patternUnits='userSpaceOnUse'
                      patternTransform={hatch.turn ? `rotate(${hatch.turn})` : undefined}>
                      <path
                        d={hatch.d}
                        fill='none'
                        stroke='currentColor'
                        strokeWidth={hatch.dot ? 2 : 0.9}
                        strokeLinecap={hatch.dot ? 'round' : undefined}
                      />
                    </pattern>
                  </defs>
                  <rect width='100%' height='100%' fill={`url(#${id})`} />
                </svg>
                {hatch.name}
              </li>
            )
          })}
        </ul>
      </Row>
    </div>
  )
}
