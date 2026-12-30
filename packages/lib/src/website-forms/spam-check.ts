// packages/lib/src/website-forms/spam-check.ts

import { configService } from '@auxx/credentials'
import { createScopedLogger } from '@auxx/logger'

const logger = createScopedLogger('website-form-spam-check')

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** Site key for the browser, or null when this installation has no Turnstile keys. */
export function getSpamCheckSiteKey(): string | null {
  if (!configService.get<string>('TURNSTILE_SECRET_KEY')) return null
  return configService.get<string>('TURNSTILE_SITE_KEY') || null
}

/** Verify a Turnstile token. Passes when no keys are configured, like the login form. */
export async function passesSpamCheck(token: string | undefined, ip?: string): Promise<boolean> {
  const secret = configService.get<string>('TURNSTILE_SECRET_KEY')
  if (!secret) return true
  if (!token) return false

  try {
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(10_000),
    })
    const result = (await response.json()) as { success?: boolean; 'error-codes'?: string[] }
    if (!result.success) logger.info('Spam check refused', { errors: result['error-codes'] })
    return result.success === true
  } catch (error) {
    logger.error('Spam check unavailable', {
      error: error instanceof Error ? error.message : String(error),
    })
    return false
  }
}
