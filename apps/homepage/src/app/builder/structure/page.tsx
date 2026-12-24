// apps/homepage/src/app/builder/structure/page.tsx

import IndustryFaq from '../../industries/_components/industry-faq'
import BuilderCta from '../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../_components/builder-page'
import { FormatSection } from '../_components/format-list'
import { FilmHero } from '../_components/hero-film'
import { IconPanel } from '../_components/icon-grid'
import { MorePages } from '../_components/more-pages'
import { Section, SectionHead } from '../_components/section'
import Connections from './_components/connections'
import Framing from './_components/framing'
import { HANDOFFS, STEEL_FILM, STEEL_TOOLS, STRUCTURE_FAQS } from './_data'

export const metadata = builderMetadata(
  '/builder/structure',
  'Steel framing and connections in your browser | Auxx Builder',
  'Model steel frames in 3D, place shear tabs, clip angles, base plates and gussets by rule, and export DSTV/NC1, IFC and DXF. Free, with nothing to install.'
)

export default function BuilderStructurePage() {
  return (
    <BuilderPage name='Structure'>
      <FilmHero
        eyebrow='Auxx Builder for steel'
        title={
          <>
            Frame it. Bolt it. <span className='text-foreground/50'>Send it to the shop.</span>
          </>
        }
        lead='Model the steel, place the connections by rule and export the files your fabricator cuts from. All in your browser.'
        film={STEEL_FILM}
        secondary={{ label: 'See the connections', href: '#connections' }}
      />
      <Framing />
      <Connections />
      <Section id='tools'>
        <SectionHead
          title='The tools on the ribbon.'
          lead='Members, cuts, plates and the analytical model each have their own.'
          className='mb-12'
        />
        <IconPanel groups={STEEL_TOOLS} />
      </Section>
      <FormatSection
        id='export'
        muted
        title='Hand it over in their format.'
        lead='The shop, the engineer and the estimator each get a file they can use.'
        rows={HANDOFFS}
      />
      <IndustryFaq faqs={STRUCTURE_FAQS} />
      <MorePages hrefs={['/builder/rebar', '/builder/drawings', '/builder/revit']} />
      <BuilderCta title='Put up your first frame.' apps={['builder']} />
    </BuilderPage>
  )
}
