// apps/homepage/src/app/builder/pdf/takeoff/_components/solid.tsx

import { SectionHead } from '../../../_components/section'
import { TapeSweep } from '../../../_components/tape-sweep'
import { VideoClip } from '../../../_components/video-clip'
import { SOLID_VIDEO } from '../_data'

/** The takeoff in 3D, wide, over the tape bands. */
export default function Solid() {
  return (
    <section id='3d' className='bg-muted relative scroll-mt-24 overflow-hidden border-b'>
      <TapeSweep app='pdf' className='max-md:hidden' />
      <div className='relative mx-auto max-w-6xl px-6 py-16 md:py-24'>
        <SectionHead
          title='See what you measured.'
          lead='Open the 3D view beside the sheet. Areas stand up as slabs, lines as walls and sized counts as columns, so a wrong height is easy to spot.'
          className='mb-12'
        />
        <VideoClip video={SOLID_VIDEO} app='pdf' className='shadow-2xl shadow-black/20' />
      </div>
    </section>
  )
}
