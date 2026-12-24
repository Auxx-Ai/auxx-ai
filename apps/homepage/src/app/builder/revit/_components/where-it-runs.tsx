// apps/homepage/src/app/builder/revit/_components/where-it-runs.tsx

import { TapeBand } from '~/components/tape-mark'
import { AppIcon } from '../../_components/app-icon'
import { Section, SectionHead } from '../../_components/section'

const ON_YOUR_COMPUTER = [
  { icon: 'import-data', title: 'Read', text: 'Your browser reads the .rvt from your disk.' },
  { icon: 'recent', title: 'Convert', text: 'The older copy is written here, record by record.' },
  { icon: 'file-export', title: 'Export', text: 'Your design is written into the new file here.' },
  { icon: 'file-save', title: 'Save', text: 'The result goes to your downloads folder.' },
]

/** Where the work happens: the four steps on the user's computer, and the one download from us. */
export default function WhereItRuns() {
  return (
    <Section id='where' muted>
      <SectionHead
        title='The file stays on your computer.'
        lead='Opening, converting and exporting run on your machine. The Revit file is not uploaded to us for any of them.'
        className='mb-12'
      />
      <div className='grid items-stretch lg:grid-cols-[1fr_5rem_15rem]'>
        <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
          <TapeBand className='h-1.5' />
          <div className='p-6 md:p-8'>
            <h3 className='text-sm font-medium'>Your computer</h3>
            <ol className='mt-6 grid gap-x-6 gap-y-8 grid-cols-2 xl:grid-cols-4'>
              {ON_YOUR_COMPUTER.map((step) => (
                <li key={step.title}>
                  <AppIcon id={step.icon} className='size-10' />
                  <div className='mt-3 font-semibold'>{step.title}</div>
                  <p className='text-muted-foreground mt-1 text-sm'>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <svg
          viewBox='0 0 80 24'
          fill='none'
          aria-hidden
          className='text-muted-foreground mx-auto w-20 max-lg:my-10 max-lg:rotate-90 lg:my-auto'>
          <path d='M74 12H8M14 6l-6 6 6 6' stroke='currentColor' strokeWidth={2} />
        </svg>
        <div className='flex flex-col justify-center rounded-2xl border border-dashed p-6'>
          <h3 className='text-sm font-medium'>Our server</h3>
          <p className='text-muted-foreground mt-3 text-sm'>
            For an export, the app downloads a prepared Revit 2024 starting file. Your design is not
            sent back.
          </p>
        </div>
      </div>
      <p className='text-muted-foreground mt-6 max-w-2xl text-sm'>
        If you keep the imported design in a shared cloud project, that design is stored there like
        any other.
      </p>
    </Section>
  )
}
