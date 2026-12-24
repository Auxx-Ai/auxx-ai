// apps/homepage/src/app/builder/pdf/markup/_components/plan.tsx

/** One foot of the plan in drawing units. */
const FT = 10

/** Plan feet (y up, 30 ft deep) to drawing units (y down). */
export const px = (x: number) => x * FT
export const py = (y: number) => (30 - y) * FT

/** A revision cloud around a rectangle given in feet: half-round scallops along each side. */
export function cloudPath(x1: number, y1: number, x2: number, y2: number, scallop = 11) {
  const corners: [number, number][] = [
    [px(x1), py(y2)],
    [px(x2), py(y2)],
    [px(x2), py(y1)],
    [px(x1), py(y1)],
  ]
  const [first] = corners
  let d = first ? `M ${first[0]} ${first[1]}` : ''
  corners.forEach(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % 4] ?? [ax, ay]
    const count = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / scallop))
    const radius = Math.hypot(bx - ax, by - ay) / count / 2
    for (let step = 1; step <= count; step++) {
      const x = ax + ((bx - ax) * step) / count
      const y = ay + ((by - ay) * step) / count
      d += ` A ${radius} ${radius} 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`
    }
  })
  return `${d} Z`
}

const box = (x: number, y: number, w: number, h: number) => ({
  x: px(x),
  y: py(y + h),
  width: px(w),
  height: px(h),
})

const WALLS: [number, number, number, number][] = [
  // Front and back walls, between their doors and windows.
  [0, 0, 2, 0.5],
  [12, 0, 4, 0.5],
  [19, 0, 2, 0.5],
  [25, 0, 4, 0.5],
  [33, 0, 1.5, 0.5],
  [38, 0, 2, 0.5],
  [0, 29.5, 3, 0.5],
  [8, 29.5, 2, 0.5],
  [15, 29.5, 2.5, 0.5],
  [22.5, 29.5, 6.5, 0.5],
  [32, 29.5, 3.5, 0.5],
  [37.5, 29.5, 2.5, 0.5],
  // Side walls.
  [0, 0, 0.5, 5],
  [0, 10, 0.5, 8],
  [0, 23, 0.5, 7],
  [39.5, 0, 0.5, 4],
  [39.5, 9, 0.5, 11],
  [39.5, 23.5, 0.5, 6.5],
  // Partitions.
  [26, 0, 0.5, 7],
  [26, 10, 0.5, 9.6],
  [26, 22.6, 0.5, 7.4],
  [26, 14.5, 14, 0.5],
  [26, 18, 9, 0.5],
  [38, 18, 2, 0.5],
  [33.4, 18, 0.5, 12],
]

const WINDOWS: [number, number, number, number][] = [
  [21, 0, 4, 0.5],
  [29, 0, 4, 0.5],
  [34.5, 0, 3.5, 0.5],
  [3, 29.5, 5, 0.5],
  [10, 29.5, 5, 0.5],
  [17.5, 29.5, 5, 0.5],
  [29, 29.5, 3, 0.5],
  [35.5, 29.5, 2, 0.5],
  [0, 5, 0.5, 5],
  [0, 18, 0.5, 5],
  [39.5, 4, 0.5, 5],
  [39.5, 20, 0.5, 3.5],
]

const FURNITURE: [number, number, number, number][] = [
  [1.2, 26.6, 10.5, 2.5],
  [6, 15.5, 6, 4],
  [17.2, 2.6, 5.4, 3],
  [35.4, 5.2, 3.6, 6],
  [33.6, 7.2, 1.4, 1.5],
  [28, 12.2, 7.5, 1.7],
  [27, 27, 1.8, 2.2],
  [31, 27.7, 1.8, 1.4],
  [34.3, 27.4, 3.8, 1.7],
]

const ROOMS: [string, number, number][] = [
  ['WORKSHOP', 7.6, 10.6],
  ['OFFICE', 31, 8.6],
  ['PASSAGE', 30.4, 16.2],
  ['WC', 30, 24],
  ['TOOLS', 36.6, 24],
]

/** Door leaf and swing: hinge, leaf end and strike, in feet. */
const DOORS: [number, number, number, number, number, number, 0 | 1][] = [
  [16, 0.5, 16, 3.5, 19, 0.5, 1],
  [26.5, 7, 29.5, 7, 26.5, 10, 0],
  [26.5, 19.6, 29.5, 19.6, 26.5, 22.6, 0],
  [35, 18.5, 35, 21.5, 38, 18.5, 1],
]

/** The Harbor Workshop sample plan from the film, drawn as lines in the page's own colors. */
export function PlanLines() {
  return (
    <g fill='none' stroke='currentColor' strokeLinejoin='round'>
      <g strokeWidth={0.7} opacity={0.35}>
        {FURNITURE.map((item) => (
          <rect key={item.join()} {...box(...item)} />
        ))}
        <circle cx={px(29.6)} cy={py(3.4)} r={11} />
        <circle cx={px(3.2)} cy={py(13)} r={10} />
      </g>
      <g strokeWidth={0.8} opacity={0.8}>
        {WINDOWS.map((item) => (
          <rect key={item.join()} {...box(...item)} />
        ))}
        <rect {...box(16.2, 19.6, 7.6, 7.4)} />
        <path
          d={`M ${px(16.2)} ${py(19.6)} L ${px(23.8)} ${py(27)} M ${px(16.2)} ${py(27)} L ${px(23.8)} ${py(19.6)}`}
          opacity={0.4}
        />
        <path d={`M ${px(2)} ${py(0.25)} H ${px(12)}`} strokeDasharray='5 3' />
        {DOORS.map(([hx, hy, lx, ly, sx, sy, sweep]) => (
          <path
            key={`${hx}-${hy}`}
            d={`M ${px(hx)} ${py(hy)} L ${px(lx)} ${py(ly)} A 30 30 0 0 ${sweep} ${px(sx)} ${py(sy)}`}
          />
        ))}
      </g>
      <g stroke='none' fill='currentColor'>
        {WALLS.map((item) => (
          <rect key={item.join()} {...box(...item)} />
        ))}
        <rect {...box(12.5, 14, 1, 1)} />
        {ROOMS.map(([name, x, y]) => (
          <text key={name} x={px(x)} y={py(y)} fontSize={9} fontWeight={600} textAnchor='middle'>
            {name}
          </text>
        ))}
        <text x={px(20)} y={py(23)} fontSize={7} textAnchor='middle'>
          SPRAY BOOTH
        </text>
      </g>
    </g>
  )
}
