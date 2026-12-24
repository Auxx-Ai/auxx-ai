// apps/homepage/src/app/builder/pdf/compare/_components/issue.tsx

import { ClipCard, ClipRow } from '../../../_components/clip-card'
import { Section, SectionHead } from '../../../_components/section'
import { ISSUE_CLIP, REVIEW } from '../_data'

/** A bulletin taken into a project, then the two ways to look at what it changed. */
export default function Issue() {
  return (
    <Section id='issue' muted>
      <SectionHead title='A bulletin lands. Add it to the project.' className='mb-12' />
      <ClipRow app='pdf' clip={ISSUE_CLIP}>
        <p className='text-muted-foreground mt-4 text-sm'>
          In a full set, a sheet with no change outside its title block is filed as reissued. You
          only look at the ones that changed.
        </p>
      </ClipRow>
      <div className='mt-16 grid gap-x-8 gap-y-14 md:grid-cols-2'>
        {REVIEW.map((clip) => (
          <ClipCard key={clip.title} app='pdf' clip={clip} />
        ))}
      </div>
    </Section>
  )
}
