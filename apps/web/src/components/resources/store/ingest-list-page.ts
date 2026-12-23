// apps/web/src/components/resources/store/ingest-list-page.ts

import type { RecordId, RecordPickerItem } from '@auxx/lib/resources/client'
import type { FieldReference, FieldValueKey, ResourceFieldId } from '@auxx/types/field'
import { getNormalizedRecordId } from '../utils/normalize-record-id'
import { computedFieldRegistry } from './computed-field-registry'
import { buildFetchedBatch, type FetchedFieldValue } from './fetched-field-values'
import { buildFieldValueKey, useFieldValueStore } from './field-value-store'
import { ingestRecords } from './ingest-records'
import { getRecordStoreState } from './record-store'

/** The optional hydration payload of one `record.listFiltered` page. */
export interface HydratedListPage {
  records?: Record<RecordId, RecordPickerItem>
  fieldValues?: FetchedFieldValue[]
}

/** Responses already ingested; React Query serves the same page objects again on every mount. */
const ingested = new WeakSet<object>()

/** Fill the stores from a hydrated page, once per response, never replacing what they hold. */
export function ingestListPage(page: HydratedListPage, fieldRefs: FieldReference[]): void {
  // Optimistic membership writes copy the page but keep its payload objects.
  const response = page.records ?? page.fieldValues
  if (!response || ingested.has(response)) return
  ingested.add(response)

  const records = Object.values(page.records ?? {})

  if (page.fieldValues) {
    const { isNotFound } = getRecordStoreState()
    const answers = page.fieldValues.map((answer) => ({
      ...answer,
      recordId: getNormalizedRecordId(answer.recordId as RecordId),
    }))
    const answered = new Set<FieldValueKey>(
      answers.map((answer) => buildFieldValueKey(answer.recordId, answer.fieldRef))
    )
    // The server has no value for a computed field, so its silence means nothing.
    const storedRefs = fieldRefs.filter(
      (ref) => typeof ref !== 'string' || !computedFieldRegistry.isComputed(ref as ResourceFieldId)
    )
    for (const record of records) {
      const recordId = getNormalizedRecordId(record.recordId)
      if (isNotFound(recordId)) continue
      for (const ref of storedRefs) answered.add(buildFieldValueKey(recordId, ref))
    }
    useFieldValueStore.getState().applyFetched(buildFetchedBatch(answers, answered, 'fill'))
  }

  ingestRecords(records, { fillOnly: true })
}
