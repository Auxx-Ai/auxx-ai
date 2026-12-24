// apps/homepage/src/app/builder/pdf/takeoff/_components/slab.tsx

import { Section, SectionHead } from '../../../_components/section'
import { VideoClip } from '../../../_components/video-clip'
import { NESTED_VIDEO, SLOPE_VIDEO } from '../_data'
import { NestedArea } from './nested-area'
import { Wedge } from './wedge'

/** One slab: its openings as arithmetic, then its taper as a section. */
export default function Slab() {
  return (
    <Section id='slabs'>
      <SectionHead
        title='A hole, and a pad in the hole.'
        lead='Draw one loop inside another and the net area follows. The app subtracts the opening, adds the pad back and takes out the shaft.'
        className='mb-12'
      />
      <NestedArea />
      <div className='mt-8 grid items-center gap-8 md:grid-cols-[1.2fr_1fr] md:gap-12'>
        <VideoClip video={NESTED_VIDEO} app='pdf' />
        <p className='text-muted-foreground text-lg'>
          Here is the same slab in the app. All four loops belong to one area, so it stays one row
          in your takeoff.
        </p>
      </div>

      <div className='mt-20 grid items-center gap-10 border-t pt-16 md:mt-24 md:pt-20 lg:grid-cols-[1fr_1.25fr] lg:gap-14'>
        <div>
          <h3 className='text-balance text-3xl font-semibold'>
            Thicker at one end? Draw the slope.
          </h3>
          <p className='text-muted-foreground mt-3 mb-8'>
            Place a slope arrow across the slab and type a thickness at each end. Same footprint,
            half again the concrete.
          </p>
          <Wedge />
        </div>
        <div>
          <VideoClip video={SLOPE_VIDEO} app='pdf' />
          <p className='text-muted-foreground mt-5 text-sm'>
            Openings follow the taper too. Cut the same shaft and opening out of this slab, put the
            pad back, and each one counts the thickness where it sits: 762.55 cu ft remain.
          </p>
        </div>
      </div>
    </Section>
  )
}
