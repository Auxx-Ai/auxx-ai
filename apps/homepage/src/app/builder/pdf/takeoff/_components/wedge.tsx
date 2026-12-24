// apps/homepage/src/app/builder/pdf/takeoff/_components/wedge.tsx

import { TAPE_RAMPS } from '~/components/tape-mark'

const EVEN = TAPE_RAMPS.pdf[0]
const EXTRA = TAPE_RAMPS.pdf[1]

const SLABS = [
  { label: '6 in throughout', sum: '1,232 sq ft × 6 in', volume: '616' },
  { label: '6 in to 12 in', sum: '1,232 sq ft × 9 in average', volume: '924' },
]

/** The film's slab cut along its 44 ft, with what the taper adds under the even 6 inches. */
export function Wedge() {
  return (
    <figure>
      <svg
        viewBox='0 0 520 180'
        role='img'
        aria-label='A section through a 44 foot slab, 6 inches thick at one end and 12 inches at the other'
        className='w-full'>
        <rect x='40' y='50' width='440' height='45' fill={EVEN} />
        <path d='M40 95H480V140Z' fill={EXTRA} />
        <path d='M40 50H480V140L40 95Z' fill='none' stroke='currentColor' strokeWidth='1.5' />
        <g stroke='currentColor' strokeOpacity='0.5'>
          <path d='M40 28H480M40 22V34M480 22V34M28 50V95M22 50H34M22 95H34M492 50V140M486 50H498M486 140H498' />
        </g>
        <g fill='currentColor' fontSize='14' textAnchor='middle'>
          <text x='260' y='18'>
            44 ft
          </text>
          <text x='12' y='77'>
            6 in
          </text>
          <text x='507' y='160' textAnchor='end'>
            12 in
          </text>
        </g>
      </svg>
      <div className='mt-4 border-t'>
        {SLABS.map((slab, index) => (
          <div key={slab.label} className='flex items-center gap-3 border-b py-3'>
            <span aria-hidden className='flex w-7 gap-1'>
              <span className='size-3 rounded-[3px]' style={{ backgroundColor: EVEN }} />
              {index > 0 && (
                <span className='size-3 rounded-[3px]' style={{ backgroundColor: EXTRA }} />
              )}
            </span>
            <span className='flex-1'>
              <span className='block font-medium'>{slab.label}</span>
              <span className='text-muted-foreground text-sm'>{slab.sum}</span>
            </span>
            <span className='text-2xl font-semibold tabular-nums'>
              {slab.volume}
              <span className='text-muted-foreground ml-1 text-sm font-normal'>cu ft</span>
            </span>
          </div>
        ))}
      </div>
      <figcaption className='text-muted-foreground mt-3 text-xs'>
        Thickness drawn 9 times larger than length.
      </figcaption>
    </figure>
  )
}
