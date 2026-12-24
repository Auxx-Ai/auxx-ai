// apps/homepage/src/app/builder/drawings/_components/keyed-detail.tsx

import { TapeBand } from '~/components/tape-mark'

const NOTES = [
  { key: '03 20 00.A', text: '#4 bars, continuous', at: [246, 238, 330, 238] },
  { key: '03 30 00.A', text: '4 in concrete slab on grade', at: [232, 74, 330, 40] },
  { key: '03 30 00.B', text: 'Concrete footing', at: [226, 218, 330, 193] },
  { key: '07 26 00.A', text: 'Vapor retarder', at: [240, 84, 330, 85] },
  { key: '31 20 00.A', text: '4 in gravel base', at: [226, 98, 330, 130] },
] as const

/**
 * A slab edge at a footing with its keynote tags, over the legend they fill. One unit is 1/8 in:
 * a 4 in slab is 32 high, the wall 8 in, the footing 20 by 10 in.
 */
export function KeyedDetail() {
  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <div className='grid lg:grid-cols-[1.5fr_1fr]'>
        <div className='border-b p-6 md:p-10 lg:border-r lg:border-b-0'>
          <svg
            viewBox='0 0 440 300'
            role='img'
            aria-label='A slab edge and footing detail with five keynote tags'
            className='text-foreground block w-full'>
            <defs>
              <pattern id='drawings-earth' width='14' height='14' patternUnits='userSpaceOnUse'>
                <path
                  d='M0 14L14 0'
                  stroke='currentColor'
                  strokeWidth='.8'
                  className='text-foreground/35'
                />
              </pattern>
              <pattern id='drawings-gravel' width='16' height='16' patternUnits='userSpaceOnUse'>
                <g
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='.9'
                  className='text-foreground/60'>
                  <circle cx='4' cy='4' r='3' />
                  <circle cx='12' cy='11' r='3.4' />
                  <circle cx='3' cy='13' r='1.8' />
                  <circle cx='12' cy='3' r='1.6' />
                </g>
              </pattern>
              <pattern id='drawings-concrete' width='30' height='26' patternUnits='userSpaceOnUse'>
                <g fill='currentColor' className='text-foreground/50'>
                  <circle cx='4' cy='6' r='.8' />
                  <circle cx='17' cy='3' r='.7' />
                  <circle cx='25' cy='14' r='.8' />
                  <circle cx='9' cy='19' r='.7' />
                  <path d='M12 10l4 1.5l-3 3zM21 21l3 -2l1 3.4z' />
                </g>
              </pattern>
            </defs>
            {/* Earth, gravel, then concrete over them. */}
            <path d='M20 100H120V190H72V270H20z' fill='url(#drawings-earth)' />
            <path d='M184 118H300V270H232V190H184z' fill='url(#drawings-earth)' />
            <path d='M184 86H300V118H184z' fill='url(#drawings-gravel)' stroke='currentColor' />
            <g className='fill-background' stroke='currentColor' strokeWidth='2'>
              <path d='M120 54H300V86H184V190H232V270H72V190H120z' />
            </g>
            <path d='M120 54H300V86H184V190H232V270H72V190H120z' fill='url(#drawings-concrete)' />
            <path
              d='M184 86H300'
              className='text-blue-600 dark:text-blue-400'
              stroke='currentColor'
              strokeWidth='2.5'
              strokeDasharray='10 4'
            />
            <path d='M20 100H120' stroke='currentColor' strokeWidth='2' />
            <path d='M300 44L300 70L294 74L306 80L300 84V278' stroke='currentColor' fill='none' />
            {[96, 152, 208].map((x) => (
              <circle key={x} cx={x} cy='246' r='4.5' fill='currentColor' />
            ))}
            {NOTES.map(({ key, at: [x1, y1, x2, y2] }) => (
              <g key={key}>
                <path
                  d={`M${key.startsWith('03 20') ? 212 : x1} ${key.startsWith('03 20') ? 246 : y1}L${x2 - 14} ${y2}H${x2 - 2}`}
                  stroke='currentColor'
                  strokeWidth='1'
                  fill='none'
                />
                <rect
                  x={x2 - 2}
                  y={y2 - 11}
                  width='84'
                  height='22'
                  rx='2'
                  className='fill-background'
                  stroke='currentColor'
                  strokeWidth='1.2'
                />
                <text
                  x={x2 + 40}
                  y={y2 + 4.5}
                  fill='currentColor'
                  fontSize='12.5'
                  textAnchor='middle'>
                  {key}
                </text>
              </g>
            ))}
          </svg>
        </div>
        <div className='p-6 md:p-8'>
          <h3 className='font-semibold'>Keynote legend</h3>
          <dl className='mt-4 border-t text-sm'>
            {NOTES.map((note) => (
              <div key={note.key} className='grid grid-cols-[6.5rem_1fr] gap-3 border-b py-2.5'>
                <dt className='font-medium tabular-nums'>{note.key}</dt>
                <dd className='text-muted-foreground'>{note.text}</dd>
              </div>
            ))}
          </dl>
          <p className='text-muted-foreground mt-6 text-sm'>
            Each tag shows the key on the element, its material, or one you pick. A legend on a
            sheet can list only the keys used there.
          </p>
        </div>
      </div>
      <TapeBand className='h-1.5' />
    </div>
  )
}
