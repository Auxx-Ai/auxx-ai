// apps/homepage/src/app/builder/rebar/_components/cage-drawing.tsx
'use client'

import { useState } from 'react'
import { cn } from '~/lib/utils'
import { CAGE_PARTS, type CagePart, REBAR_COLOR } from '../_data'

// Inches, as modeled: a 12 in wall with a 4 ft boundary zone at its end.
const WALL = 12
const ZONE_START = 15
const ZONE_END = ZONE_START + 48
const FIRST_BAR = ZONE_START + 1.75
const FACE_STEP = 44.5 / 8
const FACE_YS = [1.85, WALL - 1.85]
const END_YS = [1, 2, 3].map((i) => FACE_YS[0] + (i * (FACE_YS[1] - FACE_YS[0])) / 4)
const TIE = 0.42
const TIE_OFFSET = 0.66

const faceX = (index: number) => FIRST_BAR + index * FACE_STEP

/** A closed tie around face bars `from` to `to`, with its two 135° hook tails. */
function Tie({ from, to }: { from: number; to: number }) {
  const x = faceX(from) - TIE_OFFSET
  const top = FACE_YS[0] - TIE_OFFSET
  const bottom = FACE_YS[1] + TIE_OFFSET
  return (
    <g fill='none' stroke={REBAR_COLOR} strokeWidth={TIE} strokeLinecap='round'>
      <rect x={x} y={top} width={faceX(to) + TIE_OFFSET - x} height={bottom - top} rx={1.1} />
      <path d={`M${x + 0.3} ${bottom - 0.8} l2.3 -2.3 M${x + 0.95} ${bottom - 0.15} l2.3 -2.3`} />
    </g>
  )
}

const Bar = ({ x, y, r = 0.52 }: { x: number; y: number; r?: number }) => (
  <circle cx={x} cy={y} r={r} className='fill-foreground' />
)

/** A dimension line with slanted ticks, its text over the middle or beside it when `vertical`. */
function Dimension({
  from,
  to,
  at,
  text,
  vertical,
}: {
  from: number
  to: number
  at: number
  text: string
  vertical?: boolean
}) {
  const mid = (from + to) / 2
  const point = (along: number): [number, number] => (vertical ? [at, along] : [along, at])
  return (
    <g className='stroke-muted-foreground fill-muted-foreground' strokeWidth={0.1}>
      <path
        d={
          vertical
            ? `M${at} ${from} V${to} M${at - 0.8} ${from} h1.6 M${at - 0.8} ${to} h1.6`
            : `M${from} ${at} H${to} M${from} ${at - 0.8} v1.6 M${to} ${at - 0.8} v1.6`
        }
        fill='none'
      />
      {[from, to].map((end) => {
        const [x, y] = point(end)
        return <path key={end} d={`M${x - 0.45} ${y + 0.45} l0.9 -0.9`} strokeWidth={0.22} />
      })}
      <text
        transform={`translate(${vertical ? at + 1.4 : mid} ${vertical ? mid : at - 0.9}) scale(0.1)`}
        textAnchor={vertical ? 'start' : 'middle'}
        dominantBaseline={vertical ? 'central' : undefined}
        fontSize={14}
        stroke='none'>
        {text}
      </text>
    </g>
  )
}

/** The film's jamb cage cut in plan. Picking a part of the list dims the others. */
export function CageDrawing() {
  const [picked, setPicked] = useState<CagePart | null>(null)
  const [hovered, setHovered] = useState<CagePart | null>(null)
  const active = hovered ?? picked
  const part = (id: CagePart) =>
    cn(
      'transition-opacity duration-200 motion-reduce:transition-none',
      active && active !== id && 'opacity-15'
    )

  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <div className='overflow-x-auto px-4 pt-6 pb-4 sm:px-8 sm:pt-8'>
        <svg
          viewBox={`-0.5 -5 ${ZONE_END + 11} ${WALL + 7}`}
          role='img'
          aria-label='Plan section of a 12 inch wall end: an outer hoop, three inner ties, nine bars on each face, three bars at each end and the wall mat beside them'
          className='w-full min-w-[44rem]'>
          <path
            d={`M0 0 H${ZONE_END} V${WALL} H0 l0 -4.4 l1 -0.8 l-2 -1.6 l1 -0.8 Z`}
            transform='translate(1 0)'
            className='fill-muted stroke-foreground/60'
            strokeWidth={0.18}
          />
          <g transform='translate(1 0)'>
            <g className={part('field')}>
              {[1.2, WALL - 1.2].map((y) => (
                <path
                  key={y}
                  d={`M0.6 ${y} H${ZONE_START - 0.9}`}
                  stroke={REBAR_COLOR}
                  strokeWidth={0.36}
                />
              ))}
              {[4.6, 12.6].flatMap((x) =>
                [1.7, WALL - 1.7].map((y) => <Bar key={`${x}-${y}`} x={x} y={y} r={0.27} />)
              )}
            </g>
            <g className={part('ties')}>
              <Tie from={0} to={2} />
              <Tie from={3} to={5} />
              <Tie from={6} to={8} />
            </g>
            <g className={part('hoop')}>
              <Tie from={0} to={8} />
            </g>
            <g className={part('face')}>
              {Array.from({ length: 9 }, (_, i) =>
                FACE_YS.map((y) => <Bar key={`${i}-${y}`} x={faceX(i)} y={y} />)
              )}
            </g>
            <g className={part('ends')}>
              {[faceX(0), faceX(8)].map((x) =>
                END_YS.map((y) => <Bar key={`${x}-${y}`} x={x} y={y} />)
              )}
            </g>
            <Dimension from={ZONE_START} to={ZONE_END} at={-2} text='4 ft boundary zone' />
            <Dimension from={0} to={WALL} at={ZONE_END + 2.2} text='12 in' vertical />
          </g>
        </svg>
      </div>
      <ul className='grid border-t sm:grid-cols-2 lg:grid-cols-5 lg:divide-x'>
        {CAGE_PARTS.map((item) => (
          <li key={item.id} className='max-lg:border-b max-lg:last:border-b-0'>
            <button
              type='button'
              aria-pressed={picked === item.id}
              onClick={() => setPicked(picked === item.id ? null : item.id)}
              onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(item.id)}
              onPointerLeave={() => setHovered(null)}
              className='hover:bg-muted/60 aria-pressed:bg-muted focus-visible:ring-ring size-full cursor-pointer px-5 py-4 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset'>
              <span className='text-muted-foreground block text-sm'>{item.name}</span>
              <span className='mt-1 block text-lg font-semibold tabular-nums'>{item.value}</span>
              <span className='text-muted-foreground mt-0.5 block text-xs'>{item.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
