// apps/homepage/src/app/builder/pdf/_components/sign.tsx

import { Check, X } from 'lucide-react'
import { Section } from '../../_components/section'
import { VideoClip } from '../../_components/video-clip'
import { SIGN_VIDEO } from '../_data'

const IS = [
  'A picture of your signature: drawn, typed or from an image',
  'Optional initials, printed name and date',
  'A markup you can move, resize and delete',
  'Saved in your browser for next time',
]
const IS_NOT = [
  'A certificate-based digital signature',
  'Proof of who signed',
  'A seal that shows later changes',
]

/** The signature tool, with what it is and what it is not side by side. */
export default function Sign() {
  return (
    <Section id='sign'>
      <div className='grid items-center gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-14'>
        <VideoClip video={SIGN_VIDEO} app='pdf' className='max-lg:order-2' />
        <div>
          <h2 className='text-balance text-4xl font-semibold md:text-5xl'>
            Sign it without the printer.
          </h2>
          <p className='text-muted-foreground mt-4 text-lg'>
            Draw your signature once, then place it on any sheet with a click.
          </p>
          <h3 className='mt-8 text-sm font-semibold'>What you place</h3>
          <ul className='mt-3 space-y-2 text-sm'>
            {IS.map((item) => (
              <li key={item} className='flex gap-2.5'>
                <Check className='mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400' />
                {item}
              </li>
            ))}
          </ul>
          <h3 className='mt-6 text-sm font-semibold'>What it is not</h3>
          <ul className='text-muted-foreground mt-3 space-y-2 text-sm'>
            {IS_NOT.map((item) => (
              <li key={item} className='flex gap-2.5'>
                <X className='mt-0.5 size-4 shrink-0' />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  )
}
