// apps/homepage/src/app/builder/pdf/_components/pages.tsx

import { AppIcon } from '../../_components/app-icon'
import { ClipRow } from '../../_components/clip-card'
import { Section, SectionHead } from '../../_components/section'
import { FOOTER_CLIP, PAGE_TOOLS, PAGES_CLIP } from '../_data'

/** Page work: two clips on alternating sides around a strip of the other page tools. */
export default function Pages() {
  return (
    <Section id='pages' muted>
      <SectionHead
        title='Put the set in order.'
        lead='Fix the sheet order, turn the sideways ones and number them before the set goes out.'
        className='mb-12'
      />
      <ClipRow clip={PAGES_CLIP} app='pdf' />
      <ul className='bg-background ring-foreground/10 my-14 grid overflow-hidden rounded-2xl ring-1 max-lg:divide-y sm:max-lg:grid-cols-2 lg:grid-cols-4 lg:divide-x'>
        {PAGE_TOOLS.map((tool) => (
          <li key={tool.title} className='flex gap-4 p-5'>
            <AppIcon id={tool.icon} className='size-9' />
            <div>
              <h3 className='text-sm font-semibold'>{tool.title}</h3>
              <p className='text-muted-foreground mt-1 text-sm'>{tool.description}</p>
            </div>
          </li>
        ))}
      </ul>
      <ClipRow clip={FOOTER_CLIP} app='pdf' flip />
    </Section>
  )
}
