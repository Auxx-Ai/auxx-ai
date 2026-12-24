// apps/homepage/src/app/builder/pdf/compare/_components/links.tsx

import { ClipCard } from '../../../_components/clip-card'
import { Section, SectionHead } from '../../../_components/section'
import { LINK_CLIPS, LINK_TARGETS } from '../_data'

const total = LINK_TARGETS.reduce((sum, target) => sum + target.count, 0)

/** The links of the filmed set: where they go, then following one and making them all. */
export default function Links() {
  return (
    <Section id='links'>
      <div className='grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16'>
        <SectionHead
          title='Every callout becomes a link.'
          lead='Callouts, sheet references and spec sections are linked when a set joins a project. For a single PDF, run Batch Link and check the list first.'
        />
        <div>
          <p className='font-medium'>
            {total} links in six sheets of the workshop, by the sheet they open
          </p>
          <ul className='mt-4 border-t'>
            {LINK_TARGETS.map((target) => (
              <li
                key={target.sheet}
                className='grid grid-cols-[4rem_1fr_auto] items-center gap-x-4 gap-y-2 border-b py-3 sm:grid-cols-[4rem_11rem_1fr_1.5rem]'>
                <span className='font-mono text-sm font-medium'>{target.sheet}</span>
                <span className='text-muted-foreground text-sm'>{target.title}</span>
                <span aria-hidden className='flex gap-1 max-sm:order-last max-sm:col-span-3'>
                  {Array.from({ length: target.count }, (_, i) => (
                    <span key={i} className='h-4 w-1.5 rounded-xs bg-[#2563eb]' />
                  ))}
                </span>
                <span className='text-right text-sm font-medium tabular-nums'>{target.count}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className='mt-14 grid gap-x-8 gap-y-14 md:grid-cols-2'>
        {LINK_CLIPS.map((clip) => (
          <ClipCard key={clip.title} app='pdf' clip={clip} />
        ))}
      </div>
    </Section>
  )
}
