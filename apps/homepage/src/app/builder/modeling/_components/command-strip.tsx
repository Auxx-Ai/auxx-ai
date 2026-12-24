// apps/homepage/src/app/builder/modeling/_components/command-strip.tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'
import { AppIcon } from '../../_components/app-icon'

/** The app's default two-letter commands (`EDITOR_ACTION_REGISTRY` in the Builder repository). */
const GROUPS = [
  {
    title: 'Draw',
    commands: [
      { keys: 'WL', name: 'Wall', icon: 'wall' },
      { keys: 'DR', name: 'Door', icon: 'door' },
      { keys: 'WI', name: 'Window', icon: 'window' },
      { keys: 'FL', name: 'Floor', icon: 'floor' },
      { keys: 'RF', name: 'Roof', icon: 'roof' },
      { keys: 'ST', name: 'Stair', icon: 'stair' },
      { keys: 'RL', name: 'Railing', icon: 'railing' },
      { keys: 'GL', name: 'Gridline', icon: 'gridline' },
    ],
  },
  {
    title: 'Edit',
    commands: [
      { keys: 'MV', name: 'Move', icon: 'move' },
      { keys: 'CO', name: 'Copy', icon: 'copy' },
      { keys: 'AR', name: 'Array', icon: 'array' },
      { keys: 'MM', name: 'Mirror', icon: 'mirror-pick' },
      { keys: 'AL', name: 'Align', icon: 'align' },
      { keys: 'TR', name: 'Trim/Extend', icon: 'trim-extend' },
      { keys: 'OF', name: 'Offset', icon: 'offset' },
      { keys: 'SP', name: 'Split', icon: 'split' },
    ],
  },
]
const KNOWN = new Set(GROUPS.flatMap((group) => group.commands.map((command) => command.keys)))
const CHORD_MS = 1200

/** Sixteen commands on their keys. While the strip is in view, typing one lights it up. */
export default function CommandStrip() {
  const ref = useRef<HTMLDivElement>(null)
  const [lit, setLit] = useState<string | null>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    let visible = false
    let first = ''
    let at = 0
    let timer: number | undefined
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting
    })
    observer.observe(element)
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (!visible || event.metaKey || event.ctrlKey || event.altKey) return
      if (target?.closest('input, textarea, select, [contenteditable]')) return
      if (!/^[a-z]$/i.test(event.key)) return
      const key = event.key.toUpperCase()
      const now = Date.now()
      const chord = now - at < CHORD_MS ? first + key : ''
      if (KNOWN.has(chord)) {
        setLit(chord)
        window.clearTimeout(timer)
        timer = window.setTimeout(() => setLit(null), 1600)
        first = ''
      } else {
        first = key
      }
      at = now
    }
    window.addEventListener('keydown', onKey)
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  return (
    <div ref={ref} className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <TapeBand className='h-1.5' />
      <div className='divide-y'>
        {GROUPS.map((group) => (
          <div
            key={group.title}
            className='grid gap-3 p-5 md:p-6 lg:grid-cols-[4rem_1fr] lg:items-center'>
            <h3 className='text-sm font-medium'>{group.title}</h3>
            <ul className='grid grid-cols-4 gap-y-4 lg:grid-cols-8'>
              {group.commands.map((command) => (
                <li
                  key={command.keys}
                  className={cn(
                    'flex flex-col items-center gap-2 rounded-lg py-2.5 transition-colors duration-200',
                    lit === command.keys && 'bg-[#3b82f6]/15'
                  )}>
                  <AppIcon id={command.icon} className='size-9' />
                  <span className='flex gap-0.5' aria-label={command.keys}>
                    {[...command.keys].map((letter, i) => (
                      <kbd
                        key={i}
                        className={cn(
                          'bg-muted ring-foreground/15 flex size-5.5 items-center justify-center rounded-[5px] font-mono text-xs font-medium ring-1 transition-colors',
                          lit === command.keys && 'bg-[#2563eb] text-white ring-[#2563eb]'
                        )}>
                        {letter}
                      </kbd>
                    ))}
                  </span>
                  <span className='text-muted-foreground text-xs'>{command.name}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className='text-muted-foreground flex flex-wrap justify-between gap-x-8 gap-y-1 border-t px-5 py-3 text-sm md:px-6'>
        <span className='max-lg:hidden'>
          Try it: type W, then L. Commands start the same way in the app.
        </span>
        <span>Used to Revit? Pick its shortcut preset or import your own.</span>
      </div>
    </div>
  )
}
