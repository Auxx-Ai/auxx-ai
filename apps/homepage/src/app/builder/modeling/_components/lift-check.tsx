// apps/homepage/src/app/builder/modeling/_components/lift-check.tsx
'use client'

import { useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { AppIcon } from '../../_components/app-icon'

/** The Auxx-Lift height limits the app checks, in inches from the top of the slab. */
const LOW = 8 * 12
const STANDARD = 13.5 * 12
const EXTENDED = 18 * 12

const feet = (inches: number) => `${Math.floor(inches / 12)} ft ${inches % 12} in`

/** The warning as Builder words it, or null inside the range. */
function warning(ceiling: number, extension: boolean): string | null {
  if (ceiling < LOW) {
    return `Mounting height ${feet(ceiling)} is below the recommended ${feet(LOW)} for the Auxx-Lift.`
  }
  if (extension && ceiling > EXTENDED) {
    return `Ceiling ${feet(ceiling)} exceeds the Auxx-Lift maximum of ${feet(EXTENDED)} with Extension.`
  }
  if (!extension && ceiling > STANDARD) {
    return `Ceiling ${feet(ceiling)} exceeds the Auxx-Lift maximum of ${feet(STANDARD)}. Add the Extension for ceilings up to ${feet(EXTENDED)}.`
  }
  return null
}

const FLOOR = 330
const y = (inches: number) => FLOOR - inches * 1.3

/** A garage in section: move its ceiling and read the warning the app gives for the lift. */
export default function LiftCheck() {
  const [ceiling, setCeiling] = useState(174)
  const [extension, setExtension] = useState(false)
  const message = warning(ceiling, extension)
  const top = y(ceiling)
  const deck = top + 26
  const limit = extension ? EXTENDED : STANDARD
  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl shadow-lg shadow-black/5 ring-1'>
      <TapeBand className='h-1.5' />
      <svg
        viewBox='0 0 560 350'
        className='bg-muted/50 h-auto w-full'
        role='img'
        aria-label={`A garage in section with a ${feet(ceiling)} ceiling and a storage lift under it`}>
        <rect
          x={70}
          y={y(limit)}
          width={420}
          height={y(LOW) - y(limit)}
          className='fill-[#2bb3a3]/12'
        />
        {[LOW, limit].map((height) => (
          <g key={height}>
            <line
              x1={70}
              x2={490}
              y1={y(height)}
              y2={y(height)}
              stroke='#2bb3a3'
              strokeWidth={1.5}
              strokeDasharray='6 4'
            />
            <text
              x={548}
              y={y(height) + 4}
              textAnchor='end'
              fontSize={13}
              className='fill-muted-foreground font-mono'>
              {height / 12}′
            </text>
          </g>
        ))}
        <g className='fill-[#d8b176] stroke-[#6b4f28]' strokeWidth={1}>
          {Array.from({ length: 13 }, (_, i) => (
            <rect key={i} x={74 + i * 33.6} y={top - 18} width={6} height={18} />
          ))}
          <rect x={70} y={top - 23} width={420} height={5} />
        </g>
        <path
          d={`M58 ${top - 23}H70V${FLOOR}H58ZM490 ${top - 23}H502V${FLOOR}H490Z`}
          className='fill-foreground/25'
        />
        <rect x={30} y={FLOOR} width={500} height={10} className='fill-foreground/40' />
        <g className='stroke-foreground/70' strokeWidth={1.4}>
          <line x1={196} x2={196} y1={top + 5} y2={deck} />
          <line x1={364} x2={364} y1={top + 5} y2={deck} />
        </g>
        <rect x={184} y={top} width={192} height={6} className='fill-foreground/80' />
        <rect x={180} y={deck} width={200} height={8} fill='#3b82f6' />
        <g className='fill-foreground/55'>
          <path
            d={`M176 ${FLOOR - 12}V${FLOOR - 40}Q178 ${FLOOR - 50} 200 ${FLOOR - 52}L226 ${FLOOR - 76}Q230 ${FLOOR - 80} 240 ${FLOOR - 80}H306Q316 ${FLOOR - 80} 322 ${FLOOR - 74}L342 ${FLOOR - 52}L376 ${FLOOR - 46}Q388 ${FLOOR - 42} 388 ${FLOOR - 30}V${FLOOR - 12}Z`}
          />
          <circle cx={216} cy={FLOOR - 15} r={15} />
          <circle cx={346} cy={FLOOR - 15} r={15} />
        </g>
        <path
          d={`M120 ${top + 2}V${FLOOR - 2}M114 ${top + 10}L120 ${top + 1}L126 ${top + 10}M114 ${FLOOR - 9}L120 ${FLOOR - 1}L126 ${FLOOR - 9}`}
          className='stroke-foreground/70'
          strokeWidth={1.4}
          fill='none'
        />
      </svg>
      <div className='space-y-5 border-t p-5 md:p-6'>
        <label className='flex items-center gap-4 text-sm'>
          <span className='font-medium whitespace-nowrap'>Ceiling height</span>
          <input
            type='range'
            min={84}
            max={228}
            step={3}
            value={ceiling}
            onChange={(event) => setCeiling(Number(event.target.value))}
            className='h-6 min-w-0 flex-1 cursor-pointer accent-[#3b82f6]'
          />
          <output className='w-24 text-right font-mono whitespace-nowrap tabular-nums'>
            {feet(ceiling)}
          </output>
        </label>
        <label className='flex cursor-pointer items-center gap-3 text-sm'>
          <input
            type='checkbox'
            checked={extension}
            onChange={(event) => setExtension(event.target.checked)}
            className='size-4 accent-[#3b82f6]'
          />
          <span className='font-medium'>Extension</span>
        </label>
        <div
          aria-live='polite'
          className={cn(
            'flex min-h-18 items-center gap-3 rounded-lg px-4 py-3 text-sm',
            message ? 'bg-[#f2c14e]/20' : 'bg-muted'
          )}>
          <AppIcon id={message ? 'issues' : 'check-found'} className='size-7' />
          <span>{message ?? 'No height warning. The ceiling is within the range.'}</span>
        </div>
      </div>
    </div>
  )
}
