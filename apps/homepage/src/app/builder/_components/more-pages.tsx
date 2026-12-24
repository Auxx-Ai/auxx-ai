// apps/homepage/src/app/builder/_components/more-pages.tsx

import Link from 'next/link'
import { TapeBand } from '~/components/tape-mark'
import { BUILDER_NAV } from '../_data/nav'
import { AppIcon } from './app-icon'
import { Section } from './section'

/** Links to other Builder pages, in the order given, before the closing call to action. */
export function MorePages({ hrefs }: { hrefs: [string, string, string] }) {
  const pages = BUILDER_NAV.flatMap((group) =>
    group.links.map((link) => ({ ...link, app: group.app }))
  )
  return (
    <Section muted className='md:py-16'>
      <div className='grid gap-4 md:grid-cols-3'>
        {hrefs.map((href) => {
          const page = pages.find((candidate) => candidate.href === href)
          if (!page) return null
          return (
            <Link
              key={href}
              href={href}
              className='bg-card ring-foreground/10 overflow-hidden rounded-2xl ring-1 transition-shadow hover:shadow-lg'>
              <div className='flex items-center gap-4 p-5'>
                <AppIcon id={page.icon} className='size-10' />
                <div>
                  <div className='font-semibold'>{page.name}</div>
                  <div className='text-muted-foreground text-sm'>{page.description}</div>
                </div>
              </div>
              <TapeBand apps={[page.app]} className='h-1' />
            </Link>
          )
        })}
      </div>
    </Section>
  )
}
