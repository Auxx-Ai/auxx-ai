// apps/homepage/src/app/builder/rebar/_data.ts

import type { Clip } from '../_components/clip-card'
import type { FormatRow } from '../_components/format-list'
import { type BuilderFilm, builderVideo } from '../_data/videos'
import { ACI_SHAPES, CROSSTIE_PATH } from './_shapes'

/** The rust the app draws rebar in. */
export const REBAR_COLOR = '#cf5a3c'

export const CORE_WALL_FILM: BuilderFilm = {
  id: 'core-wall',
  title: 'Core wall',
  description: 'Four walls caged, filled, labeled, copied up three levels and scheduled.',
  href: '/builder/rebar',
  film: builderVideo(
    'rebar-core-wall-film',
    'A concrete core wall reinforced, labeled, copied up and scheduled in Auxx Builder',
    'rebar-loop'
  ),
  loop: builderVideo(
    'rebar-loop',
    'The four-story core turning with every bar showing, then its coupling beams and cages up close'
  ),
  length: 87,
  sides: [
    {
      side: 'A',
      title: 'Cages',
      tracks: [
        { title: 'Four corners', at: 2.13 },
        { title: 'Both sides of the door', at: 15.63 },
        { title: 'The coupling beam', at: 24.13 },
        { title: 'Bars between the cages', at: 32.3 },
      ],
    },
    {
      side: 'B',
      title: 'Paperwork',
      tracks: [
        { title: 'Label every bar', at: 42.03 },
        { title: 'Copy it up three levels', at: 50.37 },
        { title: 'Schedule the cages', at: 60.5 },
        { title: 'Up close', at: 67.27 },
      ],
    },
  ],
}

export const CORNER_CLIP: Clip = {
  title: 'Click a corner, get a corner cage',
  description:
    'Hover a wall corner to preview the cage, press Space to swap its legs and click. Verticals, hoops and crossties go in together, held to the wall’s concrete cover.',
  video: builderVideo(
    'rebar-corner',
    'Boundary cages placed at the four corners of a core, then one seen in 3D'
  ),
}

export const CAGE_CLIPS: Clip[] = [
  {
    title: 'Boundary elements at the jambs',
    description:
      'Click near a wall end or an opening jamb. The zone length, bar centers and jamb offset are in the tool bar.',
    video: builderVideo('rebar-jamb', 'A boundary element cage placed at each side of a door'),
  },
  {
    title: 'Coupling beams over the door',
    description:
      'Pick the opening and the beam cage goes in above its head, with crossing diagonal bundles or conventional stirrups.',
    video: builderVideo('rebar-beam', 'A diagonally reinforced coupling beam placed over a door'),
  },
]

export const FIELD_CLIP: Clip = {
  title: 'Click a wall and it fills to the cages',
  description:
    'Area reinforcement runs between the cages on both faces, each way. Set the bar and spacing once, then click wall after wall.',
  video: builderVideo('rebar-field', 'Wall mats filled between the corner and door cages'),
}

/** What the starter cage of the film's door jambs holds, as the model reports it. */
export const CAGE_PARTS = [
  { id: 'hoop', name: 'Outer hoop', value: '22 #4', detail: 'One every 7 7/8 in, 135° hooks' },
  { id: 'ties', name: 'Inner ties', value: '3 × 22 #4', detail: 'Three closed ties per layer' },
  { id: 'face', name: 'Face bars', value: '2 × 9 #8', detail: 'At 5 9/16 in on each face' },
  { id: 'ends', name: 'End bars', value: '2 × 3 #8', detail: 'Between the corner bars' },
  { id: 'field', name: 'Wall mat', value: '#4 at 8 in', detail: 'Each way, each face' },
] as const

export type CagePart = (typeof CAGE_PARTS)[number]['id']

/** The starter cage types by what you click. */
export const CAGE_HOSTS: { icon: string; host: string; types: string[] }[] = [
  {
    icon: 'rebar-cage-wall-zone',
    host: 'Walls',
    types: ['Double curtain', 'Single curtain', 'Boundary element', 'Boundary element (core wall)'],
  },
  { icon: 'rebar-cage-wall-corner', host: 'Wall corners', types: ['Boundary corner'] },
  {
    icon: 'rebar-diagonal-bundle',
    host: 'Openings',
    types: ['Diagonal coupling beam', 'Conventional coupling beam', 'Wall and slab opening trim'],
  },
  { icon: 'grade-beam', host: 'Beams', types: ['Standard', 'Heavy', 'Transfer girder'] },
  { icon: 'column', host: 'Columns', types: ['Standard', 'Cranked lap'] },
  {
    icon: 'footing',
    host: 'Footings',
    types: ['Bottom mat with dowels', 'Top and bottom mat', 'Continuous wall footing', 'Pile caps'],
  },
  { icon: 'floor', host: 'Slabs', types: ['Two-way', 'Two-way on beams'] },
]

export type JointKind = 'lap' | 'coupler'
export type Stagger = 'none' | 'alternating' | 'thirds'

export const JOINT_HARDWARE: { icon: string; name: string; detail: string }[] = [
  {
    icon: 'rebar-coupler',
    name: 'Couplers',
    detail: 'Threaded, position and transition couplers, and grouted sleeves.',
  },
  {
    icon: 'rebar-headed-anchor',
    name: 'Headed anchors',
    detail: 'Round or rectangular heads. The bar stops short to make room for the head.',
  },
  {
    icon: 'rebar-form-saver',
    name: 'Form-savers and end caps',
    detail: 'For bars that wait at a construction joint.',
  },
  {
    icon: 'rebar-lap-crank',
    name: 'Laps and cranks',
    detail:
      'Laps by bar diameter, a fixed length or your project’s own table, side by side, stacked or cranked.',
  },
]

export const LABEL_CLIP: Clip = {
  title: 'Label a whole cage at once',
  description:
    'Open a section, pick the cage and choose Annotate cage. Each set gets its count, size, spacing and mark, on a dimension line that follows the bars.',
  video: builderVideo('rebar-label', 'Every bar in a boundary element labeled in plan'),
}

export const MARK_CLIPS: Clip[] = [
  {
    title: 'Identical bars share a mark',
    description:
      'Number by partition, with your own start number, digits and prefix. Type {size}D and a #4 bar comes out as 4D07.',
    video: builderVideo(
      'rebar-marks',
      'A bar size prefix typed in the Reinforcement numbers dialog'
    ),
  },
  {
    title: 'Schedule the cages too',
    description:
      'One row per cage with its type, wall, level, bar count, total length and weight. Click a row to find the cage.',
    video: builderVideo('rebar-schedule', 'A rebar cage schedule for four levels of a core wall'),
  },
]

export const COPY_CLIP: Clip = {
  title: 'Walls, doors and steel go together',
  description:
    'Choose the levels in Copy to levels. Cages refit to each story’s height, and the whole copy is one undo step.',
  video: builderVideo('rebar-copy', 'A reinforced core wall copied up three levels'),
}

export const COPY_OPTIONS = [
  'Every level, or every second one for two-story lifts',
  'Keep the bar ends, or switch them to a crank or coupler',
  'Share marks between levels, or number each level on its own',
  'Skip walls that already hold steel',
]

const path = (code: string) => ACI_SHAPES.find((shape) => shape.code === code)?.d ?? ''

export interface BarRow {
  mark: string
  shape: string
  d: string
  size: string
  quantity: number
  a: string
  b?: string
  length: string
  feet: number
  pounds: number
}

/** The film's model, read from the app's Structural Rebar schedule and grouped by mark. */
export const BAR_LIST: BarRow[] = [
  {
    mark: '01',
    shape: 'T1',
    d: path('T1'),
    size: '#4',
    quantity: 864,
    a: '3′-10″',
    b: '10″',
    length: '9′-11 3/4″',
    feet: 8624,
    pounds: 5761,
  },
  {
    mark: '02',
    shape: 'T1',
    d: path('T1'),
    size: '#4',
    quantity: 688,
    a: '2′-10″',
    b: '10″',
    length: '7′-11 3/4″',
    feet: 5491,
    pounds: 3668,
  },
  {
    mark: '03',
    shape: 'STR',
    d: path('STR'),
    size: '#8',
    quantity: 512,
    a: '13′-10 1/2″',
    length: '13′-10 1/2″',
    feet: 7104,
    pounds: 18968,
  },
  {
    mark: '04',
    shape: 'STR',
    d: CROSSTIE_PATH,
    size: '#4',
    quantity: 2816,
    a: '7 1/2″',
    length: '1′-6 3/8″',
    feet: 4320,
    pounds: 2886,
  },
  {
    mark: '05',
    shape: 'T1',
    d: path('T1'),
    size: '#4',
    quantity: 528,
    a: '1′-0 5/8″',
    b: '10″',
    length: '4′-5″',
    feet: 2333,
    pounds: 1559,
  },
  {
    mark: '06',
    shape: 'STR',
    d: path('STR'),
    size: '#8',
    quantity: 32,
    a: '14′-11 3/4″',
    length: '14′-11 3/4″',
    feet: 479,
    pounds: 1280,
  },
  {
    mark: '07',
    shape: 'T1',
    d: path('T1'),
    size: '#4',
    quantity: 176,
    a: '5 1/2″',
    b: '5 1/2″',
    length: '2′-5 7/8″',
    feet: 438,
    pounds: 292,
  },
  {
    mark: '08',
    shape: 'T2',
    d: path('T2'),
    size: '#4',
    quantity: 44,
    a: '5′-4″',
    b: '10″',
    length: '12′-11 3/4″',
    feet: 571,
    pounds: 382,
  },
  {
    mark: '09',
    shape: 'STR',
    d: path('STR'),
    size: '#4',
    quantity: 16,
    a: '9′-0″',
    length: '9′-0″',
    feet: 144,
    pounds: 96,
  },
]

/** Marks 10 to 14: the wall mats between the cages. */
export const MAT_ROW = { marks: '10–14', quantity: 1832, feet: 26299, pounds: 17568 }
export const BAR_TOTAL = { quantity: 7508, feet: 55804, pounds: 52459 }

export const SHOW_CLIP: Clip = {
  title: 'See the bars through the concrete',
  description:
    'Turn on Show rebar in any view and the concrete goes clear. Orbit the joint and check what meets what before anyone ties it.',
  video: builderVideo('rebar-show', 'Three concrete walls turned clear to show the cages inside'),
}

export const REBAR_TOOLS = [
  {
    title: 'Place',
    items: [
      { icon: 'rebar', label: 'Rebar' },
      { icon: 'rebar-sketch', label: 'Sketch rebar' },
      { icon: 'area-reinforcement', label: 'Area' },
      { icon: 'path-reinforcement', label: 'Path' },
      { icon: 'free-form-rebar', label: 'Free form' },
      { icon: 'rebar-auto-cage', label: 'Auto-cage' },
      { icon: 'rebar-bar-grid', label: 'In-place cage' },
    ],
  },
  {
    title: 'Change',
    items: [
      { icon: 'rebar-edit-bars', label: 'Edit bars' },
      { icon: 'rebar-remove-bars', label: 'Remove bars' },
      { icon: 'rebar-reset-bars', label: 'Reset bars' },
      { icon: 'constrain', label: 'Constraints' },
      { icon: 'rebar-cover', label: 'Cover' },
      { icon: 'rebar-spacing-zones', label: 'Spacing zones' },
      { icon: 'rebar-save-as-cage-type', label: 'Save as cage type' },
    ],
  },
  {
    title: 'Show',
    items: [
      { icon: 'rebar-show-all', label: 'All bars' },
      { icon: 'rebar-show-first-last', label: 'First and last' },
      { icon: 'rebar-show-middle', label: 'Middle bar' },
      { icon: 'rebar-show-select', label: 'Chosen bars' },
      { icon: 'rebar-view-unobscured', label: 'Unobscured' },
      { icon: 'multi-rebar', label: 'Multi-rebar label' },
      { icon: 'rebar-bending-detail', label: 'Bending detail' },
    ],
  },
]

export const REBAR_FORMATS: FormatRow[] = [
  {
    name: 'Revit in',
    icon: 'file-import',
    code: '.rvt, 2017 to 2026',
    description:
      'Bar sets arrive with their shapes, hooks, cover and layout. Area, path and free-form reinforcement arrives as fixed bars.',
  },
  {
    name: 'Revit out',
    icon: 'export-revit',
    code: '.rvt',
    description:
      'Bars go out as native rebar sets, free-form where Revit would rebuild a different shape. Cages and mats become plain sets. Couplers are left out, and the report says so.',
  },
  {
    name: 'IFC',
    icon: 'export-ifc',
    code: '.ifc',
    description:
      'Bars, couplers and anchors as solids for coordination. Shape codes are not written.',
  },
  {
    name: 'Drawings',
    icon: 'export-pdf',
    code: '.pdf, .dxf',
    description:
      'Your sections, elevations, bending details and schedules, laid out on sheets for the placing set.',
  },
  {
    name: 'Bar list',
    icon: 'export-spreadsheet',
    code: '.csv',
    description:
      'Any rebar, coupler or cage schedule as a spreadsheet, with the columns you chose.',
  },
  {
    name: 'Auxx Estimator',
    icon: 'cost-book',
    code: 'live',
    description: 'Price the steel from its modeled weight, by bar size and by what it sits in.',
  },
]

export const REBAR_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Does Builder design the reinforcement?',
    answer:
      'No. The cage types are starting points with default bars and spacing. Your engineer sets the reinforcement, and you enter those sizes, counts, laps and cover. Builder does not calculate or approve any of it.',
  },
  {
    question: 'Does it find clashes between bars?',
    answer:
      'In part. It warns where two sets run along the same line and overlap, which usually means doubled steel. It does not flag bars that cross. The starter corner cage shows some of these warnings at its default sizes.',
  },
  {
    question: 'Which bar standards are in it?',
    answer:
      'ASTM A615 and A706 bars from #3 to #18, CSA G30.18 from 10M to 55M, and metric B500B from Ø6 to Ø40. Shapes follow ACI 315 or BS 8666, and you can draw your own.',
  },
  {
    question: 'What happens when the wall changes?',
    answer:
      'Bars follow the cover of the concrete they sit in. Make the wall thicker or the beam deeper and the cage fits itself again, in the same undo step. A set you edited by hand leaves its cage type and keeps your change.',
  },
  {
    question: 'Can I send bars straight to a bending machine?',
    answer:
      'No. There is no BVBS export today. You can send the bar list as a CSV file, and bending diagrams on the drawings.',
  },
  {
    question: 'What does it cost?',
    answer: 'Auxx Builder is free to use today, with no credit card and nothing to install.',
  },
]
