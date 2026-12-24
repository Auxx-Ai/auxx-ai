// apps/homepage/src/app/builder/pdf/_components/compare.tsx

import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { Section, SectionHead } from '../../_components/section'
import { MoreLink } from './more-link'

const RED = '#dc2626'
const GREEN = '#16a34a'

type Mode = 'before' | 'after' | 'overlay'

/** One partition with a door, in the sketch's own 240 × 170 space. */
const wall = (x: number) => `M ${x} 14 V 84 M ${x + 6} 14 V 84`
const SHARED =
  'M 14 14 H 226 V 156 H 134 M 106 156 H 14 V 14 M 20 20 H 220 V 150 H 134 M 106 150 H 20 Z M 20 84 H 40 M 62 84 H 178 M 200 84 H 220 M 20 90 H 40 M 62 90 H 178 M 200 90 H 220 M 106 150 V 156 M 134 150 V 156'
const BENCH = 'M 30 130 H 84 V 144 H 30 Z'
const NEW_BENCH = 'M 150 104 H 208 V 120 H 150 Z'

function Plan({ mode }: { mode: Mode }) {
  const overlay = mode === 'overlay'
  const old = overlay ? RED : 'currentColor'
  const added = overlay ? GREEN : 'currentColor'
  return (
    <svg viewBox='0 0 240 170' fill='none' strokeWidth={1.4} className='block w-full' aria-hidden>
      <path d={SHARED} stroke='currentColor' />
      {mode !== 'after' && <path d={`${wall(96)} ${BENCH}`} stroke={old} />}
      {mode !== 'before' && <path d={`${wall(140)} ${NEW_BENCH}`} stroke={added} />}
      <g fontSize={8} fontWeight={600} textAnchor='middle' fill='currentColor'>
        <text x={mode === 'before' ? 58 : 56} y={54}>
          OFFICE
        </text>
        <text x={182} y={54}>
          TOOLS
        </text>
        <text x={118} y={128}>
          SHOP
        </text>
      </g>
    </svg>
  )
}

const SHEETS: { mode: Mode; title: string; note: string }[] = [
  { mode: 'before', title: 'A-101, rev 1', note: 'What you priced' },
  { mode: 'after', title: 'A-101, rev 2', note: 'What they sent' },
  { mode: 'overlay', title: 'Overlay', note: 'Red is gone, green is new' },
]

/** What an overlay does, drawn: the same sheet twice, then both on top of each other. */
export default function Compare() {
  return (
    <Section id='compare'>
      <div className='grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-end lg:gap-16'>
        <SectionHead title='See what changed since the last set.' />
        <div>
          <p className='text-muted-foreground text-lg'>
            Compare puts a cloud on each change and lists them all. Overlay lays one sheet over the
            other in two colors. Batch Link turns callouts into links, so “see S-201” takes you
            there.
          </p>
          <MoreLink href='/builder/pdf/compare'>Compare and drawing sets</MoreLink>
        </div>
      </div>
      <div className='mt-12 grid gap-4 md:grid-cols-[1fr_1fr_1.35fr] md:items-end'>
        {SHEETS.map(({ mode, title, note }) => (
          <figure
            key={mode}
            className={cn(
              'bg-card ring-foreground/10 overflow-hidden rounded-xl ring-1',
              mode === 'overlay' && 'shadow-lg shadow-black/10'
            )}>
            <div className='p-4'>
              <Plan mode={mode} />
            </div>
            {mode === 'overlay' && <TapeBand apps={['pdf']} className='h-1.5' />}
            <figcaption className='flex items-baseline justify-between gap-3 border-t px-4 py-3 text-sm'>
              <span className='font-medium'>{title}</span>
              <span className='text-muted-foreground'>{note}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <p className='text-muted-foreground mt-4 text-sm'>
        Drawn for this page. In the app you see your own two sheets.
      </p>
    </Section>
  )
}
