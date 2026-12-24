// apps/homepage/src/app/builder/pdf/_components/more-link.tsx

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

/** The link from a section here to the page that covers it in depth. */
export function MoreLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className='group mt-6 inline-flex items-center gap-1.5 font-medium'>
      <span className='underline decoration-foreground/25 underline-offset-4 group-hover:decoration-foreground'>
        {children}
      </span>
      <ArrowRight className='size-4 transition-transform group-hover:translate-x-0.5' />
    </Link>
  )
}
