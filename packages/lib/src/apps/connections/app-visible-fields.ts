// packages/lib/src/apps/connections/app-visible-fields.ts

import { BYO_CLIENT_KEYS } from '@auxx/credentials/connections'

/** Connection variables an app's event handlers may see: never a bring-your-own OAuth client. */
export function appVisibleFields(fields: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(fields).filter(([key]) => !BYO_CLIENT_KEYS.has(key)))
}
