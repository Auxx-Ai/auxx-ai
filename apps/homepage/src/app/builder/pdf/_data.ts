// apps/homepage/src/app/builder/pdf/_data.ts

import type { Clip } from '../_components/clip-card'
import type { IconItem } from '../_components/icon-grid'
import { OPEN_SOURCE_FAQ } from '../_data/open-source'
import { builderVideo } from '../_data/videos'

/** The app's own tools on the hero's wall, 40 of them. */
export const WALL_ICONS: IconItem[] = [
  { icon: 'cloud', label: 'Cloud' },
  { icon: 'callout', label: 'Callout' },
  { icon: 'highlighter-pen', label: 'Highlighter' },
  { icon: 'stamp', label: 'Stamp' },
  { icon: 'takeoff-count', label: 'Count' },
  { icon: 'calibrate-scale', label: 'Calibrate' },
  { icon: 'dimension', label: 'Dimension' },
  { icon: 'find', label: 'Find' },
  { icon: 'text-box', label: 'Text box' },
  { icon: 'compare', label: 'Compare' },
  { icon: 'takeoff-linear', label: 'Linear' },
  { icon: 'signature', label: 'Signature' },
  { icon: 'edit-form', label: 'Edit form' },
  { icon: 'note', label: 'Note' },
  { icon: 'overlay-pages', label: 'Overlay' },
  { icon: 'fill-area', label: 'Fill area' },
  { icon: 'headers-footers', label: 'Headers' },
  { icon: 'snapshot', label: 'Snapshot' },
  { icon: 'hyperlink', label: 'Link' },
  { icon: 'pdf-layers', label: 'Layers' },
  { icon: 'detect-rooms-walls', label: 'Detect rooms' },
  { icon: 'page-labels', label: 'Page labels' },
  { icon: 'appearance-dark', label: 'Dark pages' },
  { icon: 'visual-search', label: 'Visual search' },
  { icon: 'pen', label: 'Pen' },
  { icon: 'panel-tool-chest', label: 'Tool Chest' },
  { icon: 'form-checkbox', label: 'Checkbox' },
  { icon: 'rulers', label: 'Rulers' },
  { icon: 'paint-bucket', label: 'Paint bucket' },
  { icon: 'bookmark', label: 'Bookmark' },
  { icon: 'panel-markups-list', label: 'Markups List' },
  { icon: 'insert-image-pages', label: 'Images' },
  { icon: 'arrow', label: 'Arrow' },
  { icon: 'zones', label: 'Zones' },
  { icon: 'crosshairs', label: 'Crosshairs' },
  { icon: 'text-highlight', label: 'Highlight' },
  { icon: 'navigator-page', label: 'Navigator' },
  { icon: 'drawing-register', label: 'Register' },
  { icon: 'takeoff-perimeter', label: 'Perimeter' },
  { icon: 'export-pdf', label: 'Export' },
]

export const PAGES_CLIP: Clip = {
  title: 'Drag two sheets into place',
  description:
    'Select as many pages as you like and drop them where they belong. Their markups move with them, and so do the labels.',
  video: builderVideo(
    'pdf-pages',
    'Two sheets selected in the Pages list and dragged up the drawing set'
  ),
}

export const FOOTER_CLIP: Clip = {
  title: 'Put a footer on every sheet',
  description:
    'Type your text and drop in fields for the date, page number, page label or a Bates number. Skip the cover, or use odd and even pages. Export writes it into the page.',
  video: builderVideo(
    'pdf-footer',
    'A footer with the project name, the date and sheet numbers added to a drawing set'
  ),
}

export const PAGE_TOOLS: { icon: string; title: string; description: string }[] = [
  { icon: 'rotate', title: 'Rotate', description: 'One page or every page you selected.' },
  {
    icon: 'insert-image-pages',
    title: 'Images as pages',
    description: 'Turn site photos and scans into pages.',
  },
  {
    icon: 'copy-clipboard',
    title: 'Copy between PDFs',
    description: 'Cut or copy pages with their markups and paste them into another PDF.',
  },
  {
    icon: 'page-labels',
    title: 'Labels from the title block',
    description: 'Draw a box around the sheet number and every page is named from it.',
  },
]

export const OCR_VIDEO = builderVideo(
  'pdf-ocr',
  'Text recognition run on a scanned framing plan, then a search that finds the word skylight'
)

export const READING: Clip[] = [
  {
    title: 'Clear a busy sheet',
    description:
      'Hide the dimensions, then the tags and text, until you see the walls. Works on drawings with real linework. A scan has none to hide.',
    video: builderVideo(
      'pdf-declutter',
      'Dimensions and then tags and text hidden on a floor plan'
    ),
  },
  {
    title: 'Ask the drawing how big it is',
    description:
      'Press IN and click a column. Inspect reads its drawn size off the linework at the page scale, ready to dimension or take off.',
    video: builderVideo('pdf-inspect', 'Inspect reading a 12 by 12 inch column on a framing plan'),
  },
]

export const DARK_VIDEO = builderVideo(
  'pdf-dark',
  'A floor plan switched from white paper to dark pages'
)

export const FORM_VIDEO = builderVideo(
  'pdf-form',
  'A flat site visit report turned into a fillable form, then filled in'
)

export const SIGN_VIDEO = builderVideo(
  'pdf-sign',
  'A signature drawn once and placed beside a title block'
)

export const FIELD_KINDS: IconItem[] = [
  { icon: 'form-text', label: 'Text' },
  { icon: 'form-checkbox', label: 'Checkbox' },
  { icon: 'form-radio', label: 'Radio button' },
  { icon: 'form-dropdown', label: 'Dropdown' },
  { icon: 'form-list-box', label: 'List box' },
  { icon: 'form-date', label: 'Date' },
  { icon: 'form-number', label: 'Number' },
  { icon: 'form-signature', label: 'Signature' },
  { icon: 'form-button', label: 'Button' },
]

/** What a file marked up in Bluebeam becomes here, and what goes back into the PDF. */
export const BLUEBEAM: { item: string; comesIn: string; goesOut: string; limited?: boolean }[] = [
  {
    item: 'Clouds, callouts, text, shapes, pen',
    comesIn: 'Markups you can edit',
    goesOut: 'Standard annotations. Ones you never touched go back as they were',
  },
  {
    item: 'Lengths, areas and angles',
    comesIn: 'Live measurements at the scale in the file',
    goesOut: 'Measurements with their scale',
  },
  {
    item: 'Page scales and viewports',
    comesIn: 'Page scales and scale regions',
    goesOut: 'The same scales',
  },
  {
    item: 'Statuses and replies',
    comesIn: 'Status and comments',
    goesOut: 'Status and replies',
  },
  { item: 'Groups', comesIn: 'Groups with their names', goesOut: 'Groups' },
  {
    item: 'Custom columns',
    comesIn: 'Text, number, choice and formula columns',
    goesOut: 'Columns and their values',
  },
  {
    item: 'Hatch fills',
    comesIn: 'Common hatches you can edit. Others keep their look until you edit the markup',
    goesOut: 'The hatch as drawn',
    limited: true,
  },
  {
    item: 'Counts',
    comesIn: 'Drawn as they look, not as a live count',
    goesOut: 'Unchanged',
    limited: true,
  },
  {
    item: 'Takeoff conditions, zones, categories',
    comesIn: 'From files saved by Auxx PDF',
    goesOut: 'Kept as Auxx data. Other apps show the markups only',
    limited: true,
  },
]

export const RIBBON: { title: string; items: IconItem[] }[] = [
  {
    title: 'Markup',
    items: [
      { icon: 'pen', label: 'Pen' },
      { icon: 'cloud', label: 'Cloud' },
      { icon: 'callout', label: 'Callout' },
      { icon: 'stamp', label: 'Stamp' },
      { icon: 'signature', label: 'Signature' },
      { icon: 'snapshot', label: 'Snapshot' },
      { icon: 'hyperlink', label: 'Link' },
    ],
  },
  {
    title: 'Measure and takeoff',
    items: [
      { icon: 'calibrate-scale', label: 'Calibrate' },
      { icon: 'scale-region', label: 'Scale region' },
      { icon: 'dimension', label: 'Dimension' },
      { icon: 'takeoff-area', label: 'Area' },
      { icon: 'takeoff-linear', label: 'Linear' },
      { icon: 'takeoff-count', label: 'Count' },
      { icon: 'draw-zone', label: 'Zone' },
    ],
  },
  {
    title: 'Document',
    items: [
      { icon: 'insert-image-pages', label: 'Images as pages' },
      { icon: 'headers-footers', label: 'Headers and footers' },
      { icon: 'page-labels', label: 'Page labels' },
      { icon: 'compare', label: 'Compare' },
      { icon: 'overlay-pages', label: 'Overlay' },
      { icon: 'edit-form', label: 'Edit form' },
      { icon: 'clip-to-board', label: 'Clip to board' },
    ],
  },
  {
    title: 'View',
    items: [
      { icon: 'panel-markups-list', label: 'Markups List' },
      { icon: 'panel-tool-chest', label: 'Tool Chest' },
      { icon: 'panel-sheet-bar', label: 'Sheet bar' },
      { icon: 'navigator-page', label: 'Navigator' },
      { icon: 'rulers', label: 'Rulers' },
      { icon: 'crosshairs', label: 'Crosshairs' },
      { icon: 'reveal-hidden', label: 'Reveal hidden' },
    ],
  },
]

export const TOGETHER: { icon: string; title: string; description: string }[] = [
  {
    icon: 'iso-view',
    title: 'Builder',
    description:
      'Put a plan under a design and trace over it. Sheets you export from Builder open here for markup.',
  },
  {
    icon: 'cost-book',
    title: 'Estimator',
    description:
      'Bind estimate lines to the takeoff. When a measurement changes, you review the change and its cost.',
  },
  {
    icon: 'new-window',
    title: 'Desktop app',
    description:
      'For Mac and Windows. Open PDFs from Finder or Explorer, save into the same file, or make it your default PDF app.',
  },
  {
    icon: 'visual-search',
    title: 'AI assistants',
    description:
      'Connect yours over MCP to read sheets, mark up and take off. It is off until you turn it on, and you can undo each edit.',
  },
]

export const PDF_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Will my markups open in Bluebeam and Acrobat?',
    answer:
      'Export writes standard PDF annotations, the kind both apps read. How much they let you edit is up to them, so try one of your own sheets first. You can also flatten the markups into the page, or export without them.',
  },
  {
    question: 'Is the signature a digital signature?',
    answer:
      'No. It is a picture of your signature placed on the page. It has no certificate and does not prove who signed or whether the file changed later. If a job needs a certified signature, use a signing service.',
  },
  {
    question: 'Does it change the PDF I opened?',
    answer:
      'In the browser you work on a copy, and Export gives you a new file. In the desktop app, Save writes your work into the PDF you opened. Use Save As to keep the original as it was.',
  },
  {
    question: 'Does it work with scanned drawings?',
    answer:
      'Yes. You can mark up, calibrate and measure a scan, and run text recognition to search it. Snapping, Hide similar and Inspect need linework, so they work on PDFs plotted from CAD. Check recognized text before you rely on it.',
  },
  {
    question: 'Can it open password-protected PDFs?',
    answer: 'No. Save a copy without the password first and open that.',
  },
  {
    question: 'What does it cost?',
    answer:
      'Auxx PDF is free to use today, with no credit card. It runs in your browser, and there is a desktop app for Mac and Windows.',
  },
  OPEN_SOURCE_FAQ,
]
