// apps/homepage/src/app/builder/_components/format-list.tsx

import type { ReactNode } from 'react'
import { AppIcon } from './app-icon'
import { Section, SectionHead } from './section'

export interface FormatRow {
  name: string
  /** File extension or other short code. */
  code: string
  description: string
  icon?: string
}

/** A section with its heading at the left and one ruled row per file format or option. */
export function FormatSection({
  id,
  title,
  lead,
  rows,
  muted,
}: {
  id?: string
  title: ReactNode
  lead?: ReactNode
  rows: FormatRow[]
  muted?: boolean
}) {
  return (
    <Section id={id} muted={muted} className='grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16'>
      <SectionHead title={title} lead={lead} />
      <ul className='border-t'>
        {rows.map((row) => (
          <li
            key={row.name}
            className='grid items-center gap-x-6 gap-y-2 border-b py-5 sm:grid-cols-[12rem_1fr]'>
            <div className='flex items-center gap-3'>
              {row.icon && <AppIcon id={row.icon} className='size-8' />}
              <div>
                <div className='font-medium'>{row.name}</div>
                <div className='text-muted-foreground font-mono text-xs'>{row.code}</div>
              </div>
            </div>
            <p className='text-muted-foreground text-sm'>{row.description}</p>
          </li>
        ))}
      </ul>
    </Section>
  )
}
