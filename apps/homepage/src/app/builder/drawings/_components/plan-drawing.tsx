// apps/homepage/src/app/builder/drawings/_components/plan-drawing.tsx

import { cn } from '~/lib/utils'
import { OPENINGS, type PlanWall, ROOMS, WALLS } from './building'

/** Plan Y points up; the screen's points down. */
const sy = (y: number) => 28 - y
const HALF = 0.25

function rect(wall: PlanWall, from: number, to: number) {
  return wall.dir === 'h'
    ? { x: from, y: sy(wall.line) - HALF, width: to - from, height: HALF * 2 }
    : { x: wall.line - HALF, y: sy(to), width: HALF * 2, height: to - from }
}

/** The solid parts of a wall between its openings; ends reach the far face of the corner. */
function solids(wall: PlanWall) {
  const parts: [number, number][] = []
  let from = wall.from - HALF
  for (const mark of wall.openings) {
    const opening = OPENINGS[mark]!
    parts.push([from, opening.at])
    from = opening.at + opening.width
  }
  parts.push([from, wall.to + HALF])
  return parts
}

/** Leaf and swing of each door, and where its tag sits. */
const DOOR_SWINGS: Record<string, { path: string; tag: [number, number] }> = {
  D1: { path: `M4 ${sy(0)}V${sy(-3)}A3 3 0 0 0 7 ${sy(0)}`, tag: [8.2, -2.4] },
  D2: { path: `M24 ${sy(5)}H27A3 3 0 0 0 24 ${sy(8)}`, tag: [22.3, 6.5] },
  D3: { path: `M24 ${sy(20)}H27A3 3 0 0 0 24 ${sy(23)}`, tag: [22.3, 21.5] },
  D4: { path: `M27 ${sy(14)}V${sy(11.5)}A2.5 2.5 0 0 0 29.5 ${sy(14)}`, tag: [28.25, 15.6] },
}

const WINDOW_TAGS: Record<string, [number, number]> = {
  W1: [14, -2],
  W2: [30, -2],
  W3: [42, 6],
  W4: [42, 20.5],
  W5: [18, 30],
  W6: [7, 30],
  W7: [-2, 21],
  W8: [-2, 7],
}

/** The Level 1 plan with its marks. `active` is a door, window or room to show as selected. */
export function PlanDrawing({ active, className }: { active?: string; className?: string }) {
  const room = ROOMS.find((candidate) => candidate.number === active)
  return (
    <svg
      viewBox='-4 -5.5 51 37.5'
      role='img'
      aria-label='Level 1 plan: a workshop, an office and a tool room with doors D1 to D4 and windows W1 to W8'
      className={cn('text-foreground block w-full', className)}>
      <g stroke='currentColor' strokeWidth='.1' strokeDasharray='1.6 .5 .3 .5' opacity='.45'>
        {[0, 24, 40].map((x) => (
          <path key={x} d={`M${x} -2.6V31`} />
        ))}
        {[0, 14, 28].map((y) => (
          <path key={y} d={`M-1.5 ${y}H43.4`} />
        ))}
      </g>
      <g fill='none' stroke='currentColor' strokeWidth='.12'>
        {[0, 24, 40].map((x) => (
          <circle key={x} cx={x} cy='-4' r='1.35' />
        ))}
        {[0, 14, 28].map((y) => (
          <circle key={y} cx='44.8' cy={y} r='1.35' />
        ))}
      </g>
      <g fill='currentColor' fontSize='1.4' textAnchor='middle'>
        {['1', '2', '3'].map((name, i) => (
          <text key={name} x={[0, 24, 40][i]} y='-3.5'>
            {name}
          </text>
        ))}
        {['C', 'B', 'A'].map((name, i) => (
          <text key={name} x='44.8' y={14 * i + 0.5}>
            {name}
          </text>
        ))}
      </g>

      {room && (
        <rect
          x={room.x}
          y={sy(room.y + room.depth)}
          width={room.width}
          height={room.depth}
          className='fill-blue-500/15'
        />
      )}

      <g fill='currentColor'>
        {WALLS.flatMap((wall) =>
          solids(wall).map(([from, to]) => (
            <rect key={`${wall.dir}${wall.line}-${from}`} {...rect(wall, from, to)} />
          ))
        )}
      </g>

      {WALLS.flatMap((wall) =>
        wall.openings
          .filter((mark) => mark.startsWith('W'))
          .map((mark) => {
            const { at, width } = OPENINGS[mark]!
            const on = mark === active
            const r = rect(wall, at, at + width)
            const glass =
              wall.dir === 'h'
                ? `M${at} ${sy(wall.line)}h${width}`
                : `M${wall.line} ${sy(at)}v${-width}`
            return (
              <g key={mark} className={cn(on && 'text-blue-600 dark:text-blue-400')}>
                <rect
                  {...r}
                  fill={on ? 'currentColor' : 'none'}
                  fillOpacity='.25'
                  stroke='currentColor'
                  strokeWidth={on ? 0.24 : 0.12}
                />
                <path d={glass} stroke='currentColor' strokeWidth='.1' />
              </g>
            )
          })
      )}

      {Object.entries(DOOR_SWINGS).map(([mark, { path, tag }]) => {
        const on = mark === active
        return (
          <g key={mark} className={cn(on && 'text-blue-600 dark:text-blue-400')}>
            <path
              d={path}
              fill={on ? 'currentColor' : 'none'}
              fillOpacity='.15'
              stroke='currentColor'
              strokeWidth={on ? 0.3 : 0.14}
            />
            <text
              x={tag[0]}
              y={sy(tag[1]) + 0.45}
              fill='currentColor'
              fontSize='1.3'
              fontWeight={on ? 700 : 500}
              textAnchor='middle'>
              {mark}
            </text>
          </g>
        )
      })}
      {Object.entries(WINDOW_TAGS).map(([mark, [x, y]]) => {
        const on = mark === active
        return (
          <text
            key={mark}
            x={x}
            y={sy(y) + 0.45}
            fill='currentColor'
            fontSize='1.3'
            fontWeight={on ? 700 : 400}
            textAnchor='middle'
            className={cn(on && 'fill-blue-600 dark:fill-blue-400')}>
            {mark}
          </text>
        )
      })}

      {ROOMS.map((item) => {
        const x = item.x + item.width / 2 + (item.number === '101' ? -1.5 : 1.5)
        // The workshop's label stands clear of gridline B.
        const y = sy(item.y + item.depth / 2) - (item.number === '101' ? 5 : 0)
        return (
          <g
            key={item.number}
            fill='currentColor'
            textAnchor='middle'
            className={cn(item.number === active && 'fill-blue-600 dark:fill-blue-400')}>
            <text x={x} y={y - 1.2} fontSize='1.35'>
              {item.name}
            </text>
            <text x={x} y={y + 0.6} fontSize='1.2' fontWeight='600'>
              {item.number}
            </text>
            <text x={x} y={y + 2.4} fontSize='1.1' opacity='.7'>
              {item.area.toFixed(2)} ft²
            </text>
          </g>
        )
      })}
    </svg>
  )
}
