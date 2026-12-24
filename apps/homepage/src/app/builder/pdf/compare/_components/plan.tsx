// apps/homepage/src/app/builder/pdf/compare/_components/plan.tsx

import { cn } from '~/lib/utils'
import { PLAN_H, PLAN_W, REGIONS, type Region } from './regions'

/** The plan as drawn on the filmed sheets: each issue, or the two stacked in red and green. */
export type PlanLayer = 'permit' | 'bulletin' | 'overlay'

/** The app's own colors for added, removed and changed regions. */
export const CHANGE_COLORS: Record<Region['change'], string> = {
  added: '#16a34a',
  removed: '#dc2626',
  changed: '#d97706',
}

export function PlanImage({
  layer,
  alt = '',
  className,
}: {
  layer: PlanLayer
  alt?: string
  className?: string
}) {
  return (
    <img
      src={`/images/builder/pdf-compare-${layer}.svg`}
      alt={alt}
      width={PLAN_W}
      height={PLAN_H}
      draggable={false}
      className={cn('absolute max-w-none select-none', className)}
    />
  )
}

/** A revision cloud around a rectangle: arcs of about `arc` units along its sides. */
function cloudPath({ x, y, w, h }: Region, arc: number) {
  const step = (dx: number, dy: number) => {
    const n = Math.max(1, Math.round(Math.hypot(dx, dy) / arc))
    const sx = dx / n
    const sy = dy / n
    const r = (Math.hypot(sx, sy) * 0.56).toFixed(1)
    return `a${r} ${r} 0 0 1 ${sx.toFixed(1)} ${sy.toFixed(1)}`.repeat(n)
  }
  return `M${x} ${y}${step(w, 0)}${step(0, h)}${step(-w, 0)}${step(0, -h)}z`
}

/** The regions Auxx PDF found between the two issues, as clouds over the plan. */
export function PlanClouds({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${PLAN_W} ${PLAN_H}`}
      aria-hidden
      className={cn('absolute max-w-none', className)}>
      {REGIONS.map((region) => (
        <path
          key={`${region.change}-${region.x}-${region.y}-${region.w}`}
          d={cloudPath(region, 22)}
          fill='none'
          stroke={CHANGE_COLORS[region.change]}
          strokeWidth={3.5}
          strokeLinejoin='round'
        />
      ))}
    </svg>
  )
}
