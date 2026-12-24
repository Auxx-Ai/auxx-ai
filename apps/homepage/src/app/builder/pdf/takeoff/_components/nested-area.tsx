// apps/homepage/src/app/builder/pdf/takeoff/_components/nested-area.tsx
'use client'

import { useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { TAPE_RAMPS } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { SLAB, SLAB_STEPS } from '../_data'

const FILL = TAPE_RAMPS.pdf[1]
const LAST = SLAB_STEPS.length - 1
const PAD = 2

const square = ({ x, y, w, h }: (typeof SLAB_STEPS)[number]) => `M${x} ${y}h${w}v${h}h${-w}z`
const totalAt = (step: number) =>
  SLAB_STEPS.slice(0, step + 1).reduce((sum, item) => sum + item.change, 0)
const signed = (value: number, first: boolean) =>
  `${first ? '' : value < 0 ? '− ' : '+ '}${Math.abs(value).toLocaleString('en-US')}`

/** The film's slab with its running total. It plays through once in view; each step can be picked. */
export function NestedArea() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const reduced = useReducedMotion()
  const [step, setStep] = useState(LAST)
  const [picked, setPicked] = useState(false)

  useEffect(() => {
    if (!inView || reduced || picked) return
    setStep(0)
    const timers = SLAB_STEPS.slice(1).map((_, index) =>
      setTimeout(() => setStep(index + 1), (index + 1) * 1200)
    )
    return () => timers.forEach(clearTimeout)
  }, [inView, reduced, picked])

  const drawn = SLAB_STEPS.slice(0, step + 1)
  return (
    <div
      ref={ref}
      className='bg-background ring-foreground/10 grid overflow-hidden rounded-2xl ring-1 md:grid-cols-[1.45fr_1fr]'>
      <div className='bg-muted/60 p-6 max-md:border-b md:border-r md:p-10'>
        <svg
          viewBox={`${-PAD} ${-PAD} ${SLAB.width + PAD * 2} ${SLAB.height + PAD * 2}`}
          role='img'
          aria-label='A 44 by 28 foot slab with a 14 foot square opening, a 6 foot square pad inside it and an 8 foot square shaft'
          className='w-full'>
          <path
            d={drawn.map(square).join('')}
            fill={FILL}
            fillOpacity={0.55}
            fillRule='evenodd'
            stroke={FILL}
            strokeWidth={0.2}
          />
          {SLAB_STEPS.slice(step + 1).map((item) => (
            <path
              key={item.label}
              d={square(item)}
              fill='none'
              stroke='currentColor'
              strokeOpacity={0.4}
              strokeWidth={0.12}
              strokeDasharray='0.7 0.5'
            />
          ))}
          <g fill='currentColor' fontSize='1.3' textAnchor='middle'>
            <text x='14' y='9.6'>
              14 × 14
            </text>
            <text x='14' y='14.45'>
              6 × 6
            </text>
            <text x='33' y='14.45'>
              8 × 8
            </text>
            <text x='22' y='26.4'>
              44 × 28 ft
            </text>
          </g>
        </svg>
      </div>
      <div className='flex flex-col p-4 md:p-6'>
        <ol>
          {SLAB_STEPS.map((item, index) => (
            <li key={item.label}>
              <button
                type='button'
                aria-pressed={index === step}
                onClick={() => {
                  setPicked(true)
                  setStep(index)
                }}
                className={cn(
                  'hover:bg-muted/60 aria-pressed:bg-muted focus-visible:ring-ring flex w-full cursor-pointer items-baseline gap-3 rounded-md px-3 py-3 text-left transition focus-visible:ring-1 focus-visible:outline-none',
                  index > step && 'opacity-45'
                )}>
                <span className='flex-1'>
                  <span className='font-medium'>{item.label}</span>
                  <span className='text-muted-foreground ml-2 text-sm'>{item.detail}</span>
                </span>
                <span className='tabular-nums'>{signed(item.change, index === 0)}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className='mt-auto flex items-baseline justify-between border-t px-3 pt-5 max-md:mt-4'>
          <span className='text-muted-foreground text-sm'>Net area</span>
          <span className='text-3xl font-semibold tabular-nums'>
            {totalAt(step).toLocaleString('en-US')}
            <span className='text-muted-foreground ml-1.5 text-base font-normal'>sq ft</span>
          </span>
        </div>
      </div>
    </div>
  )
}
