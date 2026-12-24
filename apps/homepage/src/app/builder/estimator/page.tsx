// apps/homepage/src/app/builder/estimator/page.tsx

import IndustryFaq from '../../industries/_components/industry-faq'
import BuilderCta from '../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../_components/builder-page'
import { ClipCard, ClipRow } from '../_components/clip-card'
import { FilmPlayer } from '../_components/film-player'
import { FormatSection } from '../_components/format-list'
import { TilesHero } from '../_components/hero-tiles'
import { FeatureGrid, IconPanel } from '../_components/icon-grid'
import { MorePages } from '../_components/more-pages'
import { Section, SectionHead } from '../_components/section'
import { VideoClip } from '../_components/video-clip'
import EstimateGrid from './_components/estimate-grid'
import { BoundCard, CostCard, ProposalCard } from './_components/hero-cards'
import PriceTrace from './_components/price-trace'
import {
  BID_DAY,
  BOOK_CLIP,
  BOOK_PARTS,
  CHANGE_CLIPS,
  ESTIMATE_FILM,
  ESTIMATE_TOOLS,
  ESTIMATOR_FAQS,
  FILES,
  MARKUP_CLIPS,
  PROPOSAL_VIDEO,
  STARTER_VIEWS,
  TAKEOFF_CLIPS,
} from './_data'

export const metadata = builderMetadata(
  '/builder/estimator',
  'Construction estimating linked to your takeoff | Auxx Estimator',
  'Build cost books and assemblies, price lines from PDF takeoff or a 3D model, review changes with their cost and send the proposal. Free, in your browser.'
)

export default function BuilderEstimatorPage() {
  return (
    <BuilderPage name='Estimator'>
      <TilesHero
        app='estimator'
        eyebrow='Auxx Estimator'
        title={
          <>
            Price the job <span className='text-foreground/50'>from the drawing.</span>
          </>
        }
        lead='Your cost book, your takeoff and your proposal in one place. When the drawing changes, you see what it costs before the bid moves.'
        secondary={{ label: 'Follow one price', href: '#trace' }}
        tiles={[
          <CostCard key='cost' />,
          <BoundCard key='bound' />,
          <ProposalCard key='proposal' />,
        ]}
      />

      <Section id='film'>
        <SectionHead
          center
          title='One slab, start to finish.'
          lead='The job on this page is a small invented one: a 60 by 40 foot slab on wall footings.'
          className='mb-12'
        />
        <FilmPlayer
          app='estimator'
          loop={ESTIMATE_FILM.loop}
          film={ESTIMATE_FILM.film}
          length={ESTIMATE_FILM.length}
          sides={ESTIMATE_FILM.sides}
          note='Recorded in Auxx Estimator and sped up. Prices are the starter book’s placeholders.'
        />
      </Section>

      <PriceTrace />

      <Section id='cost-book' muted>
        <SectionHead
          title='Your costs, in your own book.'
          lead='Start from an empty book, a concrete or sitework starter, or the data you already have.'
          className='mb-12'
        />
        <ClipRow app='estimator' clip={BOOK_CLIP} />
        <div className='mt-16'>
          <FeatureGrid features={BOOK_PARTS} />
        </div>
      </Section>

      <Section id='takeoff'>
        <SectionHead
          title='Takeoff goes straight to the sheet.'
          lead='Work with the PDF on one side and the estimate on the other.'
          className='mb-12'
        />
        <div className='space-y-16'>
          {TAKEOFF_CLIPS.map((clip, i) => (
            <ClipRow key={clip.title} clip={clip} app='estimator' flip={i % 2 === 1} />
          ))}
        </div>
        <p className='mt-14 max-w-3xl border-t pt-6 text-lg'>
          Got a Builder model?{' '}
          <span className='text-muted-foreground'>
            Bind lines to its walls, slabs, columns, openings, beams and joists, by type and by
            level. A wall that changes type shows up as a change on both lines.
          </span>
        </p>
      </Section>

      <Section id='views' muted>
        <div className='grid items-start gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-14'>
          <div>
            <SectionHead
              title='Group it any way. Same total.'
              lead='These views come with every estimate. Save your own with the groups and columns you want.'
            />
            <ul className='mt-8 border-t text-sm'>
              {STARTER_VIEWS.map((view) => (
                <li key={view.name} className='flex justify-between gap-4 border-b py-2.5'>
                  <span className='font-medium'>{view.name}</span>
                  <span className='text-muted-foreground text-right'>{view.use}</span>
                </li>
              ))}
            </ul>
          </div>
          <EstimateGrid />
        </div>
      </Section>

      <Section id='markups'>
        <SectionHead
          title='From direct cost to bid.'
          lead='Save a markup setup as a template and use it on the next job.'
          className='mb-12'
        />
        <div className='grid gap-x-8 gap-y-14 md:grid-cols-2'>
          {MARKUP_CLIPS.map((clip) => (
            <ClipCard key={clip.title} clip={clip} app='estimator' />
          ))}
        </div>
      </Section>

      <Section id='changes' muted>
        <SectionHead
          title='The drawing changed. Now what?'
          lead='Save a revision when you send the bid. Later changes to the takeoff or the model wait for your review.'
          className='mb-12'
        />
        <div className='space-y-16'>
          {CHANGE_CLIPS.map((clip, i) => (
            <ClipRow key={clip.title} clip={clip} app='estimator' flip={i % 2 === 1} />
          ))}
        </div>
      </Section>

      <Section id='bid'>
        <div className='grid items-center gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-14'>
          <VideoClip video={PROPOSAL_VIDEO} app='estimator' />
          <SectionHead
            title='Then make the proposal.'
            lead='Base bid, options and alternates, with your inclusions and exclusions. Preview the PDF, save it and send it.'
          />
        </div>
        <div className='mt-16 border-t pt-14'>
          <FeatureGrid features={BID_DAY} />
        </div>
      </Section>

      <Section id='tools' muted>
        <SectionHead
          title='A ribbon made for estimators.'
          lead='These are some of the tools on it.'
          className='mb-12'
        />
        <IconPanel app='estimator' groups={ESTIMATE_TOOLS} />
      </Section>

      <FormatSection
        id='files'
        title='Bring your old data.'
        lead='And take your numbers with you when you need them somewhere else.'
        rows={FILES}
      />

      <IndustryFaq faqs={ESTIMATOR_FAQS} />
      <MorePages hrefs={['/builder/pdf/takeoff', '/builder/modeling', '/builder/pdf/compare']} />
      <BuilderCta title='Price your next job.' apps={['estimator']} />
    </BuilderPage>
  )
}
