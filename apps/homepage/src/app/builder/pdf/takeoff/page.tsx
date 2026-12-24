// apps/homepage/src/app/builder/pdf/takeoff/page.tsx

import IndustryFaq from '../../../industries/_components/industry-faq'
import BuilderCta from '../../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../../_components/builder-page'
import { FormatSection } from '../../_components/format-list'
import { FilmHero } from '../../_components/hero-film'
import { IconPanel } from '../../_components/icon-grid'
import { MorePages } from '../../_components/more-pages'
import { Section, SectionHead } from '../../_components/section'
import Conditions from './_components/conditions'
import Measure from './_components/measure'
import Scales from './_components/scales'
import Search from './_components/search'
import Slab from './_components/slab'
import Solid from './_components/solid'
import Workbook from './_components/workbook'
import { TAKEOFF_FAQS, TAKEOFF_FILM, TAKEOFF_FORMATS, TAKEOFF_TOOLS } from './_data'

export const metadata = builderMetadata(
  '/builder/pdf/takeoff',
  'PDF takeoff for concrete and more, in your browser | Auxx Builder',
  'Calibrate a sheet, measure walls, slabs and counts, slope a slab, see the takeoff in 3D and turn it into work items for the estimate. Free, with nothing to install.'
)

export default function BuilderPdfTakeoffPage() {
  return (
    <BuilderPage name='PDF takeoff'>
      <FilmHero
        app='pdf'
        eyebrow='Auxx PDF for takeoff'
        title={
          <>
            Click the wall. <span className='text-foreground/50'>Get the yards.</span>
          </>
        }
        lead='Measure walls, slabs and counts on the PDF, check them in 3D and hand the quantities to your estimate.'
        film={TAKEOFF_FILM}
        secondary={{ label: 'See how it measures', href: '#measure' }}
      />
      <Scales />
      <Measure />
      <Slab />
      <Search />
      <Conditions />
      <Solid />
      <Workbook />
      <Section id='tools' muted>
        <SectionHead
          title='The takeoff ribbon.'
          lead='The tools you reach for, and what they are called in the app.'
          className='mb-12'
        />
        <IconPanel app='pdf' groups={TAKEOFF_TOOLS} />
      </Section>
      <FormatSection
        id='formats'
        title='Bring a takeoff in. Send one out.'
        lead='Start from an old bid or a clean sheet, and leave with a file others can open.'
        rows={TAKEOFF_FORMATS}
      />
      <IndustryFaq faqs={TAKEOFF_FAQS} />
      <MorePages hrefs={['/builder/estimator', '/builder/pdf/compare', '/builder/pdf/markup']} />
      <BuilderCta title='Take off your first sheet.' apps={['pdf']} />
    </BuilderPage>
  )
}
