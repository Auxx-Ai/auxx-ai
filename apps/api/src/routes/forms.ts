// apps/api/src/routes/forms.ts

import { readFile } from 'node:fs/promises'
import { database } from '@auxx/database'
import { UsageLimitError } from '@auxx/lib/errors'
import {
  getSpamCheckSiteKey,
  getWebsiteFormDomains,
  loadWebsiteForm,
  submitWebsiteForm,
  WebsiteFormError,
  type WebsiteFormFile,
} from '@auxx/lib/website-forms'
import { createScopedLogger } from '@auxx/logger'
import { serveStatic } from '@hono/node-server/serve-static'
import { type Context, Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { z } from 'zod'
import { errorResponse, successResponse } from '../lib/response'
import { ipKey, rateLimit } from '../middleware/rate-limit'

const logger = createScopedLogger('website-forms-route')

const MAX_BODY_BYTES = 25 * 1024 * 1024
const MAX_PAYLOAD_CHARS = 64 * 1024
const minute = 60_000

const payloadSchema = z.object({
  submissionId: z.string().min(8).max(100),
  values: z.record(z.string(), z.unknown()).default({}),
  spamToken: z.string().max(4096).optional(),
  pageUrl: z.string().max(2000).optional(),
})

const forms = new Hono()

// Any website may read the answer, including a refusal; each request checks the allowed list.
forms.use('*', cors({ origin: (origin) => origin, allowMethods: ['GET', 'POST'], maxAge: 600 }))

/** GET /api/v1/forms/assets/forms.js — the script customers' websites load. */
forms.get(
  '/assets/forms.js',
  serveStatic({
    path: './public/forms/forms.js',
    onFound: (_path, c) => {
      c.header('Cache-Control', 'public, max-age=3600')
      c.header('Cross-Origin-Resource-Policy', 'cross-origin')
    },
  })
)

const formKey = (c: Context) => c.req.param('shareToken') ?? null

forms.use(
  '/:shareToken',
  rateLimit([{ name: 'website-form:read:ip', maxRequests: 60, perInterval: minute, key: ipKey }])
)
forms.use(
  '/:shareToken/submissions',
  rateLimit([
    { name: 'website-form:submit:ip', maxRequests: 10, perInterval: minute, key: ipKey },
    { name: 'website-form:submit:form', maxRequests: 100, perInterval: minute, key: formKey },
  ])
)

forms.onError((error, c) => {
  if (error instanceof WebsiteFormError) return refuse(c, error)
  if (error instanceof UsageLimitError) {
    logger.warn('Submission refused by a plan limit', { metric: error.metric })
    return c.json(errorResponse('UNAVAILABLE', 'This form is temporarily unavailable'), 503)
  }
  logger.error('Website form request failed', { error: error.message })
  return c.json(errorResponse('INTERNAL_ERROR', 'Something went wrong. Please try again.'), 500)
})

function refuse(c: Context, error: WebsiteFormError) {
  const details = error.fields && { fields: error.fields }
  return c.json(errorResponse(error.formCode, error.message, details), error.statusCode as 400)
}

/** GET /api/v1/forms/:shareToken — the fields a website can send. */
forms.get('/:shareToken', async (c) => {
  const form = await loadWebsiteForm(database, {
    shareToken: c.req.param('shareToken'),
    origin: c.req.header('origin'),
  })
  if (form.isErr()) return refuse(c, form.error)

  const { fields, spamCheck } = form.value
  return c.json(
    successResponse({
      fields: fields.map(({ name, label, inputType, required, hint }) => ({
        name,
        label,
        type: inputType,
        required: required ?? false,
        hint,
      })),
      spamCheckSiteKey: spamCheck ? getSpamCheckSiteKey() : null,
    })
  )
})

/** GET /api/v1/forms/:shareToken/spam-check — the check, framed by allowed websites only. */
forms.get('/:shareToken/spam-check', async (c) => {
  const domains = await getWebsiteFormDomains(database, c.req.param('shareToken'))
  if (domains.isErr()) return refuse(c, domains.error)
  const siteKey = getSpamCheckSiteKey()
  if (!siteKey) return c.json(errorResponse('FORM_NOT_FOUND', 'No spam check configured'), 404)

  const ancestors = domains.value.flatMap((domain) =>
    domain === 'localhost' ? ['http://localhost:*'] : [`https://${domain}`, `https://*.${domain}`]
  )
  c.header('Content-Security-Policy', `frame-ancestors ${ancestors.join(' ') || "'none'"}`)
  const page = await readFile('./public/forms/spam-check.html', 'utf8')
  return c.html(page.replace('<html ', `<html data-sitekey="${encodeURIComponent(siteKey)}" `))
})

/**
 * POST /api/v1/forms/:shareToken/submissions (multipart/form-data)
 * `payload` is JSON; every other part is a file named after its field.
 */
forms.post(
  '/:shareToken/submissions',
  bodyLimit({
    maxSize: MAX_BODY_BYTES,
    onError: (c) => c.json(errorResponse('TOO_LARGE', 'The files are too large'), 413),
  }),
  async (c) => {
    const form = await loadWebsiteForm(database, {
      shareToken: c.req.param('shareToken'),
      origin: c.req.header('origin'),
    })
    if (form.isErr()) return refuse(c, form.error)

    const body = await c.req.formData().catch(() => null)
    const payload = parsePayload(body?.get('payload'))
    if (!body || !payload) {
      return c.json(errorResponse('BAD_REQUEST', 'Send form data with a JSON "payload"'), 400)
    }

    const result = await submitWebsiteForm(database, form.value, {
      ...payload,
      pageUrl: withoutQuery(payload.pageUrl),
      files: await readFiles(body),
      ip: ipKey(c),
      userAgent: c.req.header('user-agent'),
    })
    if (result.isErr()) return refuse(c, result.error)
    return c.json(successResponse({ received: true }), 202)
  }
)

function parsePayload(raw: unknown) {
  if (typeof raw !== 'string' || raw.length > MAX_PAYLOAD_CHARS) return null
  try {
    const parsed = payloadSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** Drop query and hash; they can carry personal data. */
function withoutQuery(pageUrl: string | undefined): string | undefined {
  return pageUrl?.split(/[?#]/)[0]
}

async function readFiles(body: FormData): Promise<Record<string, WebsiteFormFile[]>> {
  const files = new Map<string, WebsiteFormFile[]>()
  for (const [name, part] of body.entries()) {
    if (typeof part === 'string') continue
    const file = part as File
    const list = files.get(name) ?? []
    list.push({
      filename: file.name || 'file',
      mimeType: file.type,
      content: Buffer.from(await file.arrayBuffer()),
    })
    files.set(name, list)
  }
  return Object.fromEntries(files)
}

export default forms
