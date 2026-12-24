// apps/homepage/src/app/builder/_components/icon-grid.tsx

import type { TapeApp } from '~/components/tape-mark'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { AppIcon } from './app-icon'

export interface IconItem {
  icon: string
  label: string
}

/** A panel of the apps' own tool icons with their names, like a ribbon opened flat. */
export function IconPanel({
  app = 'builder',
  groups,
  className,
}: {
  app?: TapeApp
  groups: { title: string; items: IconItem[] }[]
  className?: string
}) {
  return (
    <div
      className={cn(
        'bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1',
        className
      )}>
      <TapeBand apps={[app]} className='h-1.5' />
      <div className='divide-y'>
        {groups.map((group) => (
          <div key={group.title} className='grid gap-4 p-6 md:grid-cols-[9rem_1fr] md:p-8'>
            <h3 className='text-sm font-medium'>{group.title}</h3>
            <ul className='grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-5 lg:grid-cols-7'>
              {group.items.map((item) => (
                <li key={item.label} className='flex flex-col items-center gap-2 text-center'>
                  <AppIcon id={item.icon} className='size-9' />
                  <span className='text-muted-foreground text-xs text-balance'>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Features as icon, title and text, two to four across. */
export function FeatureGrid({
  features,
  columns = 3,
}: {
  features: { icon: string; title: string; description: string }[]
  columns?: 2 | 3 | 4
}) {
  return (
    <ul
      className={cn(
        'grid gap-x-10 gap-y-12 sm:grid-cols-2',
        columns === 3 && 'lg:grid-cols-3',
        columns === 4 && 'lg:grid-cols-4'
      )}>
      {features.map((feature) => (
        <li key={feature.title}>
          <AppIcon id={feature.icon} className='size-10' />
          <h3 className='mt-4 font-semibold'>{feature.title}</h3>
          <p className='text-muted-foreground mt-1.5 text-sm'>{feature.description}</p>
        </li>
      ))}
    </ul>
  )
}
