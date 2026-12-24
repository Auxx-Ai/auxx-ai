// apps/homepage/src/app/builder/pdf/compare/_data.ts

import type { Clip } from '../../_components/clip-card'
import type { FormatRow } from '../../_components/format-list'
import { builderVideo } from '../../_data/videos'

export const ISSUE_CLIP: Clip = {
  title: 'Name the issue and add the PDF',
  description:
    'Drop in the bulletin, as the changed sheets or the full set. Auxx PDF reads the sheet numbers, puts each page on its sheet, lines it up with the old one and compares them.',
  video: builderVideo(
    'pdf-compare-issue',
    'Bulletin 1 added to a project; its two sheets are matched, compared and clouded'
  ),
}

export const REVIEW: Clip[] = [
  {
    title: 'Step through the changes',
    description:
      'The Changes list groups the differences by sheet, as added, removed or changed. Click a row and the drawing goes there.',
    video: builderVideo(
      'pdf-compare-changes',
      'Rows of the Changes list clicked one by one; the plan zooms to each clouded change'
    ),
  },
  {
    title: 'Lay the old issue under the new one',
    description:
      'What was added turns green, what was removed turns red and the rest stays dark. Hold it steady, flicker between the two or swipe across.',
    video: builderVideo(
      'pdf-compare-overlay',
      'The permit set laid under Bulletin 1 in red and green, then swiped across the plan'
    ),
  },
]

export const ALIGN_CLIP = builderVideo(
  'pdf-compare-align',
  'Three matching points picked on two issues of a plan, then the pages compared'
)

export const LINK_CLIPS: Clip[] = [
  {
    title: 'Rest on a callout, see the detail',
    description:
      'Point at 3/A-501 and the detail shows in a small window. Go to it, then press Back to return to the same spot on the plan.',
    video: builderVideo(
      'pdf-compare-links',
      'A callout on the plan previews its detail, opens it and goes back to the plan'
    ),
  },
  {
    title: 'Label the pages, then link the set',
    description:
      'Draw one box around the sheet number and every page gets its label. Batch Link then finds the callouts and lists them for you to check.',
    video: builderVideo(
      'pdf-compare-labels',
      'Page labels read from the title block, then 23 links created by Batch Link'
    ),
  },
]

/** The five differences between the two issues. */
export const PLAN_CHANGES = [
  { title: 'Office wall', detail: 'Moved 4 ft west' },
  { title: 'Overhead door', detail: '12 ft to 16 ft' },
  { title: 'Compressor pad', detail: 'New, 8 ft by 7 ft' },
  { title: 'Office window', detail: '5 ft to 8 ft' },
  { title: 'Restroom door', detail: 'Hinge side swapped' },
]

/** What Batch Link found in the workshop set, by target sheet. */
export const LINK_TARGETS = [
  { sheet: 'A-501', title: 'Details', count: 19 },
  { sheet: 'A-301', title: 'Building section', count: 2 },
  { sheet: 'A-601', title: 'Door schedule', count: 1 },
  { sheet: 'S-101', title: 'Foundation and framing', count: 1 },
]

export const REGISTER_ROWS = [
  { sheet: 'A-101', title: 'First floor plan', revised: true },
  { sheet: 'A-102', title: 'Second floor plan', revised: false },
  { sheet: 'A-301', title: 'Building section', revised: false },
  { sheet: 'A-501', title: 'Details', revised: true },
  { sheet: 'A-601', title: 'Door schedule', revised: false },
  { sheet: 'S-101', title: 'Foundation and framing', revised: false },
]

export const OPTIONS: FormatRow[] = [
  {
    name: 'What to compare',
    icon: 'compare',
    code: 'pages or documents',
    description:
      'One page against another, or two whole PDFs with their pages paired by label, then by order.',
  },
  {
    name: 'Sensitivity',
    icon: 'show-changes',
    code: 'low, medium, high',
    description:
      'How faint a difference may be, and the smallest one worth a cloud. Raise the minimum to skip specks on a scan.',
  },
  {
    name: 'Cloud look',
    icon: 'cloud',
    code: 'color, line, scallop',
    description:
      'Your colors for added and removed. The clouds are markups on their own Compare layer, and one command takes them off. Mark the older sheet too if you want both.',
  },
  {
    name: 'Overlay colors',
    icon: 'original-colors',
    code: 'red / green, magenta / green, red / cyan',
    description:
      'Two of the pairs are easier to tell apart with color blindness. Or keep your sheet black and tint only the other one.',
  },
  {
    name: 'Overlay pages',
    icon: 'overlay-pages',
    code: 'new .pdf',
    description:
      'Stack up to eight pages, each in its own color and PDF layer, into a new file you can send to someone else.',
  },
]

export const SET_FEATURES = [
  {
    icon: 'level',
    title: 'Levels and grids',
    description:
      'Auxx PDF reads the level and gridlines of each plan. Go up a floor and you land on the same grid spot.',
  },
  {
    icon: 'match-line',
    title: 'Stitch at match lines',
    description:
      'Join the sheets of one level into one plan. Takeoff drawn across the seam stays one item.',
  },
  {
    icon: 'doc-board',
    title: 'Detail boards',
    description:
      'Lay out a plan with the sections and details it calls for. The clips stay live and tell you when a newer sheet is in.',
  },
  {
    icon: 'panel-drawing-index',
    title: 'Drawing index',
    description:
      'Sheets, levels, schedules and tags read from the drawings into tables. You confirm what it found.',
  },
  {
    icon: 'find',
    title: 'Search the whole set',
    description: 'Find a word across every sheet and spec section, on the current revisions.',
  },
  {
    icon: 'projects',
    title: 'One project',
    description:
      'Drawings, Builder models, boards and estimates open side by side from the same project.',
  },
]

export const COMPARE_FAQS: { question: string; answer: string }[] = [
  {
    question: 'What happens to my markups when a new sheet comes in?',
    answer:
      'They move to the new revision with your takeoff, placed by the alignment between the two sheets. If the sheets cannot be lined up, the markups stay on the old revision and are listed until you align the pages yourself.',
  },
  {
    question: 'Does it update my quantities for the new drawing?',
    answer:
      'No. A measurement keeps the shape you drew. If the drawing changed under it, the Changes list names the condition so you can go there and redraw it.',
  },
  {
    question: 'Can it compare scans?',
    answer:
      'Yes. Compare looks at the drawn page, so scans work. A skewed or stretched scan needs three matching points first, and a noisy one may need a larger minimum change.',
  },
  {
    question: 'Will it catch every change?',
    answer:
      'It marks differences in the drawn lines and text. It does not know what a change means, and a very faint or small one can fall below the sensitivity you set. Read the sheet as you normally would.',
  },
  {
    question: 'Do my links work in other PDF viewers?',
    answer:
      'Yes. Exported PDFs carry standard links to pages, files and web addresses. Links already in a PDF come in as links you can edit.',
  },
  {
    question: 'Can two people work on a sheet at the same time?',
    answer:
      'Not live yet. Auxx PDF works for one person at a time on a sheet, and you share the result as an exported PDF.',
  },
]
