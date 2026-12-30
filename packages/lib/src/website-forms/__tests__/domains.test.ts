// packages/lib/src/website-forms/__tests__/domains.test.ts

import { describe, expect, it } from 'vitest'
import { isWebsiteAllowed, normalizeWebsiteDomain } from '../domains'

describe('normalizeWebsiteDomain', () => {
  it.each([
    ['https://www.Example.com/contact?a=1', 'example.com'],
    ['shop.example.co.uk', 'shop.example.co.uk'],
    ['localhost:3000', 'localhost'],
    ['com', null],
    ['*', null],
    ['*.example.com', null],
    ['not a site', null],
    ['10.0.0.1', null],
    ['', null],
  ])('%s → %s', (input, expected) => {
    expect(normalizeWebsiteDomain(input)).toBe(expected)
  })
})

describe('isWebsiteAllowed', () => {
  it.each([
    ['https://example.com', true],
    ['https://www.example.com', true],
    ['https://evil-example.com', false],
    ['https://example.com.evil.com', false],
    ['null', false],
    [undefined, false],
  ])('%s → %s', (origin, expected) => {
    expect(isWebsiteAllowed(origin, ['example.com'])).toBe(expected)
  })

  it('allows no website when the list is empty', () => {
    expect(isWebsiteAllowed('https://example.com', [])).toBe(false)
  })
})
