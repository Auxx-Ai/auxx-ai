// apps/homepage/src/app/builder/_data/script-font.ts

import { Yellowtail } from 'next/font/google'

/** The hand script for "builder" after the header's wordmark, loaded on the Builder pages only. */
export const yellowtail = Yellowtail({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-script',
})
