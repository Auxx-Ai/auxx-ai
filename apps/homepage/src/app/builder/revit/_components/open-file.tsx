// apps/homepage/src/app/builder/revit/_components/open-file.tsx

import { ClipRow } from '../../_components/clip-card'
import { IconPanel } from '../../_components/icon-grid'
import { Section, SectionHead } from '../../_components/section'
import { ARRIVES, NOT_READ, OPEN_CLIP } from '../_data'

/** Opening a .rvt: the clip, what arrives as Builder elements, and what is not read. */
export default function OpenFile() {
  return (
    <Section id='open'>
      <SectionHead
        title='Open the file they sent you.'
        lead='Projects from Revit 2017 to 2026 come in as a design you can edit, measure and price. Walls are walls, and beams keep their sections.'
        className='mb-12'
      />
      <ClipRow clip={OPEN_CLIP} />
      <IconPanel groups={ARRIVES} className='mt-16 md:mt-20' />
      <div className='mt-8 grid gap-x-10 gap-y-3 md:grid-cols-[11rem_1fr]'>
        <h3 className='font-semibold'>Not read yet</h3>
        <div>
          <p className='text-muted-foreground text-sm'>{NOT_READ.join(' · ')}</p>
          <p className='text-muted-foreground mt-3 max-w-2xl text-sm'>
            Shapes Builder has no element for can come in as fixed 3D geometry. After the import, a
            report lists what was made and what was skipped.
          </p>
        </div>
      </div>
    </Section>
  )
}
