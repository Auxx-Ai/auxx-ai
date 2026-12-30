// apps/homepage/src/app/builder/_components/builder-app-link.tsx
'use client'

import { usePathname } from 'next/navigation'
import { type ComponentProps, useEffect, useState } from 'react'
import { type BuilderArrival, builderAppHref } from '../_data/app-link'

/** Kept in memory only, while the visitor goes from page to page: nothing is stored. */
let arrival: BuilderArrival | null = null

/**
 * A link to the Builder app that opens it on what the page, or the ad that led here, is about.
 * The page's own subject is in the static HTML; the arriving link's tags are added in the browser.
 */
export function BuilderAppLink(props: Omit<ComponentProps<'a'>, 'href'>) {
  const pathname = usePathname()
  const [arrived, setArrived] = useState<BuilderArrival | null>(null)
  useEffect(() => {
    arrival ??= { pathname: window.location.pathname, search: window.location.search }
    setArrived(arrival)
  }, [])
  return <a {...props} href={builderAppHref(pathname, arrived)} />
}
