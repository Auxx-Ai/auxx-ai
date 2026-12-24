// apps/homepage/src/app/builder/_components/app-icon.tsx

import { cn } from '~/lib/utils'

/**
 * One of the Builder apps' own icons by id (a file name in `public/images/builder/icons/light`).
 * Decorative: always set it beside its label. Draw it at 24 px or more.
 */
export function AppIcon({ id, className }: { id: string; className?: string }) {
  return (
    <>
      <img
        src={`/images/builder/icons/light/${id}.svg`}
        alt=''
        loading='lazy'
        decoding='async'
        className={cn('size-8 shrink-0 dark:hidden', className)}
      />
      <img
        src={`/images/builder/icons/dark/${id}.svg`}
        alt=''
        loading='lazy'
        decoding='async'
        className={cn('hidden size-8 shrink-0 dark:block', className)}
      />
    </>
  )
}
