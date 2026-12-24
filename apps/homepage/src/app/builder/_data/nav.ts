// apps/homepage/src/app/builder/_data/nav.ts

import type { TapeApp } from '~/components/tape-mark'

export interface BuilderPageLink {
  href: string
  name: string
  description: string
  /** Icon id for `AppIcon`. */
  icon: string
}

export interface BuilderNavGroup {
  app: TapeApp
  name: string
  href: string
  tagline: string
  links: BuilderPageLink[]
}

/** The Builder pages by app: the menu, the hub, the cross links and the sitemap read from here. */
export const BUILDER_NAV: BuilderNavGroup[] = [
  {
    app: 'builder',
    name: 'Builder',
    href: '/builder/modeling',
    tagline: 'Model the building',
    links: [
      {
        href: '/builder/modeling',
        name: 'Modeling',
        description: 'Walls, floors, roofs and stairs',
        icon: 'iso-view',
      },
      {
        href: '/builder/structure',
        name: 'Structure',
        description: 'Steel frames and connections',
        icon: 'structural-connection',
      },
      {
        href: '/builder/rebar',
        name: 'Rebar',
        description: 'Cages, couplers and bar marks',
        icon: 'rebar-auto-cage',
      },
      {
        href: '/builder/mep',
        name: 'MEP',
        description: 'Pipes, ducts and fixtures',
        icon: 'duct-fitting',
      },
      {
        href: '/builder/drawings',
        name: 'Drawings',
        description: 'Sections, sheets and schedules',
        icon: 'doc-sheets',
      },
      {
        href: '/builder/revit',
        name: 'Revit',
        description: 'Open, save older, export',
        icon: 'export-revit',
      },
    ],
  },
  {
    app: 'pdf',
    name: 'PDF',
    href: '/builder/pdf',
    tagline: 'Read and measure the drawings',
    links: [
      {
        href: '/builder/pdf',
        name: 'Auxx PDF',
        description: 'The whole drawing app',
        icon: 'doc-pdf',
      },
      {
        href: '/builder/pdf/markup',
        name: 'Markup',
        description: 'Clouds, callouts and stamps',
        icon: 'cloud',
      },
      {
        href: '/builder/pdf/takeoff',
        name: 'Takeoff',
        description: 'Measure, count and see it in 3D',
        icon: 'takeoff-area',
      },
      {
        href: '/builder/pdf/compare',
        name: 'Compare and sets',
        description: 'Revisions, links and drawing sets',
        icon: 'overlay-pages',
      },
    ],
  },
  {
    app: 'estimator',
    name: 'Estimator',
    href: '/builder/estimator',
    tagline: 'Price the job',
    links: [
      {
        href: '/builder/estimator',
        name: 'Auxx Estimator',
        description: 'Cost books, estimates, proposals',
        icon: 'cost-book',
      },
    ],
  },
]

export const BUILDER_VIDEOS_HREF = '/builder/videos'

export const BUILDER_PAGE_HREFS = [
  ...new Set(BUILDER_NAV.flatMap((group) => group.links.map((link) => link.href))),
  BUILDER_VIDEOS_HREF,
]
