// apps/homepage/src/app/builder/_components/film-player.tsx
'use client'

import { Play } from 'lucide-react'
import { useRef, useState } from 'react'
import { type TapeApp, TapeBand, TapeStripes } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import type { BuilderVideo, TapeSide } from '../_data/videos'
import { LoopVideo } from './video-clip'

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

/** A silent loop that becomes the full film on click, over a track list that jumps into it. */
export function FilmPlayer({
  loop,
  film,
  length,
  sides,
  note,
  app = 'builder',
}: {
  loop: BuilderVideo
  film: BuilderVideo
  /** The film's length in seconds. */
  length: number
  sides: TapeSide[]
  /** One line under the track list. */
  note?: string
  app?: TapeApp
}) {
  const filmRef = useRef<HTMLVideoElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const [start, setStart] = useState<number | null>(null)
  const [time, setTime] = useState(0)

  const playing = start !== null
  const starts = sides.flatMap((side) => side.tracks.map((track) => track.at))
  const current = playing ? starts.filter((at) => at <= time + 0.05).at(-1) : undefined

  const playFrom = (at: number) => {
    setTime(at)
    if (filmRef.current) {
      filmRef.current.currentTime = at
      filmRef.current.play().catch(() => {})
    } else {
      setStart(at)
    }
    frameRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl shadow-2xl shadow-black/20 ring-1'>
      <div ref={frameRef} className='relative aspect-video scroll-my-24 bg-black'>
        {playing ? (
          <video
            ref={filmRef}
            src={film.src}
            aria-label={film.alt}
            controls
            autoPlay
            muted
            playsInline
            onLoadedMetadata={(event) => {
              event.currentTarget.currentTime = start
            }}
            onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            className='size-full'
          />
        ) : (
          <>
            <LoopVideo video={loop} className='size-full object-cover' />
            <button
              type='button'
              onClick={() => playFrom(0)}
              className='group absolute right-3 bottom-3 flex cursor-pointer items-center gap-3 rounded-full bg-[#161514] py-2 pr-4 pl-2 text-sm font-medium text-white shadow-lg transition-transform hover:scale-[1.03] focus-visible:ring-2 focus-visible:ring-[#3b82f6] focus-visible:ring-offset-2 focus-visible:outline-none sm:right-5 sm:bottom-5'>
              <span className='flex size-8 items-center justify-center rounded-full bg-white text-[#161514]'>
                <Play className='ml-0.5 size-4 fill-current' />
              </span>
              Watch the film
              <span className='font-mono text-xs text-white/60'>{clock(length)}</span>
            </button>
          </>
        )}
      </div>
      <TapeBand apps={[app]} className='h-2.5' />
      <div className='grid md:grid-cols-2 md:divide-x'>
        {sides.map((side, sideIndex) => (
          <div key={side.side} className={cn('p-4 sm:p-6', sideIndex > 0 && 'max-md:border-t')}>
            <div className='flex items-center gap-2 px-2 text-sm font-semibold'>
              Side {side.side}
              <TapeStripes app={app} className='h-3' />
              <span className='text-muted-foreground font-normal'>{side.title}</span>
            </div>
            <ol className='mt-2'>
              {side.tracks.map((track, index) => (
                <li key={track.title}>
                  <button
                    type='button'
                    onClick={() => playFrom(track.at)}
                    aria-current={current === track.at || undefined}
                    className='hover:bg-muted aria-[current]:bg-muted focus-visible:ring-ring flex w-full items-baseline gap-3 rounded-md px-2 py-2 text-left text-sm transition-colors cursor-pointer focus-visible:ring-1 focus-visible:outline-none'>
                    <span className='text-muted-foreground font-mono text-xs'>
                      {side.side}
                      {index + 1}
                    </span>
                    <span className='flex-1'>{track.title}</span>
                    <span className='text-muted-foreground font-mono text-xs tabular-nums'>
                      {clock(track.at)}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      {note && <p className='text-muted-foreground border-t px-6 py-3 text-xs sm:px-8'>{note}</p>}
    </div>
  )
}
