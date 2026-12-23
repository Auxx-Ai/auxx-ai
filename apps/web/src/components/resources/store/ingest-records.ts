// apps/web/src/components/resources/store/ingest-records.ts

import {
  getDefinitionId,
  type RecordId,
  type RecordPickerItem,
  type Resource,
} from '@auxx/lib/resources/client'
import { getNormalizedRecordId } from '../utils/normalize-record-id'
import { buildFieldValueKey, useFieldValueStore } from './field-value-store'
import { hydrateMultipleRecords } from './hydrate-field-values'
import { getRecordStoreState, type RecordMeta } from './record-store'
import { getResourceStoreState } from './resource-store'

function toRecordMeta(item: RecordPickerItem, recordId: RecordId): RecordMeta {
  return {
    id: item.id,
    createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : item.createdAt,
    updatedAt: item.updatedAt instanceof Date ? item.updatedAt.toISOString() : item.updatedAt,
    ...item.data,
    recordId,
    displayName: item.displayName,
    secondaryInfo: item.secondaryInfo,
    avatarUrl: item.avatarUrl,
    sources: item.sources,
    // A top-level sibling of `data`, so the spread above does not carry it.
    _access: item._access,
  }
}

/** Hydrate only the fields a record has no value for, in one write per distinct set of gaps. */
function hydrateMissingFields(resource: Resource, records: RecordMeta[]) {
  const { values } = useFieldValueStore.getState()
  const groups = new Map<string, { fields: Resource['fields']; records: RecordMeta[] }>()

  for (const record of records) {
    const recordId = record.recordId as RecordId
    const fields = resource.fields.filter(
      (field) =>
        values[buildFieldValueKey(recordId, field.resourceFieldId ?? field.id)] === undefined
    )
    const signature = fields.map((field) => field.resourceFieldId ?? field.id).join('|')
    const group = groups.get(signature)
    if (group) group.records.push(record)
    else groups.set(signature, { fields, records: [record] })
  }

  for (const group of groups.values()) {
    if (group.fields.length === 0) continue
    hydrate({ ...resource, fields: group.fields }, group.records)
  }
}

function hydrate(resource: Resource, records: RecordMeta[]) {
  hydrateMultipleRecords(
    resource,
    records.map((record) => ({ recordId: record.recordId as RecordId, data: record }))
  )
}

/**
 * Write server records into the record store and hydrate their field values; returns the ids
 * found, in requested and canonical form. `fillOnly` leaves cached or removed records alone.
 */
export function ingestRecords(
  items: Iterable<RecordPickerItem>,
  { fillOnly = false }: { fillOnly?: boolean } = {}
): Set<RecordId> {
  const store = getRecordStoreState()
  const byDefinition = new Map<string, RecordMeta[]>()
  const foundIds = new Set<RecordId>()

  for (const item of items) {
    const recordId = getNormalizedRecordId(item.recordId)
    foundIds.add(item.recordId)
    foundIds.add(recordId)
    if (fillOnly && (store.hasRecord(recordId) || store.isNotFound(recordId))) continue

    const definitionId = getDefinitionId(recordId)
    const records = byDefinition.get(definitionId) ?? []
    records.push(toRecordMeta(item, recordId))
    byDefinition.set(definitionId, records)
  }

  for (const [definitionId, records] of byDefinition) {
    // Values first, so rows that mount on the record write find their cells filled.
    const resource = getResourceStoreState().getResourceById(definitionId)
    if (resource) {
      if (fillOnly) hydrateMissingFields(resource, records)
      else hydrate(resource, records)
    }
    store.setRecords(definitionId, records)
  }

  return foundIds
}
