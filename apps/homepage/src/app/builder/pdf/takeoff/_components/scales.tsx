// apps/homepage/src/app/builder/pdf/takeoff/_components/scales.tsx

import { AppIcon } from '../../../_components/app-icon'
import { ClipCard } from '../../../_components/clip-card'
import { Section, SectionHead } from '../../../_components/section'
import { REGION_CLIP, SCALE_CLIP } from '../_data'

/** Two ways to set a scale as clips, and the one for a whole set as a row under them. */
export default function Scales() {
  return (
    <Section id='scale'>
      <SectionHead title='Get the scale right first.' className='mb-12' />
      <div className='grid gap-x-8 gap-y-14 md:grid-cols-2'>
        <ClipCard clip={SCALE_CLIP} app='pdf' />
        <ClipCard clip={REGION_CLIP} app='pdf' />
      </div>
      <div className='mt-14 flex gap-5 border-t pt-8 max-sm:flex-col sm:items-center'>
        <AppIcon id='detect-scales' className='size-12' />
        <p className='text-muted-foreground max-w-3xl'>
          <span className='text-foreground font-medium'>Sixty sheets? Detect scales.</span> It reads
          the scale notes on every page and lists what it found. Pick between two on a page of
          details, then apply them all in one step.
        </p>
      </div>
    </Section>
  )
}
