// apps/homepage/src/app/builder/pdf/takeoff/_data.ts

import type { Clip } from '../../_components/clip-card'
import type { FormatRow } from '../../_components/format-list'
import { type BuilderFilm, builderVideo } from '../../_data/videos'

export const TAKEOFF_FILM: BuilderFilm = {
  id: 'pdf-takeoff',
  title: 'From sheet to work items',
  description: 'A scale, four walls, eight columns, a sloped slab and the workbook they fill.',
  href: '/builder/pdf/takeoff',
  film: builderVideo(
    'pdf-takeoff-film',
    'A concrete takeoff in Auxx PDF, from setting the scale to the workbook',
    'pdf-takeoff-loop'
  ),
  loop: builderVideo(
    'pdf-takeoff-loop',
    'Walls and columns taken off a foundation plan, then the same takeoff turning in 3D'
  ),
  length: 87,
  sides: [
    {
      side: 'A',
      title: 'Measure',
      tracks: [
        { title: 'Set the scale', at: 0 },
        { title: 'Read a wall', at: 9.95 },
        { title: 'Take the other three', at: 18.35 },
        { title: 'Openings in a slab', at: 24.65 },
        { title: 'Count the columns', at: 36.5 },
      ],
    },
    {
      side: 'B',
      title: 'Price-ready',
      tracks: [
        { title: 'Slope the slab', at: 44.7 },
        { title: 'Net volume in 3D', at: 55.55 },
        { title: 'The foundation in 3D', at: 67.05 },
        { title: 'Work items', at: 75.85 },
        { title: 'Totals and export', at: 83.1 },
      ],
    },
  ],
}

export const SCALE_CLIP: Clip = {
  title: 'Calibrate from a dimension you trust',
  description:
    'Click both ends of a printed dimension and type what it says. Then measure a second one to check. Here the 30 ft side reads 30 ft.',
  video: builderVideo(
    'pdf-takeoff-scale',
    'A sheet calibrated from a 40 ft dimension, then checked against the 30 ft side'
  ),
}

export const REGION_CLIP: Clip = {
  title: 'Give the detail its own scale',
  description:
    'Box a detail and pick its scale. The plan stays at 1/4 inch, the detail reads at 1/2 inch, and 4 ft becomes the 2 ft it says on the sheet.',
  video: builderVideo(
    'pdf-takeoff-regions',
    'A scale region drawn around a detail, correcting its dimension from 4 ft to 2 ft'
  ),
}

export const INSPECT_CLIP: Clip = {
  title: 'Start from what is drawn',
  description:
    'Inspect reads the wall as 12 inches thick. Name the condition, pick its family, type the height and take it off.',
  video: builderVideo(
    'pdf-takeoff-inspect',
    'Inspect reads a 12 inch wall and turns it into a takeoff condition with a 10 ft height'
  ),
}

export const WALLS_CLIP: Clip = {
  title: 'Detect finds the run',
  description:
    'Point at a pair of wall lines and the whole run lights up. One click takes it. Along a single line, Tab takes it one line at a time.',
  video: builderVideo(
    'pdf-takeoff-walls',
    'Three more foundation walls taken off with one click each, 136 ft in total'
  ),
}

export const COUNT_CLIP: Clip = {
  title: 'Counts with a size',
  description:
    'A column count can carry its width, length and height. Eight clicks give eight columns, their form area and their concrete.',
  video: builderVideo(
    'pdf-takeoff-count',
    'Eight 24 by 24 inch columns counted on a foundation plan'
  ),
}

export const NESTED_VIDEO = builderVideo(
  'pdf-takeoff-nested',
  'A slab drawn with an opening, a pad inside it and a shaft, ending at 1,008 square feet'
)

export const SLOPE_VIDEO = builderVideo(
  'pdf-takeoff-slope',
  'A slope arrow changes a slab from 6 inches thick to a 6 to 12 inch taper'
)

export const SEARCH_VIDEO = builderVideo(
  'pdf-takeoff-search',
  'One light fixture boxed, 28 matches found and saved as a count'
)

export const SOLID_VIDEO = builderVideo(
  'pdf-takeoff-solid',
  'The foundation takeoff opened in 3D beside its sheet and orbited'
)

export const WORKBOOK_VIDEO = builderVideo(
  'pdf-takeoff-workbook',
  'The takeoff workbook with the work items for the walls, then the columns'
)

/** The slab in the film, in feet from its top left corner, in the order it is drawn. */
export const SLAB = { width: 44, height: 28 }
export const SLAB_STEPS: {
  label: string
  detail: string
  /** Signed square feet this step adds. */
  change: number
  x: number
  y: number
  w: number
  h: number
}[] = [
  { label: 'Slab', detail: '44 × 28 ft', change: 1232, x: 0, y: 0, w: 44, h: 28 },
  { label: 'Opening', detail: '14 × 14 ft', change: -196, x: 7, y: 7, w: 14, h: 14 },
  { label: 'Pad inside it', detail: '6 × 6 ft', change: 36, x: 11, y: 11, w: 6, h: 6 },
  { label: 'Shaft', detail: '8 × 8 ft', change: -64, x: 29, y: 10, w: 8, h: 8 },
]

/** The film's wall condition: what is typed, and what the app reports from it. */
export const CONDITION = {
  name: '12" Wall',
  family: 'Walls › CIP walls',
  fields: [
    { label: 'Length', value: '136 ft', source: 'Four runs on the sheet' },
    { label: 'Height', value: '10 ft', source: 'Typed' },
    { label: 'Deduct', value: '8 in', source: 'Concrete starter' },
    { label: 'Thickness', value: '12 in', source: 'Read by Inspect' },
    { label: 'Waste', value: '10 %', source: 'Concrete starter' },
  ],
  results: [
    { label: 'Wall area', formula: 'Length × (Height − Deduct)', value: '1,269.33', unit: 'sq ft' },
    { label: 'Volume', formula: 'Wall area × Thickness', value: '47.01', unit: 'cu yd' },
    { label: 'With waste', formula: 'Volume × (1 + Waste)', value: '51.7', unit: 'cu yd' },
  ],
}

export const SORTING = [
  {
    icon: 'condition-family',
    title: 'Families',
    description: 'Footings, walls, columns, decks. A family gives its conditions the same fields.',
  },
  {
    icon: 'classification',
    title: 'Categories',
    description:
      'Tag work by production, structure or a set of your own, then color the sheet by it.',
  },
  {
    icon: 'zones',
    title: 'Zones',
    description:
      'Draw pours or units on the sheet. An area that crosses a zone line is split at it.',
  },
  {
    icon: 'level',
    title: 'Levels',
    description: 'A typical plan can stand for every floor it covers, each with its own height.',
  },
  {
    icon: 'checklist',
    title: 'Checklist',
    description:
      'Mark each item found, assumed, excluded or sent as an RFI before you call it done.',
  },
  {
    icon: 'apply-takeoff-template',
    title: 'Templates',
    description: 'Start from the Concrete starter, or save your own families and fields to reuse.',
  },
]

/** Work items the Concrete starter made from the film's takeoff, as its workbook lists them. */
export const WORK_ITEMS: { family: string; from: string; rows: [string, string, string][] }[] = [
  {
    family: 'Walls',
    from: '4 runs, 136 ft',
    rows: [
      ['Wall forms', '2,538.7', 'sf'],
      ['Concrete', '51.7', 'cy'],
      ['Pumping', '51.7', 'cy'],
      ['Cure', '2,538.7', 'sf'],
      ['Rebar', '10,074.1', 'lb'],
    ],
  },
  {
    family: 'Columns',
    from: '8 columns, 24 × 24 in',
    rows: [
      ['Column forms', '597.3', 'sf'],
      ['Concrete', '12.7', 'cy'],
      ['Pumping', '12.7', 'cy'],
      ['Cure', '597.3', 'sf'],
      ['Rebar', '2,963', 'lb'],
    ],
  },
]

export const TAKEOFF_TOOLS = [
  {
    title: 'Scale',
    items: [
      { icon: 'calibrate-scale', label: 'Calibrate' },
      { icon: 'detect-scales', label: 'Detect scales' },
      { icon: 'scale-region', label: 'Scale region' },
      { icon: 'set-scale', label: 'Set scale' },
    ],
  },
  {
    title: 'Measure',
    items: [
      { icon: 'takeoff-linear', label: 'Linear' },
      { icon: 'takeoff-area', label: 'Area' },
      { icon: 'fill-area', label: 'Fill area' },
      { icon: 'takeoff-perimeter', label: 'Perimeter' },
      { icon: 'takeoff-count', label: 'Count' },
      { icon: 'draw-zone', label: 'Draw zone' },
      { icon: 'slope-arrow', label: 'Slope arrow' },
    ],
  },
  {
    title: 'Conditions',
    items: [
      { icon: 'conditions', label: 'Conditions' },
      { icon: 'new-condition', label: 'New condition' },
      { icon: 'condition-fields', label: 'Fields' },
      { icon: 'tag-edges', label: 'Tag edges' },
      { icon: 'checklist', label: 'Checklist' },
    ],
  },
  {
    title: 'Detect',
    items: [
      { icon: 'visual-search', label: 'Visual Search' },
      { icon: 'detect-rooms-walls', label: 'Rooms and walls' },
      { icon: 'detect-slab', label: 'Slab regions' },
    ],
  },
]

export const TAKEOFF_FORMATS: FormatRow[] = [
  {
    name: 'On-Screen Takeoff',
    icon: 'import-data',
    code: '.mdb in',
    description:
      'Opens a bid with its conditions, folders and takeoff. You match its pages to your PDFs, and a report compares the totals with the ones OST saved.',
  },
  {
    name: 'Excel',
    icon: 'export-spreadsheet',
    code: '.xlsx out',
    description: 'The whole workbook, with its work items and its list of measures and formulas.',
  },
  {
    name: 'PDF',
    icon: 'export-pdf',
    code: '.pdf out',
    description:
      'The workbook laid out for print, or the marked-up drawings with their measurements.',
  },
  {
    name: 'CSV',
    icon: 'panel-markups-list',
    code: '.csv out',
    description: 'The markups list with the columns you chose, one row per measurement.',
  },
  {
    name: 'Auxx Estimator',
    icon: 'doc-estimate',
    code: 'live',
    description:
      'A live estimate follows the takeoff. Once you freeze it, changes wait until you review them.',
  },
]

export const TAKEOFF_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Does it work on scanned drawings?',
    answer:
      'You can calibrate, measure and count on any PDF, scans included. Snapping and Detect need the linework of a vector PDF. Visual Search can fall back to comparing pixels on a scan, so review those matches closely.',
  },
  {
    question: 'Can I trust the detected walls and counts?',
    answer:
      'Treat them as a proposal. Results depend on how the sheet was drawn. Everything detected becomes an ordinary measurement you can see on the sheet, edit or delete.',
  },
  {
    question: 'Is it only for concrete?',
    answer:
      'No. Lengths, areas, perimeters and counts work for any trade, and you can set up your own families, fields and formulas. The ready-made takeoff template is for concrete.',
  },
  {
    question: 'Where do the rebar and waste numbers come from?',
    answer:
      'From allowances in the template, which you can change. The rebar weights on this page are the Concrete starter’s allowances and were not read from a rebar drawing. Check them against your own.',
  },
  {
    question: 'Can I edit the takeoff in 3D?',
    answer:
      'No. The 3D view is for checking. Click a solid there to select its measurement, then edit it on the sheet.',
  },
  {
    question: 'What does it cost?',
    answer: 'Auxx Builder is free to use today, with no credit card and nothing to install.',
  },
]
