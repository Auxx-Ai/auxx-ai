// apps/homepage/src/app/builder/_components/hero-actions.tsx

import Link from 'next/link'
import { Button } from '~/components/ui/button'
import { cn } from '~/lib/utils'
import { BUILDER_APP_URL } from '../_data/content'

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
        <Link href={BUILDER_APP_URL}>Open Auxx Builder</Link>
      </Button>
      {secondary && (
        <Button asChild variant='outline'>
          <Link href={secondary.href}>{secondary.label}</Link>
        </Button>
      )}
    </div>
  )
}
