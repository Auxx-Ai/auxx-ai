// apps/homepage/src/app/builder/rebar/_components/inside-cage.tsx

import { TapeBand } from '~/components/tape-mark'
import { AppIcon } from '../../_components/app-icon'
import { Section, SectionHead } from '../../_components/section'
import { CAGE_HOSTS } from '../_data'
import { CageDrawing } from './cage-drawing'

/** One cage cut open with its parts, then the starter types for every kind of concrete. */
export default function InsideCage() {
  return (
    <Section muted>
      <SectionHead
        title='What one click put in.'
        lead='The cage at the side of the door, cut in plan. Pick a part to find it.'
        className='mb-12'
      />
      <CageDrawing />
      <p className='text-muted-foreground mt-4 max-w-3xl text-sm'>
        These are the starter type’s default sizes, and no one has engineered them for your
        building. Your engineer sets the reinforcement. You change the bars, spacing, hooks and
        cover to match, then save the result as your own cage type.
      </p>

      <div className='bg-background ring-foreground/10 mt-14 overflow-hidden rounded-2xl ring-1'>
        <TapeBand className='h-1.5' />
        <div className='grid gap-x-12 gap-y-8 p-6 md:p-8 lg:grid-cols-[1fr_2fr]'>
          <div>
            <h3 className='text-xl font-semibold'>A starting cage for each kind of concrete</h3>
            <p className='text-muted-foreground mt-2 text-sm'>
              Beam cages look for the columns they land on. Slab cages on beams put top bars over
              the supports. Reinforce one by hand, save it as a type and place it on the rest.
            </p>
          </div>
          <dl className='border-t'>
            {CAGE_HOSTS.map((row) => (
              <div
                key={row.host}
                className='grid items-center gap-x-6 gap-y-1 border-b py-3 sm:grid-cols-[11rem_1fr]'>
                <dt className='flex items-center gap-3 font-medium'>
                  <AppIcon id={row.icon} className='size-7' />
                  {row.host}
                </dt>
                <dd className='text-muted-foreground text-sm max-sm:pl-10'>
                  {row.types.join(', ')}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Section>
  )
}
