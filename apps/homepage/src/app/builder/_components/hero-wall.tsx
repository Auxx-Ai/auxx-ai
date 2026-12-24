// apps/homepage/src/app/builder/_components/hero-wall.tsx

import { RandomGradient } from '@auxx/ui/components/random-gradient'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { type TapeApp, TapeBand, TapeStripes } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { AppIcon } from './app-icon'
import { HeroActions } from './hero-actions'
import type { IconItem } from './icon-grid'

export interface WallFeature {
  title: string
  href: string
  app: TapeApp
  icon: string
  /** Fills the card above its title, such as a cropped screenshot. */
  picture: ReactNode
}

/** Pale versions of each ramp, so the icons on the wall stay the strongest color. */
const TINTS: Record<TapeApp, string[]> = {
  builder: ['#fdf0cd', '#cdeeea', '#d6e5fe', '#dcd9f8', '#f7f7fb'],
  pdf: ['#fdefcb', '#fddfc9', '#fdd5d2', '#f0d3dc', '#fbf6f5'],
  estimator: ['#fdf0cd', '#e6f1cd', '#cfeedb', '#cde6e3', '#f6faf7'],
}

const MASK = '[mask-image:radial-gradient(ellipse_95%_90%_at_center,black_72%,transparent_100%)]'
/** Where the 2 × 2 features sit in the 10 × 8 grid, by how many there are. */
const SPOTS: Record<2 | 3, [number, number][]> = {
  2: [
    [3, 3],
    [7, 5],
  ],
  3: [
    [3, 3],
    [7, 3],
    [5, 5],
  ],
}

function Feature({ feature, className }: { feature: WallFeature; className?: string }) {
  return (
    <Link
      href={feature.href}
      className={cn(
        'bg-card ring-foreground/10 relative flex h-full flex-col overflow-hidden rounded-2xl shadow-xl shadow-black/10 ring-1 transition-transform duration-300 hover:scale-[1.015]',
        className
      )}>
      <div className='relative min-h-0 flex-1 overflow-hidden'>{feature.picture}</div>
      <TapeBand apps={[feature.app]} className='h-1' />
      <div className='flex items-center gap-2 px-4 py-2.5'>
        <AppIcon id={feature.icon} className='size-6' />
        <span className='font-semibold'>{feature.title}</span>
      </div>
    </Link>
  )
}

function Tile({ item }: { item?: IconItem }) {
  return (
    <div className='border-foreground/10 -mt-px -ml-px flex h-full flex-col items-center justify-center gap-2 border border-dashed'>
      {item && (
        <>
          <AppIcon id={item.icon} className='size-9' />
          <span className='text-foreground/75 px-1 text-center text-xs font-medium'>
            {item.label}
          </span>
        </>
      )}
    </div>
  )
}

/**
 * Centered headline over a wall of the apps' own icons with two or three features set into it.
 * Give it 40 icons with two features, 36 with three; extra ones are dropped.
 */
export function WallHero({
  eyebrow,
  title,
  lead,
  icons,
  features,
  secondary,
  app = 'builder',
}: {
  eyebrow: string
  title: ReactNode
  lead: string
  icons: IconItem[]
  features: WallFeature[]
  secondary?: { label: string; href: string }
  app?: TapeApp
}) {
  const spots = SPOTS[features.length === 3 ? 3 : 2]
  const covered = (col: number, row: number) =>
    spots.some(([c, r]) => (col === c || col === c + 1) && (row === r || row === r + 1))
  const cells: { col: number; row: number; item?: IconItem }[] = []
  let next = 0
  for (let row = 1; row <= 8; row++) {
    for (let col = 1; col <= 10; col++) {
      if (covered(col, row)) continue
      const edge = row === 1 || row === 8 || col === 1 || col === 10
      cells.push({ col, row, item: edge ? undefined : icons[next++] })
    }
  }

  return (
    <section className='relative overflow-hidden border-b'>
      <div className='absolute inset-0 dark:opacity-15'>
        <RandomGradient colors={TINTS[app]} mode='mesh' animated blur={10} />
      </div>
      <div className='relative px-6 pt-32 pb-12 md:pt-36'>
        <div className='mx-auto max-w-3xl text-center'>
          <span className='text-muted-foreground inline-flex items-center gap-1 text-sm font-medium'>
            <TapeStripes app={app} />
            {eyebrow}
          </span>
          <h1 className='mt-4 text-balance text-4xl font-semibold md:text-5xl lg:text-6xl'>
            {title}
          </h1>
          <p className='text-muted-foreground mx-auto mt-4 max-w-xl text-balance text-lg'>{lead}</p>
          <HeroActions secondary={secondary} className='justify-center' />
        </div>

        <div
          className={cn(
            'mx-auto mt-4 hidden max-w-[70rem] grid-cols-10 grid-rows-[4rem_repeat(6,6.5rem)_4rem] md:grid',
            MASK
          )}>
          {cells.map(({ col, row, item }) => (
            <div key={`${col}-${row}`} style={{ gridColumn: col, gridRow: row }}>
              <Tile item={item} />
            </div>
          ))}
          {features.slice(0, spots.length).map((feature, i) => {
            const [col, row] = spots[i] ?? [1, 1]
            return (
              <div
                key={feature.title}
                style={{ gridColumn: `${col} / span 2`, gridRow: `${row} / span 2` }}>
                <Feature feature={feature} />
              </div>
            )
          })}
        </div>

        <div className='mt-10 md:hidden'>
          <div className='grid gap-4'>
            {features.map((feature) => (
              <Feature key={feature.title} feature={feature} className='h-52' />
            ))}
          </div>
          <div className='mt-6 grid auto-rows-[5.5rem] grid-cols-4'>
            {icons.slice(0, 16).map((item) => (
              <Tile key={item.label} item={item} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
