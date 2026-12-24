// apps/homepage/src/app/builder/modeling/_components/ground.tsx

import { TapeBand } from '~/components/tape-mark'

const COLS = 60
const ROWS = 36
const CELL = 10
/** The building pad in grid cells: left, top, right, bottom. */
const PAD = [24, 12, 40, 23] as const

/** An invented hillside: feet of elevation at a grid point. */
const height = (x: number, y: number) =>
  96 +
  13 * Math.exp(-((x - 12) ** 2) / 260 - (y - 6) ** 2 / 150) +
  8 * Math.exp(-((x - 56) ** 2) / 200 - (y - 30) ** 2 / 120) +
  (ROWS - y) * 0.09

/** The line of one elevation through the grid, cell by cell (marching squares). */
function contour(level: number): string {
  const parts: string[] = []
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const inPad = col >= PAD[0] - 1 && col <= PAD[2] && row >= PAD[1] - 1 && row <= PAD[3]
      if (inPad) continue
      const corners = [
        [col, row],
        [col + 1, row],
        [col + 1, row + 1],
        [col, row + 1],
      ] as const
      const cuts: string[] = []
      corners.forEach(([x1, y1], i) => {
        const [x2, y2] = corners[(i + 1) % 4] ?? [0, 0]
        const a = height(x1, y1) - level
        const b = height(x2, y2) - level
        if (a < 0 === b < 0) return
        const t = a / (a - b)
        cuts.push(
          `${((x1 + (x2 - x1) * t) * CELL).toFixed(1)} ${((y1 + (y2 - y1) * t) * CELL).toFixed(1)}`
        )
      })
      if (cuts.length >= 2) parts.push(`M${cuts[0]}L${cuts[1]}`)
      if (cuts.length === 4) parts.push(`M${cuts[2]}L${cuts[3]}`)
    }
  }
  return parts.join('')
}

const LEVELS = Array.from({ length: 21 }, (_, i) => 94 + i).map((level) => ({
  level,
  d: contour(level),
}))

/** Survey points scattered over the site, clear of the pad. */
const POINTS = Array.from({ length: 70 }, (_, i) => {
  const x = (i * 23.7 + 3) % COLS
  const y = (i * 13.1 + 2) % ROWS
  return [x, y] as const
}).filter(([x, y]) => x < PAD[0] - 2 || x > PAD[2] + 2 || y < PAD[1] - 2 || y > PAD[3] + 2)

/** A toposolid in plan as Builder draws one: survey points, contours and a building pad. */
export default function Ground() {
  const [left, top, right, bottom] = PAD
  const box = (grow: number) => ({
    x: (left - grow) * CELL,
    y: (top - grow) * CELL,
    width: (right - left + grow * 2) * CELL,
    height: (bottom - top + grow * 2) * CELL,
  })
  return (
    <figure className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <svg
        viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`}
        className='h-auto w-full bg-[#f3f6ec] dark:bg-[#1d2219]'
        role='img'
        aria-label='A site plan with survey points, contour lines and a level building pad'>
        {LEVELS.map(({ level, d }) => (
          <path
            key={level}
            d={d}
            className='stroke-[#5f8f34] dark:stroke-[#86b356]'
            strokeWidth={level % 5 === 0 ? 2 : 0.8}
            strokeLinecap='round'
            fill='none'
          />
        ))}
        {POINTS.map(([x, y]) => (
          <path
            key={`${x}-${y}`}
            d={`M${x * CELL - 3} ${y * CELL}h6M${x * CELL} ${y * CELL - 3}v6`}
            className='stroke-foreground/45'
            strokeWidth={1}
          />
        ))}
        <rect
          {...box(1.2)}
          fill='none'
          className='stroke-foreground/50'
          strokeDasharray='2 4'
          strokeWidth={1.4}
        />
        <rect {...box(0)} className='fill-background stroke-foreground' strokeWidth={2} />
        <text
          x={((left + right) / 2) * CELL}
          y={((top + bottom) / 2) * CELL - 3}
          textAnchor='middle'
          fontSize={15}
          className='fill-foreground font-medium'>
          Pad 1
        </text>
        <text
          x={((left + right) / 2) * CELL}
          y={((top + bottom) / 2) * CELL + 17}
          textAnchor='middle'
          fontSize={13}
          className='fill-muted-foreground font-mono'>
          98′-0″
        </text>
      </svg>
      <TapeBand className='h-1.5' />
      <figcaption className='p-5 md:p-6'>
        <h3 className='text-xl font-semibold'>Put it on real ground</h3>
        <p className='text-muted-foreground mt-2'>
          Build the site from points or contours, then cut a level pad for the slab with side slopes
          back to grade. Builder reports the cut, the fill and the topsoil to strip.
        </p>
      </figcaption>
    </figure>
  )
}
