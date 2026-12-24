// apps/homepage/src/app/builder/pdf/_components/bluebeam.tsx

import { TapeBand } from '~/components/tape-mark'
import { Section, SectionHead } from '../../_components/section'
import { BLUEBEAM } from '../_data'

const COLUMNS = 'md:grid-cols-[1.1fr_1.3fr_1.3fr]'

/** What survives the trip from a Bluebeam file into Auxx PDF and back out. */
export default function Bluebeam() {
  return (
    <Section id='bluebeam' muted>
      <SectionHead
        title='Works with files from Bluebeam.'
        lead='Open a PDF someone marked up and their markups are yours to edit. Yours go back as standard PDF annotations.'
        className='mb-12'
      />
      <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
        <TapeBand apps={['pdf']} className='h-1.5' />
        <div
          aria-hidden
          className={`hidden gap-x-8 border-b px-6 py-4 text-sm font-semibold md:grid ${COLUMNS}`}>
          <span>In the file</span>
          <span>In Auxx PDF</span>
          <span>In the PDF you export</span>
        </div>
        <ul className='divide-y'>
          {BLUEBEAM.map((row) => (
            <li key={row.item} className={`grid gap-x-8 gap-y-1.5 px-6 py-4 text-sm ${COLUMNS}`}>
              <span className='font-medium'>
                {row.item}
                {row.limited && (
                  <span className='text-muted-foreground ml-2 rounded-full border px-2 py-0.5 text-[11px] font-normal whitespace-nowrap'>
                    Limited
                  </span>
                )}
              </span>
              <span className='text-muted-foreground'>
                <span className='text-foreground md:sr-only'>In Auxx PDF: </span>
                {row.comesIn}
              </span>
              <span className='text-muted-foreground'>
                <span className='text-foreground md:sr-only'>Exported: </span>
                {row.goesOut}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className='text-muted-foreground mt-4 text-sm'>
        Bluebeam is a trademark of its owner. Auxx PDF is a separate product and is not affiliated
        with it.
      </p>
    </Section>
  )
}
