// apps/homepage/src/app/builder/_data/open-source.ts

import { BUILDER_REPO_URL } from '../../_components/main/header-links'

/** What the license and the app's design mean for someone who uses or changes it. */
export const OPEN_SOURCE_NOTES: { title: string; text: string }[] = [
  {
    title: 'Use it on any job',
    text: 'Paid work included. There is no license fee and no seat count.',
  },
  {
    title: 'Your drawings stay with you',
    text: 'The desktop app you build works on the files on your computer. It has no cloud service.',
  },
  {
    title: 'Nothing is sent by default',
    text: 'Usage reports are off until you turn them on. You can check that in the code.',
  },
  {
    title: 'Share your changes',
    text: 'If you give people a changed version, or let them use it over a network, offer them its source under the same license.',
  },
  {
    title: 'The name stays ours',
    text: 'The license covers the code. It does not cover the Auxx name and logo.',
  },
  {
    title: 'Only Auxx PDF',
    text: 'Builder and Estimator are free to use, but their code is not open source.',
  },
]

export const BUILD_STEPS = [
  `git clone ${BUILDER_REPO_URL}.git`,
  'cd auxx-builder',
  'pnpm install',
  'pnpm build',
  'pnpm start',
] as const

export const OPEN_SOURCE_FAQ = {
  question: 'Is it open source?',
  answer:
    'Auxx PDF is. Its code is on GitHub under the AGPL-3.0 license, and you can build the desktop app for Mac or Windows from it. Builder and Estimator are free to use, but their code is not open source.',
}
