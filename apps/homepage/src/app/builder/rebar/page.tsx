// apps/homepage/src/app/builder/rebar/page.tsx

import IndustryFaq from '../../industries/_components/industry-faq'
import BuilderCta from '../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../_components/builder-page'
import { ClipRow } from '../_components/clip-card'
import { FormatSection } from '../_components/format-list'
import { FilmHero } from '../_components/hero-film'
import { IconPanel } from '../_components/icon-grid'
import { MorePages } from '../_components/more-pages'
import { Section, SectionHead } from '../_components/section'
import BarList from './_components/bar-list'
import Cages from './_components/cages'
import Fields from './_components/fields'
import InsideCage from './_components/inside-cage'
import Joints from './_components/joints'
import Marks from './_components/marks'
import Shapes from './_components/shapes'
import { CORE_WALL_FILM, REBAR_FAQS, REBAR_FORMATS, REBAR_TOOLS, SHOW_CLIP } from './_data'

export const metadata = builderMetadata(
  '/builder/rebar',
  'Rebar detailing in your browser: cages, marks and bar lists | Auxx Builder',
  'Place rebar cages and mats in 3D, splice and couple bars, label them by mark and schedule every length and weight. Opens Revit rebar. Free, with nothing to install.'
)

export default function BuilderRebarPage() {
  return (
    <BuilderPage name='Rebar'>
      <FilmHero
        eyebrow='Auxx Builder for rebar'
        title={
          <>
            Every bar in the wall, <span className='text-foreground/50'>marked and counted.</span>
          </>
        }
        lead='Place cages and mats in 3D, label them in section and get the bar list from the same model. All in your browser.'
        film={CORE_WALL_FILM}
        secondary={{ label: 'See the bar list', href: '#bar-list' }}
      />
      <Cages />
      <InsideCage />
      <Fields />
      <Shapes />
      <Joints />
      <Marks />
      <BarList />
      <Section id='tools' muted>
        <SectionHead
          title='See every bar. Change any of them.'
          lead='Slide a bar past a sleeve, drop two at an opening, tie a leg to a face. The set stays a set, and the bar list follows.'
          className='mb-12'
        />
        <ClipRow clip={SHOW_CLIP} />
        <IconPanel groups={REBAR_TOOLS} className='mt-14' />
      </Section>
      <FormatSection
        id='formats'
        title='In from Revit, out to the field.'
        lead='What each file carries, and what it leaves behind.'
        rows={REBAR_FORMATS}
      />
      <IndustryFaq faqs={REBAR_FAQS} />
      <MorePages hrefs={['/builder/structure', '/builder/drawings', '/builder/revit']} />
      <BuilderCta title='Cage your first wall.' apps={['builder']} />
    </BuilderPage>
  )
}
