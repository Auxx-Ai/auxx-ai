// apps/homepage/src/app/builder/revit/_components/older-years.tsx

import { Section, SectionHead } from '../../_components/section'
import { VideoClip } from '../../_components/video-clip'
import { DOWNGRADE_CLIP } from '../_data'
import YearTrack from './year-track'

/** Save for older Revit: the clip, then what each year back leaves out. */
export default function OlderYears() {
  return (
    <Section id='older' muted>
      <div className='grid items-center gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-14'>
        <div>
          <SectionHead
            title='They are on 2021. Your file is 2024.'
            lead='Revit cannot save a project for an earlier year. Builder writes a separate copy for the year they have and lists what changed on the way.'
          />
          <p className='text-muted-foreground mt-4'>
            It takes projects, families and templates from Revit 2018 to 2026, and goes back as far
            as 2017.
          </p>
        </div>
        <VideoClip video={DOWNGRADE_CLIP} />
      </div>
      <YearTrack />
    </Section>
  )
}
