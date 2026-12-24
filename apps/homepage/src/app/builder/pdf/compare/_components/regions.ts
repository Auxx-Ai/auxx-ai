// apps/homepage/src/app/builder/pdf/compare/_components/regions.ts

/** The size of the plan SVGs in `public/images/builder/pdf-compare-*.svg`, in their own units. */
export const PLAN_W = 1870
export const PLAN_H = 1290

export interface Region {
  change: 'added' | 'removed' | 'changed'
  x: number
  y: number
  w: number
  h: number
}

/**
 * What Auxx PDF found when it compared the two issues of A-101: its own regions, read back from the
 * project and moved into the SVGs' units. Regions in the title block are outside the crop.
 */
export const REGIONS: Region[] = [
  { change: 'added', x: 867, y: 273, w: 157, h: 139 },
  { change: 'added', x: 1039, y: 318, w: 135, h: 22 },
  { change: 'removed', x: 1502, y: 182, w: 13, h: 278 },
  { change: 'removed', x: 1509, y: 182, w: 13, h: 278 },
  { change: 'added', x: 1430, y: 183, w: 13, h: 278 },
  { change: 'added', x: 1038, y: 339, w: 123, h: 22 },
  { change: 'changed', x: 1397, y: 606, w: 67, h: 58 },
  { change: 'added', x: 1438, y: 183, w: 12, h: 278 },
  { change: 'changed', x: 1581, y: 125, w: 79, h: 22 },
  { change: 'changed', x: 1311, y: 125, w: 79, h: 22 },
  { change: 'removed', x: 461, y: 1138, w: 85, h: 49 },
  { change: 'added', x: 1428, y: 133, w: 25, h: 28 },
  { change: 'removed', x: 1500, y: 133, w: 24, h: 28 },
  { change: 'removed', x: 498, y: 1174, w: 26, h: 13 },
  { change: 'added', x: 522, y: 1138, w: 24, h: 21 },
  { change: 'removed', x: 1308, y: 168, w: 12, h: 23 },
  { change: 'added', x: 474, y: 1138, w: 17, h: 12 },
  { change: 'added', x: 486, y: 1138, w: 17, h: 12 },
  { change: 'added', x: 498, y: 1138, w: 17, h: 12 },
  { change: 'added', x: 510, y: 1138, w: 17, h: 12 },
]
