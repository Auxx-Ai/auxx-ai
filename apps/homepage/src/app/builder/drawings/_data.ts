// apps/homepage/src/app/builder/drawings/_data.ts

import type { Clip } from '../_components/clip-card'
import type { FormatRow } from '../_components/format-list'
import { builderVideo } from '../_data/videos'

export const SECTION_CLIP: Clip = {
  title: 'Move the wall, read the section',
  description:
    'Two clicks draw section A–A across the plan. Open it in a tile beside the plan, move a wall 4 ft, and both views show it.',
  video: builderVideo(
    'drawings-section',
    'A section drawn across a plan, opened beside it, and updating when a wall moves 4 feet'
  ),
}

/** The views you can make of one model, for the list beside the section clip. */
export const VIEW_KINDS = [
  { icon: 'plan-view', name: 'Floor plans', note: 'A cut height and range per view' },
  { icon: 'ceiling-view', name: 'Ceiling plans', note: 'Looking up, at any level' },
  { icon: 'sections-view', name: 'Sections', note: 'Straight or split to jog' },
  { icon: 'elevations-view', name: 'Elevations', note: 'Inside or out' },
  { icon: 'detail-view', name: 'Details', note: 'Drafted in 2D, reused on any sheet' },
  { icon: 'iso-view', name: '3D views', note: 'With a section box' },
]

export const DIMENSION_CLIP: Clip = {
  title: 'Type 12 ft. The wall moves.',
  description:
    'Dimension the office, select the dimension and type a new length. The wall goes there, and the room areas on both sides follow.',
  video: builderVideo(
    'drawings-dimensions',
    'A dimension string placed on a plan, then a typed 12 foot value moving a wall'
  ),
}

export const SCHEDULE_CLIP: Clip = {
  title: 'Place a door, get a row',
  description:
    'The new door is in the schedule as soon as it is in the wall, with its size and level. The total counts it too.',
  video: builderVideo(
    'drawings-schedule',
    'A row picked in the door schedule selects the door on the plan, and a new door adds a row'
  ),
}

export const SCHEDULE_FACTS = [
  {
    title: 'Many kinds of schedule',
    text: 'Doors, windows, walls, rooms, areas, beams, columns, rebar and more, one row each or grouped with counts.',
  },
  {
    title: 'Filters and calculated columns',
    text: 'List one level, sort by type, or add a column with a formula of its own.',
  },
  {
    title: 'Key schedules',
    text: 'Define a finish set once and assign it by name. The values fill in on every item that uses it.',
  },
  {
    title: 'Long tables split',
    text: 'Break a schedule into columns, or continue it on the next sheet.',
  },
]

export const SHEET_CLIP: Clip = {
  title: 'Drag views onto the page',
  description:
    'Pull a plan, a section and a schedule from the browser onto the sheet. Each view keeps its own scale and title.',
  video: builderVideo(
    'drawings-sheet',
    'A plan, a section and a door schedule dragged onto sheet A-101'
  ),
}

/** Callouts on the exported sheet: `x` and `y` are percent of the page. */
export const SHEET_CALLOUTS = [
  {
    x: 4.1,
    y: 22,
    title: 'Plan at 1/8″ = 1′-0″',
    text: 'The view is live. Open it, edit the model, and the sheet has the change.',
  },
  {
    x: 46.8,
    y: 50.5,
    title: 'Section mark',
    text: 'It carries the drawing number and sheet, filled in once the section is placed.',
  },
  {
    x: 49.3,
    y: 11.5,
    title: 'Section A–A',
    text: 'Level heads, gridlines and names come from the model.',
  },
  {
    x: 49.5,
    y: 62.8,
    title: 'Schedules',
    text: 'Doors, windows and rooms, placed as tables beside the drawings.',
  },
  {
    x: 64.7,
    y: 91.5,
    title: 'Title block',
    text: 'A family you can edit. Change it once and every sheet that uses it follows.',
  },
]

export const EXPLODED_CLIP: Clip = {
  title: 'Take the building apart',
  description:
    'Lift a 3D view apart by level or by category, or move the pieces yourself. Dashed paths show where each part belongs. The model itself does not move.',
  video: builderVideo(
    'drawings-exploded',
    'A two-story building lifted apart by level, with dashed paths between the stories'
  ),
}

export const LOOKS = [
  {
    icon: 'view-templates',
    title: 'View templates',
    description:
      'Save a look and give it to many views. Edit the template and those views update. Start from the ones that come with Builder.',
  },
  {
    icon: 'visibility-graphics',
    title: 'Visibility and graphics',
    description:
      'Show, hide or restyle any category in one view: line weight, color, pattern and halftone.',
  },
  {
    icon: 'detail-level-medium',
    title: 'Detail level',
    description: 'Coarse, medium or fine, or let Builder choose from the scale of the view.',
  },
  {
    icon: 'styles',
    title: 'Display style',
    description: 'Hidden line for a permit set, shaded or realistic when you need to explain it.',
  },
]

export const SET_FEATURES = [
  {
    icon: 'split-at-match-lines',
    title: 'Dependent views',
    text: 'Split a long plan at its match lines. The parts share one look and one set of notes.',
  },
  {
    icon: 'revision-cloud',
    title: 'Revisions',
    text: 'Cloud the change and tag it. The title block lists the revisions on that sheet.',
  },
  {
    icon: 'takeoff-area',
    title: 'Area plans',
    text: 'Gross and rentable areas have their own plans, tags, color fills and schedules.',
  },
  {
    icon: 'sheet-view',
    title: 'Aligned sheets',
    text: 'Put Level 2 in the same spot as Level 1, so the grids line up when you flip pages.',
  },
]

export const DRAWING_TOOLS = [
  {
    title: 'Dimensions',
    items: [
      { icon: 'dimension', label: 'Linear' },
      { icon: 'angular-dimension', label: 'Angular' },
      { icon: 'radius-dimension', label: 'Radius' },
      { icon: 'diameter-dimension', label: 'Diameter' },
      { icon: 'arc-length-dimension', label: 'Arc length' },
      { icon: 'spot-elevation', label: 'Spot elevation' },
      { icon: 'spot-slope', label: 'Spot slope' },
    ],
  },
  {
    title: 'Notes and tags',
    items: [
      { icon: 'text', label: 'Text' },
      { icon: 'tag', label: 'Tag' },
      { icon: 'tag-all', label: 'Tag all' },
      { icon: 'keynote-element', label: 'Element keynote' },
      { icon: 'keynote-material', label: 'Material keynote' },
      { icon: 'keynote-user', label: 'User keynote' },
      { icon: 'symbol', label: 'Symbol' },
    ],
  },
  {
    title: 'Drafting',
    items: [
      { icon: 'detail-line', label: 'Detail line' },
      { icon: 'filled-region', label: 'Filled region' },
      { icon: 'mask-region', label: 'Masking region' },
      { icon: 'detail-component', label: 'Detail component' },
      { icon: 'legend-component', label: 'Legend component' },
      { icon: 'revision-cloud', label: 'Revision cloud' },
      { icon: 'match-line', label: 'Match line' },
    ],
  },
  {
    title: 'Sheets',
    items: [
      { icon: 'new-sheet', label: 'New sheet' },
      { icon: 'place-view', label: 'Place view' },
      { icon: 'view-title', label: 'View title' },
      { icon: 'schedule', label: 'Schedule' },
      { icon: 'revision-schedule', label: 'Revision schedule' },
      { icon: 'revisions', label: 'Revisions' },
      { icon: 'export-setups', label: 'Export setups' },
    ],
  },
]

export const EXPORT_CLIP: Clip = {
  title: 'Print the set, then send the CAD',
  description:
    'Pick the current sheet, every sheet, or a saved export set. PDF and DXF read the same list.',
  video: builderVideo(
    'drawings-export',
    'Three sheets exported to one PDF, then to a DXF file with a layout per sheet'
  ),
}

/** Layers from the DXF of the sheets on this page, with the export's standard setup. */
export const DXF_LAYERS = [
  { layer: 'A-WALL', holds: 'Walls, cut' },
  { layer: 'A-WALL-HIDN', holds: 'Walls, hidden lines' },
  { layer: 'A-DOOR', holds: 'Doors' },
  { layer: 'A-DOOR-SWNG', holds: 'Door swings' },
  { layer: 'A-GLAZ', holds: 'Windows' },
  { layer: 'S-GRID', holds: 'Gridlines' },
  { layer: 'A-ANNO-LEVL', holds: 'Level heads' },
  { layer: 'A-ANNO-TTLB', holds: 'Title block' },
]

export const FORMATS: FormatRow[] = [
  {
    name: 'PDF',
    code: '.pdf',
    icon: 'export-pdf',
    description:
      'Sheets and views, one or all, at paper sizes from Letter to Arch E and ANSI E. Line drawings stay sharp when you zoom. 3D views print as pictures.',
  },
  {
    name: 'DXF',
    code: '.dxf',
    icon: 'export-dxf',
    description:
      'Plans, sections, details and sheets, for AutoCAD 2000 and newer. Sheets become layouts. 3D views and placed pictures are left out.',
  },
  {
    name: 'PNG',
    code: '.png',
    icon: 'image',
    description: 'A picture of the open view, for an email or a report.',
  },
  {
    name: 'CSV',
    code: '.csv',
    icon: 'export-spreadsheet',
    description: 'Any schedule, ready for a spreadsheet.',
  },
]

export const DRAWINGS_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Can I export DWG?',
    answer:
      'Not directly. Builder writes DXF, which AutoCAD and most other CAD programs open. You can save it as DWG from there.',
  },
  {
    question: 'Can I use our own title block?',
    answer:
      'Yes. Title blocks are families you edit in Builder: lines, text, a logo and fields such as the project name, sheet number and revisions.',
  },
  {
    question: 'Can I use our office keynotes?',
    answer:
      'Yes. Import a tab-delimited keynote text file, the kind Revit uses, and export it again. Importing replaces the table that is in the design.',
  },
  {
    question: 'What does the DXF export leave out?',
    answer:
      'It leaves out 3D views, placed pictures and CAD underlays, and tells you so. Shaded plans and sections come out as line drawings.',
  },
  {
    question: 'Are these drawings ready for permit?',
    answer:
      'That is for your architect, engineer and building department to say. Builder draws what you model. It does not check code or approve a design.',
  },
  {
    question: 'What does it cost?',
    answer: 'Auxx Builder is free to use today, with no credit card and nothing to install.',
  },
]
