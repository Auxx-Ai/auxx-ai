// apps/homepage/src/app/builder/mep/_components/systems-exploded.tsx
'use client'

import { type ReactNode, useState } from 'react'
import { Button } from '~/components/ui/button'
import { cn } from '~/lib/utils'
import { Section } from '../../_components/section'
import { SYSTEM_COLORS } from '../_data'

type Point = [number, number, number]
type Id = 'air' | 'cold' | 'hot' | 'fixtures' | 'sanitary'

/** Coordinates are the film's own model in inches, rounded: x along the wall, y to it, z up. */
const TOILETS = [36, 72, 108, 144]
const SINKS = [192, 222, 252, 282]
const DIFFUSERS: [number, number][] = [
  [168, 60],
  [264, 60],
  [360, 60],
  [120, 180],
  [216, 180],
  [312, 180],
]
/** The main falls ¼″ per foot from its start. */
const mainZ = (x: number) => -28 - (x - 11) / 48

const at = ([x, y, z]: Point): [number, number] => [0.866 * (x - y), -0.4 * (x + y) - 0.85 * z]
const points = (list: Point[]) =>
  list
    .map((point) =>
      at(point)
        .map((value) => value.toFixed(1))
        .join(',')
    )
    .join(' ')

function Line({ path, width }: { path: Point[]; width: number }) {
  return (
    <polyline
      points={points(path)}
      fill='none'
      strokeWidth={width}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  )
}

/** A box's three visible faces: top, front (low y) and left end (low x). */
function Box({
  from: [x1, y1, z1],
  to: [x2, y2, z2],
  shaded,
}: {
  from: Point
  to: Point
  /** Darkens a colored box's top and end; outlined boxes stay opaque. */
  shaded?: boolean
}) {
  return (
    <g strokeWidth={0.8} strokeLinejoin='round'>
      <polygon
        points={points([
          [x1, y1, z1],
          [x1, y2, z1],
          [x1, y2, z2],
          [x1, y1, z2],
        ])}
        className={cn(shaded && 'brightness-75')}
      />
      <polygon
        points={points([
          [x1, y1, z1],
          [x2, y1, z1],
          [x2, y1, z2],
          [x1, y1, z2],
        ])}
        className={cn(shaded && 'brightness-90')}
      />
      <polygon
        points={points([
          [x1, y1, z2],
          [x2, y1, z2],
          [x2, y2, z2],
          [x1, y2, z2],
        ])}
      />
    </g>
  )
}

function Joint({ point, size }: { point: Point; size: number }) {
  const [cx, cy] = at(point)
  return <circle cx={cx} cy={cy} r={size} strokeWidth={1.2} className='fill-background' />
}

const SYSTEMS: {
  id: Id
  name: string
  color?: string
  parts: string
  length?: string
  fittings?: number
}[] = [
  {
    id: 'air',
    name: 'Supply air',
    color: SYSTEM_COLORS.supplyAir,
    parts: '21×18 main, 8″ branches',
    length: '42 ft',
    fittings: 12,
  },
  {
    id: 'cold',
    name: 'Cold water',
    color: SYSTEM_COLORS.cold,
    parts: '1″ and ½″ copper',
    length: '99 ft',
    fittings: 24,
  },
  {
    id: 'hot',
    name: 'Hot water',
    color: SYSTEM_COLORS.hot,
    parts: '1″ and ½″ copper',
    length: '67 ft',
    fittings: 12,
  },
  { id: 'fixtures', name: 'Fixtures', parts: '4 toilets, 4 sinks' },
  {
    id: 'sanitary',
    name: 'Sanitary',
    color: SYSTEM_COLORS.sanitary,
    parts: '4″, 3″ and 2″ PVC',
    length: '59 ft',
    fittings: 25,
  },
]

/** How far each layer lifts when the systems are pulled apart. */
const LIFT: Record<Id, number> = { air: -225, cold: -85, hot: -85, fixtures: 0, sanitary: 75 }

/** The film's model as an exploded line drawing beside what each system holds. */
export default function SystemsExploded() {
  const [apart, setApart] = useState(true)
  const [active, setActive] = useState<Id | null>(null)

  const layer = (id: Id, children: ReactNode) => (
    <g
      className='transition-[transform,opacity] duration-700 ease-out motion-reduce:transition-none dark:brightness-150'
      style={{
        transform: `translateY(${apart ? LIFT[id] : 0}px)`,
        opacity: active && active !== id ? 0.15 : 1,
      }}>
      {children}
    </g>
  )

  return (
    <Section id='systems'>
      <div className='grid items-center gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16'>
        <div>
          <h2 className='text-balance text-4xl font-semibold md:text-5xl'>
            73 fittings, picked for you.
          </h2>
          <p className='text-muted-foreground mt-4 text-pretty text-lg'>
            That is what went into the restroom in the film: every tee, elbow, wye, flange and tap,
            each on its own system. Only the cleanout was placed by hand.
          </p>
          <ul className='mt-8 border-t'>
            {SYSTEMS.map((system) => (
              <li key={system.id} className='border-b'>
                <button
                  type='button'
                  aria-pressed={active === system.id}
                  onClick={() => setActive(active === system.id ? null : system.id)}
                  className={cn(
                    'focus-visible:ring-ring hover:bg-muted/60 grid w-full cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-sm px-2 py-3 text-left focus-visible:ring-1 focus-visible:outline-none',
                    active === system.id && 'bg-muted'
                  )}>
                  <span
                    aria-hidden
                    className={cn(
                      'h-1 w-6 rounded-full dark:brightness-150',
                      !system.color && 'bg-foreground/50'
                    )}
                    style={{ backgroundColor: system.color }}
                  />
                  <span>
                    <span className='block font-medium'>{system.name}</span>
                    <span className='text-muted-foreground block text-sm'>{system.parts}</span>
                  </span>
                  {system.fittings && (
                    <span className='text-right tabular-nums'>
                      <span className='block font-medium'>{system.fittings} fittings</span>
                      <span className='text-muted-foreground block text-sm'>{system.length}</span>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <p className='text-muted-foreground mt-3 text-xs'>
            Counted from the film’s model. Lengths are straight pieces between fittings.
          </p>
        </div>

        <figure className='bg-muted/50 ring-foreground/10 relative rounded-2xl p-4 ring-1'>
          <svg
            viewBox='-235 -578 520 604'
            className='mx-auto max-h-[680px] w-full'
            role='img'
            aria-label='The restroom’s supply air, water, fixtures and drains drawn as separate layers'>
            <g
              className='stroke-foreground/25 transition-opacity duration-500'
              strokeDasharray='3 4'
              style={{ opacity: apart ? 1 : 0 }}>
              {[...TOILETS, ...SINKS].map((x) => {
                const [cx, cy] = at([x, 250, 0])
                return <line key={x} x1={cx} x2={cx} y1={cy + LIFT.cold} y2={cy + LIFT.sanitary} />
              })}
            </g>

            {layer(
              'sanitary',
              <g stroke={SYSTEM_COLORS.sanitary}>
                {TOILETS.map((x) => (
                  <Line
                    key={x}
                    width={3.4}
                    path={[
                      [x, 250, -1],
                      [x, 250, mainZ(x)],
                      [x, 228, mainZ(x)],
                    ]}
                  />
                ))}
                {SINKS.map((x) => (
                  <Line
                    key={x}
                    width={2.4}
                    path={[
                      [x, 262, 14],
                      [x, 270, 14],
                      [x, 270, mainZ(x) + 1],
                      [x, 228, mainZ(x)],
                    ]}
                  />
                ))}
                <Line
                  width={5}
                  path={[
                    [8, 228, mainZ(8)],
                    [316, 228, mainZ(316)],
                  ]}
                />
                {[...TOILETS, ...SINKS].map((x) => (
                  <Joint key={x} point={[x, 228, mainZ(x)]} size={3.2} />
                ))}
              </g>
            )}

            {layer(
              'fixtures',
              <g className='fill-background stroke-foreground/70'>
                {[...SINKS].reverse().map((x) => (
                  <Box key={x} from={[x - 10, 246, 27]} to={[x + 10, 264, 33]} />
                ))}
                {[...TOILETS].reverse().map((x) => (
                  <g key={x}>
                    <Box from={[x - 9, 256, 15]} to={[x + 9, 264, 30]} />
                    <Box from={[x - 7, 236, 0]} to={[x + 7, 256, 15]} />
                  </g>
                ))}
              </g>
            )}

            {layer(
              'cold',
              <g stroke={SYSTEM_COLORS.cold}>
                <Line
                  width={2.6}
                  path={[
                    [22, 264, 121],
                    [335, 264, 121],
                  ]}
                />
                {TOILETS.map((x) => (
                  <Line
                    key={x}
                    width={1.7}
                    path={[
                      [x - 6, 264, 8],
                      [x - 6, 264, 121],
                    ]}
                  />
                ))}
                {SINKS.map((x) => (
                  <Line
                    key={x}
                    width={1.7}
                    path={[
                      [x + 4, 264, 18],
                      [x + 4, 264, 121],
                    ]}
                  />
                ))}
              </g>
            )}

            {layer(
              'hot',
              <g stroke={SYSTEM_COLORS.hot}>
                {SINKS.map((x) => (
                  <Line
                    key={x}
                    width={1.7}
                    path={[
                      [x - 4, 264, 18],
                      [x - 4, 264, 121],
                      [x - 4, 245, 121],
                    ]}
                  />
                ))}
                <Line
                  width={2.6}
                  path={[
                    [11, 245, 121],
                    [325, 245, 121],
                  ]}
                />
              </g>
            )}

            {layer(
              'air',
              <>
                <g stroke={SYSTEM_COLORS.supplyAir}>
                  {DIFFUSERS.filter(([, y]) => y > 119).map(([x, y]) => (
                    <Line
                      key={x}
                      width={7}
                      path={[
                        [x, 129, 130],
                        [x, y, 130],
                        [x, y, 112],
                      ]}
                    />
                  ))}
                </g>
                <g fill={SYSTEM_COLORS.supplyAir} className='stroke-background'>
                  <Box shaded from={[99, 108.5, 121]} to={[397, 129.5, 139]} />
                </g>
                <g className='fill-background stroke-foreground/70'>
                  <Box from={[48, 106, 119]} to={[99, 132, 141]} />
                </g>
                <g stroke={SYSTEM_COLORS.supplyAir}>
                  {DIFFUSERS.filter(([, y]) => y < 119).map(([x, y]) => (
                    <Line
                      key={x}
                      width={7}
                      path={[
                        [x, 107, 130],
                        [x, y, 130],
                        [x, y, 112],
                      ]}
                    />
                  ))}
                </g>
                <g className='fill-background stroke-foreground/70' strokeWidth={1}>
                  {DIFFUSERS.map(([x, y]) => (
                    <polygon
                      key={`${x}-${y}`}
                      points={points([
                        [x - 12, y - 12, 108],
                        [x + 12, y - 12, 108],
                        [x + 12, y + 12, 108],
                        [x - 12, y + 12, 108],
                      ])}
                    />
                  ))}
                </g>
              </>
            )}
          </svg>
          <Button
            variant='outline'
            size='sm'
            className='absolute top-4 left-4'
            onClick={() => setApart(!apart)}>
            {apart ? 'Put it together' : 'Pull it apart'}
          </Button>
        </figure>
      </div>
    </Section>
  )
}
