// apps/homepage/src/app/builder/pdf/markup/_components/tool-chest.tsx

import type { ReactNode } from 'react'
import { AppIcon } from '../../../_components/app-icon'
import { VideoClip } from '../../../_components/video-clip'
import { TOOL_CHEST_VIDEO, TOOL_SETS } from '../_data'

const tag = (text: string, color: string) => (
  <span
    className='rounded-[2px] px-1.5 py-0.5 text-[10px] leading-none font-bold text-white'
    style={{ backgroundColor: color }}>
    {text}
  </span>
)

const cloud = (color: string) => (
  <svg viewBox='0 0 36 24' className='h-5' fill='none' stroke={color} strokeWidth={1.8} aria-hidden>
    <path d='M 5 5 A 4.3 4.3 0 0 1 13.6 5 A 4.3 4.3 0 0 1 22.3 5 A 4.3 4.3 0 0 1 31 5 A 3.5 3.5 0 0 1 31 12 A 3.5 3.5 0 0 1 31 19 A 4.3 4.3 0 0 1 22.3 19 A 4.3 4.3 0 0 1 13.6 19 A 4.3 4.3 0 0 1 5 19 A 3.5 3.5 0 0 1 5 12 A 3.5 3.5 0 0 1 5 5' />
  </svg>
)

const PICTURES: Record<string, ReactNode> = {
  'Fire extinguisher': tag('FE', '#dc2626'),
  'Exit sign': tag('EXIT', '#16a34a'),
  'Emergency light': tag('EM', '#d97706'),
  'Smoke detector': tag('SD', '#2563eb'),
  'Review cloud': cloud('#dc2626'),
  'RFI cloud': cloud('#2563eb'),
  'Verify in field': (
    <span className='border border-[#dc2626] px-1 py-0.5 text-[9px] leading-none text-[#dc2626]'>
      V.I.F.
    </span>
  ),
}

/** The film's Tool Chest opened out beside its clip, with the two ways a tool works. */
export default function ToolChest() {
  return (
    <div className='grid gap-10 lg:grid-cols-[18rem_1fr] lg:gap-14'>
      <div className='bg-background ring-foreground/10 self-start overflow-hidden rounded-xl ring-1'>
        <div className='flex items-center gap-2 border-b px-4 py-3 text-sm font-semibold'>
          <AppIcon id='panel-tool-chest' className='size-6' />
          Tool Chest
        </div>
        {TOOL_SETS.map((set) => (
          <div key={set.name} className='border-b py-2 last:border-b-0'>
            <div className='flex items-center gap-2 px-4 py-1.5 text-sm font-medium'>
              <AppIcon id='tool-set' className='size-5' />
              {set.name}
              <span className='text-muted-foreground font-normal'>{set.tools.length}</span>
            </div>
            <ul>
              {set.tools.map((tool) => (
                <li key={tool.name} className='flex items-center gap-3 px-4 py-1.5 text-sm'>
                  <span className='flex h-8 w-11 shrink-0 items-center justify-center rounded border bg-white'>
                    {PICTURES[tool.name]}
                  </span>
                  <span className='flex-1'>{tool.name}</span>
                  <span className='text-muted-foreground text-xs'>{tool.use}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div>
        <VideoClip video={TOOL_CHEST_VIDEO} app='pdf' />
        <dl className='mt-8 grid gap-8 sm:grid-cols-2'>
          <div>
            <dt className='text-lg font-semibold'>Place</dt>
            <dd className='text-muted-foreground mt-1.5'>
              The markup goes down whole, click after click. Saved from a scaled page, it keeps its
              real size on the next one.
            </dd>
          </div>
          <div>
            <dt className='text-lg font-semibold'>Draw</dt>
            <dd className='text-muted-foreground mt-1.5'>
              You draw a new one in the saved color, line and subject. Hold Alt when you pick a tool
              to use it the other way once.
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
