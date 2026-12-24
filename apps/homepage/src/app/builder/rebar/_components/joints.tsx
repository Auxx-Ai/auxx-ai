// apps/homepage/src/app/builder/rebar/_components/joints.tsx
'use client'

import { useState } from 'react'
import { cn } from '~/lib/utils'
import { AppIcon } from '../../_components/app-icon'
import { Section, SectionHead } from '../../_components/section'
import { JOINT_HARDWARE, type JointKind, REBAR_COLOR, type Stagger } from '../_data'
import { Segmented } from './segmented'

const WIDTH = 600
const BARS = 6
const PITCH = 34
const TOP = 40
const BAR = 8
const LAP = 84
const HEIGHT = TOP + BARS * PITCH + 34

/** How far each bar's splice moves along the bar. */
const SHIFTS: Record<Stagger, number[]> = {
  none: [0],
  alternating: [0, LAP * 1.3],
  thirds: [0, LAP * 1.3, -LAP * 1.3],
}

const MOVE = 'transition-transform duration-500 ease-out motion-reduce:transition-none'

/** One spliced bar: both pieces and the joint slide together. */
function SplicedBar({ index, joint, shift }: { index: number; joint: JointKind; shift: number }) {
  const y = TOP + index * PITCH
  const lap = joint === 'lap' ? LAP / 2 : 0
  const middle = WIDTH / 2
  const piece = { height: BAR, rx: BAR / 2, fill: REBAR_COLOR }
  return (
    <g className={MOVE} style={{ transform: `translateX(${shift}px)` }}>
      <g className={MOVE} style={{ transform: `translateX(${lap}px)` }}>
        <rect x={-WIDTH} y={y} width={WIDTH + middle} {...piece} />
      </g>
      <g className={MOVE} style={{ transform: `translate(${-lap}px, ${lap ? BAR + 1 : 0}px)` }}>
        <rect x={middle} y={y} width={WIDTH * 2} {...piece} fillOpacity={0.72} />
      </g>
      <rect
        x={middle - 17}
        y={y - 4}
        width={34}
        height={BAR + 8}
        rx={3}
        className={cn(
          'fill-foreground transition-opacity duration-300 motion-reduce:transition-none',
          joint === 'lap' && 'opacity-0'
        )}
      />
    </g>
  )
}

/** Splices as the app keeps them: one run whose joint and stagger can change at any time. */
export default function Joints() {
  const [joint, setJoint] = useState<JointKind>('lap')
  const [stagger, setStagger] = useState<Stagger>('alternating')
  const shifts = SHIFTS[stagger]
  return (
    <Section id='splices'>
      <div className='grid items-center gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-14'>
        <div>
          <SectionHead title='Lap it now. Couple it later.' />
          <p className='text-muted-foreground mt-4 text-lg'>
            Splice a set where you want it, or by stock length. Builder remembers the whole bar, so
            you can switch the joint, move it or change the stagger afterwards. Unsplice, and it is
            one bar again.
          </p>
        </div>
        <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
          <div className='flex flex-wrap gap-x-8 gap-y-3 border-b p-4'>
            <Segmented
              label='Joint'
              options={[
                { value: 'lap', label: 'Lap 40d' },
                { value: 'coupler', label: 'Coupler' },
              ]}
              value={joint}
              onChange={setJoint}
            />
            <Segmented
              label='Stagger'
              options={[
                { value: 'none', label: 'None' },
                { value: 'alternating', label: 'Alternating' },
                { value: 'thirds', label: 'Thirds' },
              ]}
              value={stagger}
              onChange={setStagger}
            />
          </div>
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            role='img'
            aria-label={`Six bars joined by ${joint === 'lap' ? 'laps' : 'couplers'}, stagger: ${stagger}`}
            className='bg-muted/60 block w-full'>
            {Array.from({ length: BARS }, (_, index) => (
              <SplicedBar
                key={index}
                index={index}
                joint={joint}
                shift={shifts[index % shifts.length] ?? 0}
              />
            ))}
          </svg>
          <p className='text-muted-foreground border-t px-5 py-3 text-sm'>
            {joint === 'lap'
              ? 'Lap 40d: a #8 bar laps 40 in. You choose the lap. Builder does not work one out from a code.'
              : 'Threaded coupler: the two bars meet inside it, and couplers have a schedule of their own.'}
          </p>
        </div>
      </div>
      <ul className='mt-14 grid gap-x-8 gap-y-8 border-t pt-10 sm:grid-cols-2 lg:grid-cols-4'>
        {JOINT_HARDWARE.map((item) => (
          <li key={item.name} className='flex gap-4'>
            <AppIcon id={item.icon} className='size-9' />
            <div>
              <h3 className='font-medium'>{item.name}</h3>
              <p className='text-muted-foreground mt-1 text-sm'>{item.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}
