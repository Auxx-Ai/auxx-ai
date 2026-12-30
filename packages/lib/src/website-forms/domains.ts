// packages/lib/src/website-forms/domains.ts

/** Reduce "https://www.Example.com/contact" to "example.com". Null when it isn't a hostname. */
export function normalizeWebsiteDomain(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    const host = url.hostname.replace(/^www\./, '')
    if (host === 'localhost') return host
    return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]*$/.test(host) ? host : null
  } catch {
    return null
  }
}

/** Whether a browser's Origin header is one of the allowed websites. An empty list allows none. */
export function isWebsiteAllowed(origin: string | undefined, allowedDomains: string[]): boolean {
  if (!origin) return false
  try {
    const host = new URL(origin).hostname
    return allowedDomains.some((domain) => host === domain || host.endsWith(`.${domain}`))
  } catch {
    return false
  }
}
