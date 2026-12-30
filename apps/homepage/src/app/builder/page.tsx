// apps/homepage/src/app/builder/page.tsx

import Link from 'next/link'
import { Button } from '~/components/ui/button'
import IndustryFaq from '../industries/_components/industry-faq'
import { AppOverview } from './_components/app-overview'
import BuilderCta from './_components/builder-cta'
import { BuilderPage, builderMetadata } from './_components/builder-page'
import { FilmShelf } from './_components/film-shelf'
import { FormatSection } from './_components/format-list'
import { WallHero } from './_components/hero-wall'
import { FeatureGrid } from './_components/icon-grid'
import { OpenSourceStrip } from './_components/open-source'
import { Section, SectionHead } from './_components/section'
import TradeRoutes from './_components/trade-routes'
import { VideoClip } from './_components/video-clip'
import Workflow from './_components/workflow'
import { FAQS } from './_data/content'
import { HUB_FEATURES, HUB_FORMATS, WALL_ICONS } from './_data/hub'
import { FILMS } from './_data/library'
import { ESTIMATE_FILM } from './estimator/_data'
import { TAKEOFF_FILM } from './pdf/takeoff/_data'
import { STEEL_AUTO, STEEL_FILM } from './structure/_data'

export const metadata = builderMetadata(
  '/builder',
  'Auxx Builder: design, PDF takeoff and estimating in one',
  'Model buildings, mark up and measure PDF drawings, and turn the quantities into estimates. Three free apps for contractors, detailers and estimators, in your browser.'
)

const picture = (src: string, className = 'object-cover') => (
  <img src={src} alt='' className={`size-full ${className}`} />
)

export default function BuilderHubPage() {
  return (
    <BuilderPage>
      <WallHero
        eyebrow='Auxx Builder'
        title='Model it. Measure it. Price it.'
        lead='Three free apps for contractors, detailers and estimators. They open in your browser and hand their work to each other.'
        icons={WALL_ICONS}
        features={[
          {
            title: 'Builder',
            href: '/builder/modeling',
            app: 'builder',
            icon: 'iso-view',
            picture: picture(STEEL_FILM.loop.poster),
          },
          {
            title: 'PDF',
            href: '/builder/pdf',
            app: 'pdf',
            icon: 'doc-pdf',
            picture: picture('/images/builder/pdf-crop-markup.webp'),
          },
          {
            title: 'Estimator',
            href: '/builder/estimator',
            app: 'estimator',
            icon: 'cost-book',
            picture: picture(ESTIMATE_FILM.loop.poster),
          },
        ]}
        secondary={{ label: 'Watch the videos', href: '/builder/videos' }}
      />
      <TradeRoutes />
      <AppOverview
        app='builder'
        muted
        title='The whole building, down to the bolts.'
        lead='Walls, roofs, steel, rebar, pipes and ducts live in one model. Plans, sections, schedules and sheets are drawn from it.'>
        <VideoClip video={STEEL_AUTO} />
      </AppOverview>
      <AppOverview
        app='pdf'
        split
        title='Every drawing you were sent.'
        lead='Mark it up, measure it, compare it with the last issue and take off the quantities.'>
        <VideoClip video={TAKEOFF_FILM.loop} app='pdf' />
      </AppOverview>
      <AppOverview
        app='estimator'
        split
        muted
        title='A price you can trace.'
        lead='Lines take their quantities from the drawing or the model and their costs from your own book.'>
        <VideoClip video={ESTIMATE_FILM.loop} app='estimator' />
      </AppOverview>
      <Workflow />
      <Section id='videos'>
        <div className='mb-12 flex flex-wrap items-end justify-between gap-6'>
          <SectionHead title='Watch it work.' lead='Pick a tape and skip to the part you need.' />
          <Button asChild variant='outline'>
            <Link href='/builder/videos'>All videos</Link>
          </Button>
        </div>
        <FilmShelf films={FILMS.slice(0, 3)} />
      </Section>
      <Section id='more' muted>
        <SectionHead title='Also in the box.' className='mb-12' />
        <FeatureGrid columns={4} features={HUB_FEATURES} />
      </Section>
      <FormatSection
        id='files'
        title='Works with the files you get.'
        lead='And writes the ones they ask for.'
        rows={HUB_FORMATS}
      />
      <OpenSourceStrip />
      <IndustryFaq faqs={FAQS} />
      <BuilderCta />
    </BuilderPage>
  )
}
