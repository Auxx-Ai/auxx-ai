// apps/homepage/src/app/builder/drawings/_components/sheet-callouts.tsx

import Image from 'next/image'
import { TapeBand } from '~/components/tape-mark'
import { SHEET_CALLOUTS } from '../_data'

function Marker({ number }: { number: number }) {
  return (
    <span className='bg-foreground text-background flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums'>
      {number}
    </span>
  )
}

/** Sheet A-101 as Builder exported it, with numbers on its parts and what each one is. */
export function SheetCallouts() {
  return (
    <div>
      <figure className='ring-foreground/10 overflow-hidden rounded-xl bg-white shadow-lg shadow-black/10 ring-1'>
        <div className='relative'>
          <Image
            src='/images/builder/drawings-sheet.webp'
            alt='Sheet A-101 of a small workshop building, with a plan, a section, door, window and room schedules and a title block'
            width={2170}
            height={1390}
            sizes='(max-width: 1152px) 100vw, 1104px'
            className='block h-auto w-full'
          />
          {SHEET_CALLOUTS.map((callout, i) => (
            <span
              key={callout.title}
              aria-hidden='true'
              style={{ left: `${callout.x}%`, top: `${callout.y}%` }}
              className='absolute -translate-x-1/2 -translate-y-1/2 max-sm:scale-75 [&>span]:bg-blue-600 [&>span]:text-white'>
              <Marker number={i + 1} />
            </span>
          ))}
        </div>
        <TapeBand className='h-1.5' />
      </figure>
      <ol className='mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-5'>
        {SHEET_CALLOUTS.map((callout, i) => (
          <li key={callout.title} className='flex gap-3 lg:flex-col'>
            <Marker number={i + 1} />
            <div>
              <h3 className='text-sm font-semibold'>{callout.title}</h3>
              <p className='text-muted-foreground mt-1 text-sm'>{callout.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
