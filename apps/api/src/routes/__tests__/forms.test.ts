// apps/api/src/routes/__tests__/forms.test.ts

import { err, ok } from 'neverthrow'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ load: vi.fn(), submit: vi.fn() }))

vi.mock('@auxx/database', () => ({ database: {} }))
vi.mock('@auxx/logger', () => ({
  createScopedLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}))
vi.mock('../../middleware/rate-limit', () => ({
  ipKey: () => '1.2.3.4',
  rateLimit: () => (_c: unknown, next: () => Promise<void>) => next(),
}))
vi.mock('@auxx/lib/errors', () => ({ UsageLimitError: class extends Error {} }))
vi.mock('@auxx/lib/website-forms', () => ({
  WebsiteFormError: class extends Error {
    constructor(
      readonly formCode: string,
      message: string,
      readonly fields?: Record<string, string>
    ) {
      super(message)
    }
    statusCode = 403
  },
  getSpamCheckSiteKey: () => 'site_key',
  loadWebsiteForm: m.load,
  submitWebsiteForm: m.submit,
}))

const { WebsiteFormError } = await import('@auxx/lib/website-forms')
const { default: forms } = await import('../forms')

const headers = { origin: 'https://example.com' }
const post = (body: FormData) =>
  forms.request('/share-1/submissions', { method: 'POST', headers, body })
const payload = (value: unknown) => {
  const body = new FormData()
  body.set('payload', JSON.stringify(value))
  return body
}

beforeEach(() => {
  vi.clearAllMocks()
  m.load.mockResolvedValue(
    ok({
      spamCheck: true,
      fields: [{ nodeId: 'secret_node', name: 'zip', label: 'ZIP', inputType: 'string' }],
    })
  )
  m.submit.mockResolvedValue(ok(undefined))
})

describe('website forms API', () => {
  it('describes the fields without exposing node ids', async () => {
    const response = await forms.request('/share-1', { headers })
    const text = await response.text()

    expect(JSON.parse(text).data).toEqual({
      fields: [{ name: 'zip', label: 'ZIP', type: 'string', required: false }],
      spamCheckSiteKey: 'site_key',
    })
    expect(text).not.toContain('secret_node')
  })

  it('lets a refused website read why, and submits nothing', async () => {
    m.load.mockResolvedValue(err(new WebsiteFormError('WEBSITE_NOT_ALLOWED', 'Not allowed')))
    const response = await post(payload({ submissionId: 'sub_12345' }))

    expect(response.status).toBe(403)
    expect(response.headers.get('access-control-allow-origin')).toBe('https://example.com')
    expect(m.submit).not.toHaveBeenCalled()
  })

  it('passes files by field name and drops the page query', async () => {
    const body = payload({
      submissionId: 'sub_12345',
      values: { zip: '90210' },
      pageUrl: 'https://example.com/form?email=a@b.co#x',
    })
    body.append('photo', new File(['abc'], 'a.png', { type: 'image/png' }))

    expect((await post(body)).status).toBe(202)
    expect(m.submit.mock.calls[0]![2]).toMatchObject({
      values: { zip: '90210' },
      pageUrl: 'https://example.com/form',
      files: { photo: [{ filename: 'a.png', content: Buffer.from('abc') }] },
    })
  })

  it('refuses a request without a usable payload', async () => {
    expect((await post(new FormData())).status).toBe(400)
    expect((await post(payload({ values: {} }))).status).toBe(400)
    expect(m.submit).not.toHaveBeenCalled()
  })
})
