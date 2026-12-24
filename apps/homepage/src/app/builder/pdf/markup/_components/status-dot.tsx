// apps/homepage/src/app/builder/pdf/markup/_components/status-dot.tsx

import { STATUSES, type Status } from '../_data'

/** A status as a small disc: hollow for None, filled in the status's color otherwise. */
export function StatusDot({ status }: { status: Status }) {
  const color = STATUSES.find((candidate) => candidate.name === status)?.color
  return (
    <span
      aria-hidden
      className='border-foreground/40 size-2.5 shrink-0 rounded-full border'
      style={color ? { backgroundColor: color, borderColor: color } : undefined}
    />
  )
}
