// apps/homepage/src/app/builder/_components/tape-sweep.tsx

import { TAPE_RAMPS, type TapeApp } from '~/components/tape-mark'
import { cn } from '~/lib/utils'

const BAND = 30
/** Shifts each lower band's corner so the bands stay equally wide through the 35° turn. */
const CORNER = BAND * Math.tan((17.5 * Math.PI) / 180)
const RISE = Math.tan((35 * Math.PI) / 180)

/**
 * The app mark's five bands behind a hero: in from the left, then up past the headline's right at
 * 35°. Drawn in CSS pixels from the hero's top center, so its parent must be `relative` and clip.
 */
export function TapeSweep({ app = 'builder', className }: { app?: TapeApp; className?: string }) {
  return (
    <svg
      viewBox='-2000 0 4000 1200'
      width={4000}
      height={1200}
      aria-hidden
      className={cn(
        'pointer-events-none absolute top-0 left-1/2 max-w-none -translate-x-1/2',
        className
      )}>
      {TAPE_RAMPS[app].map((color, i) => {
        const x = -310 + i * CORNER
        const y = 800 + i * BAND
        return (
          <polyline
            key={color}
            points={`-2100,${y} ${x},${y} ${x + 2400},${y - 2400 * RISE}`}
            fill='none'
            stroke={color}
            strokeWidth={BAND + 0.6}
          />
        )
      })}
    </svg>
  )
}
