// apps/homepage/src/app/builder/structure/_data.ts

import type { Clip } from '../_components/clip-card'
import type { FormatRow } from '../_components/format-list'
import { type BuilderFilm, builderVideo } from '../_data/videos'

export const STEEL_FILM: BuilderFilm = {
  id: 'steel-frame',
  title: 'Steel frame',
  description: 'Two stories of steel, drawn, braced and connected.',
  href: '/builder/structure',
  film: builderVideo(
    'steel-frame-film',
    'A two-story steel frame drawn, braced and connected in Auxx Builder',
    'steel-loop'
  ),
  loop: builderVideo(
    'steel-loop',
    'The whole steel frame, then its base plates, shear tabs and brace gussets up close'
  ),
  length: 83,
  sides: [
    {
      side: 'A',
      title: 'Framing',
      tracks: [
        { title: 'Columns on the grid', at: 2.2 },
        { title: 'Girders and bays', at: 11.5 },
        { title: 'Copy to the roof', at: 21.15 },
        { title: 'Braces', at: 27.65 },
      ],
    },
    {
      side: 'B',
      title: 'Connections',
      tracks: [
        { title: 'The first connection', at: 37.6 },
        { title: 'Change the bolts', at: 43.95 },
        { title: 'The whole frame, by rule', at: 53.9 },
        { title: 'Up close', at: 62.6 },
      ],
    },
  ],
}

export const STEEL_AUTO = builderVideo(
  'steel-auto',
  'Connections placed across the whole frame by rule'
)

export const FRAMING: Clip[] = [
  {
    title: 'Place one column, array the rest',
    description:
      'Pick a W shape, click a grid intersection and array it at your bay spacing. Columns run from level to level and stay on the grid.',
    video: builderVideo('steel-columns', 'One W12×65 column placed and arrayed across the grid'),
  },
  {
    title: 'Fill a bay with one click',
    description:
      'Put girders on every gridline at once. Set the infill spacing, click inside a bay and the beams are in.',
    video: builderVideo(
      'steel-bays',
      'Girders placed on every gridline and a bay filled with beams'
    ),
  },
  {
    title: 'Brace it, then repeat it',
    description:
      'Draw an HSS brace, mirror it and paste it to the next floor. Brace ends are cut to the steel they meet.',
    video: builderVideo('steel-braces', 'An HSS brace drawn, mirrored and repeated one floor up'),
  },
]

export const DETAILS: Clip[] = [
  {
    title: 'Click a column and a beam',
    description:
      'The connection goes in with its angles, bolts and holes. Builder suggests the type from the members you picked.',
    video: builderVideo('steel-connect', 'A clip angle connection placed between beam and column'),
  },
  {
    title: 'Change it with a number',
    description:
      'Type the bolt rows, pitch, gage and plate sizes. Or switch the type and keep the joint where it is.',
    video: builderVideo(
      'steel-edit',
      'A connection changed to five bolt rows, then to a seated beam'
    ),
  },
]

/** What Builder placed on the film's frame, as its AutoConnection dialog reports it. */
export const PLACED = [
  { count: 104, name: 'Shear tabs', detail: '3 bolts' },
  { count: 35, name: 'Clip angles', detail: 'Double L4×4×3/8' },
  { count: 12, name: 'Base plates', detail: '4 bolts' },
  { count: 8, name: 'Brace gussets', detail: 'Corner' },
]

export const CONNECTION_GROUPS: { title: string; items: string[] }[] = [
  {
    title: 'Shear',
    items: ['Shear tab', 'Extended shear tab', 'Clip angle', 'Shear end plate', 'Seated beam'],
  },
  { title: 'Moment', items: ['Moment end plate', 'Flange plates', 'Beam over column'] },
  { title: 'Base, brace, splice', items: ['Base plate', 'Brace gusset', 'Bolted splice'] },
  { title: 'HSS', items: ['Through plate', 'Welded branch', 'Truss panel point'] },
  {
    title: 'Wood',
    items: ['Joist hanger', 'Post base', 'Post cap', 'Concealed knife plate'],
  },
]

export const HANDOFFS: FormatRow[] = [
  {
    name: 'DSTV / NC1',
    icon: 'steel-plate',
    code: '.nc1',
    description:
      'One file per straight beam, column, plate and angle leg, with its holes, copes and cuts. A bolt list comes with it.',
  },
  {
    name: 'IFC',
    icon: 'export-ifc',
    code: '.ifc',
    description: 'Beams, columns, plates, bolts and welds as solids for coordination.',
  },
  {
    name: 'SAF',
    icon: 'analytical-model',
    code: '.xlsx',
    description: 'The analytical model, for engineers who work in SCIA and other analysis tools.',
  },
  {
    name: 'DXF',
    icon: 'export-dxf',
    code: '.dxf',
    description: 'Plans, sections, details and sheets for anyone working in CAD.',
  },
  {
    name: 'Revit',
    icon: 'export-revit',
    code: '.rvt',
    description:
      'Columns, beams and connections as families. The export report lists anything that was simplified.',
  },
  {
    name: 'Auxx Estimator',
    icon: 'cost-book',
    code: 'live',
    description: 'Bind estimate lines to the model and price the steel from its quantities.',
  },
]

export const STRUCTURE_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Does Builder design the connections for me?',
    answer:
      'No. Builder places and details connections from rules and types you control. Your engineer still designs and checks them.',
  },
  {
    question: 'Can I set my own connection rules?',
    answer:
      'Yes. Choose which connection goes on which joint by member, profile and angle, and size it by beam depth. Connections you placed by hand are left alone.',
  },
  {
    question: 'What is left out of the NC1 export?',
    answer:
      'Curved beams, rebar, wood and concrete. A cut the format cannot describe is left out with a warning that names it, in the export dialog and in the manifest.',
  },
  {
    question: 'Is it only for steel?',
    answer:
      'No. Builder also has wood and concrete members, wood connections, trusses and rebar. This page follows a steel frame.',
  },
  {
    question: 'What does it cost?',
    answer: 'Auxx Builder is free to use today, with no credit card and nothing to install.',
  },
]

export const STEEL_TOOLS = [
  {
    title: 'Members',
    items: [
      { icon: 'column', label: 'Column' },
      { icon: 'beam', label: 'Beam' },
      { icon: 'gridline', label: 'Gridline' },
      { icon: 'on-grids', label: 'On grids' },
      { icon: 'structural-connection', label: 'Connection' },
    ],
  },
  {
    title: 'Cuts and plates',
    items: [
      { icon: 'member-cope', label: 'Cope' },
      { icon: 'member-slot', label: 'Slot' },
      { icon: 'member-hole-group', label: 'Holes' },
      { icon: 'member-contour-cut', label: 'Contour cut' },
      { icon: 'member-shorten', label: 'Shorten' },
      { icon: 'stiffener', label: 'Stiffener' },
      { icon: 'steel-plate', label: 'Plate' },
    ],
  },
  {
    title: 'Analytical',
    items: [
      { icon: 'generate-analytical', label: 'Generate' },
      { icon: 'support-pinned', label: 'Pinned support' },
      { icon: 'support-fixed', label: 'Fixed support' },
      { icon: 'point-load', label: 'Point load' },
      { icon: 'line-load', label: 'Line load' },
      { icon: 'area-load', label: 'Area load' },
      { icon: 'load-cases', label: 'Load cases' },
    ],
  },
]
