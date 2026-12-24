// apps/homepage/src/app/builder/pdf/takeoff/_components/measure.tsx

import { ClipCard, ClipRow } from '../../../_components/clip-card'
import { Section, SectionHead } from '../../../_components/section'
import { COUNT_CLIP, INSPECT_CLIP, WALLS_CLIP } from '../_data'

/** The wall runs wide, then where a condition comes from and a sized count. */
export default function Measure() {
  return (
    <Section id='measure' muted>
      <SectionHead
        title='Lengths, areas, perimeters and counts.'
        lead='Four ways to measure, all snapping to the lines on the sheet.'
        className='mb-12'
      />
      <ClipRow clip={WALLS_CLIP} app='pdf' flip />
      <div className='mt-14 grid gap-x-8 gap-y-14 md:grid-cols-2'>
        <ClipCard clip={INSPECT_CLIP} app='pdf' />
        <ClipCard clip={COUNT_CLIP} app='pdf' />
      </div>
    </Section>
  )
}
