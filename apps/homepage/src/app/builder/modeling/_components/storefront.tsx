// apps/homepage/src/app/builder/modeling/_components/storefront.tsx
'use client'

import { useState } from 'react'
import { TapeBand } from '~/components/tape-mark'

type Rule = 'maximum' | 'distance' | 'number'

const RULES: { id: Rule; name: string; detail: string }[] = [
  {
    id: 'maximum',
    name: 'Maximum spacing',
    detail: 'Equal panels, none wider than 5 ft.',
  },
  {
    id: 'distance',
    name: 'Fixed distance',
    detail: 'A mullion every 5 ft. The rest is left over.',
  },
  { id: 'number', name: 'Fixed number', detail: 'Always 4 lines, so 5 equal panels.' },
]

const SPACING = 60
const HEIGHT = 120
const MULLION = 2

/** Interior grid lines in inches from the wall's start, by the app's own layout rules. */
function gridLines(rule: Rule, length: number): number[] {
  if (rule === 'distance') {
    const lines: number[] = []
    for (let at = SPACING; at < length - 1; at += SPACING) lines.push(at)
    return lines
  }
  const panels = rule === 'number' ? 5 : Math.ceil(length / SPACING)
  return Array.from({ length: panels - 1 }, (_, i) => (length * (i + 1)) / panels)
}

/** Inches as feet and inches, to the nearest quarter inch. */
function feet(inches: number): string {
  const quarters = Math.round(inches * 4)
  const whole = Math.floor(quarters / 4)
  const fraction = ['', ' 1/4', ' 1/2', ' 3/4'][quarters % 4]
  return `${Math.floor(whole / 12)}′-${whole % 12}${fraction}″`
}

/** A curtain wall elevation that lays itself out again when its length or grid rule changes. */
export default function Storefront() {
  const [rule, setRule] = useState<Rule>('maximum')
  const [length, setLength] = useState(22)
  const inches = length * 12
  const lines = [0, ...gridLines(rule, inches), inches]
  const scale = 860 / (30 * 12)
  const x = (at: number) => 20 + at * scale
  const top = 18
  const bottom = top + HEIGHT * scale
  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <TapeBand className='h-1.5' />
      <div className='grid gap-8 p-6 md:p-8 lg:grid-cols-[1fr_2.2fr] lg:gap-12'>
        <div>
          <h3 className='text-2xl font-semibold'>Curtain walls that lay themselves out</h3>
          <p className='text-muted-foreground mt-3'>
            Draw one like any wall. Its type holds the grid rule, the mullions and the panels, and a
            panel can be a door.
          </p>
          <fieldset className='mt-6'>
            <legend className='sr-only'>Vertical grid rule</legend>
            {RULES.map((option) => (
              <label
                key={option.id}
                className='has-checked:bg-muted flex cursor-pointer items-start gap-3 rounded-lg p-2.5'>
                <input
                  type='radio'
                  name='storefront-rule'
                  checked={rule === option.id}
                  onChange={() => setRule(option.id)}
                  className='mt-1 accent-[#3b82f6]'
                />
                <span>
                  <span className='block text-sm font-medium'>{option.name}</span>
                  <span className='text-muted-foreground block text-sm'>{option.detail}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </div>
        <div className='flex flex-col justify-center'>
          <svg
            viewBox='0 0 900 365'
            className='h-auto w-full'
            role='img'
            aria-label={`A storefront ${length} feet long in ${lines.length - 1} panels`}>
            <line
              x1={0}
              y1={bottom + 1}
              x2={900}
              y2={bottom + 1}
              className='stroke-foreground/40'
              strokeWidth={2}
            />
            <rect
              x={x(0)}
              y={top}
              width={inches * scale}
              height={HEIGHT * scale}
              className='fill-[#cfe3ee] dark:fill-[#29414f]'
            />
            {lines.slice(1).map((at, i) => {
              const from = lines[i] ?? 0
              const mid = (x(from) + x(at)) / 2
              const narrow = x(at) - x(from) < 64
              return (
                <g key={i}>
                  <path
                    d={`M${mid - 16} ${top + 160}l32 -44M${mid - 8} ${top + 176}l32 -44`}
                    className='stroke-white/80 dark:stroke-white/20'
                    strokeWidth={2}
                  />
                  <path
                    d={`M${x(from)} ${bottom + 18}v14M${x(at)} ${bottom + 18}v14M${x(from)} ${bottom + 25}H${x(at)}`}
                    className='stroke-foreground/50'
                    strokeWidth={1.2}
                    fill='none'
                  />
                  {!narrow && (
                    <text
                      x={mid}
                      y={bottom + 50}
                      textAnchor='middle'
                      fontSize={17}
                      className='fill-foreground font-mono'>
                      {feet(at - from)}
                    </text>
                  )}
                </g>
              )
            })}
            <g className='fill-[#59636e] dark:fill-[#aab4be]'>
              {lines.map((at, i) => (
                <rect
                  key={i}
                  x={
                    i === 0
                      ? x(at)
                      : i === lines.length - 1
                        ? x(at) - MULLION * scale
                        : x(at) - (MULLION * scale) / 2
                  }
                  y={top}
                  width={MULLION * scale}
                  height={HEIGHT * scale}
                />
              ))}
              <rect x={x(0)} y={top} width={inches * scale} height={MULLION * scale} />
              <rect
                x={x(0)}
                y={bottom - MULLION * scale}
                width={inches * scale}
                height={MULLION * scale}
              />
            </g>
          </svg>
          <label className='mt-4 flex items-center gap-4 text-sm'>
            <span className='font-medium whitespace-nowrap'>Wall length</span>
            <input
              type='range'
              min={10}
              max={30}
              value={length}
              onChange={(event) => setLength(Number(event.target.value))}
              className='h-6 min-w-0 flex-1 cursor-pointer accent-[#3b82f6]'
            />
            <output className='w-14 text-right font-mono tabular-nums'>{length}′-0″</output>
          </label>
        </div>
      </div>
    </div>
  )
}
