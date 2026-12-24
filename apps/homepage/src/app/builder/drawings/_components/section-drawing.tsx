// apps/homepage/src/app/builder/drawings/_components/section-drawing.tsx

import { cn } from '~/lib/utils'

/** Height zero is Level 1; the screen's Y points down. */
const sy = (z: number) => 26 - z

/** Openings seen beyond the cut, as start, sill, width and height. */
const BEYOND: [number, number, number, number][] = [
  [5, 2.5, 4, 5],
  [16, 2.5, 4, 5],
  [27, 0, 2.5, 7],
  [4, 12.5, 4, 5],
  [13, 12.5, 4, 5],
  [30, 12.5, 4, 5],
]

const LEVELS = [
  { name: 'Roof', height: 19 },
  { name: 'Level 2', height: 10 },
  { name: 'Level 1', height: 0 },
]

/** Section A–A through the building in `building.ts`, cut 10 ft in from the south wall. */
export function SectionDrawing({ className }: { className?: string }) {
  return (
    <svg
      viewBox='-13 -7 56.5 36.5'
      role='img'
      aria-label='Section A–A: two stories under a gable roof, with level heads at 0, 10 and 19 feet'
      className={cn('text-foreground block w-full', className)}>
      <g stroke='currentColor' strokeWidth='.1' strokeDasharray='1.6 .5 .3 .5' opacity='.45'>
        {[0, 24, 40].map((x) => (
          <path key={x} d={`M${x} -4V28.6`} />
        ))}
        {LEVELS.map((level) => (
          <path key={level.name} d={`M-4 ${sy(level.height)}H42.5`} />
        ))}
      </g>
      <g fill='none' stroke='currentColor' strokeWidth='.12'>
        {[0, 24, 40].map((x) => (
          <circle key={x} cx={x} cy='-5.4' r='1.35' />
        ))}
      </g>
      <g fill='currentColor' fontSize='1.4' textAnchor='middle'>
        {[0, 24, 40].map((x, i) => (
          <text key={x} x={x} y='-4.9'>
            {i + 1}
          </text>
        ))}
      </g>

      {/* Beyond the cut: the roof up to its ridge, its framing, windows and one door. */}
      <g fill='none' stroke='currentColor' strokeWidth='.12' opacity='.7'>
        <path d={`M-.25 ${sy(23.9)}V${sy(26)}H40.25V${sy(23.9)}`} />
        {Array.from({ length: 19 }, (_, i) => (
          <path key={i} d={`M${(i + 1) * 2} ${sy(19)}V${sy(23.3)}`} opacity='.6' />
        ))}
        <path d={`M0 ${sy(19)}H40`} />
        {BEYOND.map(([x, sill, width, height]) => (
          <g key={`${x}-${sill}`}>
            <rect x={x} y={sy(sill + height)} width={width} height={height} />
            <rect
              x={x + 0.25}
              y={sy(sill + height) + 0.25}
              width={width - 0.5}
              height={height - (sill ? 0.5 : 0.25)}
            />
          </g>
        ))}
      </g>

      {/* Cut: walls, floors and the roof. */}
      <g fill='currentColor'>
        {[0, 24, 40].map((x) => (
          <rect key={x} x={x - 0.25} y={sy(9.5)} width='.5' height='9.5' />
        ))}
        {[0, 20, 40].map((x) => (
          <rect key={x} x={x - 0.25} y={sy(23.3)} width='.5' height='13.3' />
        ))}
        <rect x='-.25' y={sy(0)} width='40.5' height='.5' />
        <rect x='-.25' y={sy(10)} width='40.5' height='.5' />
        <rect x='-.25' y={sy(23.9)} width='40.5' height='.6' />
      </g>

      {LEVELS.map((level) => (
        <g key={level.name} fill='currentColor' textAnchor='end'>
          <circle
            cx='-5'
            cy={sy(level.height)}
            r='.85'
            fill='none'
            stroke='currentColor'
            strokeWidth='.12'
          />
          <path
            d={`M-5 ${sy(level.height)}v-.85a.85 .85 0 0 1 .85 .85zM-5 ${sy(level.height)}v.85a.85 .85 0 0 1 -.85 -.85z`}
          />
          <text x='-6.6' y={sy(level.height) - 0.45} fontSize='1.4'>
            {level.name}
          </text>
          <text x='-6.6' y={sy(level.height) + 1.55} fontSize='1.2' opacity='.7'>
            {level.height} ft 0 in
          </text>
        </g>
      ))}
    </svg>
  )
}
