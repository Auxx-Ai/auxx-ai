// packages/lib/src/jobs/workflow/execute-workflow-run-job.ts

import { database, schema } from '@auxx/database'
import { WorkflowRunStatus } from '@auxx/database/enums'
import { createScopedLogger } from '@auxx/logger'
import { and, eq } from 'drizzle-orm'
import { dedupeWebhookEvent } from '../../webhooks/inbound/dedupe/redis'
import { RedisWorkflowExecutionReporter } from '../../workflow-engine/execution-reporter'
import { WorkflowExecutionService } from '../../workflows/workflow-execution-service'
import type { JobContext } from '../types'

const logger = createScopedLogger('execute-workflow-run-job')

export type ExecuteWorkflowRunJobData = { workflowRunId: string }

/** Execute a run that was saved earlier. Never starts the same run twice. */
export async function executeWorkflowRunJob(ctx: JobContext<ExecuteWorkflowRunJobData>) {
  const { workflowRunId } = ctx.job.data
  const isRunning = and(
    eq(schema.WorkflowRun.id, workflowRunId),
    eq(schema.WorkflowRun.status, WorkflowRunStatus.RUNNING)
  )

  const run = await database.query.WorkflowRun.findFirst({ where: isRunning })
  if (!run) {
    logger.warn('Run is gone or already finished', { workflowRunId })
    return
  }

  // A second delivery means the worker died mid-run; starting over could send an email twice.
  if (await dedupeWebhookEvent('workflow-run-started', workflowRunId, 24 * 60 * 60)) {
    await database
      .update(schema.WorkflowRun)
      .set({
        status: WorkflowRunStatus.FAILED,
        error: 'The run was interrupted',
        finishedAt: new Date(),
      })
      .where(isRunning)
    return
  }

  await new WorkflowExecutionService(database).executeWorkflowAsync(
    run,
    new RedisWorkflowExecutionReporter(workflowRunId)
  )
}
