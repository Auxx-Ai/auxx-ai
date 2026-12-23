// apps/web/src/components/dynamic-table/dynamic-resource-view.tsx
'use client'

import type { FieldType } from '@auxx/database/types'
import type { ColumnAggregateOp, ConditionGroup, ViewConfig } from '@auxx/lib/conditions/client'
import {
  getRelatedEntityDefinitionId,
  isSystemResourceId,
  type RecordId,
  type RelationshipConfig,
  type ResourceField,
} from '@auxx/lib/resources/client'
import {
  EMPTY_GROUP_KEY,
  isAggregatableField,
  isGroupableField,
} from '@auxx/lib/resources/grouping/client'
import { type ActorId, isActorId, parseActorId, toActorId } from '@auxx/types/actor'
import { toFieldId, toResourceFieldId } from '@auxx/types/field'
import Loader from '@auxx/ui/components/loader'
import { type DockedPanelConfig, MainPageContent } from '@auxx/ui/components/main-page'
import {
  type Dispatch,
  type MutableRefObject,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { MainPageLoading } from '~/components/global/main-page-states'
// Leaf import, not the `records/nav` barrel — that barrel pulls the switcher and
// the record editor dialog, which import back into dynamic-table.
import { useRecordListContextPublisher } from '~/components/records/nav/use-record-list-context-publisher'
import { type RecordMeta, toRecordId, useRecordList, useResource } from '~/components/resources'
import { useFieldValueSyncer } from '~/components/resources/hooks/use-field-value-syncer'
import { useGroupSummary } from '~/components/resources/hooks/use-group-summary'
import { useActorStore } from '~/components/resources/store/actor-store'
import type {
  FieldReference,
  StoredFieldValue,
} from '~/components/resources/store/field-value-store'
import { buildHydrateFieldRefs } from '~/components/resources/utils/build-hydrate-field-refs'
import { errorStatus } from '~/trpc/query-client'
import { CreatedNotInViewNotice } from './components/created-not-in-view-notice'
import { CustomFieldCell } from './components/custom-field-cell'
import { DroppedFiltersNotice } from './components/dropped-filters-notice'
import { DynamicTableFooter } from './components/dynamic-table-footer'

import { getIconForFieldType } from './custom-field-column-factory'
import { DynamicView } from './dynamic-view'
import { useCollapsedGroupsPersistence } from './hooks/use-collapsed-groups-persistence'
import { useCreatedNotInView } from './hooks/use-created-not-in-view'
import { useDefaultTablePersistence } from './hooks/use-default-table-persistence'
import { useSelectionStore } from './stores/selection-store'
import { useSetFilters } from './stores/store-actions'
import {
  useActiveView,
  useActiveViewId,
  useColumnAggregates,
  useColumnVisibility,
  useTableFilters,
  useTableGroupBy,
  useTableSorting,
} from './stores/store-selectors'
import type {
  BulkAction,
  CellSelectionConfig,
  ExtendedColumnDef,
  GroupingProps,
  GroupStatus,
  NamedImporterEntry,
} from './types'

/** Page size for the infinite query. Matches the prior records-view page size. */
const PAGE_SIZE = 100

/** Create-dialog preset for "+ New" inside a group (plans/table/group-by-plan.md §5.1). */
function groupPreset(
  field: ResourceField,
  key: string | null
): Record<string, unknown> | undefined {
  if (key === null || !field.id) return undefined
  switch (field.fieldType) {
    case 'SINGLE_SELECT':
      return { [field.id]: key }
    case 'RELATIONSHIP': {
      const targetDefId = field.relationship
        ? getRelatedEntityDefinitionId(field.relationship as unknown as RelationshipConfig)
        : null
      return { [field.id]: [targetDefId ? toRecordId(targetDefId, key) : key] }
    }
    case 'ACTOR': {
      // Keys are raw ids; mirror the header's user-vs-group resolution.
      let actorId = key as ActorId
      if (!isActorId(key)) {
        const { actors, notFoundIds } = useActorStore.getState()
        const isGroup =
          actors.has(toActorId('group', key)) || notFoundIds.has(toActorId('user', key))
        actorId = toActorId(isGroup ? 'group' : 'user', key)
      }
      const { type, id } = parseActorId(actorId)
      return { [field.id]: { actorType: type, id, actorId } }
    }
    case 'CHECKBOX':
      return { [field.id]: key === 'true' }
    case 'DATE':
    case 'DATETIME':
      // Bucket start in the viewer's zone, the same Date shape the calendar's create passes.
      return { [field.id]: new Date(`${key}T00:00:00`) }
    default:
      return undefined
  }
}

/**
 * Imperative handle exposed via ref.
 *
 * `getValue` reads from the field-value store populated by the internal
 * syncer — useful for callers building a cellSelection config that needs to
 * read currently-rendered cell values. NOTE: the primary column has its own
 * useFieldValue subscription via PrimaryFieldCell (not part of the syncer),
 * so getValue does not include the primary cell.
 */
export interface DynamicResourceViewHandle {
  refresh: () => void
  getValue: (recordId: RecordId, fieldRef: FieldReference) => StoredFieldValue | undefined
  /**
   * Drop rows from the table's selection. For rows that no longer exist —
   * deleted or archived — so the bulk action bar stops counting them.
   */
  deselect: (rowIds: string[]) => void
  /**
   * Tell the view a record was just created into it, so it can say so if the
   * list comes back without the row. Membership is answered by the server, not
   * by this call — see {@link useCreatedNotInView}.
   */
  noteCreated: (instanceId: string) => void
}

export interface DynamicResourceViewProps<TRow extends RecordMeta = RecordMeta> {
  /**
   * Optional ref the component writes its imperative handle into on mount.
   * Callers use this to trigger refresh or read field-values for cell config.
   */
  viewRef?: MutableRefObject<DynamicResourceViewHandle | null>
  /** Resource slug — resolved to a Resource via useResource(). */
  slug: string
  /** Table identifier for saved-view persistence. Default: `entity-${resource.id}`. */
  tableId?: string
  /**
   * Baseline filter — AND-merged with the user's filters at query time.
   * Always applied; never visible to the filter UI; not user-removable.
   */
  baselineFilter?: ConditionGroup
  /**
   * Free-text search — a separate query axis from filters (plan decision 0.3),
   * passed straight through to `record.listFiltered`. Never merged into
   * `baselineFilter`: merging is what compiled the typed text to `ILIKE '%q%'`
   * instead of the ranked predicate. Also never visible to the filter UI.
   */
  search?: string
  /** Render the primary-column cell body for a row. */
  primaryCellRender: (row: TRow) => ReactNode
  /** Optional per-field column overrides applied on top of the generic column. */
  columnOverrides?: (
    field: ResourceField & { id: string }
  ) => Partial<ExtendedColumnDef<TRow>> | undefined
  /** Cell selection / paste / fill / AI config. Omit to disable entirely. */
  cellSelection?: CellSelectionConfig
  /** Bulk actions surfaced in the floating action bar. */
  bulkActions?: BulkAction<TRow>[]
  /** Custom search bar rendered in the toolbar search slot. */
  renderSearchBar?: () => ReactNode
  /** Component shown when the records list is empty. */
  emptyState: ReactNode
  /** Docked side panels (e.g. the record drawer when docked). */
  dockedPanels?: DockedPanelConfig[]
  /**
   * Skip the `MainPageContent` (PanelFrame) wrapper. Use when the caller already
   * provides the page-content frame — e.g. `ArticlesView` mounted inside
   * `KBLandingShell`'s tab strip — so the rounded card isn't double-rendered.
   * Docked panels are not supported in embedded mode.
   */
  embedded?: boolean
  /** Selection change callback (passthrough from DynamicView). */
  onRowSelectionChange?: (rows: Set<string>) => void
  /** Add-new button handler (primary column "+ New" / empty-state CTA). Optional
   *  `presetValues` lets the calendar view's click-empty-day-to-create prefill
   *  the create dialog. */
  onAddNew?: (presetValues?: Record<string, unknown>) => void
  /** Optional override for the kanban "New X" label (defaults to resource.label). */
  entityLabel?: string
  /** Kanban card click handler. */
  onCardClick?: (row: TRow) => void
  /** Kanban add-card handler. */
  onAddCard?: (columnId: string) => void
  /** Controlled kanban card selection. */
  selectedKanbanCardIds?: Set<string>
  onSelectedKanbanCardIdsChange?: Dispatch<SetStateAction<Set<string>>>
  /** Optional import page URL surfaced in the toolbar. */
  importHref?: string
  /** Extra Import entries for hidden satellite defs (see `NamedImporterEntry`). */
  namedImporters?: NamedImporterEntry[]
  /**
   * Label for the list context this view publishes (see
   * {@link useRecordListContextPublisher}). Embedded tables that are not "the
   * definition's list" should name themselves — a contact's Tickets tab is
   * "Tickets of Acme Corp", not "Tickets". Defaults to the active view's name.
   */
  listContextLabel?: string
  /**
   * Publish the list being shown, so a detail page opened from it can walk the
   * same records. Default `true`; opt out for a surface that must not claim the
   * definition's navigation context.
   */
  publishListContext?: boolean
}

export function DynamicResourceView<TRow extends RecordMeta = RecordMeta>({
  viewRef,
  slug,
  tableId: tableIdProp,
  baselineFilter,
  search,
  primaryCellRender,
  columnOverrides,
  cellSelection,
  bulkActions,
  renderSearchBar,
  emptyState,
  dockedPanels,
  embedded = false,
  onRowSelectionChange,
  onAddNew,
  entityLabel,
  onCardClick,
  onAddCard,
  selectedKanbanCardIds,
  onSelectedKanbanCardIdsChange,
  importHref,
  namedImporters,
  listContextLabel,
  publishListContext = true,
}: DynamicResourceViewProps<TRow>) {
  const { resource, isLoading } = useResource(slug)

  // INVARIANT: rowId → RecordId mapping is `toRecordId(resource.id, rowId)`.
  // BulkUpdateEntityInstanceDialog derives entityDefinitionId from recordIds[0]
  // — callers must build RecordIds the same way for shared dialogs to work.
  const entityDefinitionId = resource?.id

  // Hidden fields never show up — no column, no chooser entry.
  const customFields = useMemo(
    () =>
      resource?.fields.filter(
        (f): f is ResourceField & { id: string } => !!f.id && !f.capabilities.hidden
      ) ?? [],
    [resource?.fields]
  )

  const tableId = tableIdProp ?? `entity-${entityDefinitionId}`

  const viewFilters = useTableFilters(tableId)
  const viewSorting = useTableSorting(tableId)
  const storeColumnVisibility = useColumnVisibility(tableId)
  const activeView = useActiveView(tableId)
  const activeViewId = useActiveViewId(tableId)

  // Baseline + store filters. Baseline stays a separate ConditionGroup so the
  // filter UI cannot see or edit it; the query layer ANDs groups together.
  const filtersForQuery = useMemo(() => {
    const groups: ConditionGroup[] = []
    if (baselineFilter) groups.push(baselineFilter)
    groups.push(...viewFilters)
    return groups.length > 0 ? groups : undefined
  }, [baselineFilter, viewFilters])
  const sortingForQuery = viewSorting.length > 0 ? viewSorting : undefined

  // ─── GROUP BY (table view, EntityInstance lane only) ──────────────────
  const viewGroupBy = useTableGroupBy(tableId)
  const columnAggregates = useColumnAggregates(tableId)
  const viewType = (activeView?.config as ViewConfig | undefined)?.viewType ?? 'table'
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, [])

  /** Sort/group/aggregate ids are ResourceFieldIds, as in the toolbar. */
  const fieldColumnId = useCallback(
    (field: ResourceField) =>
      field.resourceFieldId ??
      toResourceFieldId(entityDefinitionId ?? '', toFieldId(field.id as string)),
    [entityDefinitionId]
  )

  // Missing or ineligible fields pass no grouping; the toolbar shows the orphan notice.
  const groupField = useMemo(() => {
    if (!viewGroupBy || viewType !== 'table' || !entityDefinitionId) return undefined
    if (isSystemResourceId(entityDefinitionId)) return undefined
    const field = resource?.fields.find(
      (candidate) => !!candidate.id && fieldColumnId(candidate) === viewGroupBy.fieldId
    )
    if (!field || !isGroupableField(field)) return undefined
    return { ...field, resourceFieldId: fieldColumnId(field) }
  }, [viewGroupBy, viewType, entityDefinitionId, resource?.fields, fieldColumnId])

  // A 422 from the server for this exact group config drops grouping until the config changes.
  const groupSignature =
    groupField && viewGroupBy
      ? JSON.stringify([viewGroupBy.fieldId, !!viewGroupBy.desc, viewGroupBy.dateGranularity])
      : null
  const [groupRefusal, setGroupRefusal] = useState<{ signature: string; message: string }>()
  const groupRefused = !!groupSignature && groupRefusal?.signature === groupSignature
  const activeGroupBy = groupField && !groupRefused ? viewGroupBy : undefined

  const { collapsedKeys, toggle: toggleCollapsed } = useCollapsedGroupsPersistence({
    tableId,
    viewId: activeViewId,
    groupByFieldId: activeGroupBy?.fieldId,
  })

  // Stale aggregate entries (a column since deleted or retyped) would 422 the summary.
  const summaryAggregates = useMemo(() => {
    if (!activeGroupBy || !resource) return undefined
    const result: Record<string, ColumnAggregateOp> = {}
    for (const [columnId, op] of Object.entries(columnAggregates)) {
      const field = resource.fields.find(
        (candidate) => !!candidate.id && fieldColumnId(candidate) === columnId
      )
      if (field && isAggregatableField(field)) result[columnId] = op
    }
    return Object.keys(result).length > 0 ? result : undefined
  }, [activeGroupBy, resource, columnAggregates, fieldColumnId])

  // Config-ready gate — `useColumnVisibility` returns `undefined` until the
  // store hydrates. Without this gate every mount fires a double `listFiltered`.
  const isConfigReady = storeColumnVisibility !== undefined

  const columnIds = useMemo(() => {
    if (!entityDefinitionId) return []
    const directFieldIds = customFields.map((f) =>
      toResourceFieldId(entityDefinitionId, toFieldId(f.id))
    )
    const pathColumnIds = storeColumnVisibility
      ? Object.keys(storeColumnVisibility).filter((key) => key.includes('::'))
      : []
    return [...directFieldIds, ...pathColumnIds]
  }, [customFields, storeColumnVisibility, entityDefinitionId])

  const primaryField = useMemo(() => {
    const activeFields = customFields.filter((f) => f.active !== false)
    const primaryFieldId = resource?.display.primaryDisplayField?.id
    return primaryFieldId ? activeFields.find((f) => f.id === primaryFieldId) : activeFields.at(0)
  }, [customFields, resource?.display.primaryDisplayField?.id])

  const hydrateFieldRefs = useMemo(() => {
    if (!entityDefinitionId || !storeColumnVisibility) return undefined
    return buildHydrateFieldRefs(
      columnIds,
      storeColumnVisibility,
      primaryField && toResourceFieldId(entityDefinitionId, toFieldId(primaryField.id))
    )
  }, [entityDefinitionId, storeColumnVisibility, columnIds, primaryField])

  const {
    records,
    recordIds: listIds,
    droppedConditions,
    droppedConditionCount,
    isLoading: instancesLoading,
    isLoadingRecords,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refresh,
    groupKeyById,
    listRefetchedAt,
    error: listError,
  } = useRecordList<TRow>({
    entityDefinitionId: entityDefinitionId ?? '',
    filters: filtersForQuery,
    search,
    sorting: sortingForQuery,
    limit: PAGE_SIZE,
    enabled: !!entityDefinitionId && isConfigReady,
    groupBy: activeGroupBy,
    timezone: activeGroupBy ? timezone : undefined,
    excludeGroupKeys: activeGroupBy ? collapsedKeys : undefined,
    hydrateFieldRefs,
  })

  const groupSummary = useGroupSummary({
    entityDefinitionId: entityDefinitionId ?? '',
    filters: filtersForQuery,
    search,
    groupBy: activeGroupBy,
    timezone,
    aggregates: summaryAggregates,
    enabled: !!entityDefinitionId && isConfigReady,
    listRefetchedAt,
  })

  useEffect(() => {
    if (!groupSignature || groupRefused || !activeGroupBy) return
    const refusal = [listError, groupSummary.error].find((error) => errorStatus(error) === 422)
    if (refusal) {
      setGroupRefusal({
        signature: groupSignature,
        message: refusal instanceof Error ? refusal.message : 'not supported',
      })
    }
  }, [groupSignature, groupRefused, activeGroupBy, listError, groupSummary.error])

  const collapsedKeySet = useMemo(() => new Set(collapsedKeys), [collapsedKeys])

  // Collapsing drops the group's rows from the selection so a bulk action never hits hidden rows.
  const onToggleCollapsed = useCallback(
    (key: string | null) => {
      if (!collapsedKeySet.has(key ?? EMPTY_GROUP_KEY)) {
        const hidden = [...groupKeyById].filter(([, rowKey]) => rowKey === key).map(([id]) => id)
        useSelectionStore.getState().deselectRows(tableId, hidden)
      }
      toggleCollapsed(key)
    },
    [collapsedKeySet, groupKeyById, tableId, toggleCollapsed]
  )

  const grouping = useMemo<GroupingProps | undefined>(() => {
    if (!activeGroupBy || !groupField) return undefined
    return {
      field: groupField,
      granularity: activeGroupBy.dateGranularity,
      keyForRow: (rowId) => groupKeyById.get(rowId) ?? null,
      orderedKeys: groupSummary.orderedKeys,
      summary: groupSummary.summary,
      hasMoreGroups: groupSummary.hasMoreGroups,
      hasMoreRows: !!hasNextPage,
      collapsedKeys: collapsedKeySet,
      onToggleCollapsed,
      presetForKey: (key) => groupPreset(groupField, key),
    }
  }, [
    activeGroupBy,
    groupField,
    groupKeyById,
    groupSummary.orderedKeys,
    groupSummary.summary,
    groupSummary.hasMoreGroups,
    hasNextPage,
    collapsedKeySet,
    onToggleCollapsed,
  ])

  const groupStatus = useMemo<GroupStatus | undefined>(() => {
    if (groupRefused) return { error: groupRefusal?.message }
    if (grouping?.hasMoreGroups) return { hasMoreGroups: true }
    return undefined
  }, [groupRefused, groupRefusal?.message, grouping?.hasMoreGroups])

  // "You created a record here and this view isn't showing it." Lives at this
  // level, not inside `DynamicTableFooter`, because that footer is table-only —
  // `dynamic-view.tsx` returns early for kanban and calendar before it renders —
  // and every view type can hide a fresh record.
  const createdNotInView = useCreatedNotInView({
    entityDefinitionId,
    filters: filtersForQuery,
    search,
    listIds,
  })

  const setFilters = useSetFilters(tableId)
  const clearFilters = useCallback(() => setFilters([]), [setFilters])

  // Publish what this view is showing — the merged filters, the sorting and the
  // loaded ids — so a detail page opened from any row can offer prev/next and a
  // switcher over the same list. This is the only place that holds all three
  // together, which is why no navigation call site has to be touched.
  useRecordListContextPublisher({
    entityDefinitionId,
    tableId,
    filters: filtersForQuery,
    search,
    sorting: sortingForQuery,
    viewId: activeViewId,
    label: listContextLabel ?? activeView?.name ?? resource?.plural,
    ids: listIds,
    enabled: publishListContext && isConfigReady,
  })

  const handleScrollToBottom = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !instancesLoading) {
      fetchNextPage()
    }
  }, [hasNextPage, isFetchingNextPage, instancesLoading, fetchNextPage])

  // RecordIds for the syncer. PrimaryFieldCell maintains its own
  // useFieldValue subscription, so the primary column is intentionally NOT
  // part of these columnIds — the syncer doesn't need to fetch it.
  const recordIds = useMemo(
    () => (entityDefinitionId ? records.map((r) => toRecordId(entityDefinitionId, r.id)) : []),
    [records, entityDefinitionId]
  )

  const { getValue } = useFieldValueSyncer({
    recordIds,
    columnVisibility: storeColumnVisibility ?? {},
    resourceFieldIds: columnIds,
    enabled: !!entityDefinitionId && columnIds.length > 0 && isConfigReady,
  })

  const deselect = useCallback(
    (rowIds: string[]) => useSelectionStore.getState().deselectRows(tableId, rowIds),
    [tableId]
  )

  useEffect(() => {
    if (!viewRef) return
    viewRef.current = { refresh, getValue, deselect, noteCreated: createdNotInView.noteCreated }
    return () => {
      if (viewRef.current?.refresh === refresh) viewRef.current = null
    }
  }, [viewRef, refresh, getValue, deselect, createdNotInView.noteCreated])

  const createEntityFieldColumn = useCallback(
    (field: ResourceField & { id: string }): ExtendedColumnDef<TRow> => {
      if (!entityDefinitionId) return { id: field.id } as ExtendedColumnDef<TRow>
      const resourceFieldId = toResourceFieldId(entityDefinitionId, toFieldId(field.id))
      const columnId = resourceFieldId

      const base: ExtendedColumnDef<TRow> = {
        id: columnId,
        accessorFn: () => undefined,
        header: field.name ?? field.label,
        fieldType: field.fieldType as FieldType,
        defaultVisible: field.showInTable ?? field.showInPanel !== false,
        icon: getIconForFieldType(field.fieldType!),
        enableSorting: field.fieldType !== 'RELATIONSHIP' && field.capabilities.sortable !== false,
        enableFiltering:
          field.fieldType !== 'RELATIONSHIP' && field.capabilities.filterable !== false,
        enableResizing: true,
        minSize: 100,
        size: field.fieldType === 'RELATIONSHIP' ? 180 : 150,
        cell: ({ row }) => (
          <CustomFieldCell
            recordId={toRecordId(entityDefinitionId, row.original.id)}
            columnId={columnId}
          />
        ),
      }

      const override = columnOverrides?.(field)
      // `ExtendedColumnDef` is a union (TanStack's `ColumnDef` arms), and a
      // spread of a union widens into a shape that matches no single arm —
      // `Object.assign` keeps the intersection instead.
      return override ? Object.assign({}, base, override) : base
    },
    [entityDefinitionId, columnOverrides]
  )

  // `primaryCellRender` closes over volatile callbacks (archive/delete handlers
  // built on react-query mutation objects + a non-memoized useConfirm), so its
  // identity changes on every render. Reading it through a ref keeps the column
  // defs — and therefore TanStack's cell objects, which are memoized on column
  // identity — referentially stable, so a row re-render (e.g. select-all) doesn't
  // rebuild and re-render every cell. The cell still invokes the latest fn.
  const primaryCellRenderRef = useRef(primaryCellRender)
  primaryCellRenderRef.current = primaryCellRender

  const columns: ExtendedColumnDef<TRow>[] = useMemo(() => {
    if (!entityDefinitionId) return []
    const primaryColumn: ExtendedColumnDef<TRow> | null = primaryField
      ? {
          id: toResourceFieldId(entityDefinitionId, toFieldId(primaryField.id)),
          accessorFn: () => undefined,
          header: primaryField.name ?? primaryField.label,
          primaryCell: true,
          fieldType: primaryField.fieldType,
          icon: getIconForFieldType(primaryField.fieldType!),
          enableSorting: true,
          enableResizing: true,
          enableHiding: false,
          minSize: 200,
          size: 300,
          cell: ({ row }) => primaryCellRenderRef.current(row.original),
        }
      : null

    const otherColumns = customFields
      .filter((f) => f.active !== false && f.id !== primaryField?.id)
      .map(createEntityFieldColumn)

    return primaryColumn ? [primaryColumn, ...otherColumns] : otherColumns
  }, [customFields, primaryField, createEntityFieldColumn, entityDefinitionId])

  // Persist per-user personalization (column widths/order/pinning + sparse
  // visibility delta) of the default (unnamed) table. No-ops for named views.
  useDefaultTablePersistence({
    tableId,
    columns,
    enabled: !!entityDefinitionId && isConfigReady,
  })

  if (isLoading) {
    if (embedded) {
      return (
        <div className='flex h-full items-center justify-center'>
          <Loader size='sm' title='Loading records...' subtitle='Please wait' />
        </div>
      )
    }
    return <MainPageLoading title='Loading records...' subtitle='Please wait' />
  }

  if (!resource || !entityDefinitionId) return null

  const tableBody = (
    <div className='flex-1 overflow-hidden rounded-lg bg-primary-50 dark:bg-background flex-col flex min-h-0'>
      <DynamicView
        data={records as TRow[]}
        className='h-full flex-1'
        tableId={tableId}
        bulkActions={bulkActions}
        renderSearch={renderSearchBar}
        columns={columns}
        enableSorting
        enableFiltering
        isLoading={instancesLoading || isLoadingRecords}
        onRowSelectionChange={onRowSelectionChange}
        showRowNumbers={false}
        importHref={importHref}
        namedImporters={namedImporters}
        onScrollToBottom={handleScrollToBottom}
        emptyState={emptyState}
        cellSelection={cellSelection}
        entityLabel={entityLabel ?? resource.label}
        onAddNew={onAddNew}
        onCardClick={onCardClick}
        onAddCard={onAddCard}
        entityDefinitionId={entityDefinitionId}
        selectedKanbanCardIds={selectedKanbanCardIds}
        onSelectedKanbanCardIdsChange={onSelectedKanbanCardIdsChange}
        grouping={grouping}
        groupStatus={groupStatus}>
        <DynamicTableFooter>
          <div className='flex items-center justify-between px-4 py-2 text-sm'>
            <div>
              {records.length}{' '}
              {records.length === 1 ? resource.label.toLowerCase() : resource.plural.toLowerCase()}
              {hasNextPage && <span className='ml-2'>(more available)</span>}
              {/* Sits next to the count on purpose: the count is exactly what a
                  dropped filter inflates. Renders nothing in the normal case. */}
              <DroppedFiltersNotice
                droppedConditions={droppedConditions}
                droppedConditionCount={droppedConditionCount}
                fields={resource.fields}
              />
            </div>
            {isFetchingNextPage && (
              <div className='flex items-center gap-2'>
                <div className='h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent' />
                <span>Loading more...</span>
              </div>
            )}
          </div>
        </DynamicTableFooter>
      </DynamicView>

      {/* Outside DynamicView on purpose: its table/kanban/calendar branches each
          return their own tree, and only the table one renders a footer. */}
      <CreatedNotInViewNotice
        count={createdNotInView.notShownCount}
        onClearFilters={viewFilters.length > 0 ? clearFilters : undefined}
        onDismiss={createdNotInView.dismiss}
      />
    </div>
  )

  return embedded ? (
    tableBody
  ) : (
    <MainPageContent dockedPanels={dockedPanels}>{tableBody}</MainPageContent>
  )
}
