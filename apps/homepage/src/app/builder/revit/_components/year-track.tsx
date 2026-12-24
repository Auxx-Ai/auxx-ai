// apps/homepage/src/app/builder/revit/_components/year-track.tsx
'use client'

import { useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { AppIcon } from '../../_components/app-icon'
import { YEAR_STEPS } from '../_data'

const YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]
const position = (year: number) => `${((year - 2017) / (YEARS.length - 1)) * 100}%`

/** A row of years to choose one from. */
function YearPicker({
  label,
  years,
  value,
  onChange,
}: {
  label: string
  years: number[]
  value: number
  onChange: (year: number) => void
}) {
  return (
    <label className='flex items-center gap-3 text-sm font-medium'>
      {label}
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className='bg-background focus-visible:ring-ring h-9 rounded-md border px-2.5 text-sm font-medium tabular-nums focus-visible:ring-2 focus-visible:outline-none'>
        {years.map((year) => (
          <option key={year} value={year}>
            Revit {year}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Pick the file's year and theirs: the panel lists what each year on the way back leaves out. */
export default function YearTrack() {
  const [from, setFrom] = useState(2024)
  const [to, setTo] = useState(2021)
  const steps = YEAR_STEPS.filter((step) => step.from <= from && step.from > to)

  return (
    <div className='bg-background ring-foreground/10 mt-16 overflow-hidden rounded-2xl ring-1 md:mt-20'>
      <TapeBand className='h-1.5' />
      <div className='p-6 md:p-8'>
        <div className='flex flex-wrap items-center justify-between gap-x-8 gap-y-4'>
          <h3 className='text-xl font-semibold'>What each year back leaves out</h3>
          <div className='flex flex-wrap gap-x-6 gap-y-3'>
            <YearPicker
              label='Your file'
              years={YEARS.slice(1).reverse()}
              value={from}
              onChange={(year) => {
                setFrom(year)
                if (to >= year) setTo(year - 1)
              }}
            />
            <YearPicker
              label='Their Revit'
              years={YEARS.filter((year) => year < from).reverse()}
              value={to}
              onChange={setTo}
            />
          </div>
        </div>

        <div aria-hidden className='relative mx-4 mt-10 mb-12 h-3'>
          <div className='bg-muted absolute inset-x-0 top-1 h-1 rounded-full' />
          <div
            className='absolute top-0 transition-all duration-300 motion-reduce:transition-none'
            style={{ left: position(to), right: `calc(100% - ${position(from)})` }}>
            <TapeBand className='h-3 overflow-hidden rounded-xs' />
          </div>
          {YEARS.map((year) => (
            <span
              key={year}
              className={cn(
                'absolute top-6 -translate-x-1/2 text-xs tabular-nums',
                year === from || year === to
                  ? 'text-foreground font-semibold'
                  : 'text-muted-foreground max-sm:hidden'
              )}
              style={{ left: position(year) }}>
              {year}
            </span>
          ))}
        </div>

        <div className='text-muted-foreground hidden gap-x-8 pb-2 text-xs font-medium md:grid md:grid-cols-[8rem_1fr_1fr]'>
          <span>Step</span>
          <span>Left out</span>
          <span>Kept in a simpler form</span>
        </div>
        <ol className='border-t' aria-live='polite'>
          {steps.map((step) => (
            <li
              key={step.from}
              className='grid gap-x-8 gap-y-3 border-b py-4 last:border-b-0 md:grid-cols-[8rem_1fr_1fr]'>
              <div className='font-medium tabular-nums'>
                {step.from} to {step.from - 1}
              </div>
              <ChangeList icon='check-excluded' title='Left out' items={step.out} />
              <ChangeList icon='check-assumed' title='Simplified' items={step.simpler} />
            </li>
          ))}
        </ol>
        <p className='text-muted-foreground mt-4 text-sm'>
          The main losses we found converting sample projects. Your file’s own list comes with the
          copy.
        </p>
      </div>
    </div>
  )
}

function ChangeList({ icon, title, items }: { icon: string; title: string; items: string[] }) {
  return (
    <div className='flex gap-2.5 text-sm'>
      <AppIcon id={icon} className='mt-px size-4.5' />
      <div>
        <span className='sr-only'>{title}: </span>
        <ul className='text-muted-foreground space-y-1'>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
