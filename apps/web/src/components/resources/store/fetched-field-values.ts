// apps/web/src/components/resources/store/fetched-field-values.ts

import type { CellSyncInfo } from '@auxx/lib/data-connectors/client'
import type { AiStatus, AiValueMetadata } from '@auxx/lib/realtime/client'
import {
  buildFieldValueKey,
  type FetchedBatch,
  type FieldReference,
  type FieldValueKey,
  type RecordId,
  type StoredFieldValue,
  useFieldValueStore,
} from './field-value-store'

/** One element of a `fieldValue.batchGet` answer. */
export interface FetchedFieldValue {
  recordId: string
  fieldRef: FieldReference
  value: StoredFieldValue
  aiStatus?: AiStatus | null
  aiMetadata?: AiValueMetadata | null
  /** Contributing data-connector sync state, null when the cell is unbound. */
  sync?: CellSyncInfo | null
}

/**
 * How an answer meets a cell that already holds a value:
 * - `fetch`: a value replaces it, silence keeps it
 * - `refresh`: a value replaces it, silence clears it
 * - `fill`: the cell is left alone, markers included
 */
export type AnswerMode = 'fetch' | 'refresh' | 'fill'

/** Turn a server answer into one store update; `answered` holds every key the server replied for. */
export function buildFetchedBatch(
  answers: FetchedFieldValue[],
  answered: Iterable<FieldValueKey>,
  mode: AnswerMode
): FetchedBatch {
  const current = useFieldValueStore.getState().values
  const answerByKey = new Map<FieldValueKey, FetchedFieldValue>()
  for (const answer of answers) {
    answerByKey.set(buildFieldValueKey(answer.recordId as RecordId, answer.fieldRef), answer)
  }

  const values: FetchedBatch['values'] = []
  const aiStates: NonNullable<FetchedBatch['aiStates']> = []
  const managedStates = new Map<FieldValueKey, CellSyncInfo | null>()

  for (const key of answered) {
    const isEmpty = current[key] === undefined
    if (mode === 'fill' && !isEmpty) continue

    const answer = answerByKey.get(key)
    if (answer?.value !== undefined) values.push({ key, value: answer.value })
    else if (isEmpty || mode === 'refresh') values.push({ key, value: null })

    if (answer?.aiStatus != null) {
      aiStates.push({
        key,
        state: { status: answer.aiStatus, metadata: answer.aiMetadata ?? undefined },
      })
    }
    managedStates.set(key, answer?.sync ?? null)
  }

  return { values, aiStates, managedStates }
}
