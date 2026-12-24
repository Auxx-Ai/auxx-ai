// apps/homepage/src/app/builder/pdf/_components/tour.tsx

import Image from 'next/image'
import { TAPE_ACCENT, TapeBand } from '~/components/tape-mark'
import { Section, SectionHead } from '../../_components/section'

/** Dot positions are percentages of the screenshot. */
const PARTS = [
  {
    x: 36.8,
    y: 13.4,
    title: 'Ribbon',
    text: 'Tabs for markup, measure, takeoff, document and view, with shortcuts on the buttons.',
  },
  {
    x: 12.8,
    y: 25.4,
    title: 'Pages',
    text: 'Every sheet with its thumbnail, name and scale. Drag to reorder.',
  },
  {
    x: 21.2,
    y: 20.8,
    title: 'Selection bar',
    text: 'The tools and styles for whatever you selected.',
  },
  {
    x: 88.4,
    y: 18.1,
    title: 'Inspector',
    text: 'Size, scale, color and units of the selected markup.',
  },
  {
    x: 31.7,
    y: 59.4,
    title: 'Sheet',
    text: 'The drawing, with takeoff and markups on top.',
  },
  {
    x: 9.7,
    y: 63.8,
    title: 'Conditions',
    text: 'What you are taking off, with a running total for each.',
  },
  {
    x: 55.6,
    y: 76.6,
    title: 'Markups List',
    text: 'Every mark as a row. Click one to jump to it.',
  },
  {
    x: 58.7,
    y: 97.4,
    title: 'Status bar',
    text: 'Page, page scale, zoom and units.',
  },
]

function Dot({ number, className }: { number: number; className?: string }) {
  return (
    <span
      className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold text-white ring-2 ring-white ${className ?? ''}`}
      style={{ backgroundColor: TAPE_ACCENT.pdf }}>
      {number}
    </span>
  )
}

/** The app window with its parts numbered, and the key under it. */
export default function Tour() {
  return (
    <Section id='tour'>
      <SectionHead
        title='One window, everything in reach.'
        lead='Open any PDF that is not password protected. It runs in the browser or as a desktop app.'
        className='mb-12'
      />
      <figure className='ring-foreground/10 overflow-hidden rounded-xl bg-white shadow-xl shadow-black/10 ring-1'>
        <TapeBand apps={['pdf']} className='h-1.5' />
        <div className='relative'>
          <Image
            src='/images/builder/pdf-tour.webp'
            alt='Auxx PDF with a floor plan open, a measured shop floor selected and the Markups List below'
            width={2400}
            height={1350}
            sizes='(max-width: 1280px) 100vw, 1200px'
            className='block h-auto w-full'
          />
          {PARTS.map((part, index) => (
            <span
              key={part.title}
              aria-hidden
              className='absolute -translate-x-1/2 -translate-y-1/2 max-sm:hidden'
              style={{ left: `${part.x}%`, top: `${part.y}%` }}>
              <Dot number={index + 1} className='shadow-md shadow-black/30' />
            </span>
          ))}
        </div>
      </figure>
      <ol className='mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4'>
        {PARTS.map((part, index) => (
          <li key={part.title} className='flex gap-3'>
            <Dot number={index + 1} className='shrink-0 ring-0' />
            <div>
              <h3 className='text-sm leading-6 font-semibold'>{part.title}</h3>
              <p className='text-muted-foreground mt-0.5 text-sm'>{part.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  )
}
