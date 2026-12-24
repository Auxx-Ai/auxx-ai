// apps/homepage/src/app/builder/mep/_components/air.tsx

import { ClipCard, ClipRow } from '../../_components/clip-card'
import { Section, SectionHead } from '../../_components/section'
import { AIR_CLIPS, TAPS } from '../_data'

/** Ducts, air terminals and equipment. */
export default function Air() {
  return (
    <Section id='air'>
      <SectionHead title='Then hang the ductwork.' className='mb-12' />
      <ClipRow clip={TAPS}>
        <dl className='mt-6 border-t text-sm'>
          {[
            ['Round', '3″ to 72″'],
            ['Rectangular', 'Any width and height'],
            ['Systems', 'Supply, return, exhaust, outdoor'],
          ].map(([name, value]) => (
            <div key={name} className='flex justify-between gap-4 border-b py-2.5'>
              <dt className='text-muted-foreground'>{name}</dt>
              <dd className='text-right font-medium'>{value}</dd>
            </div>
          ))}
        </dl>
      </ClipRow>
      <div className='mt-16 grid gap-x-8 gap-y-14 md:grid-cols-2'>
        {AIR_CLIPS.map((clip) => (
          <ClipCard key={clip.title} clip={clip} />
        ))}
      </div>
    </Section>
  )
}
