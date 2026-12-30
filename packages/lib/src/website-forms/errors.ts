// packages/lib/src/website-forms/errors.ts

import { AuxxError } from '../errors'

const STATUS_BY_CODE = {
  FORM_NOT_FOUND: 404,
  WEBSITE_NOT_ALLOWED: 403,
  FORM_MISCONFIGURED: 409,
  VALIDATION_ERROR: 400,
  SPAM_CHECK_FAILED: 403,
  RATE_LIMITED: 429,
} as const

export type WebsiteFormErrorCode = keyof typeof STATUS_BY_CODE

/** A refusal the website can act on. `fields` maps field names to messages. */
export class WebsiteFormError extends AuxxError {
  constructor(
    readonly formCode: WebsiteFormErrorCode,
    message: string,
    readonly fields?: Record<string, string>
  ) {
    super(message)
    this.statusCode = STATUS_BY_CODE[formCode]
  }
}
