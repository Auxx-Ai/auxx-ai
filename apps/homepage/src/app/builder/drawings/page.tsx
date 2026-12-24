// apps/homepage/src/app/builder/drawings/page.tsx

import IndustryFaq from '../../industries/_components/industry-faq'
import { AppIcon } from '../_components/app-icon'
import BuilderCta from '../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../_components/builder-page'
import { ClipCard, ClipRow } from '../_components/clip-card'
import { FormatSection } from '../_components/format-list'
import { TilesHero } from '../_components/hero-tiles'
import { FeatureGrid, IconPanel } from '../_components/icon-grid'
import { MorePages } from '../_components/more-pages'
import { Section, SectionHead } from '../_components/section'
import { VideoClip } from '../_components/video-clip'
import { DimensionKinds } from './_components/dimension-kinds'
import { HERO_TILES } from './_components/hero-drawings'
import { KeyedDetail } from './_components/keyed-detail'
import { LiveSchedule } from './_components/live-schedule'
import { MatchLine } from './_components/match-line'
import { SheetCallouts } from './_components/sheet-callouts'
import {
  DIMENSION_CLIP,
  DRAWING_TOOLS,
  DRAWINGS_FAQS,
  DXF_LAYERS,
  EXPLODED_CLIP,
  EXPORT_CLIP,
  FORMATS,
  LOOKS,
  SCHEDULE_CLIP,
  SCHEDULE_FACTS,
  SECTION_CLIP,
  SET_FEATURES,
  SHEET_CLIP,
  VIEW_KINDS,
} from './_data'

export const metadata = builderMetadata(
  '/builder/drawings',
  'Sections, sheets and schedules from one model | Auxx Builder',
  'Draw plans, sections, details, schedules and sheets from one 3D model, then export PDF and DXF. Free, in your browser, with nothing to install.'
)

export default function BuilderDrawingsPage() {
  return (
    <BuilderPage name='Drawings'>
      <TilesHero
        eyebrow='Auxx Builder drawings'
        title='The whole set, from one model.'
        lead='Plans, sections, schedules and sheets that change when the building does. Export them to PDF and DXF.'
        tiles={HERO_TILES}
        secondary={{ label: 'See a sheet', href: '#sheets' }}
      />

      <Section id='views'>
        <SectionHead
          title='Cut it anywhere.'
          lead='A section is a view of the model, so there is nothing to redraw when the design changes.'
          className='mb-12'
        />
        <ClipRow clip={SECTION_CLIP} />
        <ul className='mt-16 grid border-t sm:grid-cols-2 lg:grid-cols-3'>
          {VIEW_KINDS.map((view) => (
            <li key={view.name} className='flex items-center gap-4 border-b py-4'>
              <AppIcon id={view.icon} className='size-9' />
              <div>
                <div className='font-medium'>{view.name}</div>
                <div className='text-muted-foreground text-sm'>{view.note}</div>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id='dimensions' muted>
        <ClipRow clip={DIMENSION_CLIP} flip />
        <div className='mt-16 md:mt-20'>
          <DimensionKinds />
        </div>
      </Section>

      <Section id='notes'>
        <SectionHead
          title='Notes that know what they point at.'
          lead='Tags read the type, name or size of an item and follow it when it moves. Keynotes read from one table, so the same thing is worded the same way on every sheet.'
          className='mb-12'
        />
        <KeyedDetail />
      </Section>

      <Section id='schedules' muted>
        <SectionHead
          center
          title='The schedule is the model, in rows.'
          lead='Nobody counts doors by hand, and the marks on the plan match the marks in the table.'
          className='mb-12'
        />
        <LiveSchedule />
        <div className='mt-16 grid items-center gap-10 md:mt-20 lg:grid-cols-[1.35fr_1fr] lg:gap-14'>
          <ClipCard clip={SCHEDULE_CLIP} />
          <dl className='border-t'>
            {SCHEDULE_FACTS.map((fact) => (
              <div key={fact.title} className='border-b py-4'>
                <dt className='font-medium'>{fact.title}</dt>
                <dd className='text-muted-foreground mt-1 text-sm'>{fact.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>

      <Section id='sheets'>
        <SectionHead
          title='A real sheet, straight from Builder.'
          lead='This is A-101 from the building in the clips, as it came out of the PDF export.'
          className='mb-12'
        />
        <SheetCallouts />
        <div className='mt-16 md:mt-20'>
          <ClipRow clip={SHEET_CLIP} flip />
        </div>
      </Section>

      <Section id='looks' muted>
        <SectionHead title='One model, a look for each reader.' className='mb-12' />
        <FeatureGrid features={LOOKS} columns={4} />
        <div className='mt-16 md:mt-20'>
          <ClipRow clip={EXPLODED_CLIP} />
        </div>
      </Section>

      <Section id='sets'>
        <div className='grid gap-12 lg:grid-cols-[1fr_1.7fr] lg:gap-14'>
          <SectionHead
            title='When the set gets big.'
            lead='Draw a match line where a plan has to break. Each half names the view and sheet that carries on.'
          />
          <MatchLine className='self-center' />
        </div>
        <ul className='mt-14 grid gap-x-14 border-t md:grid-cols-2'>
          {SET_FEATURES.map((feature) => (
            <li key={feature.title} className='flex gap-4 border-b py-5'>
              <AppIcon id={feature.icon} className='size-9' />
              <div>
                <h3 className='font-medium'>{feature.title}</h3>
                <p className='text-muted-foreground mt-1 text-sm'>{feature.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id='tools' muted>
        <SectionHead title='The drafting tools.' className='mb-12' />
        <IconPanel groups={DRAWING_TOOLS} />
      </Section>

      <Section id='export'>
        <div className='grid items-start gap-10 lg:grid-cols-[1.7fr_1fr] lg:gap-14'>
          <div>
            <h2 className='text-balance text-4xl font-semibold md:text-5xl'>
              {EXPORT_CLIP.title}.
            </h2>
            <p className='text-muted-foreground mt-4 max-w-xl text-lg'>{EXPORT_CLIP.description}</p>
            <VideoClip video={EXPORT_CLIP.video} className='mt-8' />
          </div>
          <div>
            <h3 className='text-xl font-semibold'>On layers they know</h3>
            <p className='text-muted-foreground mt-2 text-sm'>
              These are some of the layers in the DXF from the clip. Change the names, colors and
              line weights in an export setup, and save it for the next job.
            </p>
            <dl className='mt-5 border-t text-sm'>
              {DXF_LAYERS.map((row) => (
                <div key={row.layer} className='flex justify-between gap-4 border-b py-2'>
                  <dt className='font-mono text-[13px]'>{row.layer}</dt>
                  <dd className='text-muted-foreground'>{row.holds}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Section>
      <FormatSection
        id='formats'
        muted
        title='Send what they can open.'
        lead='Paper for the site, CAD for the consultant, a table for the estimate.'
        rows={FORMATS}
      />

      <IndustryFaq faqs={DRAWINGS_FAQS} />
      <MorePages hrefs={['/builder/pdf', '/builder/modeling', '/builder/revit']} />
      <BuilderCta title='Draw your first sheet.' apps={['builder']} />
    </BuilderPage>
  )
}
