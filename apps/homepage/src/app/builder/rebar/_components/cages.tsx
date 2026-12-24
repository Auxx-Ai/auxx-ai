// apps/homepage/src/app/builder/rebar/_components/cages.tsx

import { ClipCard, ClipRow } from '../../_components/clip-card'
import { Section, SectionHead } from '../../_components/section'
import { CAGE_CLIPS, CORNER_CLIP } from '../_data'

/** The corner cage wide, then the two cages of the door. */
export default function Cages() {
  return (
    <Section id='cages'>
      <SectionHead
        title='A cage goes in with a click.'
        lead='Auto-cage reads the concrete under the pointer and shows the bars before you commit.'
        className='mb-12'
      />
      <ClipRow clip={CORNER_CLIP} />
      <div className='mt-14 grid gap-x-8 gap-y-14 md:grid-cols-2'>
        {CAGE_CLIPS.map((clip) => (
          <ClipCard key={clip.title} clip={clip} />
        ))}
      </div>
    </Section>
  )
}
