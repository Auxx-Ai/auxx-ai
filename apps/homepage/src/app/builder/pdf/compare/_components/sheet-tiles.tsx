// apps/homepage/src/app/builder/pdf/compare/_components/sheet-tiles.tsx

import type { ReactNode } from 'react'
import { StackCard } from '../../../_components/hero-tiles'
import { CHANGE_COLORS, PlanClouds, PlanImage } from './plan'

/** The offices corner of the plan, where most of the changes are. */
const CROP = 'top-[-8%] left-[-86%] h-auto w-[192%]'

function Tile({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <StackCard>
      <div className='flex items-baseline justify-between gap-3'>
        <span className='font-semibold'>{title}</span>
        <span className='text-muted-foreground font-mono text-xs'>{detail}</span>
      </div>
      <div className='ring-foreground/10 relative mt-4 aspect-[1.18] overflow-hidden rounded-lg bg-white ring-1'>
        {children}
      </div>
    </StackCard>
  )
}

export function SheetTile({ issue }: { issue: 'permit' | 'bulletin' }) {
  const permit = issue === 'permit'
  return (
    <Tile
      title={permit ? 'Permit set' : 'Bulletin 1'}
      detail={permit ? 'A-101 Rev #1' : 'A-101 Rev #2'}>
      <PlanImage
        layer={issue}
        alt={
          permit
            ? 'The offices on the permit set: the office is 16 ft wide'
            : 'The same offices on Bulletin 1: the office is 12 ft wide and there is a new compressor pad'
        }
        className={CROP}
      />
    </Tile>
  )
}

export function ComparedTile() {
  return (
    <Tile title='Compared' detail='24 changes'>
      <PlanImage layer='bulletin' alt='Bulletin 1 with each difference clouded' className={CROP} />
      <PlanClouds className={CROP} />
      <ul className='absolute bottom-2 left-2 flex gap-3 rounded-md bg-white/95 px-2 py-1 text-xs text-neutral-800 capitalize ring-1 ring-black/10'>
        {Object.entries(CHANGE_COLORS).map(([change, color]) => (
          <li key={change} className='flex items-center gap-1.5'>
            <span className='size-2 rounded-full' style={{ backgroundColor: color }} />
            {change}
          </li>
        ))}
      </ul>
    </Tile>
  )
}
