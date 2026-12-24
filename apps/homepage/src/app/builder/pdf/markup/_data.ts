// apps/homepage/src/app/builder/pdf/markup/_data.ts

import type { Clip } from '../../_components/clip-card'
import type { CanvasCards } from '../../_components/hero-canvas'
import type { IconItem } from '../../_components/icon-grid'
import { type BuilderFilm, builderVideo } from '../../_data/videos'

const RED = '#dc2626'
const GREEN = '#16a34a'
const BLUE = '#2563eb'

export const HERO_CARDS: CanvasCards = [
  {
    name: 'Cloud',
    icon: 'cloud',
    badge: 'C',
    rows: [
      { icon: 'styles', label: 'Line, fill and hatch' },
      { icon: 'markup-layer', label: 'Layer and status' },
      { icon: 'panel-comments', label: 'Comments and replies' },
    ],
  },
  {
    name: 'Callout',
    icon: 'callout',
    badge: 'Q',
    rows: [
      { icon: 'text', label: 'Rich text' },
      { icon: 'callout', label: 'One leader or several' },
      { icon: 'arrow', label: 'Seven line ends' },
    ],
  },
  {
    name: 'Stamp',
    icon: 'stamp',
    badge: 'MS',
    rows: [
      { icon: 'stamp', label: 'Six standard stamps' },
      { icon: 'stamp-file', label: 'Your own from a file' },
      { icon: 'signature', label: 'Signature and initials' },
    ],
  },
  {
    name: 'Markups List',
    icon: 'panel-markups-list',
    badge: 'MK',
    rows: [
      { icon: 'check-found', label: 'Status per markup' },
      { icon: 'parameters', label: 'Your own columns' },
      { icon: 'export-spreadsheet', label: 'Export to CSV' },
    ],
  },
  {
    name: 'Tool Chest',
    icon: 'panel-tool-chest',
    badge: 'TT',
    rows: [
      { icon: 'tool-set', label: 'Named tool sets' },
      { icon: 'stamp', label: 'Place it whole' },
      { icon: 'pen', label: 'Or draw in its style' },
    ],
  },
]

export const HERO_LOOP = builderVideo(
  'pdf-markup-loop',
  'A workshop floor plan being reviewed: a cloud, a callout and safety tags go onto the sheet'
)

export const MARKUP_FILM: BuilderFilm = {
  id: 'pdf-markup',
  title: 'Mark up a sheet',
  description: 'Two sheets reviewed, from the first cloud to the last comment.',
  href: '/builder/pdf/markup',
  film: builderVideo(
    'pdf-markup-film',
    'Two sheets of a small workshop marked up, listed, answered and closed out in Auxx PDF',
    'pdf-markup-review'
  ),
  loop: builderVideo(
    'pdf-markup-review',
    'Statuses set in the Markups List, the list grouped by trade and a row opening its cloud'
  ),
  length: 68.5,
  sides: [
    {
      side: 'A',
      title: 'Mark it up',
      tracks: [
        { title: 'Cloud the problem', at: 0 },
        { title: 'Write the callout', at: 4.7 },
        { title: 'Add a second leader', at: 11.9 },
        { title: 'Place tags from the Tool Chest', at: 16.0 },
        { title: 'Cloud an RFI on the framing', at: 24.1 },
        { title: 'Stamp the sheet', at: 36.1 },
      ],
    },
    {
      side: 'B',
      title: 'Close it out',
      tracks: [
        { title: 'Set statuses in the list', at: 44.6 },
        { title: 'Group by trade', at: 50.3 },
        { title: 'Jump to a markup', at: 53.7 },
        { title: 'Answer the question', at: 55.7 },
        { title: 'Check it off', at: 63.9 },
      ],
    },
  ],
}

/** What a markup list row and its drawing share. Boxes and points are in feet on the sample plan. */
export interface SampleMarkup {
  id: string
  subject: string
  author: string
  trade: string
  status: Status
  color: string
  shape:
    | { kind: 'cloud'; box: [number, number, number, number] }
    | { kind: 'tag'; x: number; y: number; text: string }
    | {
        kind: 'callout'
        /** Left, top, width and height. */
        box: [number, number, number, number]
        from: [number, number]
        tips: [number, number][]
        lines: string[]
      }
}

/** The statuses a new PDF starts with. The app shows them as text; the colors are this page's. */
export const STATUSES = [
  { name: 'None', color: null, note: 'Every new markup. Its comments count as open.' },
  { name: 'Accepted', color: GREEN, note: 'Agreed. Go ahead.' },
  { name: 'Rejected', color: RED, note: 'Looked at and turned down.' },
  { name: 'Canceled', color: '#78716c', note: 'No longer needed.' },
  { name: 'Completed', color: BLUE, note: 'Done. Comments set it when you check them off.' },
] as const
export type Status = (typeof STATUSES)[number]['name']

export const SAMPLE_MARKUPS: SampleMarkup[] = [
  {
    id: 'weld-cloud',
    subject: 'Cloud',
    author: 'GC',
    trade: 'Finishes',
    status: 'Accepted',
    color: RED,
    shape: { kind: 'cloud', box: [15.4, 0.9, 23.4, 6.5] },
  },
  {
    id: 'weld-callout',
    subject: 'Callout',
    author: 'GC',
    trade: 'Finishes',
    status: 'Accepted',
    color: RED,
    shape: {
      kind: 'callout',
      box: [1.6, 7.8, 10.6, 3.6],
      from: [12.2, 6],
      tips: [
        [17.2, 4.4],
        [18.2, 2.4],
      ],
      lines: ['TABLE BLOCKS THE', 'DOOR. MOVE EAST.'],
    },
  },
  {
    id: 'booth-cloud',
    subject: 'RFI cloud',
    author: 'Structural',
    trade: 'Steel',
    status: 'None',
    color: BLUE,
    shape: { kind: 'cloud', box: [15.4, 18.8, 24.6, 27.8] },
  },
  {
    id: 'fe-1',
    subject: 'Fire extinguisher',
    author: 'Safety',
    trade: 'Life safety',
    status: 'None',
    color: RED,
    shape: { kind: 'tag', x: 2.3, y: 20.6, text: 'FE' },
  },
  {
    id: 'fe-2',
    subject: 'Fire extinguisher',
    author: 'Safety',
    trade: 'Life safety',
    status: 'Completed',
    color: RED,
    shape: { kind: 'tag', x: 24.4, y: 9.6, text: 'FE' },
  },
  {
    id: 'exit-1',
    subject: 'Exit sign',
    author: 'Safety',
    trade: 'Life safety',
    status: 'None',
    color: GREEN,
    shape: { kind: 'tag', x: 36.6, y: 16.5, text: 'EXIT' },
  },
  {
    id: 'exit-2',
    subject: 'Exit sign',
    author: 'Safety',
    trade: 'Life safety',
    status: 'None',
    color: GREEN,
    shape: { kind: 'tag', x: 17.6, y: -0.9, text: 'EXIT' },
  },
]

export const TOOL_CHEST_VIDEO = builderVideo(
  'pdf-markup-tool-chest',
  'A fire extinguisher tag from the Tool Chest placed four times, then two exit signs'
)

export const TOOL_SETS: { name: string; tools: { name: string; use: 'Place' | 'Draw' }[] }[] = [
  {
    name: 'Life safety',
    tools: [
      { name: 'Fire extinguisher', use: 'Place' },
      { name: 'Exit sign', use: 'Place' },
      { name: 'Emergency light', use: 'Place' },
      { name: 'Smoke detector', use: 'Place' },
    ],
  },
  {
    name: 'Review',
    tools: [
      { name: 'Review cloud', use: 'Draw' },
      { name: 'RFI cloud', use: 'Draw' },
      { name: 'Verify in field', use: 'Place' },
    ],
  },
]

export const KINDS: { title: string; items: IconItem[] }[] = [
  {
    title: 'Draw',
    items: [
      { icon: 'cloud', label: 'Cloud' },
      { icon: 'rectangle', label: 'Rectangle' },
      { icon: 'ellipse', label: 'Ellipse' },
      { icon: 'polygon', label: 'Polygon' },
      { icon: 'polyline', label: 'Polyline' },
      { icon: 'line', label: 'Line' },
      { icon: 'arrow', label: 'Arrow' },
      { icon: 'pen', label: 'Pen' },
      { icon: 'highlighter-pen', label: 'Highlighter' },
      { icon: 'paint-bucket', label: 'Paint bucket' },
    ],
  },
  {
    title: 'Write',
    items: [
      { icon: 'callout', label: 'Callout' },
      { icon: 'text-box', label: 'Text box' },
      { icon: 'note', label: 'Note' },
      { icon: 'text-highlight', label: 'Text highlight' },
      { icon: 'underline', label: 'Underline' },
      { icon: 'strikeout', label: 'Strikethrough' },
    ],
  },
  {
    title: 'Place',
    items: [
      { icon: 'stamp', label: 'Stamp' },
      { icon: 'stamp-file', label: 'Stamp from file' },
      { icon: 'signature', label: 'Signature' },
      { icon: 'image', label: 'Image' },
      { icon: 'image-camera', label: 'From camera' },
      { icon: 'snapshot', label: 'Snapshot' },
      { icon: 'hyperlink', label: 'Hyperlink' },
    ],
  },
]

export const CALLOUT_CLIP: Clip = {
  title: 'Cloud it, then say why',
  description:
    'Bold the part that matters, add a list or change the size inside the same box. One callout can point at two things: add a leader and click the second spot.',
  video: builderVideo(
    'pdf-markup-callout',
    'A cloud around a welding table, then a callout with bold text and a second leader'
  ),
}

export const MATCH_CLIP: Clip = {
  title: 'Get one right, then copy the look',
  description:
    'Match properties paints color, line, fill and hatch from one markup onto any other. Convert turns a rectangle into a cloud, a polygon or a measured area in place.',
  video: builderVideo(
    'pdf-markup-match',
    'A room hatched, its look copied to two more rooms and a rectangle converted to a cloud'
  ),
}

export const COMMENTS_CLIP: Clip = {
  title: 'Answer it and check it off',
  description:
    'The Comments panel lists open threads by page. Click one to go to its markup, reply, and check it off: the status turns to Completed in the list as well.',
  video: builderVideo(
    'pdf-markup-comments',
    'A question on a cloud answered in the Comments panel and marked done'
  ),
}

export const STAMPS = [
  { text: 'APPROVED', color: '#008000' },
  { text: 'REVIEWED', color: '#0000ff' },
  { text: 'REJECTED', color: '#ff0000' },
  { text: 'DRAFT', color: '#ff0000' },
  { text: 'FOR CONSTRUCTION', color: '#008000' },
  { text: 'NOT FOR CONSTRUCTION', color: '#ff0000' },
]

export const STAMP_CLIPS: Clip[] = [
  {
    title: 'Stamp the sheet',
    description:
      'Pick the word, then click or drag it to size. Space turns it a quarter. Company stamps come in from a PDF, PNG or JPEG.',
    video: builderVideo('pdf-markup-stamp', 'A Reviewed stamp picked and dragged onto a sheet'),
  },
  {
    title: 'Sign it once, place it often',
    description:
      'Draw your signature, type it or use a picture, with initials if you want them. It is a picture on the page. It does not certify the document.',
    video: builderVideo(
      'pdf-markup-sign',
      'A made-up signature drawn in the Signatures dialog and placed on a sheet'
    ),
  },
]

/** What an opened file brings and what an export writes. `limit` marks a row with a catch. */
export const ROUND_TRIP: { icon: string; name: string; into: string; out: string; limit?: true }[] =
  [
    {
      icon: 'cloud',
      name: 'Shapes, text and notes',
      into: 'Open as the same kinds, ready to edit. They keep their original look until you change them.',
      out: 'Standard PDF annotations. Ones you did not touch are written back unchanged.',
    },
    {
      icon: 'panel-comments',
      name: 'Comments and statuses',
      into: 'Replies become comments. Review states become statuses.',
      out: 'Replies and review states on the annotation.',
    },
    {
      icon: 'dimension',
      name: 'Measurements and scales',
      into: 'Lengths, areas and angles stay live. Page scales and viewports are read from the file.',
      out: 'Measurement annotations with their scale.',
    },
    {
      icon: 'group',
      name: 'Groups and custom columns',
      into: 'Named and nested groups stay groups. Text, number, choice and formula columns show in the list.',
      out: 'Written back the way Bluebeam stores them.',
    },
    {
      icon: 'pdf-layers',
      name: 'Layers',
      into: 'A PDF layer that holds only markups becomes a markup layer.',
      out: 'PDF layers.',
    },
    {
      icon: 'stamp',
      name: 'Stamps, images, snapshots',
      into: 'Become stamps and images you can move and resize.',
      out: 'Stamp and image annotations with their pictures.',
    },
    {
      icon: 'filled-region',
      name: 'Hatches',
      into: 'Common line, concrete and earth hatches become ours. Others keep their look.',
      out: 'Drawn as you see them. Another app cannot change the pattern of one you edited here.',
      limit: true,
    },
    {
      icon: 'takeoff-count',
      name: 'Counts',
      into: 'Counts made in another app are not rebuilt as counts.',
      out: 'One annotation per count point.',
      limit: true,
    },
  ]

export const PASTE_CLIP: Clip = {
  title: 'Same marks, every floor',
  description:
    'Paste in place puts a copy at the same spot on the next sheet. Paste Special does it across a range of pages in one step, and each copy stays its own markup.',
  video: builderVideo(
    'pdf-markup-paste',
    'Three markups copied from one floor plan and pasted in place on the next'
  ),
}

export const MORE_TOOLS = [
  {
    icon: 'image',
    title: 'Pictures on the sheet',
    description: 'Drop in a photo, paste a screenshot or use the camera. Crop, flip and resize it.',
  },
  {
    icon: 'snapshot',
    title: 'Snapshots',
    description:
      'Cut a rectangle or polygon out of a page, linework and all, and paste it anywhere.',
  },
  {
    icon: 'hyperlink',
    title: 'Hyperlinks',
    description: 'Link to a page, a view of a page, another document or a web address.',
  },
  {
    icon: 'markup-layer',
    title: 'Markup layers',
    description: 'Keep trades or reviewers apart. Hide, lock or export one layer at a time.',
  },
  {
    icon: 'group',
    title: 'Groups',
    description: 'Group a symbol, nest it, open it to edit one part. Groups move as one.',
  },
  {
    icon: 'markup-types',
    title: 'Markup types',
    description:
      'Name a look and reuse it. Change the type and everything that follows it changes.',
  },
]

export const MARKUP_FAQS = [
  {
    question: 'Can I open PDFs that were marked up in Bluebeam?',
    answer:
      'Yes. Their markups open as editable markups, with groups, comments, statuses, custom columns and scales. We built this against real Bluebeam files, but not every version of Revu writes the same things, so check one of your own sheets before you move a live job. Auxx PDF is not affiliated with Bluebeam.',
  },
  {
    question: 'Can someone without Auxx PDF read my markups?',
    answer:
      'Yes. Export writes standard PDF annotations, the kind Acrobat, Bluebeam and most PDF viewers read. How much they can edit is up to that app. You can also flatten the markups into the pages, or leave out certain statuses and layers.',
  },
  {
    question: 'What else travels in the exported file?',
    answer:
      'With annotations, the PDF also carries the Auxx data: takeoff, zones, columns and settings, so it reopens in Auxx PDF as you left it. Turn off "Include Auxx data" when you want to send a clean copy.',
  },
  {
    question: 'Is the signature a digital signature?',
    answer:
      'No. It is a picture of your signature placed as a stamp. There is no certificate and nothing proves who placed it.',
  },
  {
    question: 'Can I get the Markups List out as a report?',
    answer:
      'As a CSV file, with the columns, groups and subtotals you have on screen. There is no formatted PDF report of the markups yet.',
  },
  {
    question: 'Where are my tool sets kept?',
    answer:
      'In your browser. Export a tool set as a file to move it to another computer or share it with your crew.',
  },
]
