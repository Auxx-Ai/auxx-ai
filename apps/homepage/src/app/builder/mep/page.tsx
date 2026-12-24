// apps/homepage/src/app/builder/mep/page.tsx

import IndustryFaq from '../../industries/_components/industry-faq'
import BuilderCta from '../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../_components/builder-page'
import { FilmPlayer } from '../_components/film-player'
import { FormatSection } from '../_components/format-list'
import { CanvasHero } from '../_components/hero-canvas'
import { MorePages } from '../_components/more-pages'
import { Section, SectionHead } from '../_components/section'
import { VideoClip } from '../_components/video-clip'
import Air from './_components/air'
import Connect from './_components/connect'
import Drains from './_components/drains'
import Electrical from './_components/electrical'
import Routing from './_components/routing'
import Sleeves from './_components/sleeves'
import SystemsExploded from './_components/systems-exploded'
import Tools from './_components/tools'
import { HANDOFFS, HERO_CARDS, MEP_FAQS, ROOM, SYSTEMS_FILM } from './_data'

export const metadata = builderMetadata(
  '/builder/mep',
  'Pipes, ducts and fixtures in your browser | Auxx Builder',
  'Model sloped drains, water, ducts, conduit and fixtures in 3D. Fittings are placed as you draw. Export to Revit, IFC and DXF. Free, with nothing to install.'
)

export default function BuilderMepPage() {
  return (
    <BuilderPage name='MEP'>
      <CanvasHero
        eyebrow='Auxx Builder for MEP'
        title={
          <>
            Draw the run. <span className='text-foreground/50'>Get the fittings.</span>
          </>
        }
        lead='Pipes, ducts, conduit and fixtures in one building model, in your browser.'
        cards={HERO_CARDS}
        secondary={{ label: 'Watch the film', href: '#film' }}>
        <VideoClip video={ROOM} />
      </CanvasHero>
      <Section id='film' muted>
        <SectionHead
          center
          title='One restroom, four systems.'
          lead='Drains, cold water, hot water and supply air, added one after another to the same model.'
          className='mb-12'
        />
        <FilmPlayer
          loop={SYSTEMS_FILM.loop}
          film={SYSTEMS_FILM.film}
          length={SYSTEMS_FILM.length}
          sides={SYSTEMS_FILM.sides}
          note='Real screen recordings, sped up and cut for length. A modeling demo: no vents, traps or return air are drawn, and nothing was sized by calculation.'
        />
      </Section>
      <Drains />
      <Connect />
      <SystemsExploded />
      <Routing />
      <Air />
      <Electrical />
      <Sleeves />
      <Tools />
      <FormatSection
        id='export'
        title='Send it on.'
        lead='To the engineer, the coordinator or the crew. The export report names what a format could not hold.'
        rows={HANDOFFS}
      />
      <IndustryFaq faqs={MEP_FAQS} />
      <MorePages hrefs={['/builder/structure', '/builder/drawings', '/builder/revit']} />
      <BuilderCta title='Run your first drain.' apps={['builder']} />
    </BuilderPage>
  )
}
