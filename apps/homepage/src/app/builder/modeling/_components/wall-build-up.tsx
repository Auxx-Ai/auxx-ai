// apps/homepage/src/app/builder/modeling/_components/wall-build-up.tsx
'use client'

import { motion, useReducedMotion } from 'motion/react'
import { type ReactNode, useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'

/** The starter type "Brick veneer on 2x6", outside to inside, as the app's layer table lists it. */
const LAYERS = [
  { id: 'brick', role: 'Cladding', name: 'Brick', size: '3 5/8″', swatch: '#a8452f' },
  { id: 'sheathing', role: 'Sheathing', name: 'Sheathing', size: '7/16″', swatch: '#d8b176' },
  { id: 'framing', role: 'Framing', name: '2x6 studs at 16″', size: '5 1/2″', swatch: '#ecd7a8' },
  { id: 'finish', role: 'Finish', name: 'Drywall', size: '1/2″', swatch: '#d9dde3' },
] as const

type LayerId = (typeof LAYERS)[number]['id']

type P3 = readonly [number, number, number]
const HEIGHT = 48
const EDGE = '#3b342c'

/** Inches along the wall, toward the street and up, seen from outside and above. */
const project = ([x, d, z]: P3) =>
  `${(90 + x * 5.6 - d * 4).toFixed(1)},${(306 + x * 1.9 + d * 2.6 - z * 5.6).toFixed(1)}`

const face = (points: readonly P3[]) => points.map(project).join(' ')

/** A box with its three visible faces: street side, right end and top. */
function Box({
  x,
  d,
  z,
  colors,
}: {
  x: readonly [number, number]
  d: readonly [number, number]
  z: readonly [number, number]
  colors: readonly [string, string, string]
}) {
  const [front, end, top] = colors
  return (
    <g stroke={EDGE} strokeWidth={0.9} strokeLinejoin='round'>
      <polygon
        points={face([
          [x[0], d[0], z[1]],
          [x[1], d[0], z[1]],
          [x[1], d[1], z[1]],
          [x[0], d[1], z[1]],
        ])}
        fill={top}
      />
      <polygon
        points={face([
          [x[1], d[0], z[0]],
          [x[1], d[1], z[0]],
          [x[1], d[1], z[1]],
          [x[1], d[0], z[1]],
        ])}
        fill={end}
      />
      <polygon
        points={face([
          [x[0], d[1], z[0]],
          [x[1], d[1], z[0]],
          [x[1], d[1], z[1]],
          [x[0], d[1], z[1]],
        ])}
        fill={front}
      />
    </g>
  )
}

const LUMBER = ['#ecd7a8', '#c9ae78', '#f5e6c3'] as const

function Studs() {
  const d = [0.5, 6] as const
  const length = 58
  const studs = [0, 16, 32, 48, length - 1.5]
  return (
    <>
      <Box x={[0, length]} d={d} z={[0, 1.5]} colors={LUMBER} />
      {studs.map((x) => (
        <Box key={x} x={[x, x + 1.5]} d={d} z={[1.5, HEIGHT - 1.5]} colors={LUMBER} />
      ))}
      <Box x={[0, length]} d={d} z={[HEIGHT - 1.5, HEIGHT]} colors={LUMBER} />
    </>
  )
}

function Brick() {
  const length = 20
  const front = 6.4375 + 3.625
  const course = 8 / 3
  const courses = Math.round(HEIGHT / course)
  const mortar: string[] = []
  for (let i = 0; i < courses; i++) {
    const z = i * course
    if (i) {
      mortar.push(`M${project([0, front, z])}L${project([length, front, z])}`)
      mortar.push(`M${project([length, front, z])}L${project([length, 6.4375, z])}`)
    }
    for (let x = i % 2 ? 4 : 8; x < length; x += 8) {
      mortar.push(`M${project([x, front, z])}L${project([x, front, z + course])}`)
    }
  }
  return (
    <>
      <Box
        x={[0, length]}
        d={[6.4375, front]}
        z={[0, HEIGHT]}
        colors={['#a8452f', '#82321f', '#bd5b43']}
      />
      <path d={mortar.join('')} stroke='#e6c9ba' strokeWidth={0.8} fill='none' />
    </>
  )
}

/** Painted from the room out to the street, so each layer covers the one behind it. */
const DRAWN: { id: LayerId; picture: ReactNode }[] = [
  {
    id: 'finish',
    picture: (
      <Box x={[0, 66]} d={[0, 0.5]} z={[0, HEIGHT]} colors={['#e8ebef', '#bcc3cc', '#f8f9fb']} />
    ),
  },
  { id: 'framing', picture: <Studs /> },
  {
    id: 'sheathing',
    picture: (
      <Box x={[0, 37]} d={[6, 6.4375]} z={[0, HEIGHT]} colors={['#d8b176', '#b08a51', '#e7c793']} />
    ),
  },
  { id: 'brick', picture: <Brick /> },
]

/** A wall type opened up: its four layers set back one by one, beside the layer table. */
export default function WallBuildUp() {
  const reduced = useReducedMotion()
  const [hovered, setHovered] = useState<LayerId | null>(null)
  const [pinned, setPinned] = useState<LayerId | null>(null)
  const active = hovered ?? pinned
  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <TapeBand className='h-1.5' />
      <div className='grid lg:grid-cols-[1.35fr_1fr]'>
        <div className='bg-muted/50 flex items-center justify-center p-4 sm:p-8 lg:border-r'>
          <svg
            viewBox='30 20 450 430'
            className='h-auto max-h-[26rem] w-full'
            role='img'
            aria-label='A cutaway of a brick veneer wall: brick, sheathing, 2x6 studs and drywall'>
            {DRAWN.map((layer, i) => (
              <motion.g
                key={layer.id}
                initial={reduced ? false : { opacity: 0, x: -26, y: 17 }}
                whileInView={{ opacity: 1, x: 0, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.45, delay: 0.15 + i * 0.22, ease: 'easeOut' }}>
                <g
                  className='transition-opacity duration-200'
                  opacity={active && active !== layer.id ? 0.18 : 1}>
                  {layer.picture}
                </g>
              </motion.g>
            ))}
          </svg>
        </div>
        <div className='flex flex-col justify-center p-6 md:p-8'>
          <h3 className='text-xl font-semibold'>Brick veneer on 2x6</h3>
          <p className='text-muted-foreground mt-1 text-sm'>Outside to inside. Pick a layer.</p>
          <ul className='mt-5 border-t'>
            {LAYERS.map((layer) => (
              <li key={layer.id} className='border-b'>
                <button
                  type='button'
                  aria-pressed={pinned === layer.id}
                  onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(layer.id)}
                  onPointerLeave={(event) => event.pointerType === 'mouse' && setHovered(null)}
                  onClick={() => setPinned((now) => (now === layer.id ? null : layer.id))}
                  className={cn(
                    'focus-visible:ring-ring flex w-full cursor-pointer items-center gap-3 px-2 py-3 text-left transition-colors focus-visible:ring-1 focus-visible:outline-none',
                    active === layer.id && 'bg-muted'
                  )}>
                  <span
                    aria-hidden
                    className='ring-foreground/15 size-5 shrink-0 rounded ring-1'
                    style={{ backgroundColor: layer.swatch }}
                  />
                  <span className='flex-1'>
                    <span className='block text-sm font-medium'>{layer.name}</span>
                    <span className='text-muted-foreground block text-xs'>{layer.role}</span>
                  </span>
                  <span className='font-mono text-sm tabular-nums'>{layer.size}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className='flex justify-between px-2 pt-3 text-sm font-semibold'>
            <span>Total</span>
            <span className='font-mono tabular-nums'>10 1/16″</span>
          </div>
        </div>
      </div>
    </div>
  )
}
