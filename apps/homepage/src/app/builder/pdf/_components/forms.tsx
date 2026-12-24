// apps/homepage/src/app/builder/pdf/_components/forms.tsx

import { AppIcon } from '../../_components/app-icon'
import { Section, SectionHead } from '../../_components/section'
import { VideoClip } from '../../_components/video-clip'
import { FIELD_KINDS, FORM_VIDEO } from '../_data'

const FACTS = [
  {
    title: 'Fill what they sent',
    text: 'Permit applications, RFIs, cover sheets. Click a field and type. The values are saved in the PDF.',
  },
  {
    title: 'Build your own',
    text: 'Set required fields, number and date formats, sums and tab order. A field can also show the project name or a takeoff quantity.',
  },
  {
    title: 'Get the answers out',
    text: 'Export and import form data as CSV, FDF or XFDF. Reset clears a form for the next visit.',
  },
]

/** A flat form made fillable, the nine field kinds, and what you can do with the answers. */
export default function Forms() {
  return (
    <Section id='forms' muted>
      <SectionHead
        title='Turn a flat form into one you can type in.'
        lead='Detect fields finds the lines and boxes on the page and proposes a field for each. You check them, accept and start typing.'
        className='mb-12'
      />
      <div className='grid gap-8 lg:grid-cols-[1.9fr_1fr] lg:gap-10'>
        <VideoClip video={FORM_VIDEO} app='pdf' className='self-start' />
        <div className='bg-background ring-foreground/10 rounded-xl p-6 ring-1'>
          <h3 className='text-sm font-semibold'>Nine kinds of field</h3>
          <ul className='mt-5 grid grid-cols-3 gap-x-2 gap-y-6'>
            {FIELD_KINDS.map((kind) => (
              <li key={kind.label} className='flex flex-col items-center gap-2 text-center'>
                <AppIcon id={kind.icon} className='size-9' />
                <span className='text-muted-foreground text-xs'>{kind.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <dl className='mt-10 grid gap-8 md:grid-cols-3'>
        {FACTS.map((fact) => (
          <div key={fact.title}>
            <dt className='font-semibold'>{fact.title}</dt>
            <dd className='text-muted-foreground mt-1.5 text-sm'>{fact.text}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}
