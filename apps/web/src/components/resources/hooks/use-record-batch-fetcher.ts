// apps/web/src/components/resources/hooks/use-record-batch-fetcher.ts

import type { RecordId } from '@auxx/lib/resources/client'
import { useEffect, useMemo, useState } from 'react'
import { api } from '~/trpc/react'
import { ingestRecords } from '../store/ingest-records'
import { getRecordStoreState, useRecordStore } from '../store/record-store'
import { usePrefixEpoch } from '../utils/normalize-record-id'

const BATCH_DELAY = 50
const EMPTY_ITEMS: RecordId[] = []

/**
 * Hook that subscribes to record store pending fetches and executes them.
 * Fetches mixed RecordIds (multiple entity types) in a single API call.
 * Should be rendered once in ResourceProvider via RecordBatchFetcher component.
 *
 * Pattern: subscribe to pendingFetchIds.size → schedule batch → fetch all types together → distribute to store → hydrate
 */
export function useRecordBatchFetcher() {
  // Track current batch being fetched (mixed RecordIds)
  const [currentBatch, setCurrentBatch] = useState<RecordId[]>([])

  // Subscribe to pending count (triggers re-render when items are added)
  const pendingCount = useRecordStore((s) => s.pendingFetchIds.size)

  // The per-id gate lives in startBatch(): statically-canonical ids (legacy
  // system types, definition UUIDs) flush immediately — even with no seed —
  // while unresolved dynamic aliases stay pending. The prefix epoch retriggers
  // the drain when mappings arrive (seed → hydration, org switch, new defs).
  const prefixEpoch = usePrefixEpoch()

  // Schedule batch processing when pending items exist
  // biome-ignore lint/correctness/useExhaustiveDependencies: prefixEpoch retriggers the drain when mappings change
  useEffect(() => {
    if (pendingCount === 0 || currentBatch.length > 0) return

    const timer = setTimeout(() => {
      const recordIds = getRecordStoreState().startBatch()
      if (recordIds.length > 0) {
        setCurrentBatch(recordIds)
      }
    }, BATCH_DELAY)

    return () => clearTimeout(timer)
  }, [prefixEpoch, pendingCount, currentBatch.length])

  // Stable query input
  const queryItems = useMemo<RecordId[]>(() => {
    return currentBatch.length > 0 ? currentBatch : EMPTY_ITEMS
  }, [currentBatch])

  // Fetch using existing record.getByIds endpoint (handles mixed types)
  const { data, error } = api.record.getByIds.useQuery(
    { items: queryItems },
    {
      enabled: queryItems.length > 0,
      staleTime: Infinity,
      refetchOnWindowFocus: false,
    }
  )

  // Handle successful fetch
  useEffect(() => {
    if (!data || currentBatch.length === 0) return

    // Org-switch guard: clearAll() empties loadingIds, so a response that
    // resolves after clearResourceCaches() must not write the previous org's
    // records into the fresh store.
    if (!currentBatch.some((id) => getRecordStoreState().loadingIds.has(id))) {
      setCurrentBatch([])
      return
    }

    const foundIds = ingestRecords(Object.values(data))

    // Identify missing items (requested but not returned = deleted/invalid)
    const missingIds = currentBatch.filter((id) => !foundIds.has(id))
    if (missingIds.length > 0) {
      console.debug('[RecordBatchFetcher] Records not found:', missingIds)
    }

    const store = getRecordStoreState()

    // Mark missing items as not found
    if (missingIds.length > 0) {
      store.setNotFound(missingIds)
    }

    // Complete the batch (removes from loadingIds)
    store.completeBatch(currentBatch)

    // Clear batch to allow next fetch
    setCurrentBatch([])
  }, [data, currentBatch])

  // Handle error
  useEffect(() => {
    if (!error || currentBatch.length === 0) return

    console.error('[RecordBatchFetcher] Failed to fetch records:', error)

    // Complete batch anyway to prevent infinite retries
    getRecordStoreState().completeBatch(currentBatch)

    // Clear batch to allow next fetch
    setCurrentBatch([])
  }, [error, currentBatch])
}
