// apps/homepage/src/app/builder/pdf/_components/markup.tsx

import Image from 'next/image'
import { TapeBand } from '~/components/tape-mark'
import { AppIcon } from '../../_components/app-icon'
import { Section, SectionHead } from '../../_components/section'
import { MoreLink } from './more-link'

const ROWS = [
  { icon: 'cloud', subject: 'Cloud', page: 'A-101', status: 'None', note: 'Tool room' },
  { icon: 'callout', subject: 'Callout', page: 'A-101', status: 'Accepted', note: 'Move crib' },
  { icon: 'note', subject: 'Note', page: 'S-201', status: 'Completed', note: 'Base plate size?' },
  { icon: 'stamp', subject: 'Stamp', page: 'A-201', status: 'None', note: 'Reviewed' },
  { icon: 'highlighter-pen', subject: 'Highlight', page: 'E-101', status: 'Rejected', note: '' },
]

const DOT: Record<string, string> = {
  None: 'bg-foreground/20',
  Accepted: 'bg-emerald-500',
  Completed: 'bg-blue-500',
  Rejected: 'bg-red-500',
}

/** A marked-up sheet with the list of its markups laid over the corner, as the app docks it. */
export default function Markup() {
  return (
    <Section id='markup'>
      <div className='grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-end lg:gap-16'>
        <SectionHead title='Mark it up. Keep track of every mark.' />
        <div>
          <p className='text-muted-foreground text-lg'>
            Clouds, callouts, stamps, highlights and photos, right on the drawing. Every one lands
            in a list with its page, author, status and comments, so nothing waits on a sheet nobody
            opened.
          </p>
          <MoreLink href='/builder/pdf/markup'>All the markup tools</MoreLink>
        </div>
      </div>
      <div className='relative mt-12 lg:pb-36'>
        <figure className='ring-foreground/10 overflow-hidden rounded-xl shadow-lg shadow-black/10 ring-1 lg:mr-24'>
          <Image
            src='/images/builder/pdf-markup-sheet.webp'
            alt='A cloud around the tool room with a callout to the framing sheet'
            width={1600}
            height={800}
            sizes='(max-width: 1024px) 100vw, 960px'
            className='block h-auto w-full'
          />
          <TapeBand apps={['pdf']} className='h-1.5' />
        </figure>
        <div className='bg-card ring-foreground/10 overflow-hidden rounded-xl shadow-xl shadow-black/10 ring-1 max-lg:mt-4 lg:absolute lg:right-0 lg:bottom-0 lg:w-[32rem]'>
          <div className='flex items-center justify-between border-b px-4 py-3 text-sm'>
            <span className='font-semibold'>Markups List</span>
            <span className='text-muted-foreground'>Sort, filter, export CSV</span>
          </div>
          <table className='w-full text-left text-sm'>
            <thead className='text-muted-foreground text-xs'>
              <tr className='*:px-4 *:py-2 *:font-normal'>
                <th scope='col'>Subject</th>
                <th scope='col'>Page</th>
                <th scope='col'>Status</th>
                <th scope='col' className='max-sm:hidden'>
                  Comment
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.subject} className='border-t *:px-4 *:py-2'>
                  <td>
                    <span className='flex items-center gap-2'>
                      <AppIcon id={row.icon} className='size-5' />
                      {row.subject}
                    </span>
                  </td>
                  <td className='font-mono text-xs'>{row.page}</td>
                  <td>
                    <span className='flex items-center gap-2'>
                      <span aria-hidden className={`size-2 rounded-full ${DOT[row.status]}`} />
                      {row.status}
                    </span>
                  </td>
                  <td className='text-muted-foreground max-sm:hidden'>{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Section>
  )
}
