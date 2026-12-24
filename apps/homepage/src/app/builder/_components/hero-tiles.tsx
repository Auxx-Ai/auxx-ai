// apps/homepage/src/app/builder/_components/hero-tiles.tsx

import type { ReactNode } from 'react'
import { type TapeApp, TapeStripes } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { HeroActions } from './hero-actions'

/** A card on a stack of two more, as the Reporting page draws its hero tiles. */
export function StackCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'before:bg-background after:bg-background/50 relative px-4 pt-6 before:absolute before:inset-x-6 before:top-4 before:bottom-0 before:z-1 before:rounded-2xl before:border after:absolute after:inset-x-9 after:top-2 after:bottom-0 after:rounded-2xl after:border',
        className
      )}>
      <div className='bg-illustration ring-border-illustration relative z-10 h-full rounded-2xl p-5 text-left shadow-xl shadow-black/10 ring-1'>
        {children}
      </div>
    </div>
  )
}

/** A very large centered headline over three tiles; wrap each tile in `StackCard`. */
export function TilesHero({
  eyebrow,
  title,
  lead,
  tiles,
  secondary,
  app = 'builder',
}: {
  eyebrow: string
  title: ReactNode
  lead: string
  tiles: [ReactNode, ReactNode, ReactNode]
  secondary?: { label: string; href: string }
  app?: TapeApp
}) {
  return (
    <section className='bg-muted/50 relative overflow-hidden border-b'>
      <div className='relative mx-auto max-w-6xl px-6 pt-32 pb-20 text-center md:pt-40'>
        <span className='text-muted-foreground inline-flex items-center gap-1 text-sm font-medium'>
          <TapeStripes app={app} />
          {eyebrow}
        </span>
        <h1 className='mt-5 text-balance text-5xl font-semibold md:text-7xl'>{title}</h1>
        <p className='text-muted-foreground mx-auto mt-4 max-w-2xl text-balance text-lg'>{lead}</p>
        <HeroActions secondary={secondary} className='justify-center' />
        <div className='mt-14 grid items-stretch gap-4 lg:grid-cols-3'>
          {tiles.map((tile, i) => (
            <div key={i} className={cn(i === 1 && 'lg:-translate-y-3')}>
              {tile}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
