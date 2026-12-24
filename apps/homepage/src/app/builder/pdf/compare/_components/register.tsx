// apps/homepage/src/app/builder/pdf/compare/_components/register.tsx

import { TapeBand } from '~/components/tape-mark'
import { AppIcon } from '../../../_components/app-icon'
import { Section, SectionHead } from '../../../_components/section'
import { REGISTER_ROWS } from '../_data'

const FIXES = [
  {
    icon: 'compare-previous',
    title: 'Same number, different drawing',
    description: 'Make it a new sheet instead of a revision.',
  },
  {
    icon: 'manage-links',
    title: 'New number, same drawing',
    description: 'Link it to the old sheet. The old number still finds it.',
  },
  {
    icon: 'export-spreadsheet',
    title: 'Transmittal log',
    description: 'Export the issues and their sheets as CSV or PDF.',
  },
]

/** The drawing register of the filmed project: every sheet, and the issues it came in. */
export default function Register() {
  return (
    <Section id='register' muted>
      <SectionHead
        title='Know which sheet is current.'
        lead='The drawing register fills itself from the title blocks. Every issue is kept, and the newest revision is the one that opens.'
        className='mb-12'
      />
      <div className='grid gap-10 lg:grid-cols-[1.7fr_1fr] lg:gap-14'>
        <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
          <TapeBand apps={['pdf']} className='h-1.5' />
          <table className='w-full text-left text-sm'>
            <thead className='text-muted-foreground'>
              <tr className='border-b'>
                <th className='py-3 pl-5 font-medium'>Sheet</th>
                <th className='py-3 font-medium max-sm:hidden'>Title</th>
                <th className='py-3 text-center font-medium'>Permit set</th>
                <th className='py-3 pr-5 text-center font-medium'>Bulletin 1</th>
              </tr>
            </thead>
            <tbody className='divide-y'>
              {REGISTER_ROWS.map((row) => (
                <tr key={row.sheet}>
                  <th className='py-3 pl-5 font-mono font-medium'>{row.sheet}</th>
                  <td className='max-sm:hidden'>{row.title}</td>
                  <td className='text-center'>
                    <Revision number={1} current={!row.revised} />
                  </td>
                  <td className='pr-5 text-center'>
                    {row.revised && <Revision number={2} current />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className='text-muted-foreground border-t px-5 py-3 text-xs'>
            Filled markers are current. A sheet missing from a bulletin keeps its last revision.
          </p>
        </div>
        <ul className='flex flex-col gap-8 self-center'>
          {FIXES.map((fix) => (
            <li key={fix.title} className='flex gap-4'>
              <AppIcon id={fix.icon} className='size-9' />
              <div>
                <h3 className='font-semibold'>{fix.title}</h3>
                <p className='text-muted-foreground mt-1 text-sm'>{fix.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  )
}

function Revision({ number, current }: { number: number; current?: boolean }) {
  return (
    <span
      className={
        current
          ? 'bg-foreground text-background inline-block rounded-md px-2 py-0.5 font-mono text-xs'
          : 'text-muted-foreground inline-block rounded-md border px-2 py-0.5 font-mono text-xs'
      }>
      #{number}
      <span className='sr-only'>{current ? ', current' : ', earlier'}</span>
    </span>
  )
}
