// apps/web/src/app/api/workflows/shared/[shareToken]/files/sessions/upload-file-type.test.ts

import { beforeEach, describe, expect, it, vi } from 'vitest'

const { generatePresignedUploadUrl, getSharedWorkflowByToken } = vi.hoisted(() => ({
  generatePresignedUploadUrl: vi.fn(async () => ({ url: 'https://s3.test/upload' })),
  getSharedWorkflowByToken: vi.fn(),
}))

vi.mock('@auxx/credentials', () => ({ configService: { get: () => 'bucket' } }))
vi.mock('@auxx/logger', async () => (await import('~/test/logger-mock')).mockAuxxLogger())
vi.mock('@auxx/redis', () => ({ setRedisData: vi.fn() }))
vi.mock('@auxx/lib/files/server', () => ({
  createStorageManager: () => ({ generatePresignedUploadUrl }),
}))
vi.mock('@auxx/lib/workflow-engine', async () => ({
  getFileTypeError: (
    await import(
      '../../../../../../../../../../packages/lib/src/workflow-engine/validation/form-input-validator'
    )
  ).getFileTypeError,
}))
vi.mock('@auxx/services/workflow-share', () => ({
  getSharedWorkflowByToken,
  verifyWorkflowPassport: async () => ({
    isErr: () => false,
    value: { shareToken: 'shr_1', endUserId: 'eus_1' },
  }),
}))

const { POST } = await import('./route')

const upload = (file: Record<string, unknown>, filename: string) => {
  getSharedWorkflowByToken.mockResolvedValue({
    isErr: () => false,
    value: {
      organizationId: 'org_1',
      graph: {
        nodes: [
          { id: 'n1', data: { type: 'form-input', inputType: 'file', typeOptions: { file } } },
        ],
      },
    },
  })
  const request = new Request('http://localhost/x', {
    method: 'POST',
    headers: { authorization: 'Bearer token' },
    body: JSON.stringify({ filename, mimeType: 'image/jpeg', size: 10, nodeId: 'n1' }),
  })
  return POST(request as never, { params: Promise.resolve({ shareToken: 'shr_1' }) })
}

describe('public upload session file types', () => {
  beforeEach(() => vi.clearAllMocks())

  it('refuses a type the field does not allow before issuing an upload URL', async () => {
    const response = await upload({ allowedFileTypes: ['image'] }, 'page.html')
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'File type .html not allowed' })
    expect(generatePresignedUploadUrl).not.toHaveBeenCalled()
  })

  it('accepts an allowed type, whatever its case', async () => {
    expect((await upload({ allowedFileTypes: ['image'] }, 'ceiling.JPG')).status).toBe(200)
  })

  it('honours custom extensions', async () => {
    const custom = { allowedFileTypes: ['custom'], allowedFileExtensions: ['.step'] }
    expect((await upload(custom, 'part.step')).status).toBe(200)
    expect((await upload(custom, 'part.jpg')).status).toBe(400)
  })

  it('accepts anything when the field sets no types', async () => {
    expect((await upload({}, 'notes.xyz')).status).toBe(200)
  })
})
