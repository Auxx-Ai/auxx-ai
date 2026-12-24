// apps/homepage/src/app/builder/modeling/_components/roof-picker.tsx
'use client'

import { useState } from 'react'
import { TapeBand } from '~/components/tape-mark'
import { cn } from '~/lib/utils'

type P2 = readonly [number, number]
type P3 = readonly [number, number, number]
type Tone = 'front' | 'end' | 'lit' | 'back' | 'side'

const TONES: Record<Tone, string> = {
  front: 'fill-[#e9e2d6] dark:fill-[#4b4a4c]',
  end: 'fill-[#cfc6b8] dark:fill-[#3a393c]',
  lit: 'fill-[#c65f45] dark:fill-[#b9563d]',
  back: 'fill-[#8f3b28] dark:fill-[#7d3222]',
  side: 'fill-[#aa4c35] dark:fill-[#984330]',
}

/** The building the roofs sit on, as the app's own shape gallery draws it. */
const L = 56
const W = 36
const EAVE = 14
const BREAK = 23
const RIDGE = 30
const IN = 5
const M = W / 2

const iso = ([x, y, z]: P3): string =>
  `${(60 + (x - L / 2) * 0.82 - (y - W / 2) * 0.62).toFixed(2)},${(
    56 + (x - L / 2) * 0.34 + (y - W / 2) * 0.44 - z
  ).toFixed(2)}`

type Face = [Tone, P3[]]

const wall = (h: number): Face => [
  'front',
  [
    [0, W, 0],
    [L, W, 0],
    [L, W, h],
    [0, W, h],
  ],
]
const end = (top: P3[]): Face => ['end', [[L, W, 0], [L, 0, 0], ...top]]
/** The slope between two lines along the building, each at its distance from the back and height. */
const slope = (tone: Tone, [y1, z1]: P2, [y2, z2]: P2): Face => [
  tone,
  [
    [0, y1, z1],
    [L, y1, z1],
    [L, y2, z2],
    [0, y2, z2],
  ],
]
/** The corners `inset` from the eaves at height `z`, clockwise from the back left. */
const ring = (inset: number, z: number): [P3, P3, P3, P3] => [
  [inset, inset, z],
  [L - inset, inset, z],
  [L - inset, W - inset, z],
  [inset, W - inset, z],
]
const TONE_BY_SIDE: Tone[] = ['back', 'side', 'lit', 'back']
const hipBand = (from: P3[], to: P3[]): Face[] =>
  [0, 3, 1, 2].map((i) => {
    const j = (i + 1) % 4
    return [TONE_BY_SIDE[i], [from[i], from[j], to[j], to[i]]] as Face
  })

type Line = readonly [number, number, number, number]

interface Shape {
  id: string
  name: string
  note: string
  detail: string
  faces: Face[]
  /** Outline edges that define a slope: 0 back, 1 right, 2 front, 3 left. */
  sloped: number[]
  /** Ridges, hips and breaks in plan. */
  lines: Line[]
}

const HIP_LINES: Line[] = [
  [M, M, L - M, M],
  [0, 0, M, M],
  [0, W, M, M],
  [L, 0, L - M, M],
  [L, W, L - M, M],
]

const SHAPES: Shape[] = [
  {
    id: 'gable',
    name: 'Gable',
    note: 'Two slopes',
    detail: 'Two edges define a slope. The other two are gable ends, and walls can rise into them.',
    faces: [
      slope('back', [0, EAVE], [M, RIDGE]),
      wall(EAVE),
      end([
        [L, 0, EAVE],
        [L, M, RIDGE],
        [L, W, EAVE],
      ]),
      slope('lit', [W, EAVE], [M, RIDGE]),
    ],
    sloped: [0, 2],
    lines: [[0, M, L, M]],
  },
  {
    id: 'gambrel',
    name: 'Gambrel',
    note: 'Two slopes per side',
    detail: 'A gable with a Break. Above it the roof goes on at a flatter slope.',
    faces: [
      slope('back', [0, EAVE], [IN, BREAK]),
      slope('back', [IN, BREAK], [M, RIDGE]),
      wall(EAVE),
      end([
        [L, 0, EAVE],
        [L, IN, BREAK],
        [L, M, RIDGE],
        [L, W - IN, BREAK],
        [L, W, EAVE],
      ]),
      slope('side', [W, EAVE], [W - IN, BREAK]),
      slope('lit', [W - IN, BREAK], [M, RIDGE]),
    ],
    sloped: [0, 2],
    lines: [
      [0, M, L, M],
      [0, IN, L, IN],
      [0, W - IN, L, W - IN],
    ],
  },
  {
    id: 'hip',
    name: 'Hip',
    note: 'Every side slopes',
    detail: 'All four edges define a slope. Hips and the ridge are worked out from them.',
    faces: [
      wall(EAVE),
      end([
        [L, 0, EAVE],
        [L, W, EAVE],
      ]),
      ...hipBand(ring(0, EAVE), [
        [M, M, RIDGE],
        [L - M, M, RIDGE],
        [L - M, M, RIDGE],
        [M, M, RIDGE],
      ]),
    ],
    sloped: [0, 1, 2, 3],
    lines: HIP_LINES,
  },
  {
    id: 'mansard',
    name: 'Mansard',
    note: 'Two slopes all around',
    detail: 'A hip with a Break. Steep at the eaves, flatter above.',
    faces: [
      wall(EAVE),
      end([
        [L, 0, EAVE],
        [L, W, EAVE],
      ]),
      ...hipBand(ring(0, EAVE), ring(IN, BREAK)),
      ...hipBand(ring(IN, BREAK), [
        [M, M, RIDGE],
        [L - M, M, RIDGE],
        [L - M, M, RIDGE],
        [M, M, RIDGE],
      ]),
    ],
    sloped: [0, 1, 2, 3],
    lines: [
      ...HIP_LINES,
      [IN, IN, L - IN, IN],
      [L - IN, IN, L - IN, W - IN],
      [L - IN, W - IN, IN, W - IN],
      [IN, W - IN, IN, IN],
    ],
  },
  {
    id: 'shed',
    name: 'Shed',
    note: 'One slope',
    detail: 'One edge defines the slope. The roof rises from it to the far side.',
    faces: [
      wall(EAVE),
      end([
        [L, 0, 28],
        [L, W, EAVE],
      ]),
      slope('lit', [W, EAVE], [0, 28]),
    ],
    sloped: [2],
    lines: [],
  },
  {
    id: 'flat',
    name: 'Flat',
    note: 'No slope',
    detail: 'No edge defines a slope. Set one on any edge later and the roof follows.',
    faces: [
      wall(16),
      end([
        [L, 0, 16],
        [L, W, 16],
      ]),
      slope('lit', [W, 16], [0, 16]),
    ],
    sloped: [],
    lines: [],
  },
]

function Solid({ shape, className }: { shape: Shape; className?: string }) {
  return (
    <svg viewBox='20 6 80 76' aria-hidden className={className}>
      {shape.faces.map(([tone, points], i) => (
        <polygon
          key={i}
          points={points.map(iso).join(' ')}
          className={cn(TONES[tone], 'stroke-[#2f2a26] dark:stroke-[#e9e2d6]')}
          strokeWidth={0.5}
          strokeLinejoin='round'
        />
      ))}
    </svg>
  )
}

const OUTLINE: Line[] = [
  [0, 0, L, 0],
  [L, 0, L, W],
  [L, W, 0, W],
  [0, W, 0, 0],
]
/** A slope arrow per edge, from the eave inward. */
const ARROWS: Line[] = [
  [L / 2, 2.5, L / 2, 10],
  [L - 2.5, M, L - 10, M],
  [L / 2, W - 2.5, L / 2, W - 10],
  [2.5, M, 10, M],
]

function Plan({ shape }: { shape: Shape }) {
  return (
    <svg
      viewBox='-5 -5 66 46'
      className='h-auto w-full max-w-72'
      role='img'
      aria-label={`Plan of a ${shape.name.toLowerCase()} roof with ${shape.sloped.length} sloped edges`}>
      <rect width={L} height={W} className='fill-[#d946ef]/10' />
      {shape.lines.map((line) => (
        <line
          key={line.join()}
          x1={line[0]}
          y1={line[1]}
          x2={line[2]}
          y2={line[3]}
          className='stroke-foreground/50'
          strokeWidth={0.45}
        />
      ))}
      {OUTLINE.map((line, i) => (
        <line
          key={line.join()}
          x1={line[0]}
          y1={line[1]}
          x2={line[2]}
          y2={line[3]}
          stroke='#d946ef'
          strokeWidth={shape.sloped.includes(i) ? 1.3 : 0.5}
          strokeDasharray={shape.sloped.includes(i) ? undefined : '1.6 1.2'}
          strokeLinecap='round'
        />
      ))}
      {shape.sloped.map((i) => {
        const [x1, y1, x2, y2] = ARROWS[i] ?? [0, 0, 0, 0]
        const dx = Math.sign(x2 - x1)
        const dy = Math.sign(y2 - y1)
        return (
          <path
            key={i}
            d={`M${x1} ${y1}L${x2} ${y2}M${x2 - dx * 2 - dy * 1.4} ${y2 - dy * 2 - dx * 1.4}L${x2} ${y2}L${x2 - dx * 2 + dy * 1.4} ${y2 - dy * 2 + dx * 1.4}`}
            stroke='#3b82f6'
            strokeWidth={0.7}
            fill='none'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        )
      })}
    </svg>
  )
}

/** The six shapes of the roof sketch bar: pick one and see the edges that slope and the result. */
export default function RoofPicker() {
  const [picked, setPicked] = useState('hip')
  const shape = SHAPES.find((candidate) => candidate.id === picked) ?? SHAPES[0]
  if (!shape) return null
  return (
    <div className='bg-background ring-foreground/10 overflow-hidden rounded-2xl ring-1'>
      <TapeBand className='h-1.5' />
      <div className='grid lg:grid-cols-[18rem_1fr]'>
        <div
          role='group'
          aria-label='Roof shape'
          className='grid auto-rows-fr grid-cols-3 gap-1 border-b p-3 lg:grid-cols-2 lg:border-r lg:border-b-0 lg:p-4'>
          {SHAPES.map((candidate) => (
            <button
              key={candidate.id}
              type='button'
              aria-pressed={candidate.id === shape.id}
              onClick={() => setPicked(candidate.id)}
              className='hover:bg-muted aria-pressed:bg-muted aria-pressed:ring-foreground/20 focus-visible:ring-ring flex cursor-pointer flex-col items-center rounded-lg px-1 pt-2 pb-3 text-center transition-colors focus-visible:ring-1 focus-visible:outline-none aria-pressed:ring-1'>
              <Solid shape={candidate} className='h-16 w-auto' />
              <span className='mt-1 text-sm font-medium'>{candidate.name}</span>
              <span className='text-muted-foreground text-xs text-balance'>{candidate.note}</span>
            </button>
          ))}
        </div>
        <div className='flex flex-col p-6 md:p-8'>
          <div className='grid flex-1 items-center gap-8 sm:grid-cols-[1fr_1.25fr]'>
            <div className='flex flex-col items-center gap-3'>
              <Plan shape={shape} />
              <span className='text-muted-foreground text-xs'>The sketch in plan</span>
            </div>
            <div className='flex flex-col items-center gap-3'>
              <Solid shape={shape} className='h-auto w-full max-w-88' />
              <span className='text-muted-foreground text-xs'>The roof in 3D</span>
            </div>
          </div>
          <p className='mt-6 min-h-12 border-t pt-5' aria-live='polite'>
            <span className='font-semibold'>{shape.name}.</span>{' '}
            <span className='text-muted-foreground'>{shape.detail}</span>
          </p>
        </div>
      </div>
    </div>
  )
}
