// apps/homepage/src/app/builder/mep/_components/drains.tsx

import { ClipRow } from '../../_components/clip-card'
import { Section, SectionHead } from '../../_components/section'
import { DRAIN } from '../_data'
import SlopePanel from './slope-panel'

/** The sloped drain on film, then its fall worked out for any run. */
export default function Drains() {
  return (
    <Section id='drains'>
      <SectionHead
        title='The slope is in the pipe.'
        lead='A drain in Builder is a real sloped pipe, so its inverts are always there to read.'
        className='mb-12'
      />
      <ClipRow clip={DRAIN} />
      <SlopePanel />
    </Section>
  )
}
