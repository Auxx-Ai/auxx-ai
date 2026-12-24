// apps/homepage/src/app/builder/mep/_components/slope-panel.tsx
'use client'

import { useId, useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { AppIcon } from '../../_components/app-icon'
import { SYSTEM_COLORS } from '../_data'

const EIGHTHS = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞']
/** The film's drain starts 2 ft 6 in below the floor. */
const START_INVERT = -30

/** Inches to the eighth: 6¼″. */
function inches(value: number) {
  const eighths = Math.round(value * 8)
  const whole = Math.floor(eighths / 8)
  return `${whole || !(eighths % 8) ? whole : ''}${EIGHTHS[eighths % 8]}″`
}

/** Inches below the floor as feet and inches: −2′ 6″. */
function elevation(value: number) {
  const below = Math.round(-value * 8) / 8
  const rest = below % 12
  return `−${Math.floor(below / 12)}′ ${rest < 1 && rest > 0 ? '0' : ''}${inches(rest)}`
}

type Code = 'IPC' | 'UPC'

/** What Builder's drain slope check says (IPC 2024 Table 704.1, UPC 2024 §708.1). */
function warning(code: Code, size: number, slope: number) {
  if (code === 'IPC') {
    const minimum = size <= 2.5 ? 1 / 4 : 1 / 8
    if (slope >= minimum) return null
    return `Slope ${inches(slope)}/ft is below the ${inches(minimum)}/ft minimum for a ${size}″ drain (IPC 2024 §704.1, Table 704.1)`
  }
  if (slope >= 1 / 4) return null
  if (size >= 4)
    return `Slope ${inches(slope)}/ft is below ¼″/ft; down to ⅛″/ft is allowed only on a building drain of 4″ and larger, with the authority’s approval (UPC 2024 §708.1)`
  return `Slope ${inches(slope)}/ft is below the ¼″/ft minimum for a ${size}″ drain (UPC 2024 §708.1)`
}

function Choice<T extends string | number>({
  label,
  options,
  value,
  text,
  onChange,
}: {
  label: string
  options: readonly T[]
  value: T
  text: (option: T) => string
  onChange: (option: T) => void
}) {
  return (
    <fieldset>
      <legend className='text-muted-foreground text-xs'>{label}</legend>
      <div className='bg-muted mt-1.5 inline-flex rounded-lg p-0.5'>
        {options.map((option) => (
          <button
            key={option}
            type='button'
            aria-pressed={option === value}
            onClick={() => onChange(option)}
            className={cn(
              'focus-visible:ring-ring cursor-pointer rounded-md px-3 py-1 text-sm tabular-nums focus-visible:ring-1 focus-visible:outline-none',
              option === value ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground'
            )}>
            {text(option)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** A pipe's fall over its run with its inverts, and the slope warning Builder would show. */
export default function SlopePanel() {
  const id = useId()
  const [feet, setFeet] = useState(25)
  const [slope, setSlope] = useState(1 / 4)
  const [size, setSize] = useState(4)
  const [code, setCode] = useState<Code>('IPC')
  const drop = feet * slope
  const message = warning(code, size, slope)

  const thickness = 12 + size * 3.5
  const x1 = 70
  const x2 = x1 + 110 + feet * 10
  const y1 = 66
  const y2 = y1 + drop * 4.6

  return (
    <div className='bg-background ring-foreground/10 mt-16 overflow-hidden rounded-2xl ring-1'>
      <TapeBand className='h-1.5' />
      <div className='grid lg:grid-cols-[1fr_19rem]'>
        <div className='p-6 md:p-8'>
          <h3 className='text-xl font-semibold'>
            {feet} feet at {inches(slope)} per foot falls{' '}
            <span className='tabular-nums'>{inches(drop)}</span>.
          </h3>
          <svg
            viewBox='0 0 680 226'
            className='mt-6 w-full max-sm:hidden'
            role='img'
            aria-label={`A drain starting at invert ${elevation(START_INVERT)} and ending at ${elevation(START_INVERT - drop)}`}>
            <line
              x1={0}
              x2={680}
              y1={18}
              y2={18}
              className='stroke-foreground/40'
              strokeWidth={1.5}
            />
            <text x={0} y={36} className='fill-muted-foreground text-[12px]'>
              Level 1
            </text>
            <line
              x1={x1}
              y1={y1 + thickness}
              x2={x2 + 30}
              y2={y1 + thickness}
              strokeDasharray='4 4'
              className='stroke-foreground/30'
            />
            <polygon
              points={`${x1},${y1} ${x2},${y2} ${x2},${y2 + thickness} ${x1},${y1 + thickness}`}
              fill={SYSTEM_COLORS.sanitary}
            />
            <line
              x1={x1}
              y1={y1 + thickness / 2}
              x2={x2}
              y2={y2 + thickness / 2}
              stroke='#fff'
              strokeOpacity={0.55}
              strokeDasharray='14 4 3 4'
            />
            <g className='stroke-foreground/60' strokeWidth={1.25}>
              <line x1={x2 + 20} x2={x2 + 20} y1={y1 + thickness} y2={y2 + thickness} />
              <line x1={x2 + 14} x2={x2 + 26} y1={y1 + thickness} y2={y1 + thickness} />
              <line x1={x2 + 14} x2={x2 + 26} y1={y2 + thickness} y2={y2 + thickness} />
            </g>
            <text
              x={x2 + 32}
              y={(y1 + y2) / 2 + thickness + 5}
              className='fill-foreground text-[15px] font-semibold tabular-nums'>
              {inches(drop)}
            </text>
            <text
              x={(x1 + x2) / 2}
              y={(y1 + y2) / 2 + thickness + 24}
              textAnchor='middle'
              className='fill-foreground text-[13px] font-medium'>
              {size}″ SAN · {inches(slope)}/ft
            </text>
            <text
              x={x1}
              y={y1 + thickness + 24}
              className='fill-muted-foreground text-[13px] tabular-nums'>
              IE {elevation(START_INVERT)}
            </text>
            <text
              x={x2}
              y={y2 + thickness + 24}
              textAnchor='end'
              className='fill-muted-foreground text-[13px] tabular-nums'>
              IE {elevation(START_INVERT - drop)}
            </text>
          </svg>
          <dl className='mt-5 grid grid-cols-2 gap-4 text-sm sm:hidden'>
            <div>
              <dt className='text-muted-foreground'>Start invert</dt>
              <dd className='text-lg font-semibold tabular-nums'>{elevation(START_INVERT)}</dd>
            </div>
            <div>
              <dt className='text-muted-foreground'>End invert</dt>
              <dd className='text-lg font-semibold tabular-nums'>
                {elevation(START_INVERT - drop)}
              </dd>
            </div>
          </dl>
          <p className='text-muted-foreground mt-2 text-xs'>
            Inverts are measured from the floor.{' '}
            <span className='max-sm:hidden'>The slope is drawn steeper than it is.</span>
          </p>
        </div>
        <div className='space-y-5 border-t p-6 lg:border-t-0 lg:border-l md:p-8'>
          <div>
            <label htmlFor={id} className='text-muted-foreground flex justify-between text-xs'>
              Run <span className='text-foreground font-medium tabular-nums'>{feet} ft</span>
            </label>
            <input
              id={id}
              type='range'
              min={5}
              max={40}
              value={feet}
              onChange={(event) => setFeet(Number(event.target.value))}
              className='mt-2 w-full cursor-pointer accent-[#3b82f6]'
            />
          </div>
          <Choice
            label='Rise per foot'
            options={[1 / 8, 1 / 4, 1 / 2]}
            value={slope}
            text={inches}
            onChange={setSlope}
          />
          <Choice
            label='Size'
            options={[2, 3, 4]}
            value={size}
            text={(option) => `${option}″`}
            onChange={setSize}
          />
          <Choice
            label='Plumbing code'
            options={['IPC', 'UPC']}
            value={code}
            text={(option) => `${option} 2024`}
            onChange={setCode}
          />
        </div>
      </div>
      <div className='bg-muted/50 flex min-h-16 items-center gap-3 border-t px-6 py-3 text-sm md:px-8'>
        <AppIcon id={message ? 'issue-markers-all' : 'check-found'} className='size-6' />
        <p aria-live='polite'>{message ?? `No slope warning under ${code} 2024.`}</p>
      </div>
    </div>
  )
}
