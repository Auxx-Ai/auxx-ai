// apps/homepage/src/app/builder/rebar/_components/fields.tsx

import { ClipRow } from '../../_components/clip-card'
import { Section, SectionHead } from '../../_components/section'
import { FIELD_CLIP } from '../_data'
import { LayoutRules } from './layout-rules'

const MORE = [
  'Slab mats are cut at openings and follow slopes and drop panels.',
  'Path reinforcement runs bars along an edge or a line you draw.',
  'Opening trim adds jamb, head, sill and diagonal bars.',
]

/** Mats between the cages, then the layout rules of a set placed by hand. */
export default function Fields() {
  return (
    <Section id='mats'>
      <SectionHead title='Then the mats between them.' className='mb-12' />
      <ClipRow clip={FIELD_CLIP} flip>
        <ul className='mt-6 border-t text-sm'>
          {MORE.map((line) => (
            <li key={line} className='border-b py-3'>
              {line}
            </li>
          ))}
        </ul>
      </ClipRow>
      <LayoutRules />
    </Section>
  )
}
