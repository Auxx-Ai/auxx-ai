// apps/homepage/src/app/builder/revit/_components/familiar.tsx

import { cn } from '~/lib/utils'
import { Section, SectionHead } from '../../_components/section'
import { OTHER_KEYS, SAME_KEYS } from '../_data'

/** A two-letter shortcut as two keycaps. */
function Keys({ keys, muted }: { keys: string; muted?: boolean }) {
  return (
    <kbd className='inline-flex gap-1 font-sans'>
      {[...keys].map((key, i) => (
        <span
          key={`${key}${i === 0 ? '-first' : '-second'}`}
          className={cn(
            'bg-background flex size-8 items-center justify-center rounded-md border border-b-2 text-sm font-semibold',
            muted && 'text-muted-foreground bg-muted'
          )}>
          {key}
        </span>
      ))}
    </kbd>
  )
}

/** The Revit shortcuts that work the same in Builder, and the ones that differ. */
export default function Familiar() {
  return (
    <Section id='shortcuts'>
      <div className='grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-16'>
        <div>
          <SectionHead
            title='Your fingers already know it.'
            lead='Levels, types, families, view templates and worksets mean what you expect. So do most two-letter shortcuts.'
          />
          <h3 className='mt-10 font-semibold'>These two differ</h3>
          <ul className='mt-4 space-y-3'>
            {OTHER_KEYS.map((row) => (
              <li key={row.name} className='flex items-center gap-3 text-sm'>
                <span className='w-12 font-medium'>{row.name}</span>
                <span className='sr-only'>in Revit</span>
                <Keys keys={row.revit} muted />
                <span className='text-muted-foreground'>is</span>
                <Keys keys={row.builder} />
                <span className='text-muted-foreground'>here</span>
              </li>
            ))}
          </ul>
          <p className='text-muted-foreground mt-6 text-sm'>
            Pick the Revit keymap in the preferences to get Revit’s keys for these too. You can also
            import your own KeyboardShortcuts.xml from Revit.
          </p>
        </div>
        <div className='divide-y border-y'>
          {SAME_KEYS.map((group) => (
            <div key={group.title} className='grid gap-4 py-6 sm:grid-cols-[6rem_1fr]'>
              <h3 className='text-sm font-medium sm:pt-1.5'>{group.title}</h3>
              <ul className='grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3'>
                {group.keys.map(([keys, label]) => (
                  <li key={keys} className='flex items-center gap-3 text-sm'>
                    <Keys keys={keys} />
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </Section>
  )
}
