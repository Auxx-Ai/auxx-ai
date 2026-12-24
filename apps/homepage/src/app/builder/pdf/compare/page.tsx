// apps/homepage/src/app/builder/pdf/compare/page.tsx

import IndustryFaq from '../../../industries/_components/industry-faq'
import BuilderCta from '../../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../../_components/builder-page'
import { FormatSection } from '../../_components/format-list'
import { TilesHero } from '../../_components/hero-tiles'
import { FeatureGrid } from '../../_components/icon-grid'
import { MorePages } from '../../_components/more-pages'
import { Section, SectionHead } from '../../_components/section'
import Alignment from './_components/alignment'
import Carried from './_components/carried'
import Issue from './_components/issue'
import IssueSlider from './_components/issue-slider'
import Links from './_components/links'
import Register from './_components/register'
import { ComparedTile, SheetTile } from './_components/sheet-tiles'
import { COMPARE_FAQS, OPTIONS, SET_FEATURES } from './_data'

export const metadata = builderMetadata(
  '/builder/pdf/compare',
  'Compare drawing revisions and link your set | Auxx PDF',
  'Compare two issues of a drawing, overlay them in two colors, carry markups and takeoff to the new sheet and link every callout in the set. Free, in your browser.'
)

export default function PdfComparePage() {
  return (
    <BuilderPage name='Compare and sets'>
      <TilesHero
        app='pdf'
        eyebrow='Auxx PDF for revisions'
        title='See what the bulletin changed.'
        lead='Put two issues of a sheet side by side, get the differences clouded and keep your takeoff on the current drawing.'
        secondary={{ label: 'Try the slider', href: '#slider' }}
        tiles={[
          <SheetTile key='permit' issue='permit' />,
          <SheetTile key='bulletin' issue='bulletin' />,
          <ComparedTile key='compared' />,
        ]}
      />
      <Section id='slider'>
        <SectionHead
          center
          title='Drag between the two issues.'
          lead='A-101 of a small workshop, permit set and Bulletin 1. The clouds mark what Auxx PDF found when it compared them.'
          className='mb-10'
        />
        <IssueSlider />
      </Section>
      <Issue />
      <Carried />
      <Alignment />
      <Links />
      <Register />
      <FormatSection
        id='options'
        title='Set it up the way you check drawings.'
        lead='The options in the Compare dialog and the Overlay menu.'
        rows={OPTIONS}
      />
      <Section muted>
        <SectionHead title='The rest of the set is in there too.' className='mb-12' />
        <FeatureGrid features={SET_FEATURES} />
      </Section>
      <IndustryFaq faqs={COMPARE_FAQS} />
      <MorePages hrefs={['/builder/pdf/takeoff', '/builder/pdf/markup', '/builder/estimator']} />
      <BuilderCta title='Compare your next bulletin.' apps={['pdf']} />
    </BuilderPage>
  )
}
