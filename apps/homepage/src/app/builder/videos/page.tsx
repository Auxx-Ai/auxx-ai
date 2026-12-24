// apps/homepage/src/app/builder/videos/page.tsx

import { TapeStripes } from '~/components/tape-mark'
import BuilderCta from '../_components/builder-cta'
import { BuilderPage, builderMetadata } from '../_components/builder-page'
import { FilmShelf } from '../_components/film-shelf'
import { MorePages } from '../_components/more-pages'
import { TapeSweep } from '../_components/tape-sweep'
import { FILMS } from '../_data/library'

export const metadata = builderMetadata(
  '/builder/videos',
  'Videos of Auxx Builder at work | Auxx Builder',
  'Watch buildings, steel, rebar, pipes and takeoffs made in Auxx Builder, PDF and Estimator. Real screen recordings with chapters.'
)

export default function BuilderVideosPage() {
  return (
    <BuilderPage name='Videos'>
      <section className='bg-muted relative overflow-hidden border-b pt-32 pb-16 md:pb-24'>
        <TapeSweep className='max-md:hidden' />
        <div className='relative mx-auto max-w-6xl px-6'>
          <span className='text-muted-foreground inline-flex items-center gap-1 text-sm font-medium'>
            <TapeStripes />
            Auxx Builder videos
          </span>
          <h1 className='mt-4 max-w-2xl text-balance text-4xl font-semibold md:text-5xl lg:text-6xl'>
            Pick a tape. <span className='text-foreground/50'>Press play.</span>
          </h1>
          <p className='text-muted-foreground mt-4 mb-12 max-w-md text-balance text-lg'>
            Every film is the real app on a real screen. Skip to a chapter with the track list.
          </p>
          <FilmShelf films={FILMS} />
        </div>
      </section>
      <MorePages hrefs={['/builder/modeling', '/builder/pdf', '/builder/estimator']} />
      <BuilderCta title='Now try it yourself.' />
    </BuilderPage>
  )
}
