// apps/homepage/src/app/builder/rebar/_components/segmented.tsx
'use client'

import { cn } from '~/lib/utils'

/** A row of choices with one picked, like the ones in the app's tool bars. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <fieldset className='flex flex-wrap items-center gap-x-3 gap-y-2'>
      <legend className='sr-only'>{label}</legend>
      <span aria-hidden className='text-muted-foreground text-sm'>
        {label}
      </span>
      <span className='bg-muted inline-flex rounded-lg p-1'>
        {options.map((option) => (
          <button
            key={option.value}
            type='button'
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              'focus-visible:ring-ring cursor-pointer rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none',
              option.value === value
                ? 'bg-background text-foreground ring-foreground/10 font-medium shadow-sm ring-1'
                : 'text-muted-foreground hover:text-foreground'
            )}>
            {option.label}
          </button>
        ))}
      </span>
    </fieldset>
  )
}
