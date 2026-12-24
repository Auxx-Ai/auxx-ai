// apps/homepage/src/app/builder/pdf/compare/_components/alignment.tsx

import { SectionHead } from '../../../_components/section'
import { VideoClip } from '../../../_components/video-clip'
import { ALIGN_CLIP } from '../_data'

const RUNS = [
  { label: 'Corners together', count: 149, color: '#dc2626' },
  { label: 'Three points picked', count: 25, color: '#16a34a' },
]

/** Why alignment matters: the same pair of plots compared before and after three points. */
export default function Alignment() {
  return (
    <section id='align' className='bg-muted/50 scroll-mt-24 border-b'>
      <div className='mx-auto grid max-w-6xl items-center gap-10 px-6 py-16 md:py-24 lg:grid-cols-[1.35fr_1fr] lg:gap-14'>
        <VideoClip video={ALIGN_CLIP} app='pdf' className='max-lg:order-2' />
        <div>
          <SectionHead
            title='The plot shifted. The building did not.'
            lead='Our Bulletin 1 was plotted 3/8 in to the right, and that alone makes unchanged lines look new.'
          />
          <dl className='mt-8 space-y-5'>
            {RUNS.map((run) => (
              <div key={run.label}>
                <div className='flex items-baseline justify-between'>
                  <dt className='font-medium'>{run.label}</dt>
                  <dd className='text-sm tabular-nums'>
                    <span className='text-2xl font-semibold'>{run.count}</span>{' '}
                    <span className='text-muted-foreground'>changes</span>
                  </dd>
                </div>
                <div className='bg-foreground/10 mt-2 h-2.5 overflow-hidden rounded-full'>
                  <div
                    className='h-full rounded-full'
                    style={{ width: `${(run.count / 149) * 100}%`, backgroundColor: run.color }}
                  />
                </div>
              </div>
            ))}
          </dl>
          <p className='text-muted-foreground mt-6 text-sm'>
            Two loose PDFs start with their lower left corners together, and Align pages fixes the
            rest: shift, turn and scale. In a project, new revisions are lined up for you from their
            gridlines or title block.
          </p>
        </div>
      </div>
    </section>
  )
}
