// apps/homepage/src/app/builder/_data/app-link.ts

import { BUILDER_APP_URL } from '../../_components/main/header-links'

/** The campaign tags the app counts visits by. */
const CAMPAIGN_TAGS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']

/** What the app opens on for someone new who came from a page (its `?from=` tags). */
const PAGE_FROM: [path: string, from: string][] = [
  ['/builder/pdf', 'pdf'],
  ['/builder/estimator', 'estimate'],
  ['/builder/revit', 'revit'],
  ['/builder/modeling', 'design'],
  ['/builder/structure', 'design'],
  ['/builder/rebar', 'design'],
  ['/builder/mep', 'design'],
  ['/builder/drawings', 'design'],
]

/** How a visitor came to the Builder pages: the first page they saw and its query. */
export interface BuilderArrival {
  pathname: string
  search: string
}

/**
 * The app's address for a button on `pathname`. The arriving link's campaign tags always go along.
 * Its `from` tag wins on the page it landed on and on pages without a subject of their own (the
 * hub, the videos); another page the visitor went on to opens the app on that page's subject.
 */
export function builderAppHref(pathname: string, arrival?: BuilderArrival | null): string {
  const url = new URL(BUILDER_APP_URL)
  const arrived = new URLSearchParams(arrival?.search)
  const own = PAGE_FROM.find(([path]) => pathname === path || pathname.startsWith(`${path}/`))?.[1]
  const tag = arrived.get('from')
  const promised = tag && /^[a-z0-9-]{1,32}$/.test(tag) ? tag : undefined
  const from = arrival?.pathname === pathname ? (promised ?? own) : (own ?? promised)
  if (from) url.searchParams.set('from', from)
  for (const name of CAMPAIGN_TAGS) {
    const value = arrived.get(name)
    if (value) url.searchParams.set(name, value)
  }
  return url.search ? url.href : BUILDER_APP_URL
}
