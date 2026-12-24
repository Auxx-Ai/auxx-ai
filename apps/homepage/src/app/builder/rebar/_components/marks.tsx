// apps/homepage/src/app/builder/rebar/_components/marks.tsx

import { ClipCard, ClipRow } from '../../_components/clip-card'
import { Section, SectionHead } from '../../_components/section'
import { LABEL_CLIP, MARK_CLIPS } from '../_data'

/** Labels, bar marks and the cage schedule. */
export default function Marks() {
  return (
    <Section id='marks' muted>
      <SectionHead title='The labels come from the bars.' className='mb-12' />
      <ClipRow clip={LABEL_CLIP} />
      <div className='mt-14 grid gap-x-8 gap-y-14 md:grid-cols-2'>
        {MARK_CLIPS.map((clip) => (
          <ClipCard key={clip.title} clip={clip} />
        ))}
      </div>
    </Section>
  )
}
