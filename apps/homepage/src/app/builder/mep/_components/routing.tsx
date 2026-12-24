// apps/homepage/src/app/builder/mep/_components/routing.tsx

import { TapeBand } from '~/components/tape-mark'
import { Section, SectionHead } from '../../_components/section'
import { VideoClip } from '../../_components/video-clip'
import { BEND, SYSTEM_COLORS } from '../_data'

/** Builder's starter rows for a PVC drain, as small line diagrams: `main` runs through, `turn` is what is added. */
const ROWS: { change: string; fitting: string; angle: string; path: string; branch?: string }[] = [
  {
    change: 'Turns in plan',
    fitting: 'Long sweep bend',
    angle: '90°',
    path: 'M 6 34 L 38 34 Q 54 34 54 18 L 54 6',
  },
  {
    change: 'Horizontal into a drop',
    fitting: 'Bend',
    angle: '90°',
    path: 'M 6 10 L 46 10 Q 54 10 54 18 L 54 36',
  },
  {
    change: 'Drop into horizontal',
    fitting: 'Long sweep bend',
    angle: '90°',
    path: 'M 8 4 L 8 16 Q 8 32 24 32 L 58 32',
  },
  {
    change: 'Branch into a horizontal main',
    fitting: 'Combination wye and ⅛ bend',
    angle: '90°',
    path: 'M 4 32 L 60 32',
    branch: 'M 14 2 L 14 9 Q 14 14 18 18 L 33 32',
  },
  {
    change: 'Branch into a stack',
    fitting: 'Sanitary tee',
    angle: '90°',
    path: 'M 44 3 L 44 37',
    branch: 'M 6 14 L 34 14 Q 44 14 44 24',
  },
]

/** Routing preferences: what the starter rules pick for each change of direction, and the proof on film. */
export default function Routing() {
  return (
    <Section id='routing' muted>
      <div className='grid gap-10 lg:grid-cols-2 lg:gap-16'>
        <div>
          <SectionHead
            title='The right fitting for the turn.'
            lead='A drain that drops needs a different bend than one that turns. Routing preferences know which way the pipe runs and pick from your list, top row first.'
          />
          <VideoClip video={BEND} className='mt-10' />
          <p className='text-muted-foreground mt-4 text-sm'>
            Select any fitting to see which rule chose it. Swap it by hand and your choice stays
            while it fits.
          </p>
        </div>
        <div className='bg-background ring-foreground/10 self-start overflow-hidden rounded-2xl ring-1'>
          <TapeBand className='h-1.5' />
          <div className='flex items-baseline justify-between gap-4 border-b px-5 py-4'>
            <h3 className='font-semibold'>PVC Sch 40 DWV</h3>
            <span className='text-muted-foreground text-sm'>Starter rules for a drain</span>
          </div>
          <ul className='divide-y'>
            {ROWS.map((row) => (
              <li key={row.change} className='flex items-center gap-5 px-5 py-4'>
                <svg viewBox='0 0 64 40' className='h-12 w-20 shrink-0' aria-hidden fill='none'>
                  <path
                    d={row.path}
                    stroke={SYSTEM_COLORS.sanitary}
                    strokeWidth={6}
                    strokeOpacity={row.branch ? 0.35 : 1}
                  />
                  {row.branch && (
                    <path d={row.branch} stroke={SYSTEM_COLORS.sanitary} strokeWidth={5} />
                  )}
                </svg>
                <div>
                  <div className='text-muted-foreground text-sm'>{row.change}</div>
                  <div className='font-medium'>{row.fitting}</div>
                </div>
              </li>
            ))}
          </ul>
          <p className='text-muted-foreground border-t px-5 py-4 text-sm'>
            Reorder the rows, limit them by size or system, or load your own fitting families.
            Ducts, conduit and cable tray have their own lists.
          </p>
        </div>
      </div>
    </Section>
  )
}
