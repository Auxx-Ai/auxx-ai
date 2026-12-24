// apps/homepage/src/app/builder/_components/video-clip.tsx
'use client'

import { useReducedMotion } from 'motion/react'
import { AutoplayVideo } from '~/components/autoplay-video'
import { type TapeApp, TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import type { BuilderVideo } from '../_data/videos'

/** The video itself: a loop that plays in view, or controls for people who prefer less motion. */
export function LoopVideo({ video, className }: { video: BuilderVideo; className?: string }) {
  const reduced = useReducedMotion()
  return (
    <AutoplayVideo
      key={reduced ? 'still' : 'loop'}
      src={video.src}
      poster={video.poster}
      aria-label={video.alt}
      muted
      loop
      playOnView={!reduced}
      controls={!!reduced}
      className={className}
    />
  )
}

/** A looping clip in the site's frame, with the app's tape bands along its bottom edge. */
export function VideoClip({
  video,
  app = 'builder',
  className,
}: {
  video: BuilderVideo
  app?: TapeApp
  className?: string
}) {
  return (
    <figure
      className={cn(
        'bg-background ring-foreground/10 overflow-hidden rounded-xl shadow-lg shadow-black/10 ring-1',
        className
      )}>
      <LoopVideo video={video} className='block aspect-video w-full object-cover' />
      <TapeBand apps={[app]} className='h-1.5' />
    </figure>
  )
}
