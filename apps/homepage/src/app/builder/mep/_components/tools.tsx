// apps/homepage/src/app/builder/mep/_components/tools.tsx

import { FeatureGrid, IconPanel } from '../../_components/icon-grid'
import { Section, SectionHead } from '../../_components/section'
import { AFTER_FEATURES, MEP_TOOLS } from '../_data'

/** The Systems tab opened flat, then what to do with a run once it is in. */
export default function Tools() {
  return (
    <Section id='tools' muted>
      <SectionHead
        title='The Systems tab.'
        lead='Three trades on one ribbon, and every run draws the same way.'
        className='mb-12'
      />
      <IconPanel groups={MEP_TOOLS} />
      <h3 className='mt-20 mb-10 text-2xl font-semibold'>And once the run is in</h3>
      <FeatureGrid features={AFTER_FEATURES} />
    </Section>
  )
}
