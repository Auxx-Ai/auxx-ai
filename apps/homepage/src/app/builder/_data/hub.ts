// apps/homepage/src/app/builder/_data/hub.ts

import type { TapeApp } from '~/components/tape-mark'
import type { FormatRow } from '../_components/format-list'
import type { IconItem } from '../_components/icon-grid'

/** The hero wall, read left to right and around the three feature cards: 36 tools. */
export const WALL_ICONS: IconItem[] = [
  { icon: 'wall', label: 'Wall' },
  { icon: 'door', label: 'Door' },
  { icon: 'floor', label: 'Floor' },
  { icon: 'roof', label: 'Roof' },
  { icon: 'column', label: 'Column' },
  { icon: 'beam', label: 'Beam' },
  { icon: 'stair', label: 'Stair' },
  { icon: 'cloud', label: 'Cloud' },
  { icon: 'footing', label: 'Footing' },
  { icon: 'structural-connection', label: 'Connection' },
  { icon: 'section', label: 'Section' },
  { icon: 'callout', label: 'Callout' },
  { icon: 'window', label: 'Window' },
  { icon: 'rebar-auto-cage', label: 'Rebar cage' },
  { icon: 'schedule', label: 'Schedule' },
  { icon: 'stamp', label: 'Stamp' },
  { icon: 'toposolid', label: 'Toposolid' },
  { icon: 'gridline', label: 'Gridline' },
  { icon: 'steel-plate', label: 'Plate' },
  { icon: 'takeoff-area', label: 'Area' },
  { icon: 'takeoff-count', label: 'Count' },
  { icon: 'calibrate-scale', label: 'Calibrate' },
  { icon: 'pipe', label: 'Pipe' },
  { icon: 'duct', label: 'Duct' },
  { icon: 'fixture', label: 'Fixture' },
  { icon: 'takeoff-linear', label: 'Length' },
  { icon: 'compare', label: 'Compare' },
  { icon: 'overlay-pages', label: 'Overlay' },
  { icon: 'export-revit', label: 'Revit' },
  { icon: 'export-ifc', label: 'IFC' },
  { icon: 'export-dxf', label: 'DXF' },
  { icon: 'doc-sheets', label: 'Sheets' },
  { icon: 'new-assembly', label: 'Assembly' },
  { icon: 'crews', label: 'Crew' },
  { icon: 'rate-tables', label: 'Rates' },
  { icon: 'proposal', label: 'Proposal' },
]

export interface Route {
  trade: string
  job: string
  app: TapeApp
  stops: { icon: string; title: string; href: string; page: string }[]
}

/** Each trade's way through the apps, drawn as a tape line with four stops. */
export const ROUTES: Route[] = [
  {
    trade: 'Contractors',
    job: 'From the bid set to the building',
    app: 'pdf',
    stops: [
      { icon: 'doc-pdf', title: 'Open the drawings', href: '/builder/pdf', page: 'PDF' },
      { icon: 'compare', title: 'See what changed', href: '/builder/pdf/compare', page: 'Compare' },
      { icon: 'iso-view', title: 'Model the job', href: '/builder/modeling', page: 'Modeling' },
      { icon: 'cost-book', title: 'Price it', href: '/builder/estimator', page: 'Estimator' },
    ],
  },
  {
    trade: 'Detailers',
    job: 'From their model to your sheets',
    app: 'builder',
    stops: [
      { icon: 'export-revit', title: 'Open the model', href: '/builder/revit', page: 'Revit' },
      {
        icon: 'structural-connection',
        title: 'Connect the steel',
        href: '/builder/structure',
        page: 'Structure',
      },
      { icon: 'rebar-auto-cage', title: 'Place the bars', href: '/builder/rebar', page: 'Rebar' },
      {
        icon: 'doc-sheets',
        title: 'Issue the sheets',
        href: '/builder/drawings',
        page: 'Drawings',
      },
    ],
  },
  {
    trade: 'Estimators',
    job: 'From a PDF to a proposal',
    app: 'estimator',
    stops: [
      { icon: 'calibrate-scale', title: 'Read the set', href: '/builder/pdf', page: 'PDF' },
      { icon: 'takeoff-area', title: 'Take it off', href: '/builder/pdf/takeoff', page: 'Takeoff' },
      {
        icon: 'cost-book',
        title: 'Price the lines',
        href: '/builder/estimator',
        page: 'Estimator',
      },
      {
        icon: 'overlay-pages',
        title: 'Check the next issue',
        href: '/builder/pdf/compare',
        page: 'Compare',
      },
    ],
  },
]

export const HUB_FORMATS: FormatRow[] = [
  {
    name: 'PDF',
    code: '.pdf',
    icon: 'doc-pdf',
    description:
      'Open any drawing, bring in Bluebeam markups, and export standard annotations anyone can read.',
  },
  {
    name: 'Revit',
    code: '.rvt',
    icon: 'export-revit',
    description:
      'Open a Revit model in the browser and export your own. The Revit page lists what each element keeps.',
  },
  {
    name: 'IFC',
    code: '.ifc',
    icon: 'export-ifc',
    description: 'Hand the model to other building software.',
  },
  {
    name: 'DXF',
    code: '.dxf',
    icon: 'export-dxf',
    description: 'Plans and views as linework on layers, for AutoCAD and the shop.',
  },
  {
    name: 'Spreadsheets',
    code: '.xlsx  .csv',
    icon: 'export-spreadsheet',
    description: 'Bring cost data in. Take quantities and estimates out.',
  },
]

export const HUB_FEATURES: { icon: string; title: string; description: string }[] = [
  {
    icon: 'plan-view',
    title: 'In the browser',
    description: 'Nothing to install. There is a desktop app for Mac and Windows too.',
  },
  {
    icon: 'doc-sheets',
    title: 'Sets',
    description: 'A project’s designs, drawings and estimates open together.',
  },
  {
    icon: 'underlay',
    title: 'Trace a scan',
    description: 'Put a scanned plan or a PDF under the design and draw over it.',
  },
  {
    icon: 'schedule',
    title: 'Schedules',
    description: 'Tables that count and measure what is in the model.',
  },
  {
    icon: 'change-order-report',
    title: 'Change orders',
    description: 'Save revisions, compare them and print the change order.',
  },
  {
    icon: 'import-data',
    title: 'Your cost data',
    description: 'Import cost books from Excel, CSV and WinEst.',
  },
  {
    icon: 'panel-comments',
    title: 'Works with your AI',
    description: 'Connect an AI assistant over MCP to read and edit your work.',
  },
  {
    icon: 'lift',
    title: 'Auxx-Lift built in',
    description: 'Place a storage lift and check its travel, clearances and the cars below.',
  },
]
