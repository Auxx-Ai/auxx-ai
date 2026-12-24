// apps/homepage/src/app/builder/_components/section.tsx

import type { ReactNode } from 'react'
import { cn } from '~/lib/utils'

/** A page section on the site's 6xl column. */
export function Section({
  id,
  muted,
  className,
  children,
}: {
  id?: string
  muted?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <section id={id} className={cn('scroll-mt-24 border-b', muted && 'bg-muted/50')}>
      <div className={cn('mx-auto max-w-6xl px-6 py-16 md:py-24', className)}>{children}</div>
    </section>
  )
}

/** A section's heading and lead, left by default. */
export function SectionHead({
  title,
  lead,
  center,
  className,
}: {
  title: ReactNode
  lead?: ReactNode
  center?: boolean
  className?: string
}) {
  return (
    <div className={cn('max-w-2xl', center && 'mx-auto text-center', className)}>
      <h2 className='text-balance text-4xl font-semibold md:text-5xl'>{title}</h2>
      {lead && <p className='text-muted-foreground mt-4 text-pretty text-lg'>{lead}</p>}
    </div>
  )
}
