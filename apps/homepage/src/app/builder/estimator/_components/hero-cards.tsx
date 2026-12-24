// apps/homepage/src/app/builder/estimator/_components/hero-cards.tsx

import type { ReactNode } from 'react'
import { TAPE_RAMPS } from '~/components/tape-mark'
import { AppIcon } from '../../_components/app-icon'
import { StackCard } from '../../_components/hero-tiles'

const RAMP = TAPE_RAMPS.estimator

/** The film's direct cost by category, in whole dollars. */
const COSTS = [
  { name: 'Material', amount: 13178 },
  { name: 'Labor', amount: 10893 },
  { name: 'Subcontract', amount: 5200 },
  { name: 'Other', amount: 578 },
]

const dollars = (amount: number) => `$${amount.toLocaleString('en-US')}`

function Head({ icon, title, note }: { icon: string; title: string; note: string }) {
  return (
    <div className='flex items-center gap-3'>
      <AppIcon id={icon} className='size-8' />
      <div>
        <div className='text-sm font-medium'>{title}</div>
        <div className='text-muted-foreground text-xs'>{note}</div>
      </div>
    </div>
  )
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className='flex items-baseline justify-between gap-3 border-b py-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='tabular-nums'>{children}</span>
    </div>
  )
}

export function CostCard() {
  const total = COSTS.reduce((sum, row) => sum + row.amount, 0)
  return (
    <StackCard className='h-full'>
      <Head icon='est-budget' title='Direct cost' note='Harbor Workshop' />
      <div className='mt-5 text-3xl font-semibold tabular-nums'>{dollars(total)}</div>
      <div aria-hidden className='mt-4 flex h-3 gap-0.5'>
        {COSTS.map((row, i) => (
          <div key={row.name} style={{ flexGrow: row.amount, backgroundColor: RAMP[i] }} />
        ))}
      </div>
      <div className='mt-3'>
        {COSTS.map((row, i) => (
          <Row
            key={row.name}
            label={
              <span className='inline-flex items-center gap-2'>
                <span className='size-2' style={{ backgroundColor: RAMP[i] }} />
                {row.name}
              </span>
            }>
            {dollars(row.amount)}
          </Row>
        ))}
        <Row label='Labor hours'>157</Row>
      </div>
    </StackCard>
  )
}

export function BoundCard() {
  return (
    <StackCard className='h-full'>
      <Head icon='takeoff' title='Floor slab' note='Condition on sheet S1' />
      <svg viewBox='0 0 260 112' aria-hidden className='mt-5 w-full'>
        <rect x='50' y='6' width='150' height='100' fill={RAMP[2]} fillOpacity='0.14' />
        <path
          d='M100 6V106M150 6V106M50 56H200'
          className='stroke-foreground/20'
          strokeDasharray='5 4'
        />
        <rect x='50' y='6' width='150' height='100' fill='none' stroke={RAMP[2]} strokeWidth='2' />
        <text x='125' y='48' textAnchor='middle' fontSize='15' className='fill-foreground'>
          2,400 sf
        </text>
      </svg>
      <div className='mt-3'>
        <Row label='Concrete, 4,000 psi'>45.926 cy</Row>
        <Row label='Slab rebar'>2,962.963 lb</Row>
        <Row label='Steel trowel finish'>2,400 sf</Row>
      </div>
      <div className='mt-3 flex items-center gap-2 text-xs'>
        <span className='size-2 rounded-full' style={{ backgroundColor: RAMP[2] }} />
        <span className='text-muted-foreground'>Live from the takeoff</span>
      </div>
    </StackCard>
  )
}

export function ProposalCard() {
  return (
    <StackCard className='h-full'>
      <Head icon='proposal' title='Proposal' note='To Northside Builders' />
      <div className='text-muted-foreground mt-5 text-sm'>Base bid, lump sum</div>
      <div className='text-3xl font-semibold tabular-nums'>$34,944.18</div>
      <div className='mt-4 border-t'>
        <Row label='Option 1, equipment pads'>+$515.88</Row>
        <Row label='With the option'>$35,460.06</Row>
      </div>
      <div className='text-muted-foreground mt-4 space-y-1.5 text-xs'>
        <p>Includes slab, base rock and wall footings.</p>
        <p>Excludes testing and dewatering.</p>
        <p>Valid for 30 days.</p>
      </div>
    </StackCard>
  )
}
