// apps/homepage/src/app/builder/pdf/takeoff/_components/workbook.tsx

import { Section, SectionHead } from '../../../_components/section'
import { VideoClip } from '../../../_components/video-clip'
import { WORK_ITEMS, WORKBOOK_VIDEO } from '../_data'

/** The clip beside its heading, over the two families' work items as a printed takeoff sheet. */
export default function Workbook() {
  return (
    <Section id='workbook'>
      <div className='grid items-center gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-14'>
        <SectionHead
          title='The workbook does the second half.'
          lead='A wall is forms, concrete, pumping, cure and rebar. The workbook works them out from the takeoff, with a tab per kind of work and a summary on top.'
        />
        <VideoClip video={WORKBOOK_VIDEO} app='pdf' />
      </div>
      <div className='mt-14 grid gap-x-14 gap-y-10 md:grid-cols-2'>
        {WORK_ITEMS.map((table) => (
          <table key={table.family} className='w-full self-start'>
            <caption className='mb-3 text-left'>
              <span className='text-xl font-semibold'>{table.family}</span>
              <span className='text-muted-foreground ml-3 text-sm'>{table.from}</span>
            </caption>
            <thead className='sr-only'>
              <tr>
                <th scope='col'>Work item</th>
                <th scope='col'>Quantity</th>
                <th scope='col'>Unit</th>
              </tr>
            </thead>
            <tbody className='border-t'>
              {table.rows.map(([item, quantity, unit]) => (
                <tr key={item} className='border-b'>
                  <th scope='row' className='py-3 text-left font-normal'>
                    {item}
                  </th>
                  <td className='py-3 text-right font-medium tabular-nums'>{quantity}</td>
                  <td className='text-muted-foreground w-10 py-3 pl-2 text-sm'>{unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      <p className='text-muted-foreground mt-6 max-w-2xl text-sm'>
        Quantities from the sample foundation in the film, with the Concrete starter’s waste and
        rebar allowances. Change any of them to match how your crew builds.
      </p>
    </Section>
  )
}
