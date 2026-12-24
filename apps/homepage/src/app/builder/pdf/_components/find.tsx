// apps/homepage/src/app/builder/pdf/_components/find.tsx

import { Section, SectionHead } from '../../_components/section'
import { VideoClip } from '../../_components/video-clip'
import { OCR_VIDEO } from '../_data'

const FACTS = [
  {
    title: 'Search the whole set',
    text: 'Press ⌘F or Ctrl F and type. Enter steps through the matches, sheet by sheet, with match case and whole word if you want them.',
  },
  {
    title: 'Scans too',
    text: 'When a page is only a picture, the status bar offers to read its text. That runs on your computer, not on a server.',
  },
  {
    title: 'Then use the text',
    text: 'Select it to copy, highlight, strike out or add a note. Replace covers a word with your own. The original text stays underneath, so it is no redaction.',
  },
]

/** The scan clip across the page, then what search and text selection do. */
export default function Find() {
  return (
    <Section id='find' muted>
      <SectionHead
        title='Find it, even on a scan.'
        lead='Here is a scanned framing plan with no text in it. Two clicks later you can search it.'
        className='mb-12'
      />
      <VideoClip video={OCR_VIDEO} app='pdf' />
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
