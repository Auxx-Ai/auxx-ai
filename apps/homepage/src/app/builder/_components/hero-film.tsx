// apps/homepage/src/app/builder/_components/hero-film.tsx

import type { ReactNode } from 'react'
import { type TapeApp, TapeStripes } from '~/components/tape-mark'
import type { BuilderFilm } from '../_data/videos'
import { FilmPlayer } from './film-player'
import { HeroActions } from './hero-actions'
import { TapeSweep } from './tape-sweep'

/** Headline over a film with its track list, the tape bands running behind the player. */
export function FilmHero({
  eyebrow,
  title,
  lead,
  film,
  secondary,
  app = 'builder',
}: {
  eyebrow: string
  title: ReactNode
  lead: string
  film: BuilderFilm
  secondary?: { label: string; href: string }
  app?: TapeApp
}) {
  return (
    <section className='border-b'>
      <div className='bg-muted relative overflow-hidden pt-32 pb-16 md:pb-24'>
        <TapeSweep app={app} className='max-md:hidden' />
        <div className='relative mx-auto max-w-6xl px-6'>
          <div className='max-w-2xl'>
            <span className='text-muted-foreground inline-flex items-center gap-1 text-sm font-medium'>
              <TapeStripes app={app} />
              {eyebrow}
            </span>
            <h1 className='mt-4 text-balance text-4xl font-semibold md:text-5xl lg:text-6xl'>
              {title}
            </h1>
            <p className='text-muted-foreground mt-4 max-w-md text-balance text-lg'>{lead}</p>
            <HeroActions secondary={secondary} />
          </div>
          <div className='mt-12'>
            <FilmPlayer
              app={app}
              loop={film.loop}
              film={film.film}
              length={film.length}
              sides={film.sides}
              note='Real screen recordings, sped up and cut for length.'
            />
          </div>
        </div>
      </div>
    </section>
  )
}
