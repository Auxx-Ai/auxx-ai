// apps/homepage/src/app/builder/pdf/compare/_components/carried.tsx

import { AppIcon } from '../../../_components/app-icon'
import { Section, SectionHead } from '../../../_components/section'
import { PlanClouds, PlanImage } from './plan'

const FOLLOWS = [
  {
    icon: 'cloud',
    title: 'Markups',
    detail: 'Same spot on the building, even if the plot shifted',
  },
  { icon: 'takeoff-area', title: 'Takeoff', detail: 'Same shape, same condition' },
  { icon: 'set-scale', title: 'Scale', detail: 'Read again from the new title block' },
  { icon: 'show-links', title: 'Callout links', detail: 'Made again on the new sheet' },
]

/** The meeting room of the plan, in the SVG's units. */
const ROOM = { x: 1508.4, y: 186.4, w: 241.2, h: 270 }

/** What moves to the new revision by itself, and the takeoff that needs a second look. */
export default function Carried() {
  return (
    <Section id='markups' className='grid gap-12 lg:grid-cols-2 lg:gap-16'>
      <div>
        <SectionHead
          title='Your work moves to the new sheet.'
          lead='Nothing to copy over. Open the sheet and your markups and takeoff are on the current revision. The old one stays, read only.'
        />
        <ul className='mt-8 border-t'>
          {FOLLOWS.map((row) => (
            <li key={row.title} className='flex items-center gap-4 border-b py-3.5'>
              <AppIcon id={row.icon} className='size-8' />
              <div>
                <div className='font-medium'>{row.title}</div>
                <div className='text-muted-foreground text-sm'>{row.detail}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className='bg-background ring-foreground/10 self-center overflow-hidden rounded-2xl shadow-lg shadow-black/10 ring-1'>
        <div className='relative aspect-[1.5] overflow-hidden bg-white'>
          <PlanImage
            layer='bulletin'
            alt='The meeting room on Bulletin 1. The wall moved 4 ft, so the old carpet takeoff no longer reaches it.'
            className='top-[-20%] left-[-266%] h-auto w-[380%]'
          />
          <svg
            viewBox='0 0 1870 1290'
            aria-hidden
            className='absolute top-[-20%] left-[-266%] h-auto w-[380%] max-w-none'>
            <rect
              x={ROOM.x}
              y={ROOM.y}
              width={ROOM.w}
              height={ROOM.h}
              fill='#74c0fc'
              fillOpacity={0.4}
              stroke='#1c7ed6'
              strokeWidth={2.5}
            />
            <text
              x={ROOM.x + ROOM.w / 2 + 10}
              y={ROOM.y + ROOM.h - 78}
              textAnchor='middle'
              fontSize={25}
              fill='#1864ab'
              fontFamily='var(--font-geist-sans), Arial, sans-serif'>
              201.04 ft²
            </text>
          </svg>
          <PlanClouds className='top-[-20%] left-[-266%] h-auto w-[380%]' />
        </div>
        <div className='border-t p-5'>
          <div className='flex items-baseline justify-between'>
            <h3 className='font-semibold'>Markups to check</h3>
            <span className='text-muted-foreground text-sm'>A-101, Bulletin 1</span>
          </div>
          <div className='bg-muted/60 mt-3 flex items-center gap-3 rounded-lg p-3 text-sm'>
            <span
              aria-hidden
              className='size-4 rounded-sm border border-[#1c7ed6] bg-[#74c0fc]/60'
            />
            <span className='flex-1 font-medium'>Carpet tile on changed areas</span>
            <span className='text-muted-foreground tabular-nums'>1 markup</span>
          </div>
          <p className='text-muted-foreground mt-3 text-sm'>
            The meeting room grew by 4 ft. Your 201 sq ft are still the ones you drew, so the list
            sends you here to redraw them.
          </p>
        </div>
      </div>
    </Section>
  )
}
