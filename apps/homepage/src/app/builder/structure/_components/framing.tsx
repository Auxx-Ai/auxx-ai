// apps/homepage/src/app/builder/structure/_components/framing.tsx

import { ClipCard, ClipRow } from '../../_components/clip-card'
import { Section, SectionHead } from '../../_components/section'
import { FRAMING } from '../_data'

/** Side A: the first clip wide beside its text, the other two under it. */
export default function Framing() {
  const [first, ...rest] = FRAMING
  if (!first) return null
  return (
    <Section id='framing'>
      <SectionHead title='The frame goes up a bay at a time.' className='mb-12' />
      <ClipRow clip={first} />
      <div className='mt-14 grid gap-x-8 gap-y-14 md:grid-cols-2'>
        {rest.map((clip) => (
          <ClipCard key={clip.title} clip={clip} />
        ))}
      </div>
    </Section>
  )
}
