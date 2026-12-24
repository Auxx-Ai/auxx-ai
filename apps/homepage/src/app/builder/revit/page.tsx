// apps/homepage/src/app/builder/revit/page.tsx

import IndustryFaq from '../../industries/_components/industry-faq'
import BuilderCta from '../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../_components/builder-page'
import { FormatSection } from '../_components/format-list'
import { CanvasHero } from '../_components/hero-canvas'
import { MorePages } from '../_components/more-pages'
import { VideoClip } from '../_components/video-clip'
import ExportMatrix from './_components/export-matrix'
import Familiar from './_components/familiar'
import OlderYears from './_components/older-years'
import OpenFile from './_components/open-file'
import Tested from './_components/tested'
import WhereItRuns from './_components/where-it-runs'
import { DOWNGRADE_HERO, HERO_CARDS, OTHER_FORMATS, REVIT_FAQS } from './_data'

export const metadata = builderMetadata(
  '/builder/revit',
  'Open Revit files, save them for an older Revit, export .rvt | Auxx Builder',
  'Open .rvt files from Revit 2017 to 2026 in your browser, save a copy for an older Revit year with a list of what changed, and export your design to Revit, IFC and DXF.'
)

export default function BuilderRevitPage() {
  return (
    <BuilderPage name='Revit'>
      <CanvasHero
        eyebrow='Auxx Builder and Revit files'
        title={
          <>
            Revit files in.
            <br />
            Revit files out.
          </>
        }
        lead='Open a .rvt, save it for an older Revit, or export your own model. No Revit needed.'
        cards={HERO_CARDS}
        secondary={{ label: 'See what is written', href: '#export' }}>
        <VideoClip video={DOWNGRADE_HERO} />
      </CanvasHero>
      <OpenFile />
      <OlderYears />
      <ExportMatrix />
      <WhereItRuns />
      <Tested />
      <Familiar />
      <FormatSection
        id='formats'
        muted
        title='IFC, DWG and DXF too.'
        lead='For everyone on the job who works in something else.'
        rows={OTHER_FORMATS}
      />
      <IndustryFaq faqs={REVIT_FAQS} />
      <MorePages hrefs={['/builder/modeling', '/builder/structure', '/builder/drawings']} />
      <BuilderCta title='Open that .rvt.' apps={['builder']} />
    </BuilderPage>
  )
}
