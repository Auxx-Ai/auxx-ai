// apps/homepage/src/app/builder/mep/_components/connect.tsx

import { ClipCard, ClipRow } from '../../_components/clip-card'
import { Section, SectionHead } from '../../_components/section'
import { CONNECT_INTO, FIXTURE_CLIPS } from '../_data'

const STEPS = ['Select the fixture', 'Type CN and pick its drain', 'Click the pipe it should join']

/** Connect Into: a fixture to a main, then the fixtures themselves and their water. */
export default function Connect() {
  return (
    <Section id='connect' muted>
      <SectionHead
        title='From fixture to main in three clicks.'
        lead='Routes that cannot work are refused with the reason, such as a main that sits too high for the drain to fall to it.'
        className='mb-12'
      />
      <ClipRow clip={CONNECT_INTO} flip>
        <ol className='mt-6 border-t'>
          {STEPS.map((step, index) => (
            <li key={step} className='flex gap-3 border-b py-2.5 text-sm'>
              <span className='text-muted-foreground font-mono text-xs leading-5'>{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </ClipRow>
      <div className='mt-16 grid gap-x-8 gap-y-14 md:grid-cols-2'>
        {FIXTURE_CLIPS.map((clip) => (
          <ClipCard key={clip.title} clip={clip} />
        ))}
      </div>
    </Section>
  )
}
