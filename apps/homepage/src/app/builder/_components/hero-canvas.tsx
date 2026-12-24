// apps/homepage/src/app/builder/_components/hero-canvas.tsx
'use client'

import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { TAPE_RAMPS, type TapeApp, TapeStripes } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { AppIcon } from './app-icon'
import { HeroActions } from './hero-actions'

export interface CanvasCard {
  name: string
  icon: string
  /** Short chip at the right, such as a file extension. */
  badge?: string
  rows: { icon: string; label: string }[]
  /** Muted last row, such as "12 more types". */
  more?: string
}

/** Exactly five: two beside the headline, three in a row under it. */
export type CanvasCards = [CanvasCard, CanvasCard, CanvasCard, CanvasCard, CanvasCard]

/** The desktop canvas has its own fixed 1104 px space, so cards and lines never need measuring. */
const POSITIONS: [number, number][] = [
  [0, 140],
  [848, 140],
  [112, 480],
  [424, 480],
  [736, 480],
]
const EDGES = [
  'M 128 318 V 408 Q 128 418 138 418 H 230 Q 240 418 240 428 V 480',
  'M 976 318 V 408 Q 976 418 966 418 H 874 Q 864 418 864 428 V 480',
  'M 368 568 H 424',
  'M 680 568 H 736',
  'M 552 658 V 760',
]

function Card({ card, className }: { card: CanvasCard; className?: string }) {
  return (
    <div
      className={cn(
        'bg-card ring-foreground/10 w-64 overflow-hidden rounded-2xl text-left shadow-lg shadow-black/[.06] ring-1',
        className
      )}>
      <div className='flex h-[41px] items-center gap-2 border-b px-3'>
        <AppIcon id={card.icon} className='size-6' />
        <span className='text-sm font-medium'>{card.name}</span>
        {card.badge && (
          <span className='bg-muted text-muted-foreground ml-auto rounded-full px-2 py-0.5 font-mono text-[10px]'>
            {card.badge}
          </span>
        )}
      </div>
      {card.rows.slice(0, 3).map((row) => (
        <div
          key={row.label}
          className='flex h-[33px] items-center gap-2.5 border-b px-3 text-xs last:border-0'>
          <AppIcon id={row.icon} className='size-4.5' />
          <span className='text-foreground/80 truncate'>{row.label}</span>
        </div>
      ))}
      {card.more && (
        <div className='text-muted-foreground flex h-[33px] items-center px-3 text-xs'>
          {card.more}
        </div>
      )}
    </div>
  )
}

/**
 * Centered headline among five connected cards whose lines, in the app's tape colors, run down
 * into `children` (a clip or screenshot). Keep the title to two short lines.
 */
export function CanvasHero({
  eyebrow,
  title,
  lead,
  cards,
  secondary,
  app = 'builder',
  children,
}: {
  eyebrow: string
  title: ReactNode
  lead: string
  cards: CanvasCards
  secondary?: { label: string; href: string }
  app?: TapeApp
  children: ReactNode
}) {
  const reduced = useReducedMotion()
  return (
    <section className='relative overflow-hidden border-b'>
      <div
        aria-hidden
        className='pointer-events-none absolute inset-0 bg-[radial-gradient(circle,var(--color-foreground)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top,black_45%,transparent_90%)] [background-size:24px_24px] opacity-[0.07]'
      />
      <div className='relative mx-auto max-w-6xl px-6 pt-32 pb-20 lg:pt-36'>
        <div
          className='pointer-events-none absolute top-0 left-1/2 hidden h-[760px] w-[1104px] -translate-x-1/2 lg:block'
          aria-hidden>
          <svg width={1104} height={760} fill='none' className='absolute inset-0'>
            {EDGES.map((d, i) => (
              <motion.path
                key={d}
                d={d}
                stroke={TAPE_RAMPS[app][i]}
                strokeWidth={4}
                className={cn(i > 2 && 'dark:brightness-150')}
                initial={reduced ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, delay: 0.3 + i * 0.1, ease: 'easeOut' }}
              />
            ))}
          </svg>
          {cards.map((card, i) => {
            const [left, top] = POSITIONS[i] ?? [0, 0]
            return (
              <div key={card.name} className='absolute' style={{ left, top }}>
                <Card card={card} />
              </div>
            )
          })}
        </div>
        <div className='relative z-10 mx-auto max-w-[36rem] text-center'>
          <span className='text-muted-foreground inline-flex items-center gap-1 text-sm font-medium'>
            <TapeStripes app={app} />
            {eyebrow}
          </span>
          <h1 className='mt-5 text-balance text-4xl font-semibold md:text-5xl lg:text-6xl'>
            {title}
          </h1>
          <p className='text-muted-foreground mx-auto mt-4 max-w-md text-balance text-lg'>{lead}</p>
          <HeroActions secondary={secondary} className='justify-center' />
        </div>
        <div className='mt-12 grid gap-4 sm:grid-cols-2 lg:hidden'>
          {cards.map((card) => (
            <Card key={card.name} card={card} className='w-full sm:last:col-span-2' />
          ))}
        </div>
        <div className='relative z-10 mt-12 lg:mt-0 lg:pt-[calc(760px-26.5rem)]'>{children}</div>
      </div>
    </section>
  )
}
