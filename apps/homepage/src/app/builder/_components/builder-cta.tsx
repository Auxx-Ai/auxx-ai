// apps/homepage/src/app/builder/_components/builder-cta.tsx

import Link from 'next/link'
import { type TapeApp, TapeBand, TapeMark } from '~/components/tape-mark'
import { Button } from '~/components/ui/button'
import { BUILDER_APP_URL } from '../_data/content'

/** The closing call to action, under one tape band of the page's apps. */
export default function BuilderCta({
  title = 'Plan, measure and price your next project.',
  apps = ['builder', 'pdf', 'estimator'],
}: {
  title?: string
  apps?: TapeApp[]
}) {
  return (
    <section className='border-b'>
      <TapeBand apps={apps} className='h-2' />
      <div className='mx-auto max-w-3xl px-6 py-24 text-center'>
        <div className='flex justify-center gap-2'>
          {apps.map((app) => (
            <TapeMark key={app} app={app} className='size-8' />
          ))}
        </div>
        <h2 className='mt-6 text-balance text-4xl font-semibold md:text-5xl'>{title}</h2>
        <p className='text-muted-foreground mt-4 text-lg'>Free · No install · No credit card</p>
        <Button asChild size='lg' className='mt-8'>
          <Link href={BUILDER_APP_URL}>Open Auxx Builder</Link>
        </Button>
      </div>
    </section>
  )
}
