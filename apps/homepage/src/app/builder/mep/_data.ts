// apps/homepage/src/app/builder/mep/_data.ts

import type { Clip } from '../_components/clip-card'
import type { FormatRow } from '../_components/format-list'
import type { CanvasCards } from '../_components/hero-canvas'
import { type BuilderFilm, builderVideo } from '../_data/videos'

/** The apps' own system colors (`src/catalog/mep` in the Builder repository). */
export const SYSTEM_COLORS = {
  sanitary: '#16a34a',
  cold: '#2563eb',
  hot: '#dc2626',
  supplyAir: '#1d4ed8',
} as const

export const HERO_CARDS: CanvasCards = [
  {
    name: 'Sanitary',
    icon: 'pipe',
    badge: 'SAN',
    rows: [
      { icon: 'slope-down', label: 'Sloped ¼″ per foot' },
      { icon: 'fitting', label: 'Combination wyes' },
      { icon: 'pipe', label: 'PVC, ABS, cast iron' },
    ],
    more: 'Vent, storm and condensate too',
  },
  {
    name: 'Air',
    icon: 'duct-systems',
    badge: 'SA · RA · EA · OA',
    rows: [
      { icon: 'duct', label: 'Round and rectangular' },
      { icon: 'duct-fitting', label: 'Taps, elbows, transitions' },
      { icon: 'air-terminal', label: 'Diffusers and grilles' },
    ],
    more: 'Air handlers, furnaces and fans',
  },
  {
    name: 'Domestic water',
    icon: 'merge-pipes',
    badge: 'CW · HW',
    rows: [
      { icon: 'pipe', label: 'Copper Type L, PEX-A' },
      { icon: 'fitting', label: 'Tees, valves and stops' },
      { icon: 'connect', label: 'Hot and cold at the fixture' },
    ],
    more: 'Water heaters, pumps and meters',
  },
  {
    name: 'Fixtures',
    icon: 'fixture',
    badge: 'FX',
    rows: [
      { icon: 'fixture', label: 'Water closets and urinals' },
      { icon: 'fixture', label: 'Lavatories and sinks' },
      { icon: 'fixture', label: 'Tubs, showers, floor drains' },
    ],
    more: 'Mop basins, drinking fountains',
  },
  {
    name: 'Electrical',
    icon: 'electrical-equipment',
    badge: 'CV · CT',
    rows: [
      { icon: 'conduit', label: 'Conduit and pull boxes' },
      { icon: 'cable-tray', label: 'Cable tray' },
      { icon: 'lighting-fixture', label: 'Lights, devices, panels' },
    ],
    more: 'Transformers and EV chargers',
  },
]

export const ROOM = builderVideo(
  'mep-room',
  'A turn around the finished restroom: sloped drains, hot and cold water, and a supply duct with six diffusers'
)

export const SYSTEMS_FILM: BuilderFilm = {
  id: 'building-systems',
  title: 'Building systems',
  description: 'Drains, water and supply air for one restroom.',
  href: '/builder/mep',
  film: builderVideo(
    'mep-film',
    'Fixtures, drains, water and supply air modeled for one restroom in Auxx Builder',
    'mep-loop'
  ),
  loop: builderVideo(
    'mep-loop',
    'The sloped drains, then the supply duct and its diffusers up close'
  ),
  length: 106,
  sides: [
    {
      side: 'A',
      title: 'Plumbing',
      tracks: [
        { title: 'Toilets and sinks', at: 2.2 },
        { title: 'Slope the drain', at: 16.25 },
        { title: 'Connect every drain', at: 26.7 },
        { title: 'Cold and hot water', at: 38.5 },
      ],
    },
    {
      side: 'B',
      title: 'Air',
      tracks: [
        { title: 'Air handler and main', at: 57.1 },
        { title: 'Six diffusers', at: 67.6 },
        { title: 'Connect them to the main', at: 74.4 },
        { title: 'Up close', at: 86.9 },
      ],
    },
  ],
}

export const DRAIN: Clip = {
  title: 'Set the fall, then draw',
  description:
    'Pick the size, type the invert and draw. The pipe falls at your slope and carries it through every turn. Then drop a cleanout on the end.',
  video: builderVideo(
    'mep-drain',
    'A 4 inch drain drawn at a quarter inch per foot, then a cleanout'
  ),
}

export const CONNECT_INTO: Clip = {
  title: 'Click the toilet, click the main',
  description:
    'Connect Into builds the whole route from a fixture: the drop, the bends, the sloped branch and the wye in the main.',
  video: builderVideo(
    'mep-toilet',
    'A toilet connected into a sanitary main with a drop and a sloped branch'
  ),
}

export const FIXTURE_CLIPS: Clip[] = [
  {
    title: 'Fixtures come with their connections',
    description:
      'A flush-tank toilet has a 3″ drain and a ½″ cold inlet. A lavatory adds hot. Place one, array the rest, and each keeps its own.',
    video: builderVideo('mep-fixtures', 'Four toilets arrayed along a wall, then four sinks'),
  },
  {
    title: 'Water connects the same way',
    description:
      'Pick a cold or hot inlet, then the main. The pipe rises, turns and tees in, level this time, because supply has no slope.',
    video: builderVideo(
      'mep-feed',
      'Cold water connected to every fixture, then hot water to the sinks'
    ),
  },
]

export const BEND = builderVideo(
  'mep-bend',
  'A drain turns a corner; the inspector shows that routing preferences chose a long sweep bend'
)

export const TAPS: Clip = {
  title: 'Every diffuser tied to the main',
  description:
    'Select a diffuser and click the duct. Builder adds the elbow, the round branch and a tap sized to the main.',
  video: builderVideo('mep-taps', 'Six diffusers connected into a rectangular supply duct'),
}

export const AIR_CLIPS: Clip[] = [
  {
    title: 'Start at the equipment',
    description:
      'Hang the air handler, start the duct at its supply collar and type the width and height. Furnaces, condensers, mini-splits and fans are in the library too.',
    video: builderVideo(
      'mep-main',
      'A four ton air handler hung in the room and its supply duct drawn'
    ),
  },
  {
    title: 'Lay out the ceiling in plan',
    description:
      'Switch to the ceiling plan and click in the diffusers. They sit on the underside of the ceiling, at its height.',
    video: builderVideo('mep-diffusers', 'Six supply diffusers placed on a ceiling plan'),
  },
]

export const MEP_TOOLS = [
  {
    title: 'Plumbing',
    items: [
      { icon: 'pipe', label: 'Pipe' },
      { icon: 'fitting', label: 'Fitting' },
      { icon: 'fixture', label: 'Fixture' },
      { icon: 'connect', label: 'Connect Into' },
      { icon: 'add-sleeves', label: 'Add sleeves' },
      { icon: 'add-blockout', label: 'Add blockout' },
      { icon: 'slope-arrow', label: 'Slope run' },
    ],
  },
  {
    title: 'HVAC',
    items: [
      { icon: 'duct', label: 'Duct' },
      { icon: 'duct-fitting', label: 'Duct fitting' },
      { icon: 'air-terminal', label: 'Air terminal' },
      { icon: 'mechanical-equipment', label: 'Equipment' },
      { icon: 'duct-systems', label: 'Duct systems' },
    ],
  },
  {
    title: 'Electrical',
    items: [
      { icon: 'conduit', label: 'Conduit' },
      { icon: 'cable-tray', label: 'Cable tray' },
      { icon: 'conduit-fitting', label: 'Conduit fitting' },
      { icon: 'electrical-device', label: 'Device' },
      { icon: 'lighting-fixture', label: 'Lighting fixture' },
      { icon: 'electrical-equipment', label: 'Equipment' },
    ],
  },
]

export const AFTER_FEATURES = [
  {
    icon: 'drop-raise-segment',
    title: 'Go over or under',
    description:
      'Drop or raise part of a run. The offset gets its bends, at 90° or a flatter angle your routing allows.',
  },
  {
    icon: 'split',
    title: 'Split at a joint',
    description:
      'One click cuts a pipe and puts a coupling there. Slide it along the pipe afterwards.',
  },
  {
    icon: 'select-system',
    title: 'Select the whole system',
    description:
      'From one pipe to its run, or to everything on its system in the view or the design.',
  },
  {
    icon: 'paint-bucket',
    title: 'Color by system',
    description:
      'Pipes and ducts draw in their system’s color and line pattern. Change either on the system type.',
  },
  {
    icon: 'tag',
    title: 'Tag size, slope and invert',
    description:
      'Pipe tags read the model: size and system, slope, start and end invert, or middle elevation.',
  },
  {
    icon: 'schedule',
    title: 'Schedule what you drew',
    description:
      'List pipes, sleeves, fittings, fixtures, air terminals and equipment. Duct and conduit runs have no schedule yet.',
  },
]

export const HANDOFFS: FormatRow[] = [
  {
    name: 'Revit',
    icon: 'export-revit',
    code: '.rvt',
    description:
      'Pipes, ducts and conduit as native Revit elements, with their types, sizes and systems. Fittings go along where the export has a match. Fixtures stay unconnected; trays and sleeves are left out.',
  },
  {
    name: 'IFC',
    icon: 'export-ifc',
    code: '.ifc',
    description:
      'Pipe and duct segments, fittings, fixtures, conduit and tray as solids for coordination, grouped into their systems.',
  },
  {
    name: 'DXF',
    icon: 'export-dxf',
    code: '.dxf',
    description:
      'Plans, sections, details and sheets as they are drawn, for anyone working in CAD.',
  },
  {
    name: 'PDF',
    icon: 'export-pdf',
    code: '.pdf',
    description: 'Your sheets, with plans, 3D views, tags and schedules on them.',
  },
]

export const MEP_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Does Builder size my pipes and ducts?',
    answer:
      'No. You choose every size. Builder does no flow, pressure or load calculations. Your engineer or licensed contractor designs and checks the system.',
  },
  {
    question: 'Do the warnings mean my plumbing meets code?',
    answer:
      'No. Builder compares some things, such as drain slope, fitting direction, cleanouts and trap arms, with rules from the 2024 IPC or UPC. It is a check while you draw. Your local code and the authority having jurisdiction decide.',
  },
  {
    question: 'Can I draw vents, traps and return air?',
    answer:
      'Yes. Vent pipes, P-traps, return air ducts and grilles are all there. The film on this page leaves them out, so do not read it as a finished restroom.',
  },
  {
    question: 'Does it find clashes?',
    answer:
      'There is no clash report. You can look for conflicts in 3D and in sections, or export IFC to the coordination tool your team uses.',
  },
  {
    question: 'Can I draw wiring and circuits?',
    answer:
      'No. You can model conduit, cable tray, boxes, devices, lights and panels. There are no wires, circuits, panel schedules or load calculations.',
  },
  {
    question: 'What does it cost?',
    answer: 'Auxx Builder is free to use today, with no credit card and nothing to install.',
  },
]
