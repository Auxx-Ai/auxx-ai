// apps/homepage/src/app/builder/_data/content.ts

import type { TapeApp } from '~/components/tape-mark'

/** Where every call to action on the page goes (shared with the header). */
export { BUILDER_APP_URL } from '../../_components/main/header-links'

/** How the three apps hand work to each other. */
export const WORKFLOW: { app: TapeApp; title: string; description: string }[] = [
  {
    app: 'builder',
    title: 'Design',
    description: 'Draw the building in Builder, or start from drawings you already have.',
  },
  {
    app: 'pdf',
    title: 'Measure',
    description: 'Open the drawings in PDF, measure to scale and take off by condition.',
  },
  {
    app: 'estimator',
    title: 'Estimate',
    description: 'Quantities flow into the Estimator from the takeoff or straight from the model.',
  },
  {
    app: 'estimator',
    title: 'Quote and share',
    description: 'Send the proposal, the sheets and the marked-up drawings.',
  },
]

export const FAQS: { question: string; answer: string }[] = [
  {
    question: 'Is Auxx Builder really free?',
    answer:
      'Yes. Builder, PDF and Estimator are free to use today, with no credit card. Open builder.auxx.ai and start.',
  },
  {
    question: 'Do I need to install anything?',
    answer:
      'No. All three apps run in your browser. There is also a desktop app for Mac and Windows if you prefer working with files on your computer.',
  },
  {
    question: 'Do I have to use all three apps?',
    answer:
      'No. Use only the one you need: design a garage in Builder, measure drawings in PDF or price a job in the Estimator. They connect when you use them together.',
  },
  {
    question: 'Do I need to know CAD or Revit?',
    answer:
      'No. Drawing walls is click and click. If you do know Revit or AutoCAD, the shortcuts and the way views, levels and sheets work will feel familiar.',
  },
  {
    question: 'Can I open PDFs I got from an architect?',
    answer:
      'Yes. Open any PDF drawing, calibrate its scale and measure it. Markups made in Bluebeam come in as markups you can edit.',
  },
  {
    question: 'Can I bring my own cost data?',
    answer:
      'Yes. Import cost books from Excel or CSV files and from WinEst, and update them from new files later.',
  },
  {
    question: 'Do I have to use Auxx-Lift products?',
    answer:
      'No. Auxx Builder is a general building and estimating tool. Auxx-Lift storage lifts are built in for dealers and homeowners who want them, with height and clearance checks.',
  },
]
