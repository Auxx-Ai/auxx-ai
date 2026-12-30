// packages/lib/src/website-forms/__tests__/submit.test.ts

import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  createWorkflowRun: vi.fn(),
  add: vi.fn(),
  passesSpamCheck: vi.fn(),
  uploadContent: vi.fn(),
  claims: new Set<string>(),
  updates: [] as Record<string, unknown>[],
}))

vi.mock('@auxx/logger', () => {
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }
  return { createScopedLogger: () => logger }
})
vi.mock('@auxx/redis', () => ({
  getRedisClient: async () => ({
    set: async (key: string) => {
      if (m.claims.has(key)) return null
      m.claims.add(key)
      return 'OK'
    },
    del: async (key: string) => m.claims.delete(key),
  }),
}))
vi.mock('@auxx/services/workflow-share', () => ({
  getOrCreateEndUser: async () => ({ isOk: () => true, value: { id: 'visitor_1' } }),
}))
vi.mock('../../jobs/queues', () => ({
  getQueue: () => ({ add: m.add }),
  Queues: { workflowDelayQueue: 'workflowDelay' },
}))
vi.mock('../../workflow-engine/rate-limit', () => ({
  checkWorkflowRateLimit: async () => ({ isOk: () => true, value: { isLimited: false } }),
}))
vi.mock('../../workflows/workflow-execution-service', () => ({
  createWorkflowRun: m.createWorkflowRun,
}))
vi.mock('../../files/lifecycle/quota-cleanup', () => ({ assertStorageQuota: vi.fn() }))
vi.mock('../../files/server', () => ({
  createStorageManager: () => ({ uploadContent: m.uploadContent }),
  createAssetWithVersion: async () => ({
    isErr: () => false,
    value: { asset: { id: 'asset_1' }, version: { id: 'version_1' } },
  }),
  createS3StoragePort: () => ({}),
  getAssetDownloadRef: async () => ({
    isOk: () => true,
    value: { type: 'url', url: 'https://s3.test/photo' },
  }),
}))
vi.mock('../spam-check', () => ({ passesSpamCheck: m.passesSpamCheck }))

const { submitWebsiteForm } = await import('../submit')

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
)
const node = (id: string, data: Record<string, unknown>) => ({
  id,
  data: { type: 'form-input', ...data },
})
const graph = {
  nodes: [
    node('n_email', { label: 'Email', inputType: 'email', required: true }),
    node('n_photo', {
      label: 'Photo',
      inputType: 'file',
      typeOptions: { file: { allowedFileTypes: ['image'] } },
    }),
  ],
}
const form = (spamCheck = true) =>
  ({
    app: { id: 'app_1', organizationId: 'org_1', rateLimit: null },
    workflow: { id: 'wf_1', graph },
    spamCheck,
    fields: [
      { name: 'email', nodeId: 'n_email', label: 'Email', inputType: 'email', required: true },
      {
        name: 'photo',
        nodeId: 'n_photo',
        label: 'Photo',
        inputType: 'file',
        typeOptions: { file: { allowedFileTypes: ['image'] } },
      },
    ],
  }) as never

const db = {
  transaction: async (fn: (tx: unknown) => unknown) => fn({}),
  update: () => ({
    set: (values: Record<string, unknown>) => ({
      where: async () => void m.updates.push(values),
    }),
  }),
} as never

const submission = (overrides: Record<string, unknown> = {}) =>
  ({ submissionId: 'sub_12345', values: { email: 'a@b.co' }, files: {}, ...overrides }) as never
const file = (filename: string, content = PNG) => ({ filename, mimeType: 'image/png', content })

beforeEach(() => {
  vi.clearAllMocks()
  m.claims.clear()
  m.updates.length = 0
  m.passesSpamCheck.mockResolvedValue(true)
  m.uploadContent.mockResolvedValue({ id: 'loc_1' })
  m.createWorkflowRun.mockResolvedValue({ id: 'run_1', status: 'RUNNING' })
})

describe('submitWebsiteForm', () => {
  it('saves the run by node id with a stored photo, then queues it', async () => {
    const result = await submitWebsiteForm(
      db,
      form(),
      submission({ files: { photo: [file('ceiling.png')] } })
    )

    expect(result.isOk()).toBe(true)
    const { inputs, saveWhenOverLimit } = m.createWorkflowRun.mock.calls[0]![1]
    expect(inputs).toMatchObject({
      n_email: 'a@b.co',
      n_photo: {
        assetId: 'asset_1',
        versionId: 'version_1',
        mimeType: 'image/png',
        url: 'https://s3.test/photo',
      },
    })
    expect(saveWhenOverLimit).toBe(true)
    expect(m.add).toHaveBeenCalledWith(
      'executeWorkflowRunJob',
      { workflowRunId: 'run_1' },
      expect.objectContaining({ attempts: 1 })
    )
  })

  it('starts one run when the same submission arrives twice', async () => {
    await submitWebsiteForm(db, form(), submission())
    const second = await submitWebsiteForm(db, form(), submission())

    expect(second.isOk()).toBe(true)
    expect(m.createWorkflowRun).toHaveBeenCalledTimes(1)
  })

  it('accepts but does not queue a run saved over the plan limit', async () => {
    m.createWorkflowRun.mockResolvedValue({ id: 'run_1', status: 'FAILED' })

    expect((await submitWebsiteForm(db, form(), submission())).isOk()).toBe(true)
    expect(m.add).not.toHaveBeenCalled()
  })

  it('refuses a failed spam check and lets the visitor retry', async () => {
    m.passesSpamCheck.mockResolvedValueOnce(false)
    const first = await submitWebsiteForm(db, form(), submission())
    expect(first._unsafeUnwrapErr().formCode).toBe('SPAM_CHECK_FAILED')
    expect(m.uploadContent).not.toHaveBeenCalled()

    expect((await submitWebsiteForm(db, form(), submission())).isOk()).toBe(true)
    expect(m.createWorkflowRun).toHaveBeenCalledTimes(1)
  })

  it('fails the run and frees the submission when it cannot be queued', async () => {
    m.add.mockRejectedValueOnce(new Error('redis down'))
    await expect(submitWebsiteForm(db, form(), submission())).rejects.toThrow('redis down')

    expect(m.updates.at(-1)).toMatchObject({ status: 'FAILED' })
    expect(m.claims.size).toBe(0)
  })

  it.each([
    ['a missing required field', { values: {} }, { email: 'Email is required' }],
    ['an unknown field', { values: { email: 'a@b.co', zip: '1' } }, { zip: 'Unknown field' }],
    [
      'a file reference sent as a value',
      { values: { email: 'a@b.co', photo: { assetId: 'someone_elses' } } },
      { photo: 'Send files as file parts' },
    ],
    [
      'an SVG, although it counts as an image',
      { files: { photo: [file('x.svg')] } },
      { photo: 'File type .svg not allowed' },
    ],
    [
      'a page renamed to .png',
      { files: { photo: [file('x.png', Buffer.from('<h1>hi</h1>'))] } },
      { photo: 'This file is not a valid image' },
    ],
    [
      'a file over 10 MB',
      { files: { photo: [file('x.png', Buffer.alloc(11 * 1024 * 1024))] } },
      { photo: 'Files can be up to 10 MB' },
    ],
    [
      'two files where one is allowed',
      { files: { photo: [file('a.png'), file('b.png')] } },
      { photo: 'Only one file is allowed' },
    ],
  ])('refuses %s', async (_name, overrides, fields) => {
    const result = await submitWebsiteForm(db, form(), submission(overrides))

    expect(result._unsafeUnwrapErr().fields).toEqual(fields)
    expect(m.createWorkflowRun).not.toHaveBeenCalled()
    expect(m.claims.size).toBe(0)
  })
})
