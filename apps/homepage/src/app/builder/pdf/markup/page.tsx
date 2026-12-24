// apps/homepage/src/app/builder/pdf/markup/page.tsx

import IndustryFaq from '../../../industries/_components/industry-faq'
import BuilderCta from '../../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../../_components/builder-page'
import { ClipCard, ClipRow } from '../../_components/clip-card'
import { FilmPlayer } from '../../_components/film-player'
import { CanvasHero } from '../../_components/hero-canvas'
import { FeatureGrid, IconPanel } from '../../_components/icon-grid'
import { MorePages } from '../../_components/more-pages'
import { Section, SectionHead } from '../../_components/section'
import { VideoClip } from '../../_components/video-clip'
import DetailBoard from './_components/detail-board'
import LinkedList from './_components/linked-list'
import LookBench from './_components/look-bench'
import RoundTrip from './_components/round-trip'
import Stamps from './_components/stamps'
import Statuses from './_components/statuses'
import ToolChest from './_components/tool-chest'
import {
  CALLOUT_CLIP,
  COMMENTS_CLIP,
  HERO_CARDS,
  HERO_LOOP,
  KINDS,
  MARKUP_FAQS,
  MARKUP_FILM,
  MATCH_CLIP,
  MORE_TOOLS,
  PASTE_CLIP,
  STAMP_CLIPS,
} from './_data'

export const metadata = builderMetadata(
  '/builder/pdf/markup',
  'PDF markup for construction drawings in your browser | Auxx PDF',
  'Clouds, callouts, stamps and a Tool Chest for drawings, with a Markups List to track every one. Opens Bluebeam markups and saves standard PDF annotations. Free.'
)

export default function PdfMarkupPage() {
  return (
    <BuilderPage name='Markup'>
      <CanvasHero
        app='pdf'
        eyebrow='Auxx PDF for markup'
        title={
          <>
            Mark it up. <span className='text-foreground/50'>Close it out.</span>
          </>
        }
        lead='Cloud it, call it out and track it to done, on the drawings you already have.'
        cards={HERO_CARDS}
        secondary={{ label: 'Files in and out', href: '#files' }}>
        <VideoClip video={HERO_LOOP} app='pdf' className='rounded-2xl shadow-2xl' />
      </CanvasHero>

      <Section id='list'>
        <SectionHead
          title='Every mark has a row.'
          lead='The Markups List sits under the sheet and follows it. Try this one: point at a mark or a row, change a status, group by trade.'
          className='mb-12'
        />
        <LinkedList />
        <p className='text-muted-foreground mt-6 max-w-2xl text-sm'>
          In the app you also filter, search, pick your columns and add your own: text, numbers, a
          choice from a list or a formula. Export the list to CSV as you see it, subtotals included.
        </p>
      </Section>

      <Section id='film' muted>
        <div className='mb-12 grid items-end gap-6 lg:grid-cols-[1.4fr_1fr] lg:gap-16'>
          <SectionHead title='One small job, start to finish.' />
          <p className='text-muted-foreground text-lg'>
            A welding table blocks a door. A joist runs through the exhaust opening. Two sheets, two
            questions, both answered.
          </p>
        </div>
        <FilmPlayer
          app='pdf'
          loop={MARKUP_FILM.loop}
          film={MARKUP_FILM.film}
          length={MARKUP_FILM.length}
          sides={MARKUP_FILM.sides}
          note='Real screen recordings on a made-up drawing, sped up and cut for length.'
        />
      </Section>

      <Section id='kinds'>
        <SectionHead title='Everything you would grab a pen for.' className='mb-12' />
        <ClipRow clip={CALLOUT_CLIP} app='pdf' />
        <IconPanel app='pdf' groups={KINDS} className='mt-16' />
      </Section>

      <Section id='tool-chest' muted>
        <SectionHead
          title='Draw it once. Keep it in the Tool Chest.'
          lead='Save any markup or group as a tool, sort tools into sets and pass a set on as a file. Got a PDF full of symbols? Import its groups as a tool set.'
          className='mb-12'
        />
        <ToolChest />
      </Section>

      <Section id='look'>
        <ClipRow clip={MATCH_CLIP} app='pdf' flip />
        <div className='mt-16'>
          <LookBench />
        </div>
      </Section>

      <Section id='status' muted>
        <SectionHead
          title='Know what is still open.'
          lead='A new PDF starts with five statuses. Rename them or add your own. Export only the ones that matter.'
          className='mb-12'
        />
        <Statuses />
        <div className='mt-16'>
          <ClipRow clip={COMMENTS_CLIP} app='pdf' />
        </div>
      </Section>

      <Section id='stamps'>
        <SectionHead title='Six stamps, plus yours.' className='mb-10' />
        <Stamps />
        <div className='mt-14 grid gap-x-8 gap-y-14 md:grid-cols-2'>
          {STAMP_CLIPS.map((clip) => (
            <ClipCard key={clip.title} clip={clip} app='pdf' />
          ))}
        </div>
      </Section>

      <Section id='files' muted>
        <SectionHead
          title='What comes in, what goes out.'
          lead='Open a PDF marked up in Bluebeam or Acrobat and keep working. What you save is a standard PDF with standard annotations.'
          className='mb-12'
        />
        <RoundTrip />
        <p className='text-muted-foreground mt-6 max-w-2xl text-sm'>
          Anything Auxx PDF does not model, such as a file attachment or a sound, stays in the page
          as it was.
        </p>
      </Section>

      <Section id='boards'>
        <SectionHead
          title='Put the details beside the plan.'
          lead='A detail board is a canvas for cutouts of your sheets, each tied by a line to the place it applies to.'
          className='mb-12'
        />
        <DetailBoard />
      </Section>

      <Section id='more' muted>
        <ClipRow clip={PASTE_CLIP} app='pdf' />
        <div className='mt-16'>
          <FeatureGrid features={MORE_TOOLS} />
        </div>
      </Section>

      <IndustryFaq faqs={MARKUP_FAQS} />
      <MorePages hrefs={['/builder/pdf/takeoff', '/builder/pdf/compare', '/builder/pdf']} />
      <BuilderCta title='Open a drawing and start marking.' apps={['pdf']} />
    </BuilderPage>
  )
}
