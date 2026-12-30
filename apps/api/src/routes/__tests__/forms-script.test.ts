// apps/api/src/routes/__tests__/forms-script.test.ts

import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const source = readFileSync(new URL('../../../public/forms/forms.js', import.meta.url), 'utf8')
const fetchMock = vi.fn()

function loadScript() {
  const context: Record<string, unknown> = {
    document: {
      currentScript: { src: 'https://api.test/api/v1/forms/assets/forms.js' },
      readyState: 'complete',
      querySelectorAll: () => [],
    },
    location: { origin: 'https://example.com', pathname: '/contact' },
    fetch: fetchMock,
    crypto,
    URL,
    FormData,
    File,
    AbortSignal,
    addEventListener: () => {},
  }
  context.window = context
  runInNewContext(source, context)
  return (context.AuxxForms as { create: (id: string) => any }).create('share-1')
}

const answer = (status: number, body: unknown) => Response.json(body, { status })
const description = () => answer(200, { data: { fields: [], spamCheckSiteKey: null } })
const accepted = () => answer(202, { data: { received: true } })
const sentPayload = (call: number) =>
  JSON.parse(fetchMock.mock.calls[call]![1].body.get('payload') as string)

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementationOnce(async () => description())
})

describe('forms.js', () => {
  it('talks to the API it was loaded from and sends the page without its query', async () => {
    fetchMock.mockResolvedValueOnce(accepted())

    expect(await loadScript().submit({ values: { zip: '1' } })).toEqual({ ok: true })
    expect(fetchMock.mock.calls[1]![0]).toBe('https://api.test/api/v1/forms/share-1/submissions')
    expect(sentPayload(1)).toMatchObject({
      values: { zip: '1' },
      pageUrl: 'https://example.com/contact',
    })
  })

  it('reuses the submission id after a lost connection, unless the answers changed', async () => {
    const form = loadScript()
    fetchMock.mockRejectedValueOnce(new TypeError('offline'))
    expect(await form.submit({ values: { zip: '1' } })).toMatchObject({ code: 'NETWORK_ERROR' })
    fetchMock.mockRejectedValueOnce(new TypeError('offline'))
    await form.submit({ values: { zip: '1' } })
    fetchMock.mockResolvedValueOnce(accepted())
    await form.submit({ values: { zip: '2' } })

    expect(sentPayload(2).submissionId).toBe(sentPayload(1).submissionId)
    expect(sentPayload(3).submissionId).not.toBe(sentPayload(1).submissionId)
  })

  it('sends once when submit is called twice', async () => {
    const form = loadScript()
    fetchMock.mockResolvedValueOnce(accepted())
    await Promise.all([form.submit({}), form.submit({})])

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('hands back field errors', async () => {
    fetchMock.mockResolvedValueOnce(
      answer(400, {
        error: { code: 'VALIDATION_ERROR', message: 'Check', details: { fields: { zip: 'Bad' } } },
      })
    )
    expect(await loadScript().submit({})).toEqual({
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Check',
      fields: { zip: 'Bad' },
    })
  })
})
