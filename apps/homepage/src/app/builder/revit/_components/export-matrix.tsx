// apps/homepage/src/app/builder/revit/_components/export-matrix.tsx

import { AppIcon } from '../../_components/app-icon'
import { Section, SectionHead } from '../../_components/section'
import { VideoClip } from '../../_components/video-clip'
import { EXPORT_CLIP, EXPORT_MATRIX, type Support } from '../_data'

const SUPPORT_ICON: Record<Support, string> = {
  Yes: 'check-found',
  Partial: 'check-assumed',
  No: 'check-excluded',
}

/** Export to .rvt: the clip and a plain table of what the file holds. */
export default function ExportMatrix() {
  return (
    <Section id='export'>
      <div className='grid items-end gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-14'>
        <SectionHead
          title='Send them your model as a .rvt.'
          lead='Pick a year from 2017 to 2024 and export. The export is in beta. The table below describes the first Auxx Builder release after 0.1.66; 0.1.66 itself writes less, mainly for rebar, columns and steel connections.'
        />
        <p className='text-muted-foreground'>
          When it finishes, a report counts what was written and gives a reason for everything
          simplified or skipped.
        </p>
      </div>
      <VideoClip video={EXPORT_CLIP} className='mt-12' />

      <table className='mt-16 w-full text-left text-sm md:mt-20'>
        <caption className='mb-6 text-left text-xl font-semibold'>What is written</caption>
        <thead className='text-muted-foreground max-md:sr-only'>
          <tr className='border-b'>
            <th scope='col' className='py-3 pr-6 font-medium'>
              Element
            </th>
            <th scope='col' className='w-28 py-3 pr-6 font-medium'>
              In the file
            </th>
            <th scope='col' className='py-3 pr-6 font-medium'>
              What Revit gets
            </th>
            <th scope='col' className='py-3 font-medium'>
              What to expect
            </th>
          </tr>
        </thead>
        <tbody>
          {EXPORT_MATRIX.map((row) => (
            <tr
              key={row.name}
              className='border-b align-middle max-md:grid max-md:grid-cols-[1fr_auto] max-md:gap-x-4 max-md:gap-y-1 max-md:py-4'>
              <th scope='row' className='font-medium md:w-64 md:py-3 md:pr-6'>
                <span className='flex items-center gap-3'>
                  <AppIcon id={row.icon} className='size-8' />
                  {row.name}
                </span>
              </th>
              <td className='md:py-3 md:pr-6'>
                <span className='flex items-center gap-2 font-medium max-md:h-8'>
                  <AppIcon id={SUPPORT_ICON[row.support]} className='size-5' />
                  {row.support}
                </span>
              </td>
              <td className='max-md:col-span-2 max-md:pl-11 md:py-3 md:pr-6'>{row.written}</td>
              <td className='text-muted-foreground max-md:col-span-2 max-md:pl-11 md:w-80 md:py-3'>
                {row.limit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  )
}
