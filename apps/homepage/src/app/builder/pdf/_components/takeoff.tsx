// apps/homepage/src/app/builder/pdf/_components/takeoff.tsx

import Image from 'next/image'
import { TapeBand } from '~/components/tape-mark'
import { AppIcon } from '../../_components/app-icon'
import { Section, SectionHead } from '../../_components/section'
import { MoreLink } from './more-link'

/** The three conditions on the pictured sheet, with the totals the app shows for them. */
const CONDITIONS = [
  { icon: 'takeoff-area', name: 'Epoxy floor', color: '#2563eb', total: '565.50 ft²' },
  { icon: 'takeoff-linear', name: 'New partitions', color: '#16a34a', total: '28′-0″' },
  { icon: 'takeoff-count', name: 'Windows', color: '#ea580c', total: '8' },
]

/** A measured sheet beside the quantities that came off it. */
export default function Takeoff() {
  return (
    <Section
      id='takeoff'
      muted
      className='grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16'>
      <figure className='ring-foreground/10 overflow-hidden rounded-xl bg-white shadow-lg shadow-black/10 ring-1'>
        <Image
          src='/images/builder/pdf-takeoff-sheet.webp'
          alt='A floor plan with the shop floor filled blue, two partitions green and eight windows marked orange'
          width={1200}
          height={872}
          sizes='(max-width: 1024px) 100vw, 640px'
          className='block h-auto w-full'
        />
        <TapeBand apps={['pdf']} className='h-1.5' />
      </figure>
      <div>
        <SectionHead
          title='Measure it, and the total is kept.'
          lead='Set the page scale, then click along a wall or around a room. Add it to a condition and the quantity adds up as you go.'
        />
        <div className='bg-background ring-foreground/10 mt-8 overflow-hidden rounded-xl ring-1'>
          <p className='border-b px-5 py-3 text-sm font-semibold'>Quantities on this sheet</p>
          <ul className='divide-y'>
            {CONDITIONS.map((row) => (
              <li key={row.name} className='flex items-center gap-3 px-5 py-3.5'>
                <AppIcon id={row.icon} className='size-7' />
                <span
                  aria-hidden
                  className='size-2.5 rounded-full'
                  style={{ backgroundColor: row.color }}
                />
                <span className='text-sm'>{row.name}</span>
                <span className='ml-auto font-mono text-sm tabular-nums'>{row.total}</span>
              </li>
            ))}
          </ul>
        </div>
        <MoreLink href='/builder/pdf/takeoff'>Measuring and takeoff</MoreLink>
      </div>
    </Section>
  )
}
