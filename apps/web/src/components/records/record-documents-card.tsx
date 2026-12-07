// apps/web/src/components/records/record-documents-card.tsx
'use client'

// `purchase_order:documents` / `vendor_bill:documents` / `return:documents` — the
// files that belong to this record (plans/purchasing/08-documents-on-records.md P21).
//
// Lives in `records/`, not `purchasing/`, because the third consumer is a return
// and the shape was never purchasing-specific: it is "one generated slot plus one
// uploads slot", which is what a PO, a vendor bill and an RMA each have. The
// component was already parameterised on the two attributes when returns arrived,
// so adopting it was a wrapper and a move, not a rewrite.
//
// Every field it renders is `showInPanel: false`, so this card is their ONLY
// surface. That is the point: the Details panel keeps showing business fields,
// and files get a row with a type icon, a name, a size and a preview — none of
// which a bare field row in a list of twenty does well.
//
// ONE FLAT LIST across both slots. The generated PDF sorts first and wears a lock;
// after that a bill's own document and its supporting paperwork read as one pile,
// which is how a person thinks about "the files on this bill". The two fields stay
// separate in the DATA (P18 — a later extraction pass has to know which file is the
// bill) and merge only here, in the presentation.

import { PermissionKey } from '@auxx/lib/permissions/client'
import type { ResourceField } from '@auxx/lib/resources/client'
import { parseRecordId, type RecordId } from '@auxx/lib/resources/client'
import { type FileRef, getFileRefDownloadUrl, parseFileRef } from '@auxx/types/file-ref'
import { Button } from '@auxx/ui/components/button'
import { toastError } from '@auxx/ui/components/toast'
import { TreeRow, TreeRowEmpty } from '@auxx/ui/components/tree-row'
import { TreeRowList } from '@auxx/ui/components/tree-row-list'
import { formatBytes } from '@auxx/utils/file'
import { Download, FileText, Lock, Paperclip, Plus, Trash2 } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { AttachmentPreview } from '~/components/attachments/attachment-preview'
import { parseFileOptions } from '~/components/custom-fields/ui/file-options-editor'
import { DrawerCardActions } from '~/components/drawers/drawer-card-actions'
import type { DrawerTabProps } from '~/components/drawers/drawer-tab-registry'
import { useFieldFileUpload } from '~/components/fields/inputs/hooks/use-field-file-upload'
import { FileSelectDialog } from '~/components/file-select/file-select-dialog'
import { FileIcon } from '~/components/files/utils/file-icon'
import { Tooltip } from '~/components/global/tooltip'
import { useResourceFields } from '~/components/resources'
import { useSystemValues } from '~/components/resources/hooks/use-system-values'
import { useAccess } from '~/providers/capabilities-provider'
import { api } from '~/trpc/react'

interface DocumentRow {
  /** `FieldValue.id` — what `removeFile` takes. */
  id: string
  ref: FileRef
  name: string
  mimeType: string | null
  size: number | null
  /** The generated PDF: no remove, no replace, and a lock in the secondary slot. */
  readOnly: boolean
  /** Which slot's `removeFile` owns this row. */
  remove?: (fieldValueId: string) => Promise<void>
}

/**
 * One slot's worth of upload state.
 *
 * `useFieldFileUpload` is per-field, so the card calls it once per slot and merges
 * the results. An absent field (an org that somehow has not run migration 112)
 * yields an empty `fieldRef`, which resolves to a store key nothing subscribes to
 * and therefore an empty `displayFiles` — the row simply does not appear. The Add
 * affordance is gated on the field existing, so nothing can write through a ref
 * that does not resolve.
 */
function useSlot(recordId: RecordId, field: ResourceField | undefined) {
  return useFieldFileUpload({
    recordId,
    fieldRef: field?.id ?? '',
    fileOptions: parseFileOptions(field?.options),
  })
}

function RecordDocumentsCard({
  recordId,
  primaryAttribute,
  attachmentsAttribute,
  emptyDescription,
  primaryAction,
}: DrawerTabProps & {
  primaryAttribute: string
  attachmentsAttribute: string
  /** One line under the empty state saying what belongs here. */
  emptyDescription: string
  /**
   * An action that PRODUCES the primary slot, for a generated document the user
   * asks for rather than one that appears as a side effect.
   *
   * A PO's PDF is minted by sending the order, so that card needs nothing here.
   * A return's evidence pack is not: somebody decides to fight a chargeback and
   * assembles it. Rendered beside Add, so it is reachable whether or not any
   * file exists yet.
   */
  primaryAction?: React.ReactNode
}) {
  const { entityDefinitionId } = parseRecordId(recordId)
  const { fields, isLoading } = useResourceFields(entityDefinitionId)

  // 🛑 SOMEBODY has to fetch these two, and on this record it is nobody else.
  //
  // `useFieldFileUpload` only SUBSCRIBES — it reads `useFieldValueStore` at the
  // canonical key and never issues a read of its own. Everywhere else that is
  // correct, because a FILE field input is rendered inside a panel or a grid that
  // has already fetched the row. This card is the exception: every field it
  // renders is `showInPanel: false` — that is the whole reason the card exists —
  // so the Details panel skips them and no other surface on the page asks for
  // them either.
  //
  // The result was a card that rendered "No documents" forever on records that
  // plainly had files. Observed on PO-0007 (a real 22,482-byte `PO-0007.pdf`) and
  // on PO-0010 (21,721 bytes, sent, `issued`) — both showed the empty state, and
  // the DB showed `purchase_order_pdf_asset` set on both. It reads as "the PDF
  // was never generated", which is a different and much more alarming bug than
  // the one it is.
  //
  // The fetch must go through the SAME canonical key the uploader subscribes with,
  // which is what `useSystemValues` resolving a systemAttribute gives us — an
  // ad-hoc read on a hand-built key populates a slot nothing is watching, exactly
  // as `use-field-file-upload.ts`'s own note describes.
  useSystemValues(recordId, [primaryAttribute, attachmentsAttribute], { autoFetch: true })

  const { primaryField, attachmentsField } = useMemo(() => {
    const byAttribute = new Map(
      fields.filter((f) => f.systemAttribute).map((f) => [f.systemAttribute as string, f])
    )
    return {
      primaryField: byAttribute.get(primaryAttribute),
      attachmentsField: byAttribute.get(attachmentsAttribute),
    }
  }, [fields, primaryAttribute, attachmentsAttribute])

  // 🛑 Read-only comes from the ONE capability every other surface reads —
  // `updatable === false`, the same question `toPanelField` asks for the Details
  // panel and `selectable-table-cell` asks for the grid. Deriving it any other way
  // here would make this card a second opinion on whether the generated PDF can be
  // replaced, and the answer that matters is the server's.
  const primaryReadOnly = primaryField?.capabilities?.updatable === false

  const primary = useSlot(recordId, primaryField)
  const attachments = useSlot(recordId, attachmentsField)

  // Preview and download BOTH sit behind `filesView`: the tRPC preview procedure
  // asserts it, and `/api/files/download/[fileId]` — the only URL the app has for
  // a FILE field's bytes — asserts it too. So a member without it can do neither,
  // and rendering the affordances would hand them buttons that 403. They still see
  // that the files exist, which is the same thing the field row would tell them.
  const { can } = useAccess()
  const canViewFiles = can(PermissionKey.filesView)

  const [openRefs, setOpenRefs] = useState<ReadonlySet<string>>(() => new Set())
  const toggleOpen = useCallback((ref: string) => {
    setOpenRefs((current) => {
      const next = new Set(current)
      if (!next.delete(ref)) next.add(ref)
      return next
    })
  }, [])

  const rows = useMemo<DocumentRow[]>(
    () => [
      ...primary.displayFiles.map((f) => ({
        id: f.id,
        ref: f.ref,
        name: f.name,
        mimeType: f.mimeType,
        size: f.size,
        readOnly: primaryReadOnly,
        remove: primaryReadOnly ? undefined : primary.removeFile,
      })),
      ...attachments.displayFiles.map((f) => ({
        id: f.id,
        ref: f.ref,
        name: f.name,
        mimeType: f.mimeType,
        size: f.size,
        readOnly: false,
        remove: attachments.removeFile,
      })),
    ],
    [
      primary.displayFiles,
      primary.removeFile,
      attachments.displayFiles,
      attachments.removeFile,
      primaryReadOnly,
    ]
  )

  // An in-flight upload owns a row before its value lands, so the list does not sit
  // empty while a file is going up.
  const uploading = [...primary.uploadingFiles, ...attachments.uploadingFiles]

  // The writable slot the Add button targets: a bill's own document while it is
  // empty (single-valued, so it replaces), otherwise the attachments list.
  const addTarget =
    !primaryReadOnly && primaryField && primary.displayFiles.length === 0 ? primary : attachments
  const addTargetField = addTarget === primary ? primaryField : attachmentsField

  // No early return on an empty card: the uploads slot is something a person can
  // always DO something with, so the section stays put and offers Add rather than
  // vanishing until the first file lands. Migration 167 gives every def this card
  // serves an attachments field, so `addTargetField` is only ever absent mid-fetch.
  const isEmpty = rows.length === 0 && uploading.length === 0

  return (
    <>
      {(addTargetField || primaryAction) && (
        <DrawerCardActions>
          {primaryAction}
          {addTargetField && (
            <Button variant='ghost' size='xs' onClick={addTarget.openNativeFilePicker}>
              <Plus /> Add
            </Button>
          )}
        </DrawerCardActions>
      )}

      {isEmpty ? (
        // `TreeRowEmpty` rather than a bare `EmptySection`: it is horizontal and
        // carries the row indent, so a section that fills up later does not shift
        // the layout under the cursor. `loading` covers the first paint, where
        // "no documents" and "not asked yet" look identical and only one of them
        // is true.
        <TreeRowEmpty
          icon={<Paperclip className='size-4' />}
          {...(isLoading
            ? { loading: true as const }
            : { title: 'No documents', description: emptyDescription })}
        />
      ) : (
        // No `loading` here: this branch only renders once there is something to
        // show, and the empty branch above owns the first paint. Leaving it in
        // would stack two skeletons on top of an in-flight upload's own rows.
        <TreeRowList
          items={rows}
          getKey={(row) => row.id}
          visibleLimit={6}
          showMoreIcon={<Paperclip className='size-4 text-muted-foreground' />}
          renderRow={(row) => (
            <DocumentTreeRow
              row={row}
              canViewFiles={canViewFiles}
              isOpen={openRefs.has(row.ref)}
              onToggleOpen={() => toggleOpen(row.ref)}
            />
          )}
        />
      )}

      {uploading.map((file) => (
        <TreeRow
          key={file.id}
          icon={<FileIcon mimeType={file.mimeType ?? undefined} className='size-4 text-gray-500' />}
          title={file.name}
          secondary={
            <span className='text-muted-foreground text-xs'>
              {file.progress !== undefined ? `${Math.round(file.progress)}%` : 'Uploading…'}
            </span>
          }
        />
      ))}

      {addTargetField && addTarget.browseOpen && (
        <FileSelectDialog
          open={addTarget.browseOpen}
          onOpenChange={addTarget.setBrowseOpen}
          onFilesSelected={addTarget.handleBrowseFilesSelected}
          allowMultiple={parseFileOptions(addTargetField.options).allowMultiple}
          maxSelection={addTarget.remainingSlots}
          title='Select files'
          confirmText='Attach'
        />
      )}
    </>
  )
}

function DocumentTreeRow({
  row,
  canViewFiles,
  isOpen,
  onToggleOpen,
}: {
  row: DocumentRow
  canViewFiles: boolean
  isOpen: boolean
  onToggleOpen: () => void
}) {
  // `asset:<id>` / `file:<id>` maps straight onto `AttachmentPreview`'s
  // `type` + `id` — the two halves of a FileRef are exactly its two props.
  const { sourceType, id } = parseFileRef(row.ref)

  return (
    <TreeRow
      icon={<FileIcon mimeType={row.mimeType ?? undefined} className='size-4 text-gray-500' />}
      title={row.name}
      secondary={
        <span className='flex items-center gap-1.5 text-muted-foreground text-xs'>
          {row.size !== null && <span>{formatBytes(row.size)}</span>}
          {row.readOnly && (
            <Tooltip content='Generated automatically — replaced each time this document is sent'>
              <Lock className='size-3' />
            </Tooltip>
          )}
        </span>
      }
      expandable={canViewFiles}
      isOpen={isOpen}
      onToggleOpen={canViewFiles ? onToggleOpen : undefined}
      actions={
        <>
          {canViewFiles && (
            <Tooltip content='Download'>
              <Button variant='ghost' size='icon-xs' asChild>
                <a href={`${getFileRefDownloadUrl(row.ref)}?download=1`} download={row.name}>
                  <Download />
                </a>
              </Button>
            </Tooltip>
          )}
          {row.remove && (
            <Tooltip content='Remove'>
              <Button variant='ghost' size='icon-xs' onClick={() => row.remove?.(row.id)}>
                <Trash2 />
              </Button>
            </Tooltip>
          )}
        </>
      }>
      {/* Children only render while open (`BaseTreeRow`), so a collapsed row never
          asks for a presigned URL. */}
      <div className='py-2 pl-6'>
        <AttachmentPreview
          type={sourceType}
          id={id}
          knownMimeType={row.mimeType ?? undefined}
          filename={row.name}
          height={360}
        />
      </div>
    </TreeRow>
  )
}

/**
 * The PO's own PDF plus whatever the vendor sent back.
 *
 * The generated row appears only once a PDF exists — for a PO that means once it
 * has been sent or previewed. Before that the card is just the attachments.
 */
export function PurchaseOrderDocumentsCard(props: DrawerTabProps) {
  return (
    <RecordDocumentsCard
      {...props}
      primaryAttribute='purchase_order_pdf_asset'
      attachmentsAttribute='purchase_order_attachments'
      emptyDescription='The PDF appears here once this order is sent.'
    />
  )
}

/**
 * The quote's paper. The generated slot is the quote PDF, minted by sending or
 * previewing the quote; the uploads slot is what the customer sent back.
 */
export function QuoteDocumentsCard(props: DrawerTabProps) {
  return (
    <RecordDocumentsCard
      {...props}
      primaryAttribute='quote_pdf_asset'
      attachmentsAttribute='quote_attachments'
      emptyDescription='The PDF appears here once this quote is sent.'
    />
  )
}

/** The invoice PDF plus the paperwork that backs the amount billed. */
export function InvoiceDocumentsCard(props: DrawerTabProps) {
  return (
    <RecordDocumentsCard
      {...props}
      primaryAttribute='invoice_pdf_asset'
      attachmentsAttribute='invoice_attachments'
      emptyDescription='The PDF appears here once this invoice is sent.'
    />
  )
}

/** The credit memo PDF plus the evidence for why the credit was given. */
export function CreditMemoDocumentsCard(props: DrawerTabProps) {
  return (
    <RecordDocumentsCard
      {...props}
      primaryAttribute='credit_memo_pdf_asset'
      attachmentsAttribute='credit_memo_attachments'
      emptyDescription='The PDF appears here once this memo is sent.'
    />
  )
}

/** The supplier's credit note as received, plus the generated PDF. */
export function VendorCreditDocumentsCard(props: DrawerTabProps) {
  return (
    <RecordDocumentsCard
      {...props}
      primaryAttribute='vendor_credit_document'
      attachmentsAttribute='vendor_credit_attachments'
      emptyDescription="The supplier's credit note goes here."
    />
  )
}

/**
 * The deposit slip plus what the bank handed back.
 *
 * The slip is INTERNAL — `money/send-email.ts` refuses to mail it — so unlike the
 * quote/invoice/memo cards above, its generated row appears on download rather
 * than on send.
 */
export function BankDepositDocumentsCard(props: DrawerTabProps) {
  return (
    <RecordDocumentsCard
      {...props}
      primaryAttribute='bank_deposit_pdf_asset'
      attachmentsAttribute='bank_deposit_attachments'
      emptyDescription='The slip appears here once it is generated.'
    />
  )
}

/**
 * The bill's paper.
 *
 * `document` is a single slot on purpose (P18) — it is what a later extraction pass
 * parses, and "the first element of the attachments array" is a convention that
 * survives exactly until somebody reorders. Nothing renders INTO it, so unlike the
 * PO's generated slot it is fully user-writable.
 */
export function VendorBillDocumentsCard(props: DrawerTabProps) {
  return (
    <RecordDocumentsCard
      {...props}
      primaryAttribute='vendor_bill_document'
      attachmentsAttribute='vendor_bill_attachments'
      emptyDescription="Add the vendor's invoice and anything that came with it."
    />
  )
}

/**
 * What came back, and the pack that argues about it.
 *
 * The generated slot is the EVIDENCE PACK (plans/money/tasks/54-returns.md §7) —
 * `updatable: false`, written only by the generator, so it lands read-only with a
 * lock exactly as the PO's PDF does. It appears once somebody generates it.
 *
 * 🔑 The uploads slot is the dock intake (§8). An unannounced pallet arrives with
 * no RMA and no email, and the warehouse photographs the shipping label to find
 * out whose it is; `contact` stays null until someone reads those photos. So this
 * card is not decoration on a return, it is how the 15% case gets identified at
 * all — which is why `return_photos` is `showInPanel: false` and lives here
 * rather than as one more row in Details.
 */
export function ReturnDocumentsCard(props: DrawerTabProps) {
  return (
    <RecordDocumentsCard
      {...props}
      primaryAttribute='return_evidence_pack_asset'
      attachmentsAttribute='return_photos'
      emptyDescription='Photograph the shipping label, the pallet and the packaging.'
      primaryAction={<GenerateEvidencePackButton recordId={props.recordId} />}
    />
  )
}

/**
 * Assemble the chargeback pack (plans/money/tasks/54-returns.md section 7).
 *
 * Deliberately re-runnable: a return accumulates evidence for weeks - the
 * pallet arrives, then the inspection, then the memo - so the pack is generated
 * whenever somebody needs the current one, not once. The content hash makes an
 * unchanged return a cache hit and a changed one versions the same asset, so
 * pressing this twice costs nothing and leaves one file.
 */
function GenerateEvidencePackButton({ recordId }: { recordId: RecordId }) {
  const utils = api.useUtils()
  const generate = api.return.generateEvidencePack.useMutation({
    onSuccess: () => {
      void utils.record.getById.invalidate({ recordId })
    },
    onError: (error) => {
      toastError({ title: 'Error generating evidence pack', description: error.message })
    },
  })

  return (
    <Button
      variant='ghost'
      size='xs'
      loading={generate.isPending}
      loadingText='Generating...'
      onClick={() => generate.mutate({ returnRecordId: recordId })}>
      <FileText /> Evidence pack
    </Button>
  )
}
