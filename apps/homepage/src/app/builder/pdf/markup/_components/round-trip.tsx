// apps/homepage/src/app/builder/pdf/markup/_components/round-trip.tsx

import { TapeBand } from '~/components/tape-mark'
import { AppIcon } from '../../../_components/app-icon'
import { ROUND_TRIP } from '../_data'

/** What a marked-up PDF brings in and what an export writes, row by row, limits included. */
export default function RoundTrip() {
  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <TapeBand apps={['pdf']} className='h-1.5' />
      <table className='block w-full text-left md:table'>
        <thead className='max-md:sr-only'>
          <tr className='border-b text-sm'>
            <th className='w-[26%] p-5 font-medium'>
              <span className='sr-only'>Markup</span>
            </th>
            <th className='p-5 font-semibold'>Comes in</th>
            <th className='border-l p-5 font-semibold'>Goes out</th>
          </tr>
        </thead>
        <tbody className='block divide-y md:table-row-group'>
          {ROUND_TRIP.map((row) => (
            <tr key={row.name} className='block align-top max-md:p-5 md:table-row'>
              <th scope='row' className='block font-medium md:table-cell md:p-5'>
                <span className='flex items-center gap-3'>
                  <AppIcon id={row.icon} className='size-8' />
                  <span>
                    {row.name}
                    {row.limit && (
                      <span className='text-muted-foreground block text-xs font-normal'>
                        With a limit
                      </span>
                    )}
                  </span>
                </span>
              </th>
              <td className='text-muted-foreground block text-sm max-md:mt-3 md:table-cell md:p-5'>
                <span className='text-foreground font-medium md:hidden'>In: </span>
                {row.into}
              </td>
              <td className='text-muted-foreground block text-sm max-md:mt-2 md:table-cell md:border-l md:p-5'>
                <span className='text-foreground font-medium md:hidden'>Out: </span>
                {row.out}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
