// apps/homepage/src/app/builder/modeling/_data.ts

import type { Clip } from '../_components/clip-card'
import type { FormatRow } from '../_components/format-list'
import { type BuilderFilm, builderVideo } from '../_data/videos'

export const RIDGE_FILM: BuilderFilm = {
  id: 'ridge-house',
  title: 'Ridge House',
  description: 'A three-story brick house, from the first gridline to the roof.',
  href: '/builder/modeling',
  film: builderVideo(
    'modeling-ridge-film',
    'A three-story brick house drawn, mirrored, stacked and roofed in Auxx Builder',
    'modeling-ridge-loop'
  ),
  loop: builderVideo(
    'modeling-ridge-loop',
    'The finished brick house, pulled apart by level, closed again and turned around'
  ),
  length: 96,
  sides: [
    {
      side: 'A',
      title: 'One floor',
      tracks: [
        { title: 'Set the grid', at: 2.2 },
        { title: 'Draw two walls', at: 9.8 },
        { title: 'Array the windows', at: 14.2 },
        { title: 'Mirror to four walls', at: 22 },
        { title: 'Floor, rooms and doors', at: 33.3 },
      ],
    },
    {
      side: 'B',
      title: 'The building',
      tracks: [
        { title: 'Array the levels', at: 44.9 },
        { title: 'Paste to two floors', at: 51.9 },
        { title: 'Roof it', at: 64.2 },
        { title: 'Raise a level', at: 76.7 },
        { title: 'Pull it apart', at: 81.45 },
      ],
    },
  ],
}

export const GARDEN_FILM: BuilderFilm = {
  id: 'garden-house',
  title: 'Garden House',
  description: 'A slower build: grids, story heights, posts, a core and a hip roof.',
  href: '/builder/modeling',
  film: builderVideo(
    'modeling-garden-film',
    'A three-story house with a walled core built step by step in Auxx Builder',
    'modeling-garden-loop'
  ),
  loop: builderVideo(
    'modeling-garden-loop',
    'The finished Garden House turning under its hip roof'
  ),
  length: 294,
  sides: [
    {
      side: 'A',
      title: 'Setting out',
      tracks: [
        { title: 'Grid layout', at: 0 },
        { title: 'Story heights in section', at: 38.5 },
        { title: 'Base floor and posts', at: 76.6 },
      ],
    },
    {
      side: 'B',
      title: 'Building up',
      tracks: [
        { title: 'Perimeter walls and core', at: 133.1 },
        { title: 'One floor to three stories', at: 179.9 },
        { title: 'Entry and hip roof', at: 228.8 },
      ],
    },
  ],
}

export const LAYERS_CLIP: Clip = {
  title: 'Raise only the brick',
  description:
    'Each layer has its own top and bottom. In a section, pick the brick, drag it up two feet and the framing stays put.',
  video: builderVideo(
    'modeling-layers',
    'The brick layer of a wall dragged two feet above its framing in a section'
  ),
}

export const WINDOWS_CLIP: Clip = {
  title: 'Click the wall, get the window',
  description:
    'Windows and doors belong to their wall. The opening is cut as you click, and Repeat keeps the tool going until the facade is done.',
  video: builderVideo(
    'modeling-windows',
    'Twelve windows placed one after another in a three-story brick wall'
  ),
}

export const OPENING_CLIPS: Clip[] = [
  {
    title: 'Slide the door into place',
    description: 'Distances to both ends of the wall show while you aim.',
    video: builderVideo('modeling-door', 'An entrance door placed in the brick facade'),
  },
  {
    title: 'Flip four swings together',
    description: 'Select the doors, then flip the facing or the hinge side.',
    video: builderVideo(
      'modeling-facing',
      'Four selected doors flipped to swing into the rooms in plan'
    ),
  },
  {
    title: 'Drag an opening in 3D',
    description: 'Move the cut along the wall and the brick closes behind it.',
    video: builderVideo('modeling-opening', 'An opening dragged across a brick wall in 3D'),
  },
]

export const ROOF_CLIPS: Clip[] = [
  {
    title: 'Leave the courtyard open',
    description:
      'Draw a Courtyard line inside the roof. Its edges become eaves of their own and the roof slopes down to them.',
    video: builderVideo(
      'modeling-courtyard',
      'A courtyard drawn inside a hip roof, then the open roof in 3D'
    ),
  },
  {
    title: 'Add dormers, then the gutter',
    description:
      'A dormer brings its walls, its roof and the opening in the slope. The gutter runs on around the corner.',
    video: builderVideo(
      'modeling-dormers',
      'Two dormers and a gutter added to the courtyard roof, then a turn around the house'
    ),
  },
]

/** The lines of a roof sketch and the parts placed on a roof. */
export const ROOF_PARTS = [
  { icon: 'roof-courtyard', name: 'Courtyard', detail: 'A hole with eaves around it' },
  { icon: 'roof-wall-line', name: 'Wall line', detail: 'Ends the roof at the walls you pick' },
  { icon: 'roof-break', name: 'Break', detail: 'Goes flat, or on at a second slope' },
  { icon: 'dormer', name: 'Dormer', detail: 'Gable, hip, shed or in line with the wall' },
  { icon: 'fascia', name: 'Fascia', detail: 'Along one edge or all of them' },
  { icon: 'ridge-cap', name: 'Ridge cap', detail: 'On ridges and hips' },
]

export const STACK_CLIP: Clip = {
  title: 'Paste it to the floors above',
  description:
    'Select the whole story, copy it and tick the levels it goes to. Walls, doors, windows and floors arrive in line.',
  video: builderVideo(
    'modeling-stack',
    'One story copied and pasted to Levels 2 and 3 in a single step'
  ),
}

export const RAISE_CLIP: Clip = {
  title: 'Change a story height later',
  description:
    'Type a new elevation for the level. Walls tied to it stretch and the roof rides up with them.',
  video: builderVideo(
    'modeling-raise',
    'A level raised by two feet in section, with the walls and roof following'
  ),
}

export const CIRCULATION_CLIPS: Clip[] = [
  {
    title: 'Draw up, turn, keep drawing',
    description:
      'The landing goes in at the turn and the railings come with the stair. A counter shows how many risers are left to the next level.',
    video: builderVideo(
      'modeling-stair',
      'A stair drawn in two runs, with its landing and railings added at the turn'
    ),
  },
  {
    title: 'One shaft through every floor',
    description:
      'Sketch the shaft once and pull its top up. Each floor and roof it passes gets its opening.',
    video: builderVideo(
      'modeling-shaft',
      'A shaft pulled up through four floor plates, cutting each one'
    ),
  },
]

export const EDIT_CLIPS: Clip[] = [
  {
    title: 'Draw one, array the rest',
    description:
      'Set the count, then click or type the spacing. Grids, windows, posts and levels all work the same way.',
    video: builderVideo('modeling-grid', 'One gridline arrayed into a full column grid'),
  },
  {
    title: 'Two walls become four',
    description:
      'Mirror about a gridline, an edge or a line you draw. Windows and doors come along.',
    video: builderVideo(
      'modeling-mirror',
      'Two walls with windows mirrored to close the footprint'
    ),
  },
]

export const EXPLODE_CLIP: Clip = {
  title: 'Pull it apart by level',
  description:
    'Or by category, or by hand. The slider sets how far. Only this view changes, so plans, quantities and exports keep the real positions.',
  video: builderVideo('modeling-explode', 'The house pulled apart by level with a slider'),
}

export const SECTION_BOX_CLIP: Clip = {
  title: 'Slice it open',
  description:
    'Turn on the section box and push a side in. The walls, floors and layers show where they are cut.',
  video: builderVideo('modeling-sectionbox', 'A section box pushed through the front of the house'),
}

export const STARTING_POINTS: FormatRow[] = [
  {
    name: 'A scan or a PDF page',
    icon: 'underlay',
    code: '.pdf .png .jpg .webp',
    description:
      'Lay it under a floor plan, straighten it, click the two ends of a known length and type it. The page is at real size and you draw over it.',
  },
  {
    name: 'A CAD drawing',
    icon: 'link-design',
    code: '.dwg',
    description:
      'Shows as an underlay with its layers. Your walls snap to its endpoints, midpoints and intersections.',
  },
  {
    name: 'Survey points',
    icon: 'toposolid-points',
    code: '.csv',
    description:
      'Match the columns, check the preview and get ground with contours at the surveyed heights.',
  },
  {
    name: 'A Revit model',
    icon: 'export-revit',
    code: '.rvt',
    description:
      'Opens as Builder walls, floors, roofs and families where they can be read. The Revit page lists what comes across.',
  },
]

export const MODEL_TOOLS = [
  {
    title: 'Building',
    items: [
      { icon: 'wall', label: 'Wall' },
      { icon: 'door', label: 'Door' },
      { icon: 'window', label: 'Window' },
      { icon: 'floor', label: 'Floor' },
      { icon: 'roof', label: 'Roof' },
      { icon: 'ceiling', label: 'Ceiling' },
      { icon: 'stair', label: 'Stair' },
      { icon: 'railing', label: 'Railing' },
      { icon: 'ramp', label: 'Ramp' },
      { icon: 'shaft', label: 'Shaft' },
      { icon: 'column', label: 'Column' },
      { icon: 'beam', label: 'Beam' },
      { icon: 'footing', label: 'Footing' },
      { icon: 'component', label: 'Component' },
    ],
  },
  {
    title: 'Families and types',
    items: [
      { icon: 'types', label: 'Types' },
      { icon: 'family-editor', label: 'Family editor' },
      { icon: 'family-parameters', label: 'Parameters' },
      { icon: 'add-extrusion', label: 'Extrusion' },
      { icon: 'add-revolve', label: 'Revolve' },
      { icon: 'add-sweep', label: 'Sweep' },
      { icon: 'materials', label: 'Materials' },
    ],
  },
  {
    title: 'Site and setting out',
    items: [
      { icon: 'gridline', label: 'Gridline' },
      { icon: 'level', label: 'Level' },
      { icon: 'reference-plane', label: 'Reference plane' },
      { icon: 'scope-box', label: 'Scope box' },
      { icon: 'toposolid', label: 'Toposolid' },
      { icon: 'pad', label: 'Building pad' },
      { icon: 'label-contours', label: 'Label contours' },
    ],
  },
  {
    title: 'Working on it',
    items: [
      { icon: 'group', label: 'Group' },
      { icon: 'match-type', label: 'Match type' },
      { icon: 'create-similar', label: 'Create similar' },
      { icon: 'attach-top', label: 'Attach top' },
      { icon: 'phases', label: 'Phases' },
      { icon: 'design-options', label: 'Design options' },
      { icon: 'walk', label: 'Walk through' },
    ],
  },
]

export const MODELING_FAQS: { question: string; answer: string }[] = [
  {
    question: 'I know Revit. Will this feel familiar?',
    answer:
      'Mostly. Levels, types, families, sketches and two-letter commands work the way you expect. You can switch the keyboard to Revit shortcuts or import your own KeyboardShortcuts.xml. Builder is a separate product and is not affiliated with Autodesk.',
  },
  {
    question: 'Can I trace a paper plan?',
    answer:
      'Yes. Import the scan or PDF page into a floor plan and set its size from one known length. You draw the walls over it yourself; the scan is not turned into walls for you.',
  },
  {
    question: 'Does Builder check the building code or the structure?',
    answer:
      'No. You can set limits such as a maximum riser height on a stair type and Builder warns when a stair breaks them. Code compliance and structural design stay with your architect and engineer.',
  },
  {
    question: 'What can it not model yet?',
    answer:
      'Walls run straight or along an arc, not along free curves. Stairs have straight or spiral runs. Some stairs and curved curtain walls export to Revit only in part or not at all.',
  },
  {
    question: 'Feet and inches or millimeters?',
    answer:
      'Both. Pick the units per design and type lengths either way. The starter types come in imperial and metric sizes.',
  },
  {
    question: 'What does it cost?',
    answer:
      'Auxx Builder is free to use today, with no credit card. It runs in the browser, and there are desktop apps for Mac and Windows.',
  },
]
