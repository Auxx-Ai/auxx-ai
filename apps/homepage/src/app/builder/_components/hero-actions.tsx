// apps/homepage/src/app/builder/_components/hero-actions.tsx

import Link from 'next/link'
import { Button } from '~/components/ui/button'
import { cn } from '~/lib/utils'
import { BuilderAppLink } from './builder-app-link'

/** A hero's two buttons: the app, and a place on the page or another page. */
export function HeroActions({
  secondary,
  className,
}: {
  secondary?: { label: string; href: string }
  className?: string
}) {
  return (
    <div className={cn('mt-6 flex flex-wrap gap-3', className)}>
      <Button asChild>
        <BuilderAppLink>Open Auxx Builder</BuilderAppLink>
      </Button>
      {secondary && (
        <Button asChild variant='outline'>
          <Link href={secondary.href}>{secondary.label}</Link>
        </Button>
      )}
    </div>
  )
}
