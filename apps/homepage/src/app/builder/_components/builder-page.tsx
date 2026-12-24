// apps/homepage/src/app/builder/_components/builder-page.tsx

import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { cn } from '~/lib/utils'
import FooterSection from '../../_components/main/footer-section'
import Header from '../../_components/main/header'
import { BreadcrumbJsonLd } from '../../_components/seo/breadcrumb-json-ld'
import { yellowtail } from '../_data/script-font'

/** Metadata for a Builder page. */
export function builderMetadata(path: string, title: string, description: string): Metadata {
  return {
    alternates: { canonical: path },
    title,
    description,
    openGraph: { title, description, url: path },
  }
}

/** The frame of every Builder page: header, breadcrumb data, main and footer. The hub has no `name`. */
export function BuilderPage({ name, children }: { name?: string; children: ReactNode }) {
  return (
    <div
      id='root'
      className={cn('relative h-screen overflow-y-auto bg-background', yellowtail.variable)}>
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', href: 'https://auxx.ai' },
          { name: 'Auxx Builder', href: 'https://auxx.ai/builder' },
          ...(name ? [{ name }] : []),
        ]}
      />
      <Header product='builder' />
      <main>{children}</main>
      <FooterSection />
    </div>
  )
}
