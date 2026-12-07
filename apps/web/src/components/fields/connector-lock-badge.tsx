// apps/web/src/components/fields/connector-lock-badge.tsx

'use client'

import type { CellSyncInfo } from '@auxx/lib/data-connectors/client'
import type { RecordId } from '@auxx/lib/resources/client'
import type { FieldId, FieldReference } from '@auxx/types/field'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@auxx/ui/components/dropdown-menu'
import { toastError } from '@auxx/ui/components/toast'
import { cn } from '@auxx/ui/lib/utils'
import { format } from 'date-fns'
import { Lock, PauseCircle, RefreshCw, Unplug } from 'lucide-react'
import { type MouseEvent, type PointerEvent, useState } from 'react'
import { Tooltip } from '~/components/global/tooltip'
import { useConnectorName } from '~/components/resources/hooks/use-connector-name'
import { useFieldValueStore } from '~/components/resources/store/field-value-store'
import { buildCanonicalFieldValueKey } from '~/components/resources/utils/canonicalize-field-ref'
import { api } from '~/trpc/react'

interface OwnedBadgeProps {
  /**
   * `owned`: the field/column is hard read-only (managed by the connector).
   * A lock, no menu.
   */
  mode: 'owned'
  /** Owning DataConnector id. */
  connectorId: string
  /**
   * The record's binding is flagged gone upstream (v12.1 Phase 5a): ISO of the flag,
   * read off the row's cell sync state. Owned columns carry no per-cell state of their
   * own, so the row passes it in. Omitted on a column header (no record).
   */
  removedUpstreamAt?: string | null
  className?: string
}

interface ContributingBadgeProps {
  /**
   * `contributing`: the cell is still editable but bound to a connector. The
   * icon opens a menu to pause or resume syncing this one field on this record.
   */
  mode: 'contributing'
  /** The cell's sync state from the field-value batch response. */
  sync: CellSyncInfo
  /**
   * The cell the menu acts on. Both omitted (a field-path cell, where the
   * bound record is not the row's record) renders the badge tooltip-only.
   */
  recordId?: RecordId
  fieldId?: FieldId
  /**
   * The field is multi-value (`options.multi`): the connector owns only its own
   * row, so the synced copy softens to "Some values synced by <connector>"
   * (the badge stays cell-grained in v1, no per-chip badges).
   */
  multi?: boolean
  className?: string
}

type ConnectorLockBadgeProps = OwnedBadgeProps | ContributingBadgeProps

/**
 * Inline ownership indicator for data-connector-managed fields/cells.
 *
 * - `owned`: a small lock icon with "Managed by <connector>". The column is
 *   read-only (provisioning already set `isUpdatable=false`).
 * - `contributing`: a small sync icon whose colour and copy follow the cell's
 *   sync state (synced, edited, paused), opening a menu that pauses or resumes
 *   the connector for this field on this record. The cell stays editable.
 *
 * In either mode, a record whose upstream copy the last crawl could not find
 * (`removedUpstreamAt`, v12.1 Phase 5a) swaps the icon for a red unplug and leads
 * the copy with "Removed upstream <date>": the record is still live and a human
 * decides on the connector page.
 *
 * The connector name resolves from the org-scoped connector list (deduped).
 * Renders a generic label until the name loads / if it can't be resolved.
 */
export function ConnectorLockBadge(props: ConnectorLockBadgeProps) {
  if (props.mode === 'owned') {
    return (
      <OwnedBadge
        connectorId={props.connectorId}
        removedUpstreamAt={props.removedUpstreamAt}
        className={props.className}
      />
    )
  }
  return (
    <ContributingBadge
      sync={props.sync}
      recordId={props.recordId}
      fieldId={props.fieldId}
      multi={props.multi}
      className={props.className}
    />
  )
}

/** "Removed upstream Sep 9, 2026" — the lead of every flagged badge's copy. */
function removedUpstreamLabel(iso: string): string {
  return `Removed upstream ${format(new Date(iso), 'PP')}`
}

function OwnedBadge({ connectorId, removedUpstreamAt, className }: Omit<OwnedBadgeProps, 'mode'>) {
  const name = useConnectorName(connectorId)
  const who = name ?? 'a data connector'
  if (removedUpstreamAt) {
    const content = `${removedUpstreamLabel(removedUpstreamAt)}, ${who} no longer has this record`
    return (
      <Tooltip content={content} side='top'>
        <Unplug className={cn('size-3 shrink-0 text-red-500', className)} aria-label={content} />
      </Tooltip>
    )
  }
  const content = `Managed by ${who}`
  return (
    <Tooltip content={content} side='top'>
      <Lock className={cn('size-3 shrink-0 text-neutral-400', className)} aria-label={content} />
    </Tooltip>
  )
}

const STATE_ICON = {
  synced: RefreshCw,
  edited: RefreshCw,
  paused: PauseCircle,
} as const

const STATE_COLOR = {
  synced: 'text-blue-400',
  edited: 'text-amber-500',
  paused: 'text-neutral-400',
} as const

function stopCellEditing(e: MouseEvent | PointerEvent) {
  // The badge sits inside a row / cell whose click starts editing. React
  // events bubble through portals too, so the menu content stops them as well.
  e.stopPropagation()
}

function buildContributingCopy(sync: CellSyncInfo, who: string, multi?: boolean): string {
  const removed = sync.removedUpstreamAt ?? null
  const stateCopy =
    sync.state === 'paused'
      ? `Sync paused for this field, ${who} will not change it`
      : sync.state === 'edited'
        ? `Edited here, ${who} will overwrite it on the next sync`
        : multi
          ? `Some values synced by ${who}, other values are kept`
          : `Synced by ${who}, may be overwritten on the next sync`
  return removed
    ? `${removedUpstreamLabel(removed)}, ${who} no longer has this record. ${stateCopy}`
    : stateCopy
}

function ContributingIcon({
  sync,
  label,
  className,
}: {
  sync: CellSyncInfo
  label: string
  className?: string
}) {
  const removed = sync.removedUpstreamAt ?? null
  const Icon = removed ? Unplug : STATE_ICON[sync.state]
  return (
    <Icon
      className={cn(
        'size-3 shrink-0',
        removed ? 'text-red-500' : STATE_COLOR[sync.state],
        className
      )}
      aria-label={label}
    />
  )
}

interface ContributingBadgeMenuProps {
  sync: CellSyncInfo
  recordId: RecordId
  fieldId: FieldId
  multi?: boolean
  className?: string
}

/**
 * Interactive dropdown menu + mutation + connector-name subscription, mounted
 * lazily on first click so idle synced table cells incur zero QueryObservers,
 * MutationObservers, or Radix menu/tooltip trees.
 */
function ContributingBadgeMenu({
  sync,
  recordId,
  fieldId,
  multi,
  className,
}: ContributingBadgeMenuProps) {
  const name = useConnectorName(sync.connectorId)
  const who = name ?? 'a data connector'
  const setManagedState = useFieldValueStore((s) => s.setManagedState)
  const setFieldPin = api.dataConnector.setFieldPin.useMutation()

  const content = buildContributingCopy(sync, who, multi)

  const setPinned = (pinned: boolean) => {
    setFieldPin.mutate(
      { recordId, fieldId, connectorId: sync.connectorId, pinned },
      {
        // Repaint THIS cell from the mutation's own answer. 🛑 Do not reinstate
        // `invalidateResource(recordId)` here: it DELETES every cached value,
        // AI marker and sync state on the record, so pausing one field
        // refetched every other cell — and when the new state was one the batch
        // read stays silent on (a cleared cell), the badge never came back.
        onSuccess: ({ sync: next }) => {
          const { key } = buildCanonicalFieldValueKey(
            recordId,
            fieldId as unknown as FieldReference
          )
          setManagedState(key, next)
        },
        onError: (error) =>
          toastError({
            title: 'Could not change sync for this field',
            description: error.message,
          }),
      }
    )
  }

  return (
    <DropdownMenu defaultOpen>
      <Tooltip content={content} side='top' allowInteraction>
        <DropdownMenuTrigger asChild>
          <button
            type='button'
            className='inline-flex shrink-0 items-center rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-ring'
            aria-label={content}
            onClick={stopCellEditing}
            onPointerDown={stopCellEditing}>
            <ContributingIcon sync={sync} label={content} className={className} />
          </button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent
        align='start'
        className='w-[240px]'
        onClick={stopCellEditing}
        onPointerDown={stopCellEditing}>
        {sync.state === 'paused' ? (
          <DropdownMenuItem
            disabled={setFieldPin.isPending}
            onSelect={() => setPinned(false)}
            className='flex-col items-start gap-0.5'>
            <span>Resume syncing</span>
            {!sync.willOverwrite && (
              <span className='text-xs text-muted-foreground'>
                Clear the value to let {who} fill it
              </span>
            )}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem disabled={setFieldPin.isPending} onSelect={() => setPinned(true)}>
            Stop syncing this field
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ContributingBadge({
  sync,
  recordId,
  fieldId,
  multi,
  className,
}: Omit<ContributingBadgeProps, 'mode'>) {
  const [hasInteracted, setHasInteracted] = useState(false)

  if (hasInteracted && recordId && fieldId) {
    return (
      <ContributingBadgeMenu
        sync={sync}
        recordId={recordId}
        fieldId={fieldId}
        multi={multi}
        className={className}
      />
    )
  }

  const content = buildContributingCopy(sync, 'a data connector', multi)

  if (!recordId || !fieldId) {
    return (
      <span className='inline-flex shrink-0 items-center' title={content}>
        <ContributingIcon sync={sync} label={content} className={className} />
      </span>
    )
  }

  return (
    <button
      type='button'
      title={content}
      className='inline-flex shrink-0 items-center rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-ring'
      aria-label={content}
      aria-haspopup='menu'
      aria-expanded={false}
      onClick={(e) => {
        stopCellEditing(e)
        setHasInteracted(true)
      }}
      onPointerDown={stopCellEditing}>
      <ContributingIcon sync={sync} label={content} className={className} />
    </button>
  )
}
