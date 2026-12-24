// apps/homepage/src/app/builder/drawings/_components/dimension-kinds.tsx

import type { ReactNode } from 'react'

/** One dimension kind: its drawing, name and use. */
function Kind({ name, use, children }: { name: string; use: string; children: ReactNode }) {
  return (
    <li className='p-6'>
      <svg
        viewBox='0 0 120 80'
        aria-hidden='true'
        fill='none'
        stroke='currentColor'
        className='text-foreground block w-full'>
        {children}
      </svg>
      <h3 className='mt-4 font-semibold'>{name}</h3>
      <p className='text-muted-foreground mt-1 text-sm'>{use}</p>
    </li>
  )
}

const label = {
  fill: 'currentColor',
  stroke: 'none',
  fontSize: 7,
  textAnchor: 'middle' as const,
}
const blue = 'text-blue-600 dark:text-blue-400'

/** The four families of dimension, each on something you would put it on. */
export function DimensionKinds() {
  return (
    <ul className='bg-background ring-foreground/10 grid divide-y overflow-hidden rounded-2xl ring-1 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0'>
      <Kind name='Strings' use='Keep clicking references and the string continues.'>
        {[10, 40, 110].map((x) => (
          <path key={x} d={`M${x} 20V44`} strokeWidth='3' />
        ))}
        <g className={blue} stroke='currentColor'>
          <path d='M10 48V64M40 48V64M110 48V64M6 60H114' strokeWidth='.7' />
          <path d='M8 62l4 -4M38 62l4 -4M108 62l4 -4' strokeWidth='1.4' />
          <text x='25' y='56.5' {...label}>
            6′-0″
          </text>
          <text x='75' y='56.5' {...label}>
            14′-0″
          </text>
        </g>
      </Kind>
      <Kind name='Angular' use='Between two lines, such as a 6:12 roof and its ceiling.'>
        <path d='M10 66H112M10 66L104 19' strokeWidth='2' />
        <g className={blue} stroke='currentColor'>
          <path d='M66 66A56 56 0 0 0 60.1 41' strokeWidth='.8' />
          <path d='M64 69l4 -6M57.8 44.2l4.6 -6.4' strokeWidth='1.4' />
          <text x='82' y='56' {...label}>
            26.57°
          </text>
        </g>
      </Kind>
      <Kind name='Radius and diameter' use='For round columns, holes and curved walls.'>
        <circle cx='38' cy='42' r='24' strokeWidth='2' />
        <g className={blue} stroke='currentColor'>
          <path d='M21 59L55 25' strokeWidth='.8' />
          <path d='M21 59l5.5 -2M21 59l2 -5.5M55 25l-5.5 2M55 25l-2 5.5' strokeWidth='1' />
          <path d='M55 25L68 12H100' strokeWidth='.8' />
          <text x='86' y='9.5' {...label}>
            Ø 1′-4″
          </text>
        </g>
      </Kind>
      <Kind name='Arc length' use='Along the curve itself, for a curved wall or slab edge.'>
        <path d='M20 66A40 40 0 0 1 100 66' strokeWidth='3' />
        <g className={blue} stroke='currentColor'>
          <path d='M12 66A48 48 0 0 1 108 66' strokeWidth='.8' />
          <path d='M9 69l6 -6M105 63l6 6' strokeWidth='1.4' />
          <text x='60' y='13' {...label}>
            15′-8 1/2″
          </text>
          <path d='M60 66V28' strokeWidth='.6' strokeDasharray='2 2' />
          <text x='70' y='56' {...label}>
            R 5′
          </text>
        </g>
      </Kind>
    </ul>
  )
}
