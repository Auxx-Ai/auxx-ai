// apps/homepage/src/app/builder/modeling/page.tsx

import IndustryFaq from '../../industries/_components/industry-faq'
import { AppIcon } from '../_components/app-icon'
import BuilderCta from '../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../_components/builder-page'
import { ClipCard, ClipRow } from '../_components/clip-card'
import { FilmPlayer } from '../_components/film-player'
import { FormatSection } from '../_components/format-list'
import { FilmHero } from '../_components/hero-film'
import { IconPanel } from '../_components/icon-grid'
import { MorePages } from '../_components/more-pages'
import { Section, SectionHead } from '../_components/section'
import { VideoClip } from '../_components/video-clip'
import CommandStrip from './_components/command-strip'
import Ground from './_components/ground'
import LiftCheck from './_components/lift-check'
import RoofPicker from './_components/roof-picker'
import Storefront from './_components/storefront'
import WallBuildUp from './_components/wall-build-up'
import {
  CIRCULATION_CLIPS,
  EDIT_CLIPS,
  EXPLODE_CLIP,
  GARDEN_FILM,
  LAYERS_CLIP,
  MODEL_TOOLS,
  MODELING_FAQS,
  OPENING_CLIPS,
  RAISE_CLIP,
  RIDGE_FILM,
  ROOF_CLIPS,
  ROOF_PARTS,
  SECTION_BOX_CLIP,
  STACK_CLIP,
  STARTING_POINTS,
  WINDOWS_CLIP,
} from './_data'

export const metadata = builderMetadata(
  '/builder/modeling',
  'Building modeling in your browser: walls, roofs, stairs | Auxx Builder',
  'Model a building in 3D with layered walls, doors, windows, floors, roofs with dormers, stairs, curtain walls and terrain. Free, with nothing to install.'
)

export default function BuilderModelingPage() {
  return (
    <BuilderPage name='Modeling'>
      <FilmHero
        eyebrow='Auxx Builder for modeling'
        title={
          <>
            Draw one floor. <span className='text-foreground/50'>Get the whole building.</span>
          </>
        }
        lead='Walls, floors, roofs and stairs as real building parts, in plan, section and 3D at once. All in your browser.'
        film={RIDGE_FILM}
        secondary={{ label: 'Start with the walls', href: '#walls' }}
      />

      <Section id='walls'>
        <SectionHead
          title='A wall knows what it is made of.'
          lead='Pick a wall type and draw. Plans, sections, 3D and quantities all read the same layers.'
          className='mb-12'
        />
        <WallBuildUp />
        <div className='mt-16 md:mt-20'>
          <ClipRow clip={LAYERS_CLIP} flip />
        </div>
      </Section>

      <Section id='openings' muted>
        <SectionHead title='Doors and windows that stay in their wall.' className='mb-12' />
        <ClipRow clip={WINDOWS_CLIP} />
        <ul className='mt-14 grid gap-x-6 gap-y-10 md:grid-cols-3'>
          {OPENING_CLIPS.map((clip) => (
            <li key={clip.title}>
              <VideoClip video={clip.video} />
              <h3 className='mt-5 font-semibold'>{clip.title}</h3>
              <p className='text-muted-foreground mt-1 text-sm'>{clip.description}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id='roofs'>
        <SectionHead
          title='Sketch the outline. Say which edges slope.'
          lead='That is all a roof needs. Pick a shape to start from, then change any edge.'
          className='mb-12'
        />
        <RoofPicker />
        <div className='mt-16 grid gap-x-8 gap-y-14 md:mt-20 md:grid-cols-2'>
          {ROOF_CLIPS.map((clip) => (
            <ClipCard key={clip.title} clip={clip} />
          ))}
        </div>
        <ul className='mt-14 grid gap-x-10 border-t sm:grid-cols-2 lg:grid-cols-3'>
          {ROOF_PARTS.map((part) => (
            <li key={part.name} className='flex items-center gap-4 border-b py-4'>
              <AppIcon id={part.icon} className='size-10' />
              <div>
                <h3 className='font-medium'>{part.name}</h3>
                <p className='text-muted-foreground text-sm'>{part.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id='levels' muted>
        <div className='grid items-end gap-6 lg:grid-cols-[1.4fr_1fr]'>
          <SectionHead title='Get one story right. Then stack it.' />
          <p className='text-muted-foreground text-lg'>
            Levels and gridlines hold the building together. Tie walls and columns to them and they
            move when the levels do.
          </p>
        </div>
        <div className='mt-12 grid gap-x-8 gap-y-14 md:grid-cols-2'>
          <ClipCard clip={STACK_CLIP} />
          <ClipCard clip={RAISE_CLIP} />
        </div>
        <div className='mt-16 md:mt-20'>
          <div className='mb-8 grid gap-2 md:grid-cols-[1fr_1.7fr] md:gap-12'>
            <h3 className='text-2xl font-semibold'>Watch the slower build</h3>
            <p className='text-muted-foreground max-w-xl'>
              Garden House goes one step at a time: two arrays for the grid, story heights set in a
              section, nine posts, a core and a hip roof.
            </p>
          </div>
          <FilmPlayer
            loop={GARDEN_FILM.loop}
            film={GARDEN_FILM.film}
            length={GARDEN_FILM.length}
            sides={GARDEN_FILM.sides}
            note='A modeling demo without stairs or services. Sped up and cut for length.'
          />
        </div>
      </Section>

      <Section id='stairs'>
        <SectionHead title='Stairs, shafts and glass.' className='mb-12' />
        <div className='grid gap-x-8 gap-y-14 md:grid-cols-2'>
          {CIRCULATION_CLIPS.map((clip) => (
            <ClipCard key={clip.title} clip={clip} />
          ))}
        </div>
        <div className='mt-16 md:mt-20'>
          <Storefront />
        </div>
      </Section>

      <Section id='editing' muted>
        <SectionHead
          title='Two letters and a number.'
          lead={
            <>
              Start a command from the keyboard, aim, type the size. Spaces are enough: enter{' '}
              <kbd className='bg-background ring-foreground/15 rounded px-1.5 py-0.5 font-mono text-base whitespace-nowrap ring-1'>
                5 3 1/4
              </kbd>{' '}
              and you get 5′-3 1/4″.
            </>
          }
          className='mb-12'
        />
        <CommandStrip />
        <div className='mt-14 grid gap-x-8 gap-y-14 md:grid-cols-2'>
          {EDIT_CLIPS.map((clip) => (
            <ClipCard key={clip.title} clip={clip} />
          ))}
        </div>
      </Section>

      <Section id='inside'>
        <SectionHead title='See how it goes together.' center className='mb-12' />
        <VideoClip video={EXPLODE_CLIP.video} />
        <div className='mt-6 grid gap-2 md:grid-cols-[1fr_1.7fr] md:gap-12'>
          <h3 className='text-2xl font-semibold'>{EXPLODE_CLIP.title}</h3>
          <p className='text-muted-foreground max-w-xl'>{EXPLODE_CLIP.description}</p>
        </div>
        <div className='mt-16 md:mt-20'>
          <ClipRow clip={SECTION_BOX_CLIP} flip />
        </div>
      </Section>

      <FormatSection
        id='start-from'
        title='Start from what you were given.'
        lead='A scan of the old plans is enough. So is a CAD file or a survey.'
        rows={STARTING_POINTS}
        muted
      />

      <Section id='tools'>
        <div className='grid items-start gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-14'>
          <div>
            <SectionHead
              title='A tool for each part. A type for each size.'
              lead='Change a type and every wall, window or beam that uses it changes too. When the library has no match, draw your own family with parameters.'
            />
          </div>
          <Ground />
        </div>
        <IconPanel groups={MODEL_TOOLS} className='mt-14' />
      </Section>

      <Section id='lifts' muted>
        <div className='grid items-center gap-10 lg:grid-cols-[1fr_1.25fr] lg:gap-16'>
          <div>
            <h2 className='text-balance text-4xl font-semibold md:text-5xl'>
              Will an Auxx-Lift fit?
            </h2>
            <p className='text-muted-foreground mt-4 text-lg'>
              Model the garage, hang a storage lift from the ceiling and set its load. Builder warns
              when the ceiling is out of range, when the lift overlaps a car, a wall or the garage
              door's overhead area, and when its rails miss the joists.
            </p>
            <p className='text-muted-foreground mt-4'>
              The lift stays where you put it. The checks are warnings for planning and look at the
              platform in the position shown. The lift's geometry is illustrative, so confirm
              dimensions, framing and load with your dealer before you order.
            </p>
          </div>
          <LiftCheck />
        </div>
      </Section>

      <IndustryFaq faqs={MODELING_FAQS} />
      <MorePages hrefs={['/builder/structure', '/builder/drawings', '/builder/revit']} />
      <BuilderCta title='Draw your first wall.' apps={['builder']} />
    </BuilderPage>
  )
}
