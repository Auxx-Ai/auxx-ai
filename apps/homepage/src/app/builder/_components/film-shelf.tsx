// apps/homepage/src/app/builder/_components/film-shelf.tsx
'use client'

import { useState } from 'react'
import { type TapeApp, TapeBand, TapeMark } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { BUILDER_NAV } from '../_data/nav'
import type { BuilderFilm } from '../_data/videos'
import { FilmPlayer } from './film-player'

const appOf = (href: string): TapeApp =>
  BUILDER_NAV.find((group) => group.links.some((link) => link.href === href))?.app ?? 'builder'

/** The films as cassettes: picking one puts it in the player above the shelf. */
export function FilmShelf({ films }: { films: BuilderFilm[] }) {
  const [id, setId] = useState(films[0]?.id)
  const film = films.find((candidate) => candidate.id === id)
  if (!film) return null
  return (
    <div>
      <FilmPlayer
        key={film.id}
        app={appOf(film.href)}
        loop={film.loop}
        film={film.film}
        length={film.length}
        sides={film.sides}
        note={`${film.description} Real screen recording, sped up and cut for length.`}
      />
      <ul aria-label='Films' className='mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
        {films.map((tape) => {
          const app = appOf(tape.href)
          return (
            <li key={tape.id}>
              <button
                type='button'
                aria-pressed={tape.id === id}
                onClick={() => setId(tape.id)}
                className={cn(
                  'focus-visible:ring-ring block w-full cursor-pointer rounded-md bg-[#161514] p-2 text-left shadow-md ring-1 ring-white/10 transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:outline-none',
                  tape.id === id && 'outline-foreground outline-2 outline-offset-3'
                )}>
                <span className='block overflow-hidden rounded-[3px] bg-[#f6f4ee] text-[#161514]'>
                  <span className='flex items-center gap-3 px-3 py-2.5'>
                    <TapeMark app={app} className='size-6' />
                    <span className='flex-1 truncate font-medium'>{tape.title}</span>
                    <span className='font-mono text-xs tabular-nums opacity-60'>
                      {Math.floor(tape.length / 60)}:
                      {String(Math.floor(tape.length % 60)).padStart(2, '0')}
                    </span>
                  </span>
                  <TapeBand apps={[app]} className='h-2.5' />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
