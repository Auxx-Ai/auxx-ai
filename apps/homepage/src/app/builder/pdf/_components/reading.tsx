// apps/homepage/src/app/builder/pdf/_components/reading.tsx

import { AppIcon } from '../../_components/app-icon'
import { ClipCard } from '../../_components/clip-card'
import { Section, SectionHead } from '../../_components/section'
import { VideoClip } from '../../_components/video-clip'
import { DARK_VIDEO, READING } from '../_data'

const LOOKS = [
  { icon: 'appearance-original', label: 'Original', text: 'As plotted' },
  { icon: 'appearance-dim', label: 'Dim', text: 'Gray paper, dark ink' },
  { icon: 'appearance-dark', label: 'Dark', text: 'Charcoal paper, light ink' },
]

const VIEW = [
  {
    icon: 'pdf-layers',
    title: 'Layers',
    text: 'Switch the PDF’s own layers and your markup layers on and off.',
  },
  {
    icon: 'bookmark',
    title: 'Bookmarks',
    text: 'Jump through the outline that came with the file.',
  },
  {
    icon: 'layout-four',
    title: 'Side by side',
    text: 'Up to four tiles, and tabs you can pull into a window of their own.',
  },
  {
    icon: 'navigator-page',
    title: 'Navigator',
    text: 'A small map of the page. Drag the frame to move.',
  },
]

/** Reading a drawing: dark pages, less on the sheet, and sizes off the linework. */
export default function Reading() {
  return (
    <Section id='reading'>
      <div className='grid items-center gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-14'>
        <div>
          <SectionHead
            title='Easier on the eyes at night.'
            lead='Dark pages change what you see, not the file. Photos keep their colors, and exports stay as drawn.'
          />
          <ul className='mt-8 border-t'>
            {LOOKS.map((look) => (
              <li key={look.label} className='flex items-center gap-3 border-b py-3'>
                <AppIcon id={look.icon} className='size-8' />
                <span className='font-medium'>{look.label}</span>
                <span className='text-muted-foreground ml-auto text-sm'>{look.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <VideoClip video={DARK_VIDEO} app='pdf' />
      </div>
      <div className='mt-16 grid gap-x-8 gap-y-14 md:grid-cols-2'>
        {READING.map((clip) => (
          <ClipCard key={clip.title} clip={clip} app='pdf' />
        ))}
      </div>
      <ul className='mt-16 grid gap-x-8 gap-y-8 border-t pt-10 sm:grid-cols-2 lg:grid-cols-4'>
        {VIEW.map((item) => (
          <li key={item.title} className='flex gap-3'>
            <AppIcon id={item.icon} className='size-8' />
            <div>
              <h3 className='text-sm font-semibold'>{item.title}</h3>
              <p className='text-muted-foreground mt-1 text-sm'>{item.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}
