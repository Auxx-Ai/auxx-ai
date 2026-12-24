// apps/homepage/src/app/builder/pdf/takeoff/_components/conditions.tsx

import { ArrowRight } from 'lucide-react'
import { TapeBand } from '~/components/tape-mark'
import { AppIcon } from '../../../_components/app-icon'
import { FeatureGrid } from '../../../_components/icon-grid'
import { Section, SectionHead } from '../../../_components/section'
import { CONDITION, SORTING } from '../_data'

/** One condition laid open, from its fields through its formulas, over the ways to sort many. */
export default function Conditions() {
  return (
    <Section id='conditions'>
      <SectionHead
        title='One condition, all its quantities.'
        lead='A condition holds the sizes and formulas for a kind of work. This is the wall from the film.'
        className='mb-12'
      />
      <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
        <TapeBand apps={['pdf']} className='h-1.5' />
        <div className='flex items-center gap-4 border-b p-5 md:px-8'>
          <AppIcon id='takeoff-linear' className='size-10' />
          <div>
            <div className='font-semibold'>{CONDITION.name}</div>
            <div className='text-muted-foreground text-sm'>{CONDITION.family}</div>
          </div>
        </div>
        <div className='grid items-center md:grid-cols-[1fr_auto_1.1fr]'>
          <dl className='divide-y px-5 md:px-8 md:py-4'>
            {CONDITION.fields.map((field) => (
              <div key={field.label} className='flex items-baseline gap-4 py-3'>
                <dt className='w-24 text-sm'>{field.label}</dt>
                <dd className='flex flex-1 items-baseline justify-between gap-3'>
                  <span className='font-medium tabular-nums'>{field.value}</span>
                  <span className='text-muted-foreground text-right text-xs'>{field.source}</span>
                </dd>
              </div>
            ))}
          </dl>
          <ArrowRight
            aria-hidden
            className='text-muted-foreground mx-auto size-6 max-md:my-2 max-md:rotate-90 md:mr-6'
          />
          <dl className='bg-muted/60 h-full space-y-6 p-5 md:border-l md:p-8'>
            {CONDITION.results.map((result) => (
              <div key={result.label}>
                <dt className='flex flex-wrap items-baseline justify-between gap-x-4'>
                  <span className='text-sm font-medium'>{result.label}</span>
                  <span className='text-muted-foreground font-mono text-xs'>{result.formula}</span>
                </dt>
                <dd className='mt-1 text-3xl font-semibold tabular-nums'>
                  {result.value}
                  <span className='text-muted-foreground ml-1.5 text-base font-normal'>
                    {result.unit}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <h3 className='mt-16 mb-10 text-2xl font-semibold md:mt-20'>Then sort it the way you bid.</h3>
      <FeatureGrid features={SORTING} />
    </Section>
  )
}
