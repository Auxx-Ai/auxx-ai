// packages/lib/src/workflow-engine/core/__tests__/failed-node-record.test.ts

import { beforeEach, describe, expect, it, vi } from 'vitest'

/** Every `.set()` written to a node execution row. */
const written = vi.hoisted(() => [] as Record<string, unknown>[])

vi.mock('@auxx/database', async () => {
  const { createChainableDatabaseMock, createSchemaMock } = await import(
    '../../../test/database-mock'
  )
  const rows = { returning: async () => [{ id: 'row_1' }] }
  const overrides: Record<string, unknown> = {
    insert: () => ({ values: () => rows }),
    update: () => ({
      set: (values: Record<string, unknown>) => {
        written.push(values)
        return { where: () => rows }
      },
    }),
  }
  const database = new Proxy({} as Record<string, unknown>, {
    get: (_target, prop: string) =>
      prop === 'then' ? undefined : (overrides[prop] ?? createChainableDatabaseMock()),
  })
  return { database, db: database, schema: createSchemaMock() }
})

import { BaseNodeProcessor } from '../../nodes/base-node'
import { ExecutionContextManager } from '../execution-context'
import type { NodeExecutionResult, WorkflowNode } from '../types'
import { NodeRunningStatus, type WorkflowNodeType } from '../types'
import { WorkflowEngine } from '../workflow-engine'

class ReturningProcessor extends BaseNodeProcessor {
  readonly type = 'mock-returning' as WorkflowNodeType

  protected async executeNode(node: WorkflowNode): Promise<Partial<NodeExecutionResult>> {
    return node.data.result as Partial<NodeExecutionResult>
  }
}

async function runNode(result: Partial<NodeExecutionResult>) {
  const engine = new WorkflowEngine() as any
  engine.getNodeRegistry().registerProcessor(new ReturningProcessor())
  engine.currentWorkflow = { id: 'wf' }
  const node = {
    id: 'n',
    nodeId: 'n',
    workflowId: 'wf',
    name: 'Send',
    type: 'mock-returning',
    data: { result },
  } as unknown as WorkflowNode
  await engine.executeNodeInternal(node, new ExecutionContextManager('wf', 'exec', 'org', 'user'), {
    reporter: { emit: async () => undefined },
    workflowRunId: 'run_1',
    workflowAppId: 'app_1',
  })
  return written.filter((values) => 'status' in values).at(-1)
}

beforeEach(() => {
  written.length = 0
})

describe('node execution record', () => {
  it('records a returned failure as failed, with its error', async () => {
    const record = await runNode({
      status: NodeRunningStatus.Failed,
      error: 'No credit',
      output: { sent: false },
      outputHandle: 'fail',
    })
    expect(record).toMatchObject({ status: NodeRunningStatus.Failed, error: 'No credit' })
  })

  it('records a success as before', async () => {
    const record = await runNode({ status: NodeRunningStatus.Succeeded, output: { sent: true } })
    expect(record).toMatchObject({ status: NodeRunningStatus.Succeeded })
    expect(record).not.toHaveProperty('error')
  })
})
