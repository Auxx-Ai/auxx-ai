// apps/homepage/src/app/builder/pdf/takeoff/_components/search.tsx

import { Section } from '../../../_components/section'
import { VideoClip } from '../../../_components/video-clip'
import { SEARCH_VIDEO } from '../_data'

/** How the app grades matches, with the film's own count. The colors are the app's. */
const MATCHES = [
  { count: 24, label: 'Exact', color: '#2f9e44', detail: 'The same lines, nothing extra' },
  { count: 4, label: 'Strong', color: '#1c7ed6', detail: 'A very close match' },
  { count: 0, label: 'To review', color: '#f08c00', detail: 'You decide, one at a time' },
]

/** Visual Search: the find as one big number over its grades, beside the clip. */
export default function Search() {
  return (
    <Section id='search' muted>
      <div className='grid items-center gap-10 lg:grid-cols-[1.6fr_1fr] lg:gap-14'>
        <VideoClip video={SEARCH_VIDEO} app='pdf' className='max-lg:order-2' />
        <div>
          <h2 className='text-balance text-4xl font-semibold md:text-5xl'>
            Box one light. Find all 28.
          </h2>
          <p className='text-muted-foreground mt-4 text-lg'>
            Visual Search looks for a symbol on the page, in the PDF or across the set. Check the
            matches, then save them as a count.
          </p>
          <dl className='mt-8 border-t'>
            {MATCHES.map((match) => (
              <div key={match.label} className='flex items-center gap-4 border-b py-3'>
                <dd className='w-9 text-2xl font-semibold tabular-nums'>{match.count}</dd>
                <span
                  aria-hidden
                  className='size-2.5 rounded-full'
                  style={{ backgroundColor: match.color }}
                />
                <dt className='flex flex-1 flex-wrap items-baseline justify-between gap-x-3'>
                  <span className='font-medium'>{match.label}</span>
                  <span className='text-muted-foreground text-sm'>{match.detail}</span>
                </dt>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Section>
  )
}
