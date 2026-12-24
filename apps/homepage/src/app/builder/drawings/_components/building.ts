// apps/homepage/src/app/builder/drawings/_components/building.ts

/**
 * The small building this page draws, films and schedules, in feet: 40 by 28, two stories,
 * a 6:12 gable roof. Walls are 6 in and centered on their lines, so the areas are true.
 */
export interface Opening {
  mark: string
  /** Start of the opening along its wall. */
  at: number
  width: number
  height: number
}

export interface PlanWall {
  /** The wall runs along X (`h`) or Y (`v`) at `line`, from `from` to `to`. */
  dir: 'h' | 'v'
  line: number
  from: number
  to: number
  openings: string[]
}

export const DOORS: Record<string, Opening> = {
  D1: { mark: 'D1', at: 4, width: 3, height: 7 },
  D2: { mark: 'D2', at: 5, width: 3, height: 7 },
  D3: { mark: 'D3', at: 20, width: 3, height: 7 },
  D4: { mark: 'D4', at: 27, width: 2.5, height: 7 },
}

export const WINDOWS: Record<string, Opening> = {
  W1: { mark: 'W1', at: 12, width: 4, height: 5 },
  W2: { mark: 'W2', at: 28, width: 4, height: 5 },
  W3: { mark: 'W3', at: 4, width: 4, height: 5 },
  W4: { mark: 'W4', at: 19, width: 3, height: 4 },
  W5: { mark: 'W5', at: 16, width: 4, height: 5 },
  W6: { mark: 'W6', at: 5, width: 4, height: 5 },
  W7: { mark: 'W7', at: 19, width: 4, height: 5 },
  W8: { mark: 'W8', at: 5, width: 4, height: 5 },
}

export const OPENINGS: Record<string, Opening> = { ...DOORS, ...WINDOWS }

export const WALLS: PlanWall[] = [
  { dir: 'h', line: 0, from: 0, to: 40, openings: ['D1', 'W1', 'W2'] },
  { dir: 'h', line: 28, from: 0, to: 40, openings: ['W6', 'W5'] },
  { dir: 'v', line: 0, from: 0, to: 28, openings: ['W8', 'W7'] },
  { dir: 'v', line: 40, from: 0, to: 28, openings: ['W3', 'W4'] },
  { dir: 'v', line: 24, from: 0, to: 28, openings: ['D2', 'D3'] },
  { dir: 'h', line: 14, from: 24, to: 40, openings: ['D4'] },
]

export interface Room {
  number: string
  name: string
  area: number
  x: number
  y: number
  width: number
  depth: number
}

/** Rooms inside the wall faces; `area` is `width` times `depth`. */
export const ROOMS: Room[] = [
  {
    number: '101',
    name: 'Workshop',
    area: 646.25,
    x: 0.25,
    y: 0.25,
    width: 23.5,
    depth: 27.5,
  },
  {
    number: '102',
    name: 'Office',
    area: 209.25,
    x: 24.25,
    y: 0.25,
    width: 15.5,
    depth: 13.5,
  },
  {
    number: '103',
    name: 'Tool room',
    area: 209.25,
    x: 24.25,
    y: 14.25,
    width: 15.5,
    depth: 13.5,
  },
]

/** Feet as the app writes them: `2.5` is `2 ft 6 in`. */
export const feet = (value: number) =>
  `${Math.floor(value)} ft ${Math.round((value - Math.floor(value)) * 12)} in`
