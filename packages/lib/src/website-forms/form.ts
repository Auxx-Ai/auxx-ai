// packages/lib/src/website-forms/form.ts

import { type Database, schema } from '@auxx/database'
import { eq } from 'drizzle-orm'
import { err, ok, type Result } from 'neverthrow'
import {
  extractFormInputConfigs,
  type FormInputConfig,
  getFormFieldNames,
} from '../workflow-engine/validation'
import { isWebsiteAllowed } from './domains'
import { WebsiteFormError } from './errors'

export interface WebsiteFormField extends FormInputConfig {
  name: string
}

async function findWebsiteForm(db: Database, shareToken: string) {
  const app = await db.query.WorkflowApp.findFirst({
    where: eq(schema.WorkflowApp.shareToken, shareToken),
    with: { publishedWorkflow: true },
  })
  const website = app?.config?.website
  if (!app?.enabled || !app.publishedWorkflow || !website?.enabled) {
    return err(new WebsiteFormError('FORM_NOT_FOUND', 'This form is not available'))
  }
  return ok({ app, workflow: app.publishedWorkflow, website })
}

/** The websites a form is open to, for pages that can't send an Origin header. */
export async function getWebsiteFormDomains(
  db: Database,
  shareToken: string
): Promise<Result<string[], WebsiteFormError>> {
  return (await findWebsiteForm(db, shareToken)).map(({ website }) => website.allowedDomains)
}

/** Load a workflow form for a request from `origin`. Refuses forms that aren't open to it. */
export async function loadWebsiteForm(
  db: Database,
  { shareToken, origin }: { shareToken: string; origin: string | undefined }
) {
  const found = await findWebsiteForm(db, shareToken)
  if (found.isErr()) return err(found.error)
  const { app, workflow, website } = found.value
  if (!isWebsiteAllowed(origin, website.allowedDomains)) {
    return err(
      new WebsiteFormError('WEBSITE_NOT_ALLOWED', 'This website is not allowed to use this form')
    )
  }

  return getWebsiteFormFields(workflow.graph).map((fields) => ({
    app,
    workflow,
    spamCheck: website.spamCheck !== false,
    fields,
  }))
}

export type WebsiteForm =
  Awaited<ReturnType<typeof loadWebsiteForm>> extends Result<infer T, WebsiteFormError> ? T : never

function getWebsiteFormFields(graph: unknown): Result<WebsiteFormField[], WebsiteFormError> {
  const names = getFormFieldNames(graph)
  if (names.isErr()) return err(new WebsiteFormError('FORM_MISCONFIGURED', names.error.message))

  const nameByNodeId = new Map([...names.value].map(([name, nodeId]) => [nodeId, name]))
  return ok(
    extractFormInputConfigs(graph).map((config) => ({
      ...config,
      name: nameByNodeId.get(config.nodeId)!,
    }))
  )
}
