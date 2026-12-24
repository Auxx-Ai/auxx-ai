// apps/homepage/src/app/builder/_components/clip-card.tsx

import type { ReactNode } from 'react'
import type { TapeApp } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import type { BuilderVideo } from '../_data/videos'
import { VideoClip } from './video-clip'

export interface Clip {
  title: string
  description: ReactNode
  video: BuilderVideo
}

/** A clip over its title and text, for grids of two. */
export function ClipCard({ clip, app }: { clip: Clip; app?: TapeApp }) {
  return (
    <div>
      <VideoClip video={clip.video} app={app} />
      <h3 className='mt-6 text-xl font-semibold'>{clip.title}</h3>
      <p className='text-muted-foreground mt-2 max-w-md'>{clip.description}</p>
    </div>
  )
}

/** A wide clip beside its text. `children` go under the text. */
export function ClipRow({
  clip,
  app,
  flip,
  children,
}: {
  clip: Clip
  app?: TapeApp
  flip?: boolean
  children?: ReactNode
}) {
  return (
    <div
      className={cn(
        'grid items-center gap-8 md:gap-12',
        flip ? 'md:grid-cols-[1fr_1.7fr]' : 'md:grid-cols-[1.7fr_1fr]'
      )}>
      <VideoClip video={clip.video} app={app} className={cn(flip && 'md:order-2')} />
      <div>
        <h3 className='text-2xl font-semibold'>{clip.title}</h3>
        <p className='text-muted-foreground mt-3'>{clip.description}</p>
        {children}
      </div>
    </div>
  )
}
