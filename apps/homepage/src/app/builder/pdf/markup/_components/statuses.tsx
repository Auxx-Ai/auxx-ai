// apps/homepage/src/app/builder/pdf/markup/_components/statuses.tsx

import { STATUSES } from '../_data'
import { StatusDot } from './status-dot'

/** The five statuses side by side on one rail, in the order the app lists them. */
export default function Statuses() {
  return (
    <ol className='grid border-t sm:grid-cols-5'>
      {STATUSES.map((status) => (
        <li
          key={status.name}
          className='flex gap-4 border-b py-4 sm:block sm:border-b-0 sm:border-l sm:px-5 sm:pt-5 sm:pb-2 sm:first:border-l-0 sm:first:pl-0'>
          <div className='flex w-28 shrink-0 items-center gap-2 font-semibold sm:w-auto'>
            <StatusDot status={status.name} />
            {status.name}
          </div>
          <p className='text-muted-foreground text-sm sm:mt-2'>{status.note}</p>
        </li>
      ))}
    </ol>
  )
}
