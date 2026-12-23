// apps/web/src/components/resources/hooks/use-connector-name.ts

'use client'

import { useCallback } from 'react'
import { api } from '~/trpc/react'

/** The connector fields the source/lock badges need. */
export interface ResolvedConnector {
  id: string
  name: string
  /** Connector type, e.g. `"app:shopify"` | `"generic-rest"`. */
  type: string
  /** Installed-app id for app connectors; null for built-ins. Bridges to `useAppsContext`. */
  appInstallationId: string | null
}

/**
 * Resolve a DataConnector row from its id.
 *
 * Reads the org-scoped `dataConnector.list` query — React Query dedupes the
 * request so every owned/contributing cell and source badge shares one fetch.
 * The query only fires when a `connectorId` is present (the vast majority of
 * fields have none), so unmanaged grids pay nothing.
 *
 * Uses `select` so React Query's structural sharing skips re-renders unless
 * this connector's projected fields actually change.
 */
export function useConnector(
  connectorId: string | null | undefined
): ResolvedConnector | undefined {
  const selectConnector = useCallback(
    (
      rows: Array<{
        id: string
        name: string
        type: string
        appInstallationId?: string | null
      }>
    ): ResolvedConnector | undefined => {
      if (!connectorId) return undefined
      const row = rows.find((c) => c.id === connectorId)
      if (!row) return undefined
      return {
        id: row.id,
        name: row.name,
        type: row.type,
        appInstallationId: row.appInstallationId ?? null,
      }
    },
    [connectorId]
  )

  const { data } = api.dataConnector.list.useQuery(undefined, {
    enabled: !!connectorId,
    staleTime: 5 * 60 * 1000,
    select: selectConnector,
  })

  return data
}

/**
 * Resolve a DataConnector's display name from its id for the field-lock badges.
 * Uses `select` so subscribers only re-render when the resolved name string
 * itself changes, not on unrelated updates to the connector list.
 */
export function useConnectorName(connectorId: string | null | undefined): string | undefined {
  const selectName = useCallback(
    (rows: Array<{ id: string; name: string }>): string | undefined =>
      connectorId ? rows.find((c) => c.id === connectorId)?.name : undefined,
    [connectorId]
  )

  const { data } = api.dataConnector.list.useQuery(undefined, {
    enabled: !!connectorId,
    staleTime: 5 * 60 * 1000,
    select: selectName,
  })

  return data
}
