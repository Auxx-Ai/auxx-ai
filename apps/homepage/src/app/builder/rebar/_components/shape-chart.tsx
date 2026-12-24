// apps/homepage/src/app/builder/rebar/_components/shape-chart.tsx
'use client'

import { useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { REBAR_COLOR } from '../_data'
import { ACI_SHAPES, BS_SHAPES, SPACER_SHAPES } from '../_shapes'
import { Segmented } from './segmented'

/** A leg letter's center, moved out a little when it sits outside the bar so they never touch. */
function labelAt(d: string, x: number, y: number) {
  const values = (d.match(/[\d.]+/g) ?? []).map(Number)
  const xs = values.filter((_, i) => i % 2 === 0)
  const ys = values.filter((_, i) => i % 2 === 1)
  const out = (value: number, all: number[]) =>
    value < Math.min(...all) ? value - 1.4 : value > Math.max(...all) ? value + 1.4 : value
  return { x: out(x, xs), y: out(y, ys) }
}

const CHARTS = {
  aci: {
    label: 'ACI 315',
    note: 'Loaded in imperial designs, with the three spacers.',
    shapes: [...ACI_SHAPES, ...SPACER_SHAPES],
    columns: 'lg:grid-cols-5',
    rest: 'sm:col-span-2',
  },
  bs: {
    label: 'BS 8666',
    note: 'Loaded in metric designs, next to the same three spacers.',
    shapes: BS_SHAPES,
    columns: 'lg:grid-cols-4',
    rest: 'sm:col-span-full',
  },
}

/** The bar shapes a new design starts with, drawn from the app's own library. */
export function ShapeChart() {
  const [standard, setStandard] = useState<keyof typeof CHARTS>('aci')
  const chart = CHARTS[standard]
  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <TapeBand className='h-1.5' />
      <div className='flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b px-5 py-4'>
        <Segmented
          label='Shapes'
          options={[
            { value: 'aci', label: CHARTS.aci.label },
            { value: 'bs', label: CHARTS.bs.label },
          ]}
          value={standard}
          onChange={setStandard}
        />
        <p className='text-muted-foreground text-sm'>{chart.note}</p>
      </div>
      <ul className={cn('bg-border grid grid-cols-2 gap-px sm:grid-cols-3', chart.columns)}>
        {chart.shapes.map((shape) => (
          <li key={shape.code} className='bg-background p-4'>
            <svg viewBox='-1 -2 66 46' aria-hidden className='mx-auto w-full max-w-44'>
              <path
                d={shape.d}
                fill='none'
                stroke={REBAR_COLOR}
                strokeWidth={2.2}
                strokeLinecap='round'
                strokeLinejoin='round'
              />
              {shape.labels.map(([letter, x, y]) => (
                <text
                  key={letter}
                  {...labelAt(shape.d, x, y)}
                  fontSize={5.5}
                  textAnchor='middle'
                  dominantBaseline='central'
                  className='fill-muted-foreground'>
                  {letter}
                </text>
              ))}
            </svg>
            <div className='mt-2 flex items-baseline gap-2 text-sm'>
              <span className='font-mono font-medium'>{shape.code}</span>
              <span className='text-muted-foreground'>{shape.name}</span>
            </div>
          </li>
        ))}
        <li
          className={cn(
            'bg-background text-muted-foreground col-span-2 flex items-center p-5 text-sm lg:col-span-full',
            chart.rest
          )}>
          Need another one? Draw it with Sketch rebar in a section or on a face, and save it as a
          shape of your own.
        </li>
      </ul>
    </div>
  )
}
