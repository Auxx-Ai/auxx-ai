// packages/lib/src/jobs/workflow/__tests__/execute-workflow-run-job.test.ts

import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  findFirst: vi.fn(),
  set: vi.fn(() => ({ where: async () => undefined })),
  dedupe: vi.fn(),
  execute: vi.fn(),
}))

vi.mock('@auxx/logger', () => ({
  createScopedLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}))
vi.mock('@auxx/database', () => ({
  database: { query: { WorkflowRun: { findFirst: m.findFirst } }, update: () => ({ set: m.set }) },
  schema: { WorkflowRun: { id: 'id', status: 'status' } },
}))
vi.mock('../../../webhooks/inbound/dedupe/redis', () => ({ dedupeWebhookEvent: m.dedupe }))
vi.mock('../../../workflow-engine/execution-reporter', () => ({
  RedisWorkflowExecutionReporter: class {},
}))
vi.mock('../../../workflows/workflow-execution-service', () => ({
  WorkflowExecutionService: class {
    executeWorkflowAsync = m.execute
  },
}))

const { executeWorkflowRunJob } = await import('../execute-workflow-run-job')
const ctx = { job: { data: { workflowRunId: 'run_1' } } } as never

beforeEach(() => vi.clearAllMocks())

describe('executeWorkflowRunJob', () => {
  it('executes a saved run', async () => {
    const run = { id: 'run_1' }
    m.findFirst.mockResolvedValue(run)
    m.dedupe.mockResolvedValue(false)
    await executeWorkflowRunJob(ctx)
    expect(m.execute.mock.calls[0]?.[0]).toBe(run)
  })

  it('marks a run that was already started as interrupted instead of repeating it', async () => {
    m.findFirst.mockResolvedValue({ id: 'run_1' })
    m.dedupe.mockResolvedValue(true)
    await executeWorkflowRunJob(ctx)
    expect(m.execute).not.toHaveBeenCalled()
    expect(m.set).toHaveBeenCalledWith(expect.objectContaining({ status: 'FAILED' }))
  })

  it('ignores a finished run', async () => {
    m.findFirst.mockResolvedValue(undefined)
    await executeWorkflowRunJob(ctx)
    expect(m.execute).not.toHaveBeenCalled()
  })
})
