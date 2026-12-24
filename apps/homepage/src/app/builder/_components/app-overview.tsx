// apps/homepage/src/app/builder/_components/app-overview.tsx

import Link from 'next/link'
import type { ReactNode } from 'react'
import { type TapeApp, TapeMark } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { BUILDER_NAV } from '../_data/nav'
import { AppIcon } from './app-icon'
import { Section } from './section'

/** One app on the hub: headline, a picture or clip (`children`) and links to all its pages. */
export function AppOverview({
  app,
  title,
  lead,
  muted,
  split,
  children,
}: {
  app: TapeApp
  title: string
  lead: string
  muted?: boolean
  /** Text and links beside the picture instead of above and below it. */
  split?: boolean
  children: ReactNode
}) {
  const group = BUILDER_NAV.find((candidate) => candidate.app === app)
  if (!group) return null
  const links = (
    <ul className={cn('mt-8 grid gap-2', split ? 'grid-cols-1' : 'sm:grid-cols-2 lg:grid-cols-3')}>
      {group.links.map((link) => (
        <li key={link.href}>
          <Link
            href={link.href}
            className='hover:bg-foreground/5 -mx-3 flex items-center gap-4 rounded-xl p-3 transition-colors'>
            <AppIcon id={link.icon} className='size-10' />
            <span>
              <span className='block font-medium'>{link.name}</span>
              <span className='text-muted-foreground block text-sm'>{link.description}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
  return (
    <Section id={app} muted={muted}>
      <div className={cn(split && 'grid items-center gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-14')}>
        <div className={cn(!split && 'max-w-2xl')}>
          <div className='flex items-center gap-2 font-medium'>
            <TapeMark app={app} className='size-7' />
            Auxx {group.name}
          </div>
          <h2 className='mt-4 text-balance text-4xl font-semibold md:text-5xl'>{title}</h2>
          <p className='text-muted-foreground mt-4 text-pretty text-lg'>{lead}</p>
          {split && links}
        </div>
        <div className={cn(!split && 'mt-10')}>{children}</div>
        {!split && links}
      </div>
    </Section>
  )
}
