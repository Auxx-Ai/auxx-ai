// apps/homepage/src/components/logos/github-mark.tsx

import { cn } from '~/lib/utils'
import Github from './github'

/** GitHub's mark in the color of the text around it. */
export function GithubMark({ className }: { className?: string }) {
  return <Github aria-hidden className={cn('size-4 [&_path]:fill-current', className)} />
}
