// apps/homepage/src/app/builder/pdf/markup/_components/stamps.tsx

import { STAMPS } from '../_data'

/** The six standard stamps as the app draws them: bold capitals in a double border. */
export default function Stamps() {
  return (
    <ul className='flex flex-wrap items-center gap-4 rounded-xl border bg-white p-6 md:gap-6 md:p-8'>
      {STAMPS.map((stamp) => (
        <li
          key={stamp.text}
          className='border-2 p-[3px]'
          style={{ borderColor: stamp.color, color: stamp.color }}>
          <span className='block border border-current px-3 py-1.5 text-sm font-bold sm:text-base'>
            {stamp.text}
          </span>
        </li>
      ))}
    </ul>
  )
}
