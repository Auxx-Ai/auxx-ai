// apps/homepage/src/app/builder/structure/_components/connections.tsx

import { TapeBand } from '~/components/tape-mark'
import { ClipCard } from '../../_components/clip-card'
import { VideoClip } from '../../_components/video-clip'
import { CONNECTION_GROUPS, DETAILS, PLACED, STEEL_AUTO } from '../_data'

/** Side B: the whole frame by rule with its counts, one joint by hand, then every type. */
export default function Connections() {
  const total = PLACED.reduce((sum, row) => sum + row.count, 0)
  return (
    <section id='connections' className='bg-muted/50 scroll-mt-24 border-b'>
      <div className='mx-auto max-w-6xl px-6 py-16 md:py-24'>
        <div className='grid items-center gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-14'>
          <div>
            <h2 className='text-balance text-4xl font-semibold md:text-5xl'>
              {total} connections, one rule set.
            </h2>
            <p className='text-muted-foreground mt-4 text-lg'>
              Builder reads each joint and places the connection your rules call for. This is what
              went on the frame in the film.
            </p>
            <dl className='mt-8 border-t'>
              {PLACED.map((row) => (
                <div key={row.name} className='flex items-baseline gap-4 border-b py-3'>
                  <dd className='w-12 text-2xl font-semibold tabular-nums'>{row.count}</dd>
                  <dt className='flex flex-1 flex-wrap items-baseline justify-between gap-x-3'>
                    <span className='font-medium'>{row.name}</span>
                    <span className='text-muted-foreground text-sm'>{row.detail}</span>
                  </dt>
                </div>
              ))}
            </dl>
          </div>
          <VideoClip video={STEEL_AUTO} />
        </div>

        <div className='mt-16 grid gap-x-8 gap-y-14 md:mt-20 md:grid-cols-2'>
          {DETAILS.map((clip) => (
            <ClipCard key={clip.title} clip={clip} />
          ))}
        </div>

        <div className='bg-background ring-foreground/10 mt-16 overflow-hidden rounded-2xl ring-1 md:mt-20'>
          <TapeBand className='h-1.5' />
          <div className='p-6 md:p-8'>
            <h3 className='text-xl font-semibold'>Types ready to place</h3>
            <div className='mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-5'>
              {CONNECTION_GROUPS.map((group) => (
                <div key={group.title}>
                  <div className='text-sm font-medium'>{group.title}</div>
                  <ul className='text-muted-foreground mt-2 space-y-1.5 text-sm'>
                    {group.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
