// apps/homepage/src/app/builder/pdf/compare/_components/issue-slider.tsx
'use client'

import { ChevronsLeftRight } from 'lucide-react'
import { useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { PLAN_CHANGES } from '../_data'
import { PlanClouds, PlanImage } from './plan'

/** The whole plan from md up; its right 60% on a phone. */
const FIT = 'top-0 left-[-68%] h-auto w-[168%] md:left-0 md:w-full'

const VIEWS = [
  { id: 'slide', label: 'Slide' },
  { id: 'overlay', label: 'Two colors' },
] as const

const LEGEND = [
  { label: 'Added in Bulletin 1', color: '#00a000' },
  { label: 'Removed', color: '#ff0000' },
  { label: 'Unchanged', color: '#000000' },
]

/** The two issues of one plan with a divider to drag between them, or stacked in two colors. */
export default function IssueSlider() {
  const [view, setView] = useState<(typeof VIEWS)[number]['id']>('slide')
  const [at, setAt] = useState(42)
  const [clouds, setClouds] = useState(true)

  return (
    <div>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
        <div role='group' aria-label='View' className='bg-muted flex rounded-lg p-1 text-sm'>
          {VIEWS.map((each) => (
            <button
              key={each.id}
              type='button'
              aria-pressed={view === each.id}
              onClick={() => setView(each.id)}
              className='aria-pressed:bg-background text-muted-foreground aria-pressed:text-foreground focus-visible:ring-ring cursor-pointer rounded-md px-3 py-1.5 font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none aria-pressed:shadow-sm'>
              {each.label}
            </button>
          ))}
        </div>
        {view === 'slide' ? (
          <label className='flex cursor-pointer items-center gap-2 text-sm'>
            <input
              type='checkbox'
              checked={clouds}
              onChange={(event) => setClouds(event.target.checked)}
              className='size-4 accent-[#fa0f00]'
            />
            Show the clouds
          </label>
        ) : (
          <ul className='flex flex-wrap gap-x-4 gap-y-1 text-sm'>
            {LEGEND.map((row) => (
              <li key={row.label} className='flex items-center gap-2'>
                <span
                  className='ring-foreground/20 size-3 rounded-sm ring-1'
                  style={{ backgroundColor: row.color }}
                />
                {row.label}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className='ring-foreground/10 overflow-hidden rounded-2xl shadow-lg shadow-black/10 ring-1'>
        <div className='relative aspect-[1113/1290] overflow-hidden bg-white md:aspect-[1870/1290]'>
          {view === 'overlay' ? (
            <PlanImage
              layer='overlay'
              alt='The two issues stacked: the old office wall in red, the new one and the compressor pad in green'
              className={FIT}
            />
          ) : (
            <>
              <PlanImage layer='bulletin' alt='First floor plan, Bulletin 1' className={FIT} />
              {clouds && <PlanClouds className={FIT} />}
              <div
                className='absolute inset-0 bg-white'
                style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}>
                <PlanImage layer='permit' alt='First floor plan, permit set' className={FIT} />
              </div>
              <Tag side='left' shown={at > 14}>
                Permit set
              </Tag>
              <Tag side='right' shown={at < 84}>
                Bulletin 1
              </Tag>
              <input
                type='range'
                min={0}
                max={100}
                step={1}
                value={at}
                onChange={(event) => setAt(Number(event.target.value))}
                aria-label='Divider between the permit set and Bulletin 1'
                aria-valuetext={`Permit set on the left ${at} percent`}
                className='peer absolute inset-0 z-20 size-full cursor-ew-resize touch-pan-y opacity-0'
              />
              <div
                aria-hidden
                className='pointer-events-none absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-[#fa0f00] peer-focus-visible:w-1'
                style={{ left: `${at}%` }}>
                <span className='absolute top-1/2 left-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#fa0f00] text-white shadow-lg'>
                  <ChevronsLeftRight className='size-5' />
                </span>
              </div>
            </>
          )}
        </div>
        <TapeBand apps={['pdf']} className='h-2' />
      </div>

      <dl className='mt-8 grid gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-5'>
        {PLAN_CHANGES.map((change) => (
          <div key={change.title} className='border-t pt-3'>
            <dt className='font-medium'>{change.title}</dt>
            <dd className='text-muted-foreground text-sm'>{change.detail}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Tag({
  side,
  shown,
  children,
}: {
  side: 'left' | 'right'
  shown: boolean
  children: string
}) {
  return (
    <span
      className={cn(
        'absolute bottom-3 rounded-md bg-[#161514] px-2.5 py-1 text-xs font-medium text-white transition-opacity motion-reduce:transition-none',
        side === 'left' ? 'left-3' : 'right-3',
        !shown && 'opacity-0'
      )}>
      {children}
    </span>
  )
}
