// apps/homepage/src/app/builder/_components/open-source.tsx

import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { GithubMark } from '~/components/logos/github-mark'
import { TapeBand, TapeMark } from '~/components/tape-mark'
import { Button } from '~/components/ui/button'
import { BUILDER_REPO, BUILDER_REPO_URL } from '../../_components/main/header-links'
import { BUILD_STEPS, OPEN_SOURCE_NOTES } from '../_data/open-source'
import { CopyCommands } from './copy-commands'
import { Section, SectionHead } from './section'

const LICENSE_URL = `${BUILDER_REPO_URL}/blob/main/LICENSE`

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='px-5 py-3.5'>
      <dt className='text-muted-foreground text-xs'>{label}</dt>
      <dd className='mt-0.5 font-medium break-words'>{children}</dd>
    </div>
  )
}

/** The open source terms of Auxx PDF, drawn as a sheet: general notes, a build detail and a title block. */
export function OpenSource({ muted }: { muted?: boolean }) {
  return (
    <Section id='open-source' muted={muted}>
      <SectionHead
        title='Auxx PDF is open source.'
        lead='Read the code, change it, or build your own copy. It runs as a desktop app on your computer, with no account.'
        className='mb-12'
      />
      <div className='bg-card ring-foreground/10 rounded-2xl p-3 shadow-xl shadow-black/5 ring-1 md:p-4'>
        <div className='border-foreground/60 grid grid-cols-[minmax(0,1fr)] border-2 lg:grid-cols-[minmax(0,1fr)_17rem]'>
          <div className='flex flex-col'>
            <div className='p-6 md:p-8'>
              <h3 className='border-foreground/60 inline-block border-b-2 pb-1 text-lg font-semibold'>
                General notes
              </h3>
              <ol className='mt-6 grid gap-x-10 gap-y-5 text-sm sm:grid-cols-2'>
                {OPEN_SOURCE_NOTES.map((note, i) => (
                  <li key={note.title} className='flex gap-3'>
                    <span aria-hidden className='w-4 shrink-0 font-semibold tabular-nums'>
                      {i + 1}.
                    </span>
                    <div>
                      <div className='font-semibold'>{note.title}</div>
                      <p className='text-muted-foreground mt-0.5'>{note.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className='border-foreground/20 mt-auto border-t p-6 md:p-8'>
              <h3 className='text-lg font-semibold'>Build it from source</h3>
              <p className='text-muted-foreground mt-1 text-sm'>
                You need Node 22 and pnpm 10. The last command opens the app.
              </p>
              <CopyCommands commands={BUILD_STEPS} className='mt-4' />
            </div>
          </div>

          <div className='border-foreground/60 flex flex-col max-lg:border-t-2 lg:border-l-2'>
            <div className='flex items-center gap-3 p-5'>
              <TapeMark app='pdf' className='size-11' />
              <div>
                <div className='text-lg leading-tight font-semibold'>Auxx PDF</div>
                <div className='text-muted-foreground text-sm'>Markup and takeoff</div>
              </div>
            </div>
            <TapeBand apps={['pdf']} className='h-1.5' />
            <dl className='divide-foreground/20 divide-y text-sm'>
              <Field label='Repository'>
                <a
                  href={BUILDER_REPO_URL}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='underline-offset-4 hover:underline'>
                  {BUILDER_REPO}
                </a>
              </Field>
              <Field label='Runs on'>macOS and Windows</Field>
              <Field label='Written in'>TypeScript</Field>
              <Field label='Account'>None</Field>
              <Field label='Works with'>Claude, Codex and other AI apps, over MCP</Field>
            </dl>
            <div className='border-foreground/60 mt-auto border-t-2 p-5'>
              <div className='text-muted-foreground text-xs'>License</div>
              <a
                href={LICENSE_URL}
                target='_blank'
                rel='noopener noreferrer'
                className='text-4xl font-semibold tracking-tight underline-offset-4 hover:underline'>
                AGPL-3.0
              </a>
              <Button asChild className='mt-5 w-full'>
                <a href={BUILDER_REPO_URL} target='_blank' rel='noopener noreferrer'>
                  <GithubMark />
                  View on GitHub
                </a>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

/** One line on the hub that points at the PDF page's open source sheet and the repository. */
export function OpenSourceStrip() {
  return (
    <section className='border-b'>
      <div className='mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-4 px-6 py-8'>
        <TapeMark app='pdf' className='size-10' />
        <div className='min-w-60 flex-1'>
          <h2 className='font-semibold'>Auxx PDF is open source.</h2>
          <p className='text-muted-foreground text-sm'>
            Read the code, or build the desktop app yourself, under the AGPL-3.0 license.
          </p>
        </div>
        <div className='flex flex-wrap gap-3'>
          <Button asChild variant='outline'>
            <a href='/builder/pdf#open-source'>What that means</a>
          </Button>
          <Button asChild variant='outline'>
            <a href={BUILDER_REPO_URL} target='_blank' rel='noopener noreferrer'>
              <GithubMark />
              GitHub
              <ArrowUpRight aria-hidden className='size-3.5 opacity-60' />
            </a>
          </Button>
        </div>
      </div>
    </section>
  )
}
