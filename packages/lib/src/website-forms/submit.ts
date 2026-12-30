// packages/lib/src/website-forms/submit.ts

import { type Database, schema } from '@auxx/database'
import { WorkflowRunStatus, WorkflowTriggerSource } from '@auxx/database/enums'
import { createScopedLogger } from '@auxx/logger'
import { getRedisClient } from '@auxx/redis'
import { getOrCreateEndUser } from '@auxx/services/workflow-share'
import { generateId } from '@auxx/utils/generateId'
import { eq, sql } from 'drizzle-orm'
import { err, ok, type Result } from 'neverthrow'
import { getQueue, Queues } from '../jobs/queues'
import { dedupeWebhookEvent } from '../webhooks/inbound/dedupe/redis'
import { BaseType } from '../workflow-engine/core/types'
import { checkWorkflowRateLimit } from '../workflow-engine/rate-limit'
import { validateFormInputs } from '../workflow-engine/validation'
import { createWorkflowRun } from '../workflows/workflow-execution-service'
import { WebsiteFormError } from './errors'
import { getWebsiteFileError, storeWebsiteFile, type WebsiteFormFile } from './files'
import type { WebsiteForm } from './form'
import { passesSpamCheck } from './spam-check'

const logger = createScopedLogger('website-form-submit')

const CLAIM_NAMESPACE = 'website-form-submission'
const CLAIM_TTL_SECONDS = 24 * 60 * 60
const MAX_FILES = 5

export interface WebsiteFormSubmission {
  /** Chosen by the website once per submission, so sending it twice starts one run. */
  submissionId: string
  values: Record<string, unknown>
  files: Record<string, WebsiteFormFile[]>
  spamToken?: string
  /** Address of the page the form is on */
  pageUrl?: string
  ip?: string
  userAgent?: string
}

/** Check a submission, save it as a workflow run and queue the run. */
export async function submitWebsiteForm(
  db: Database,
  form: WebsiteForm,
  submission: WebsiteFormSubmission
): Promise<Result<void, WebsiteFormError>> {
  const { app, workflow } = form

  const limit = await checkWorkflowRateLimit({
    workflowAppId: app.id,
    endUserId: submission.ip ?? 'unknown',
    rateLimit: app.rateLimit ?? null,
  })
  if (limit.isOk() && limit.value.isLimited) {
    return err(new WebsiteFormError('RATE_LIMITED', 'Too many requests. Please try again later.'))
  }

  const fields = await getFieldErrors(form, submission)
  if (Object.keys(fields).length > 0) {
    return err(new WebsiteFormError('VALIDATION_ERROR', 'Some fields need attention', fields))
  }

  const claimKey = `${app.id}:${submission.submissionId}`
  if (await dedupeWebhookEvent(CLAIM_NAMESPACE, claimKey, CLAIM_TTL_SECONDS)) return ok(undefined)

  try {
    if (form.spamCheck && !(await passesSpamCheck(submission.spamToken, submission.ip))) {
      await releaseClaim(claimKey)
      return err(
        new WebsiteFormError('SPAM_CHECK_FAILED', 'The spam check failed. Please try again.')
      )
    }

    const run = await createWorkflowRun(db, {
      workflow,
      organizationId: app.organizationId,
      inputs: await buildInputs(db, form, submission),
      mode: 'production',
      userId: null,
      triggeredFrom: WorkflowTriggerSource.PUBLIC_SHARE,
      endUserId: await createVisitor(app.id, submission),
      saveWhenOverLimit: true,
    })
    await db
      .update(schema.WorkflowApp)
      .set({ totalRuns: sql`${schema.WorkflowApp.totalRuns} + 1`, lastRunAt: new Date() })
      .where(eq(schema.WorkflowApp.id, app.id))

    if (run.status === WorkflowRunStatus.FAILED) {
      logger.warn('Submission saved but not run: plan limit reached', { workflowRunId: run.id })
      return ok(undefined)
    }

    await queueRun(db, run.id)
    return ok(undefined)
  } catch (error) {
    await releaseClaim(claimKey)
    throw error
  }
}

async function getFieldErrors(
  form: WebsiteForm,
  { values, files }: WebsiteFormSubmission
): Promise<Record<string, string>> {
  const byName = new Map(form.fields.map((field) => [field.name, field]))
  const errors: Record<string, string> = {}
  const inputs: Record<string, unknown> = {}

  for (const [name, value] of Object.entries(values)) {
    const field = byName.get(name)
    if (!field) errors[name] = 'Unknown field'
    else if (field.inputType === BaseType.FILE) errors[name] = 'Send files as file parts'
    else inputs[field.nodeId] = value
  }

  if (Object.values(files).flat().length > MAX_FILES) {
    const [name] = Object.keys(files)
    return { ...errors, [name!]: `Up to ${MAX_FILES} files per submission` }
  }
  for (const [name, list] of Object.entries(files)) {
    const field = byName.get(name)
    if (field?.inputType !== BaseType.FILE) {
      errors[name] = 'Unknown file field'
      continue
    }
    if (list.length > 1 && !field.typeOptions?.file?.allowMultiple) {
      errors[name] = 'Only one file is allowed'
      continue
    }
    for (const file of list) {
      const message = await getWebsiteFileError(field, file)
      if (message) errors[name] = message
    }
    inputs[field.nodeId] = list.map((file) => ({
      filename: file.filename,
      size: file.content.byteLength,
    }))
  }

  const nameByNodeId = new Map(form.fields.map((field) => [field.nodeId, field.name]))
  for (const error of validateFormInputs(form.workflow.graph, inputs).errors) {
    const name = nameByNodeId.get(error.nodeId)
    if (name) errors[name] ??= error.message
  }
  return errors
}

async function buildInputs(
  db: Database,
  form: WebsiteForm,
  { values, files }: WebsiteFormSubmission
): Promise<Record<string, unknown>> {
  const inputs: Record<string, unknown> = {}
  for (const field of form.fields) {
    if (field.name in values) inputs[field.nodeId] = values[field.name]
    const list = files[field.name]
    if (!list?.length) continue
    const stored = await Promise.all(
      list.map((file) => storeWebsiteFile(db, form.app.organizationId, file))
    )
    inputs[field.nodeId] = field.typeOptions?.file?.allowMultiple ? stored : stored[0]
  }
  return inputs
}

async function createVisitor(
  workflowAppId: string,
  { pageUrl, ip, userAgent }: WebsiteFormSubmission
): Promise<string | null> {
  const visitor = await getOrCreateEndUser({
    workflowAppId,
    identification: {
      sessionId: generateId('wfs'),
      metadata: { pageUrl, ip, userAgent, source: 'website-form' },
    },
  })
  return visitor.isOk() ? visitor.value.id : null
}

async function queueRun(db: Database, workflowRunId: string) {
  try {
    await getQueue(Queues.workflowDelayQueue).add(
      'executeWorkflowRunJob',
      { workflowRunId },
      { jobId: `workflow-run-${workflowRunId}`, attempts: 1, removeOnComplete: true }
    )
  } catch (error) {
    await db
      .update(schema.WorkflowRun)
      .set({
        status: WorkflowRunStatus.FAILED,
        error: 'The run could not be started',
        finishedAt: new Date(),
      })
      .where(eq(schema.WorkflowRun.id, workflowRunId))
    throw error
  }
}

async function releaseClaim(claimKey: string) {
  try {
    const redis = await getRedisClient(false)
    await redis?.del(`${CLAIM_NAMESPACE}:${claimKey}`)
  } catch (error) {
    logger.warn('Could not release a submission claim', {
      error: error instanceof Error ? error.message : String(error),
    })
  }
}
