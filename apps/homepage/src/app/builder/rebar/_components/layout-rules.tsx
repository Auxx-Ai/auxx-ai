// apps/homepage/src/app/builder/rebar/_components/layout-rules.tsx

import type { ReactNode } from 'react'
import { REBAR_COLOR } from '../_data'

const HOST = { x: 6, y: 8, width: 128, height: 40 }

/** Bars seen side on in their concrete, at the given centers. */
function Bars({ at, width = 4 }: { at: number[]; width?: number }) {
  return at.map((x) => (
    <rect
      key={x}
      x={x - width / 2}
      y={HOST.y + 5}
      width={width}
      height={HOST.height - 10}
      rx={width / 2}
      fill={REBAR_COLOR}
    />
  ))
}

/** A dimension under the concrete between two centers. */
function Span({ from, to, text }: { from: number; to: number; text: string }) {
  const y = HOST.y + HOST.height + 9
  return (
    <g className='stroke-muted-foreground'>
      <path d={`M${from} ${y} H${to} M${from} ${y - 4} v8 M${to} ${y - 4} v8`} fill='none' />
      <text
        x={(from + to) / 2}
        y={y + 14}
        textAnchor='middle'
        fontSize={10}
        stroke='none'
        className='fill-muted-foreground'>
        {text}
      </text>
    </g>
  )
}

const RULES: { name: string; text: string; drawing: ReactNode }[] = [
  {
    name: 'Single',
    text: 'One bar, where you put it.',
    drawing: (
      <>
        <Bars at={[70]} />
        <Span from={HOST.x} to={70} text='offset' />
      </>
    ),
  },
  {
    name: 'Fixed number',
    text: 'A count, spread evenly from end to end.',
    drawing: (
      <>
        <Bars at={[14, 42, 70, 98, 126]} />
        <Span from={14} to={126} text='5 bars' />
      </>
    ),
  },
  {
    name: 'Maximum spacing',
    text: 'As many as it takes to stay under your spacing.',
    drawing: (
      <>
        <Bars at={[14, 30, 46, 62, 78, 94, 110, 126]} />
        <Span from={62} to={78} text='8 in or less' />
      </>
    ),
  },
  {
    name: 'Number with spacing',
    text: 'A count at an exact spacing, then it stops.',
    drawing: (
      <>
        <Bars at={[14, 34, 54, 74]} />
        <Span from={14} to={34} text='6 in' />
      </>
    ),
  },
  {
    name: 'Minimum clear spacing',
    text: 'The gap is measured from bar face to bar face.',
    drawing: (
      <>
        <Bars at={[17, 43.5, 70, 96.5, 123]} width={12} />
        <Span from={49.5} to={64} text='clear' />
      </>
    ),
  },
]

/** The five rules that lay a bar set out in its concrete. */
export function LayoutRules() {
  return (
    <div className='mt-16 border-t pt-10'>
      <h3 className='text-2xl font-semibold'>Placing a set yourself</h3>
      <p className='text-muted-foreground mt-2 max-w-2xl'>
        One bar shape, repeated by a rule. A set can also change its spacing along the way, tight at
        the supports and wider in the middle.
      </p>
      <ul className='mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-5'>
        {RULES.map((rule) => (
          <li key={rule.name}>
            <svg viewBox='0 0 140 76' aria-hidden className='w-full max-lg:max-w-56'>
              <rect
                {...HOST}
                rx={1}
                className='fill-muted stroke-foreground/30'
                strokeWidth={0.75}
              />
              {rule.drawing}
            </svg>
            <div className='mt-3 font-medium'>{rule.name}</div>
            <p className='text-muted-foreground mt-1 text-sm'>{rule.text}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
