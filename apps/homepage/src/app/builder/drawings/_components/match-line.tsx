// apps/homepage/src/app/builder/drawings/_components/match-line.tsx

import { cn } from '~/lib/utils'

/** Half of a long floor plan: four of its eight gridlines, up to the match line. */
function Half({ side }: { side: 'west' | 'east' }) {
  const west = side === 'west'
  const grids = west ? [1, 2, 3, 4] : [5, 6, 7, 8]
  const x = (i: number) => (west ? 20 + i * 50 : 40 + i * 50)
  const edge = west ? 195 : 15
  return (
    <figure className='bg-background ring-foreground/10 rounded-xl p-5 ring-1'>
      <svg
        viewBox='0 0 210 150'
        role='img'
        aria-label={`The ${side} half of a long plan, cut at a match line`}
        className='text-foreground block w-full'>
        <g stroke='currentColor' strokeWidth='.6' strokeDasharray='8 2.5 1.5 2.5' opacity='.45'>
          {grids.map((grid, i) => (
            <path key={grid} d={`M${x(i)} 18V140`} />
          ))}
        </g>
        {grids.map((grid, i) => (
          <g key={grid}>
            <circle cx={x(i)} cy='11' r='7' fill='none' stroke='currentColor' strokeWidth='.7' />
            <text x={x(i)} y='14' fontSize='8.5' textAnchor='middle' fill='currentColor'>
              {grid}
            </text>
            {[34, 82, 130].map((y) => (
              <rect key={y} x={x(i) - 3} y={y - 3} width='6' height='6' fill='currentColor' />
            ))}
          </g>
        ))}
        <path
          d={
            west
              ? 'M195 34H20V130H195M20 82H70M95 82H195M120 34V60M120 74V82'
              : 'M15 34H190V130H15M15 82H90M112 82H190M140 82V104M140 118V130'
          }
          fill='none'
          stroke='currentColor'
          strokeWidth='2.6'
        />
        <path
          d={`M${edge} 22V142`}
          stroke='currentColor'
          strokeWidth='2.2'
          strokeDasharray='16 4 4 4 4 4'
          className='text-blue-600 dark:text-blue-400'
        />
        <text
          transform={`translate(${west ? 206 : 9} 82) rotate(-90)`}
          fontSize='7.5'
          fontWeight='600'
          textAnchor='middle'
          className='fill-blue-600 dark:fill-blue-400'>
          {west ? 'See 1 / A-112' : 'See 1 / A-111'}
        </text>
      </svg>
      <figcaption className='mt-3 flex items-baseline justify-between border-t pt-3 text-sm'>
        <span className='font-medium'>Level 1 plan, {side}</span>
        <span className='font-semibold tabular-nums'>{west ? 'A-111' : 'A-112'}</span>
      </figcaption>
    </figure>
  )
}

/** One long plan on two sheets, each naming the other at the match line. */
export function MatchLine({ className }: { className?: string }) {
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2', className)}>
      <Half side='west' />
      <Half side='east' />
    </div>
  )
}
