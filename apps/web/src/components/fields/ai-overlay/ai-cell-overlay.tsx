// apps/web/src/components/fields/ai-overlay/ai-cell-overlay.tsx

'use client'

import type { FieldType } from '@auxx/database/types'
import type { RecordId } from '@auxx/lib/resources/client'
import type { FieldId } from '@auxx/types/field'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useFieldAiState } from '~/components/resources/hooks/use-field-values'
import { useSaveFieldValue } from '~/components/resources/hooks/use-save-field-value'
import type { AiCellState } from '~/components/resources/store/field-value-store'
import { AiGeneratingIndicator } from './ai-generating-indicator'
import { SparkleBadge } from './sparkle-badge'

interface AiCellOverlayProps {
  /** Full RecordId (entityDefinitionId:entityInstanceId). */
  recordId: RecordId
  /** Bare field id passed to `saveFieldValue` and the AI state lookup. */
  fieldId: FieldId
  /** Field type — needed for the save hook's typed-input path. */
  fieldType: FieldType
  /**
   * Optional pre-subscribed AI cell state (e.g. from `useFieldCellState`).
   * When passed (even as `undefined`), skips the duplicate `useFieldAiState`
   * subscription and canonical key computation.
   */
  aiState?: AiCellState
  /** Native cell renderer. The overlay layers chrome on top of this. */
  children: ReactNode
}

/**
 * Headless mutation trigger mounted lazily on first SparkleBadge click so idle
 * AI-enabled cells never instantiate `useSaveFieldValue`'s MutationObservers.
 */
function AiGenerateTrigger({
  recordId,
  fieldId,
  fieldType,
  seq,
}: {
  recordId: RecordId
  fieldId: FieldId
  fieldType: FieldType
  seq: number
}) {
  const { saveFieldValue } = useSaveFieldValue()
  const lastFiredSeqRef = useRef(0)

  useEffect(() => {
    if (seq === lastFiredSeqRef.current) return
    lastFiredSeqRef.current = seq
    saveFieldValue(recordId, fieldId, null, fieldType, { ai: true })
  }, [seq, recordId, fieldId, fieldType, saveFieldValue])

  return null
}

function AiCellOverlayInner({
  recordId,
  fieldId,
  fieldType,
  aiState,
  children,
}: AiCellOverlayProps) {
  const [generateSeq, setGenerateSeq] = useState(0)

  const status = aiState?.status
  const isGenerating = status === 'generating'

  const triggerGenerate = () => {
    setGenerateSeq((n) => n + 1)
  }

  return (
    <div className='relative group h-full w-full'>
      {!isGenerating && <div className='h-full w-full'>{children}</div>}

      {isGenerating && <AiGeneratingIndicator className='h-full pl-2 text-xs' />}

      <SparkleBadge
        metadata={aiState?.metadata}
        onClick={triggerGenerate}
        isGenerating={isGenerating}
        errorMessage={
          status === 'error'
            ? (aiState?.metadata?.errorMessage ?? 'AI generation failed')
            : undefined
        }
      />

      {generateSeq > 0 && (
        <AiGenerateTrigger
          recordId={recordId}
          fieldId={fieldId}
          fieldType={fieldType}
          seq={generateSeq}
        />
      )}
    </div>
  )
}

function AiCellOverlayWithStore(props: Omit<AiCellOverlayProps, 'aiState'>) {
  const aiState = useFieldAiState(props.recordId, props.fieldId)
  return <AiCellOverlayInner {...props} aiState={aiState} />
}

/**
 * Overlay wrapper for AI-enabled field cells. Reads the per-cell AI marker
 * from the field-value store (unless `aiState` is supplied by the caller) and
 * layers:
 *   - a shimmer while stage-1 is in flight or stage-2 is running
 *   - a top-left sparkle badge that carries the value/stale/generating/error
 *     state. Click re-runs generation.
 *
 * The caller is responsible for deciding whether the field is AI-enabled —
 * this overlay renders chrome unconditionally.
 */
export function AiCellOverlay(props: AiCellOverlayProps) {
  if ('aiState' in props) {
    return <AiCellOverlayInner {...props} />
  }
  return <AiCellOverlayWithStore {...props} />
}
