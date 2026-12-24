// apps/homepage/src/app/builder/revit/_data.ts

import type { Clip } from '../_components/clip-card'
import type { FormatRow } from '../_components/format-list'
import type { CanvasCards } from '../_components/hero-canvas'
import { builderVideo } from '../_data/videos'

export const HERO_CARDS: CanvasCards = [
  {
    name: 'Revit project',
    icon: 'doc-project',
    badge: '.rvt',
    rows: [
      { icon: 'iso-view', label: 'Building model' },
      { icon: 'doc-sheets', label: 'Views and sheets' },
      { icon: 'family-editor', label: 'Families' },
    ],
    more: 'Revit 2017 to 2026',
  },
  {
    name: 'AutoCAD drawing',
    icon: 'underlay',
    badge: '.dwg',
    rows: [
      { icon: 'pdf-layers', label: 'Layers to show or hide' },
      { icon: 'crosshairs', label: 'Lines to snap to' },
      { icon: 'detail-component', label: 'Blocks as 2D families' },
    ],
    more: 'Placed under your plan',
  },
  {
    name: 'Older Revit copy',
    icon: 'recent',
    badge: '.rvt',
    rows: [
      { icon: 'form-date', label: 'Any year back to 2017' },
      { icon: 'checklist', label: 'List of what changed' },
      { icon: 'lock', label: 'Original left as it was' },
    ],
  },
  {
    name: 'Your design',
    icon: 'export-revit',
    badge: '.rvt',
    rows: [
      { icon: 'wall', label: 'Walls with their layers' },
      { icon: 'rebar', label: 'Rebar sets' },
      { icon: 'plan-view', label: 'Plans, sections, sheets' },
    ],
    more: 'Export in beta',
  },
  {
    name: 'CAD and IFC',
    icon: 'export-ifc',
    badge: '.dxf .ifc',
    rows: [
      { icon: 'export-dxf', label: 'Drawings with layers' },
      { icon: 'export-ifc', label: 'Model for coordination' },
      { icon: 'steel-plate', label: 'NC1 files for steel' },
    ],
  },
]

export const DOWNGRADE_HERO = builderVideo(
  'revit-loop',
  'A Revit file opened as a design, saved for Revit 2021, and a design exported to Revit'
)

export const OPEN_CLIP: Clip = {
  title: 'Check the list, then import',
  description:
    'Open… or drop the file. Builder reads it and lists what it found and what it will leave out, before it adds anything.',
  video: builderVideo(
    'revit-open',
    'A Revit file opened from Home, its contents listed, then imported as a Builder design'
  ),
}

export const DOWNGRADE_CLIP = builderVideo(
  'revit-older',
  'A Revit 2024 file saved for Revit 2021, then its list of changes'
)

export const EXPORT_CLIP = builderVideo(
  'revit-export',
  'A three-story brick building exported to a Revit file, then the export report'
)

/** What the import reads, from `src/import/rvt/census.ts` and the import plans of the Builder repository. */
export const ARRIVES = [
  {
    title: 'Building',
    items: [
      { icon: 'wall', label: 'Walls and curtain walls' },
      { icon: 'floor', label: 'Floors' },
      { icon: 'roof', label: 'Roofs' },
      { icon: 'ceiling', label: 'Ceilings' },
      { icon: 'stair', label: 'Stairs and railings' },
      { icon: 'door', label: 'Doors and windows' },
      { icon: 'worksets', label: 'Phases, options, worksets' },
    ],
  },
  {
    title: 'Structure',
    items: [
      { icon: 'column', label: 'Columns' },
      { icon: 'beam', label: 'Beams and trusses' },
      { icon: 'footing', label: 'Foundations' },
      { icon: 'rebar', label: 'Rebar' },
      { icon: 'structural-connection', label: 'Steel connections' },
      { icon: 'analytical-member', label: 'Analytical members' },
      { icon: 'gridline', label: 'Levels and grids' },
    ],
  },
  {
    title: 'MEP and site',
    items: [
      { icon: 'pipe', label: 'Pipes' },
      { icon: 'duct', label: 'Ducts' },
      { icon: 'conduit', label: 'Conduit' },
      { icon: 'cable-tray', label: 'Cable trays' },
      { icon: 'fixture', label: 'Fixtures' },
      { icon: 'toposolid', label: 'Topography' },
      { icon: 'link-design', label: 'Linked models' },
    ],
  },
  {
    title: 'Drawings',
    items: [
      { icon: 'plan-view', label: 'Plans and sections' },
      { icon: 'sheet-view', label: 'Sheets and title blocks' },
      { icon: 'schedule', label: 'Schedules' },
      { icon: 'tag', label: 'Tags' },
      { icon: 'dimension', label: 'Dimensions' },
      { icon: 'legend-view', label: 'Legends' },
      { icon: 'view-templates', label: 'View templates' },
    ],
  },
]

export const NOT_READ = [
  'Electrical circuits and wires',
  'Panel schedules',
  'HVAC zones',
  'Flex pipe',
  'Pipe insulation',
  'Paths of travel',
  'Guide grids',
]

/** One year back, and what the older Revit cannot hold. From the conversions of Autodesk's sample files. */
export interface YearStep {
  from: number
  /** Not in the older copy. */
  out: string[]
  /** Kept in a simpler form. */
  simpler: string[]
}

export const YEAR_STEPS: YearStep[] = [
  {
    from: 2026,
    out: ['Electrical cable types and system zone types'],
    simpler: ['Wire sizing limits take Revit’s defaults'],
  },
  {
    from: 2025,
    out: ['Rebar splice types', 'Building operating year schedules'],
    simpler: ['Local axes of analytical members and panels'],
  },
  {
    from: 2024,
    out: ['Loads that sit on an analytical member or panel', 'Rebar bending detail types'],
    simpler: ['Parameters in a group 2023 does not know show under Other'],
  },
  {
    from: 2023,
    out: ['Toposolid types', 'Analytical members with no matching physical element'],
    simpler: ['Order of the sheets in a print set'],
  },
  {
    from: 2022,
    out: [
      'Path reinforcement',
      'Revisions numbered with letters or not at all',
      'PDF export settings',
    ],
    simpler: ['A tag on several elements keeps the first', 'Hidden interior bars show again'],
  },
  {
    from: 2021,
    out: ['Standalone analytical lines'],
    simpler: ['Striped schedule rows', 'Station values of spot elevations'],
  },
  {
    from: 2020,
    out: ['Paths of travel', 'Curved walls whose axis 2019 cannot take'],
    simpler: ['Page numbers and source names of placed PDFs'],
  },
  {
    from: 2019,
    out: ['View filters with OR rules', 'Mechanical equipment sets'],
    simpler: ['Background fill patterns'],
  },
  {
    from: 2018,
    out: ['Multistory stair groups (the stairs stay)'],
    simpler: ['Some text formatting in families', 'Outdoor air values of spaces'],
  },
]

export type Support = 'Yes' | 'Partial' | 'No'

export interface MatrixRow {
  icon: string
  name: string
  support: Support
  written: string
  limit?: string
}

/**
 * What Export Revit file writes. The source is `docs/plans/foundation/export-support/revit.md` in
 * the Builder repository (December 24, 2026); change both together.
 */
export const EXPORT_MATRIX: MatrixRow[] = [
  {
    icon: 'level',
    name: 'Levels and straight grids',
    support: 'Yes',
    written: 'Names, elevations, level types, grid ends',
    limit: 'A curved grid does not keep its curve.',
  },
  {
    icon: 'wall',
    name: 'Straight walls',
    support: 'Yes',
    written: 'Type with layers, location line, joins, levels and offsets',
    limit: 'A top attached to a roof loses its link to the roof.',
  },
  {
    icon: 'floor',
    name: 'Flat floors',
    support: 'Yes',
    written: 'Type with layers, outline with arcs and holes',
    limit: 'Sloped floors are written too, without drains.',
  },
  {
    icon: 'rebar',
    name: 'Rebar sets',
    support: 'Yes',
    written: 'Bars in walls, slabs, beams, columns and footings, with hook and cover types',
    limit: 'Couplers are left out. Area reinforcement arrives as ordinary bars.',
  },
  {
    icon: 'plan-view',
    name: 'Plans, sections and sheets',
    support: 'Yes',
    written: 'Scale, crop box, view range, sheet number and names',
    limit: 'A crop that is not rectangular becomes a rectangle.',
  },
  {
    icon: 'roof',
    name: 'Roofs',
    support: 'Partial',
    written: 'Outline, slope per edge, overhangs, holes',
    limit: 'A roof with a break becomes two roofs.',
  },
  {
    icon: 'window',
    name: 'Doors and windows',
    support: 'Partial',
    written: 'Hosted in the wall with size, sill and swing',
    limit: 'Left out of curved walls. Some become a standard type.',
  },
  {
    icon: 'stair',
    name: 'Stairs and railings',
    support: 'Partial',
    written: 'Runs with landings, risers, rails at their height',
    limit: 'Stairs without a landing between runs are left out.',
  },
  {
    icon: 'beam',
    name: 'Beams and braces',
    support: 'Partial',
    written: 'Structural framing in the real cut shape and length',
    limit: 'Each is a family of its own size, so you cannot switch the W shape.',
  },
  {
    icon: 'structural-connection',
    name: 'Steel connections',
    support: 'Partial',
    written: 'Plates, bolts and welds as families',
    limit: 'Fixed shapes, with no link to the members.',
  },
  {
    icon: 'pipe',
    name: 'Pipes and ducts',
    support: 'Partial',
    written: 'Straight runs with type, size and system',
    limit: 'A fitting with no match is left out and its ends stay open.',
  },
  {
    icon: 'schedule',
    name: 'Schedules',
    support: 'Partial',
    written: 'Fields, headings, sorting and grouping',
    limit: 'Most filters and the split over a sheet are lost.',
  },
  {
    icon: 'cable-tray',
    name: 'Cable trays',
    support: 'No',
    written: 'Only their types',
    limit: 'The report says they were left out.',
  },
  {
    icon: 'underlay',
    name: 'CAD and PDF underlays',
    support: 'No',
    written: 'Nothing',
    limit: 'Load the drawing again in Revit. Pictures placed in a view are written.',
  },
]

export const OTHER_FORMATS: FormatRow[] = [
  {
    name: 'IFC out',
    icon: 'export-ifc',
    code: '.ifc (IFC4)',
    description:
      'The building model with levels, types, materials and rebar. Views, sheets and dimensions stay behind, because IFC carries the model only.',
  },
  {
    name: 'DWG in',
    icon: 'underlay',
    code: '.dwg',
    description:
      'Lay an AutoCAD drawing under a plan, turn its layers on and off and snap to its lines. Blocks can come in as 2D families. Builder does not write DWG.',
  },
  {
    name: 'DXF out',
    icon: 'export-dxf',
    code: '.dxf',
    description:
      'Plans, sections, details and sheets with AIA style layers and real dimensions. 3D views and pictures are left out.',
  },
  {
    name: 'Revit families in',
    icon: 'family-editor',
    code: '.rfa',
    description:
      'Load a family with its types and parameters into a design, or edit it as a family of its own. There is no .rfa export.',
  },
  {
    name: 'Fill patterns',
    icon: 'filled-region',
    code: '.pat',
    description: 'Export hatch patterns in the file format Revit loads.',
  },
]

/** Shortcuts Builder shares with Revit, by what they do. */
export const SAME_KEYS: { title: string; keys: [string, string][] }[] = [
  {
    title: 'Edit',
    keys: [
      ['MV', 'Move'],
      ['CO', 'Copy'],
      ['RO', 'Rotate'],
      ['MM', 'Mirror'],
      ['AR', 'Array'],
      ['AL', 'Align'],
      ['TR', 'Trim/Extend'],
      ['OF', 'Offset'],
    ],
  },
  {
    title: 'Build',
    keys: [
      ['DR', 'Door'],
      ['CL', 'Column'],
      ['BM', 'Beam'],
      ['CM', 'Component'],
      ['RM', 'Room'],
      ['RP', 'Reference plane'],
    ],
  },
  {
    title: 'Document',
    keys: [
      ['DI', 'Dimension'],
      ['TG', 'Tag'],
      ['VV', 'Visibility'],
      ['HR', 'Reset hide'],
    ],
  },
]

/** Default keys that differ from Revit's. The Revit keymap in the preferences swaps them. */
export const OTHER_KEYS: { name: string; revit: string; builder: string }[] = [
  { name: 'Wall', revit: 'WA', builder: 'WL' },
  { name: 'Grid', revit: 'GR', builder: 'GL' },
]

/** What has been tested and with what, for the status table. */
export const CHECKS: { name: string; years: string; done: string; open: string }[] = [
  {
    name: 'Opening a .rvt',
    years: '2017 to 2026',
    done: 'Read against sample files from every one of these years.',
    open: 'Kinds that Builder cannot read are listed before you import.',
  },
  {
    name: 'Saving for an older Revit',
    years: '2018 to 2026, back to 2017',
    done: 'Copies of sample projects opened in Autodesk Viewer with their 3D views and sheets.',
    open: 'We tried some pairs of years, not all. None were opened in desktop Revit.',
  },
  {
    name: 'Exporting a design',
    years: '2017 to 2024',
    done: 'Test designs opened in Autodesk Viewer. The export is marked beta in the app.',
    open: 'No export was opened in desktop Revit yet.',
  },
]

export const REVIT_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Do I need Revit installed?',
    answer:
      'No. Builder reads and writes the files itself, with no Revit and no add-in. You do want Revit, or someone who has it, to check a file before it goes to a client or a consultant.',
  },
  {
    question: 'Will the copy open in Revit?',
    answer:
      'We have opened converted and exported files in Autodesk Viewer, but not in desktop Revit. Open the copy in the Revit year it is meant for and look through the sheets before you share it. The app gives you the same reminder with every file.',
  },
  {
    question: 'Is anything lost when I save for an older year?',
    answer:
      'Yes, whatever the older Revit has no place for. The dialog counts what was left out and lists what you may notice, and you can save the full report. Your original file is not changed.',
  },
  {
    question: 'Which Revit versions can I export to?',
    answer:
      'Revit 2017 to 2024. Revit upgrades a 2024 file when a newer version opens it. The export is one-time: later edits in Revit do not come back into the same design.',
  },
  {
    question: 'How large a file can I convert?',
    answer:
      'It depends on your computer’s memory. The app warns you before it converts a file that will likely need more than 8 GB, which starts at about 270 MB. The desktop app is the better choice for large models.',
  },
  {
    question: 'Are you part of Autodesk?',
    answer:
      'No. Auxx is not affiliated with, endorsed by or certified by Autodesk. Revit and AutoCAD are trademarks of Autodesk, Inc., and we name them only to say which files Builder works with.',
  },
]
