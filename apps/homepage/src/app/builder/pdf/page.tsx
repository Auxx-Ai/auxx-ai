// apps/homepage/src/app/builder/pdf/page.tsx

import IndustryFaq from '../../industries/_components/industry-faq'
import BuilderCta from '../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../_components/builder-page'
import { WallHero } from '../_components/hero-wall'
import { FeatureGrid, IconPanel } from '../_components/icon-grid'
import { MorePages } from '../_components/more-pages'
import { OpenSource } from '../_components/open-source'
import { Section, SectionHead } from '../_components/section'
import Bluebeam from './_components/bluebeam'
import Compare from './_components/compare'
import Find from './_components/find'
import Forms from './_components/forms'
import Markup from './_components/markup'
import Pages from './_components/pages'
import Reading from './_components/reading'
import SavedFile from './_components/saved-file'
import Sign from './_components/sign'
import Takeoff from './_components/takeoff'
import Tour from './_components/tour'
import { PDF_FAQS, RIBBON, TOGETHER, WALL_ICONS } from './_data'

export const metadata = builderMetadata(
  '/builder/pdf',
  'PDF markup, takeoff and forms for construction drawings | Auxx PDF',
  'Open drawing sets, mark them up, measure to scale, take off quantities, compare revisions, and fill and sign forms. Bluebeam markups come in editable. Free, in your browser.'
)

const crop = (name: string, alt: string) => (
  <img
    src={`/images/builder/${name}.webp`}
    alt={alt}
    className='absolute inset-0 size-full object-cover'
  />
)

export default function BuilderPdfPage() {
  return (
    <BuilderPage name='Auxx PDF'>
      <WallHero
        app='pdf'
        eyebrow='Auxx PDF'
        title={
          <>
            Open the drawings. <span className='text-foreground/50'>Do the whole job.</span>
          </>
        }
        lead='Mark up, measure, take off, compare, fill and sign. One free app for the PDFs that run a job, in your browser.'
        icons={WALL_ICONS}
        features={[
          {
            title: 'Markup',
            href: '/builder/pdf/markup',
            app: 'pdf',
            icon: 'cloud',
            picture: crop('pdf-crop-markup', 'A cloud and a callout on a floor plan'),
          },
          {
            title: 'Takeoff',
            href: '/builder/pdf/takeoff',
            app: 'pdf',
            icon: 'takeoff-area',
            picture: crop('pdf-crop-takeoff', 'A shop floor measured as an area on a floor plan'),
          },
        ]}
        secondary={{ label: 'Take the tour', href: '#tour' }}
      />
      <Tour />
      <Pages />
      <Markup />
      <Takeoff />
      <Compare />
      <Find />
      <Reading />
      <Forms />
      <Sign />
      <Bluebeam />
      <SavedFile />
      <Section id='tools' muted>
        <SectionHead
          title='Everything on the ribbon.'
          lead='A few from each tab. Most tools have a short key, and the search box finds the rest.'
          className='mb-12'
        />
        <IconPanel app='pdf' groups={RIBBON} />
      </Section>
      <Section id='together'>
        <SectionHead
          title='It works with the rest of your job.'
          lead='Use Auxx PDF by itself, or let the other apps pick up what you measured.'
          className='mb-12'
        />
        <FeatureGrid features={TOGETHER} columns={4} />
      </Section>
      <OpenSource muted />
      <IndustryFaq faqs={PDF_FAQS} />
      <MorePages hrefs={['/builder/pdf/markup', '/builder/pdf/takeoff', '/builder/pdf/compare']} />
      <BuilderCta title='Open your next set of drawings.' apps={['pdf']} />
    </BuilderPage>
  )
}
