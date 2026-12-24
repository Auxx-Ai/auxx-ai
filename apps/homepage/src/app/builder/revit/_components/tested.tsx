// apps/homepage/src/app/builder/revit/_components/tested.tsx

import { AppIcon } from '../../_components/app-icon'
import { Section, SectionHead } from '../../_components/section'
import { CHECKS } from '../_data'

/** What has been tested, with what, and what has not. */
export default function Tested() {
  return (
    <Section id='tested'>
      <SectionHead
        title='What we have checked, and what we have not.'
        lead='Open every file in the Revit it is meant for before you send it on.'
        className='mb-12'
      />
      <div className='grid gap-x-10 gap-y-10 lg:grid-cols-3'>
        {CHECKS.map((check) => (
          <div key={check.name} className='border-t pt-5'>
            <h3 className='text-lg font-semibold'>{check.name}</h3>
            <p className='text-muted-foreground mt-1 text-sm'>Revit {check.years}</p>
            <ul className='mt-5 space-y-3 text-sm'>
              <li className='flex gap-3'>
                <AppIcon id='check-found' className='size-5' />
                {check.done}
              </li>
              <li className='flex gap-3'>
                <AppIcon id='check-open' className='size-5' />
                <span className='text-muted-foreground'>{check.open}</span>
              </li>
            </ul>
          </div>
        ))}
      </div>
    </Section>
  )
}
