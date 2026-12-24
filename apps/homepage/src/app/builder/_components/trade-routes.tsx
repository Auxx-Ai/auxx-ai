// apps/homepage/src/app/builder/_components/trade-routes.tsx

import Link from 'next/link'
import { TapeBand } from '~/components/tape-mark'
import { ROUTES } from '../_data/hub'
import { AppIcon } from './app-icon'
import { Section, SectionHead } from './section'

/** One tape line per trade, stopping at the pages that trade uses in order. */
export default function TradeRoutes() {
  return (
    <Section id='trades'>
      <SectionHead title='Find your way in.' lead='Pick your trade and follow the line.' />
      <div className='mt-14 space-y-14'>
        {ROUTES.map((route) => (
          <div
            key={route.trade}
            className='grid gap-6 lg:grid-cols-[13rem_1fr] lg:items-center lg:gap-10'>
            <div>
              <h3 className='text-2xl font-semibold'>{route.trade}</h3>
              <p className='text-muted-foreground mt-1'>{route.job}</p>
            </div>
            <div className='relative'>
              <TapeBand
                apps={[route.app]}
                className='absolute inset-x-0 top-8 h-5 -translate-y-1/2 max-sm:hidden'
              />
              <TapeBand
                apps={[route.app]}
                vertical
                className='absolute inset-y-0 left-8 w-5 -translate-x-1/2 sm:hidden'
              />
              <ol className='relative grid gap-4 sm:grid-cols-4 sm:pl-8'>
                {route.stops.map((stop) => (
                  <li key={stop.href}>
                    <Link href={stop.href} className='group flex gap-4 sm:flex-col sm:gap-3'>
                      <span className='bg-card ring-foreground/15 flex size-16 shrink-0 items-center justify-center rounded-2xl shadow-md ring-1 transition-transform group-hover:-translate-y-0.5'>
                        <AppIcon id={stop.icon} className='size-9' />
                      </span>
                      <span className='self-center sm:self-start'>
                        <span className='block font-medium'>{stop.title}</span>
                        <span className='text-muted-foreground block text-sm underline-offset-4 group-hover:underline'>
                          {stop.page}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}
