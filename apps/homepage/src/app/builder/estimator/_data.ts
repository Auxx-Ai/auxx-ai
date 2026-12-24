// apps/homepage/src/app/builder/estimator/_data.ts

import type { Clip } from '../_components/clip-card'
import type { FormatRow } from '../_components/format-list'
import { type BuilderFilm, builderVideo } from '../_data/videos'

export const ESTIMATE_FILM: BuilderFilm = {
  id: 'concrete-estimate',
  title: 'Concrete estimate',
  description: 'A slab and its footings, from cost book to change order.',
  href: '/builder/estimator',
  film: builderVideo(
    'estimator-film',
    'A small concrete job priced in Auxx Estimator, from the cost book to a compared revision',
    'estimator-loop'
  ),
  loop: builderVideo(
    'estimator-loop',
    'A slab drawn on a PDF fills in the estimate, then gets thicker and its cost is reviewed'
  ),
  length: 83,
  sides: [
    {
      side: 'A',
      title: 'The estimate',
      tracks: [
        { title: 'An assembly and its formulas', at: 0 },
        { title: 'Draw the slab', at: 9.75 },
        { title: 'Take off an assembly', at: 20.4 },
        { title: 'Overhead and fee', at: 32.65 },
      ],
    },
    {
      side: 'B',
      title: 'The bid',
      tracks: [
        { title: 'An option', at: 45.6 },
        { title: 'The proposal', at: 54.6 },
        { title: 'The slab gets thicker', at: 64.1 },
        { title: 'Compare the revisions', at: 76.4 },
      ],
    },
  ],
}

export const BOOK_CLIP: Clip = {
  title: 'An assembly you can read',
  description:
    'Each member is an item with a formula for its quantity. Type an area into Try it and see every quantity and cost before you save.',
  video: builderVideo(
    'estimator-book',
    'The slab on grade assembly tried with 2,400 square feet, with a quantity and cost per member'
  ),
}

/** What a cost book holds, in the order its tabs and dialogs do. */
export const BOOK_PARTS = [
  {
    icon: 'new-item',
    title: 'Items',
    description: 'Material, labor, equipment, subcontract and other cost, with units and waste.',
  },
  {
    icon: 'new-assembly',
    title: 'Assemblies',
    description: 'Items grouped with formulas, so one area gives you a slab and everything in it.',
  },
  {
    icon: 'item-by-choice',
    title: 'Items by choice',
    description: 'Pick the mix or the pump and the assembly picks the right item.',
  },
  {
    icon: 'crews',
    title: 'Crews and rates',
    description: 'Labor from a crew, a production rate or a rate list.',
  },
  {
    icon: 'rate-tables',
    title: 'Rate tables',
    description:
      'Unit costs or productivity by row. Paste them from Excel or build them from past jobs.',
  },
  {
    icon: 'global-variables',
    title: 'Variables',
    description: 'Set a number once for the whole job and use it in any formula.',
  },
]

export const TAKEOFF_CLIPS: Clip[] = [
  {
    title: 'Draw it and the lines fill in',
    description:
      'A condition in Auxx PDF knows which items it needs. Draw the slab and nine work items arrive on the estimate with quantities, hours and cost.',
    video: builderVideo(
      'estimator-takeoff',
      'A slab drawn on a PDF beside the estimate, and the total going from $8,802.59 to $29,414.30'
    ),
  },
  {
    title: 'Or type the quantities',
    description:
      'Take off an assembly by hand when there is nothing to draw. Its new rows show on the sheet before you accept them.',
    video: builderVideo(
      'estimator-assembly',
      'A housekeeping pad assembly taken off by typing its area and perimeter'
    ),
  },
]

export const STARTER_VIEWS = [
  { name: 'By phase code', use: 'forms to earthwork' },
  { name: 'Cost breakdown', use: 'material, labor, sub' },
  { name: 'By location', use: 'areas and buildings' },
  { name: 'By CSI division', use: 'for the general contractor' },
  { name: 'Unpriced', use: 'lines still at zero' },
  { name: 'Changed sources', use: 'takeoff that moved' },
]

export const MARKUP_CLIPS: Clip[] = [
  {
    title: 'Markups in the order you add them',
    description:
      'Overhead on direct cost, fee on the net total, then bond and tax. Each step shows its base, its amount and the running total.',
    video: builderVideo(
      'estimator-markups',
      'Ten percent overhead and eight percent fee added on the Totals tab'
    ),
  },
  {
    title: 'Options beside the base bid',
    description:
      'Move lines into an option, an alternate or a deduct. Each one is priced through every markup and totaled beside the base.',
    video: builderVideo(
      'estimator-option',
      'Four lines moved into an equipment pads option worth $515.88'
    ),
  },
]

export const CHANGE_CLIPS: Clip[] = [
  {
    title: 'See the cost before you accept it',
    description:
      'The slab goes from 5 to 6 inches after the bid is saved. Three lines change, and nothing moves until you say so.',
    video: builderVideo(
      'estimator-change',
      'A slab made thicker on the drawing, reviewed with its cost and accepted into the estimate'
    ),
  },
  {
    title: 'Compare any two versions',
    description:
      'Revisions, scenarios or whole estimates, line by line, with quantity and price changes apart. Export the result as a change order report.',
    video: builderVideo(
      'estimator-compare',
      'Revision 1 compared with the current estimate, up $2,305.60 across three lines'
    ),
  },
]

export const PROPOSAL_VIDEO = builderVideo(
  'estimator-proposal',
  'A lump-sum proposal previewed with its base bid, option, inclusions and exclusions'
)

export const BID_DAY = [
  {
    icon: 'packages',
    title: 'Level sub bids',
    description:
      'Put bidders side by side with a scope checklist. Mark what each one includes, plug the gaps and pick the bid to use.',
  },
  {
    icon: 'bid-items',
    title: 'Bid items',
    description:
      'Build a schedule of values from your lines, with a unit price each. Lines in no bid item are listed too.',
  },
  {
    icon: 'new-scenario',
    title: 'Scenarios',
    description:
      'Price the same scope with other rates, variables or markups and read the totals in one table.',
  },
  {
    icon: 'job-cost-actuals',
    title: 'Budget against actuals',
    description:
      'Won it? Import job cost from Excel or CSV, compare it with the estimate and build next year’s rate tables from it.',
  },
  {
    icon: 'quote-from-design',
    title: 'Lift quotes for dealers',
    description:
      'Auxx-Lift dealers can quote from a Builder design. Lifts, kits and mounting become lines, at the prices in your book.',
  },
  {
    icon: 'doc-estimate',
    title: 'Agents over MCP',
    description:
      'Connect an AI agent to an open estimate. It uses typed tools, and each edit is one step you can undo. Off by default.',
  },
]

export const ESTIMATE_TOOLS = [
  {
    title: 'Lines',
    items: [
      { icon: 'new-line', label: 'New line' },
      { icon: 'new-heading', label: 'New heading' },
      { icon: 'takeoff-assembly', label: 'Take off assembly' },
      { icon: 'quantity-calculator', label: 'Quantity calculator' },
      { icon: 'substitute', label: 'Substitute' },
      { icon: 'find-replace', label: 'Find and replace' },
      { icon: 'merge-estimate', label: 'Merge estimate' },
    ],
  },
  {
    title: 'Pricing',
    items: [
      { icon: 'markups', label: 'Markups' },
      { icon: 'markup-templates', label: 'Markup templates' },
      { icon: 'bond-tables', label: 'Bond tables' },
      { icon: 'reprice', label: 'Reprice' },
      { icon: 'reprice-indexes', label: 'Reprice indexes' },
      { icon: 'update-to-book', label: 'Update to book' },
      { icon: 'new-benchmark', label: 'Benchmarks' },
    ],
  },
  {
    title: 'Bidding',
    items: [
      { icon: 'new-option', label: 'New option' },
      { icon: 'new-alternate', label: 'New alternate' },
      { icon: 'new-deduct', label: 'New deduct' },
      { icon: 'enter-bid', label: 'Enter bid' },
      { icon: 'vendors', label: 'Vendors' },
      { icon: 'bid-outcome', label: 'Bid outcome' },
      { icon: 'convert-detailed', label: 'Convert to detailed' },
    ],
  },
  {
    title: 'Output',
    items: [
      { icon: 'proposal', label: 'Proposal' },
      { icon: 'full-report', label: 'Full estimate report' },
      { icon: 'change-order-report', label: 'Change order report' },
      { icon: 'export-spreadsheet', label: 'Export' },
      { icon: 'save-revision', label: 'Save as revision' },
      { icon: 'revisions', label: 'Revisions' },
      { icon: 'compare', label: 'Compare' },
    ],
  },
]

export const FILES: FormatRow[] = [
  {
    name: 'Excel and CSV',
    icon: 'import-data',
    code: 'in · .xlsx .csv',
    description:
      'Start a cost book or an estimate from a sheet and say which column is which. Bring a newer sheet into an open book and choose the changes.',
  },
  {
    name: 'WinEst',
    icon: 'cost-book',
    code: 'in · .est',
    description:
      'Items, prices and productivity from your estimate files. Drop in several and the newest price wins. The shared WinEst database is not read.',
  },
  {
    name: 'On-Screen Takeoff',
    icon: 'takeoff',
    code: 'in · .mdb',
    description:
      'Opens in Auxx PDF as takeoff you can edit, ready to price here. OST and OSP files are not read yet.',
  },
  {
    name: 'Spreadsheets',
    icon: 'export-spreadsheet',
    code: 'out · .xlsx .csv',
    description: 'The estimate, or a comparison of two versions.',
  },
  {
    name: 'Job cost budget',
    icon: 'est-budget',
    code: 'out · .csv',
    description:
      'A generic file, or column layouts for Sage 300 CRE, Sage Intacct, Vista and QuickBooks. Check the layout against your own import setup.',
  },
  {
    name: 'PDF',
    icon: 'proposal',
    code: 'out · .pdf',
    description: 'Proposals, the full estimate report and change order reports.',
  },
]

export const ESTIMATOR_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Does it come with real prices?',
    answer:
      'No. The Concrete, Sitework and Auxx-Lift starter books come with items, assemblies and formulas, but their prices are placeholders. Put in your own, or import them.',
  },
  {
    question: 'Do I have to do the takeoff in Auxx PDF?',
    answer:
      'No. You can type quantities, take off assemblies by hand or bind lines to a Builder model. Drawn takeoff in Auxx PDF is one way in.',
  },
  {
    question: 'Will a drawing change move my bid after I send it?',
    answer:
      'No. While you are working, quantities follow the takeoff. Once you save a revision the estimate is frozen, and later changes wait for your review with their cost.',
  },
  {
    question: 'Which trades does it fit?',
    answer:
      'The starter books cover concrete and sitework. For any other trade, begin with an empty book or import your own data, then set up your own codes and assemblies.',
  },
  {
    question: 'Can I price a job before there are drawings?',
    answer:
      'Yes. A conceptual estimate prices a few numbers, such as floors and area per floor, from your rate tables. Later you can convert it to a detailed estimate and compare the two.',
  },
  {
    question: 'What does it cost?',
    answer: 'Auxx Estimator is free to use today, with no credit card and nothing to install.',
  },
]
