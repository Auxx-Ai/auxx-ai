// apps/web/src/components/workflow/nodes/core/answer/panel.tsx

'use client'

import { getComposerCapabilities } from '@auxx/lib/channels/client'
import { Alert, AlertDescription, AlertTitle } from '@auxx/ui/components/alert'
import { Button } from '@auxx/ui/components/button'
import { Label } from '@auxx/ui/components/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@auxx/ui/components/select'
import { useStore } from '@xyflow/react'
import type React from 'react'
import { memo, useCallback, useMemo, useState } from 'react'
import { channelLabel } from '~/components/channels/channel-label'
import { useChannelStore, useSendableChannels } from '~/components/channels/store/channel-store'
import { getIntegrationIcon } from '~/components/mail/mail-status-config'
import { IntegrationPicker } from '~/components/pickers/integration-picker'
import { useNodeCrud, useReadOnly } from '~/components/workflow/hooks'
import {
  ErrorHandlingSection,
  type ErrorStrategyUpdate,
} from '~/components/workflow/nodes/shared/error-handling-section'
import { BaseType, VAR_MODE } from '~/components/workflow/types'
import Field from '~/components/workflow/ui/field'
import {
  VarEditor,
  VarEditorField,
  VarEditorFieldRow,
  varEditorText,
} from '~/components/workflow/ui/input-editor/var-editor'
import { VarEditorArray } from '~/components/workflow/ui/input-editor/var-editor-array'
import { Editor } from '~/components/workflow/ui/prompt-editor'
import Section from '~/components/workflow/ui/section'
import { BasePanel } from '../../shared/base/base-panel'
import { AutoResolveBadge } from './components/auto-resolve-badge'
import { replyProviders } from './reply-providers'
import { validateAnswerConfig } from './schema'
import type { AnswerNodeData } from './types'

interface AnswerPanelProps {
  nodeId: string
  data: AnswerNodeData
}

/**
 * Configuration panel for the Answer node
 */
export const AnswerPanel: React.FC<AnswerPanelProps> = memo(({ nodeId, data }) => {
  const { isReadOnly } = useReadOnly()
  const { inputs: nodeData, setInputs: setNodeData } = useNodeCrud<AnswerNodeData>(nodeId, data)
  const [showValidation, setShowValidation] = useState(false)
  const [channelsOpen, setChannelsOpen] = useState(false)

  // Read channels from the hydrated store
  const integrations = useChannelStore((s) => s.channels)

  // Find selected integration
  const selectedIntegration = useMemo(() => {
    if (!nodeData.integrationId) return null
    return integrations.find((i) => i.id === nodeData.integrationId)
  }, [nodeData.integrationId, integrations])

  // A reply goes out on whichever channel its trigger listens to
  const replyKey = useStore((s) =>
    nodeData.messageType === 'new'
      ? ''
      : replyProviders(nodeData.recordId, s.nodes, integrations).join()
  )
  const possible =
    nodeData.messageType === 'new'
      ? selectedIntegration
        ? [getComposerCapabilities(selectedIntegration.provider)]
        : []
      : replyKey.split(',').map((provider) => getComposerCapabilities(provider))
  const lacks = (key: 'subject' | 'ccBcc' | 'attachments') =>
    possible.filter((c) => c?.[key] === false).length
  const isNever = (count: number) => possible.length > 0 && count === possible.length
  const isPhone = possible.length > 0 && possible.every((c) => c?.recipientModel === 'phone')
  const hasSubject = !isNever(lacks('subject'))
  const hasCc = !isNever(lacks('ccBcc'))
  const canAttach = !isNever(lacks('attachments'))
  const hasFiles = !!nodeData.attachmentFiles?.length

  // Only channels that can start a conversation, plus the one already chosen
  const sendable = useSendableChannels()
  const pickable =
    selectedIntegration && !sendable.includes(selectedIntegration)
      ? [selectedIntegration, ...sendable]
      : sendable

  const handleChannelChange = (integrationId?: string) => {
    const next = integrations.find((i) => i.id === integrationId)
    const nextModel = next && getComposerCapabilities(next.provider)?.recipientModel
    // Email addresses are no use on a phone channel, and the other way round
    const keepTo = !possible[0] || possible[0].recipientModel === nextModel
    setNodeData({
      ...nodeData,
      integrationId,
      ...(!keepTo && { to: [], toModes: [] }),
    })
    if (!showValidation) setShowValidation(true)
  }

  // Validation
  const validationResult = useMemo(() => validateAnswerConfig(nodeData), [nodeData])

  const isReplyMode = nodeData.messageType === 'reply' || nodeData.messageType === 'replyAll'

  // Validation helper functions
  const getFieldErrorMessage = useCallback(
    (field: string): string | undefined => {
      const error = validationResult.errors.find((e) => e.field === field)
      return error?.message
    },
    [validationResult.errors]
  )

  const hasFieldErrorOfType = useCallback(
    (field: string, type: 'error' | 'warning'): boolean => {
      const error = validationResult.errors.find((e) => e.field === field)
      return error?.type === type
    },
    [validationResult.errors]
  )

  // Handler functions
  const handleMessageTypeChange = useCallback(
    (value: 'new' | 'reply' | 'replyAll') => {
      setNodeData({
        ...nodeData,
        messageType: value,
        // Clear type-specific fields when switching
        integrationId: value === 'new' ? nodeData.integrationId : undefined,
        recordId: value !== 'new' ? nodeData.recordId : undefined,
        // Default auto-resolve for reply modes
        ...(value !== 'new' && {
          toIsAuto: nodeData.toIsAuto ?? true,
          ccIsAuto: nodeData.ccIsAuto ?? true,
          bccIsAuto: nodeData.bccIsAuto ?? true,
          subjectIsAuto: nodeData.subjectIsAuto ?? true,
        }),
      })
    },
    [nodeData, setNodeData]
  )

  const handleTextChange = useCallback(
    (value: string) => {
      setNodeData({ ...nodeData, text: value })
    },
    [nodeData, setNodeData]
  )

  const handleErrorStrategyChange = useCallback(
    (update: ErrorStrategyUpdate) => setNodeData({ ...nodeData, ...update }),
    [nodeData, setNodeData]
  )

  const testBehavior = nodeData.test_behavior || 'default'

  const handleTestBehaviorChange = useCallback(
    (value: string) => {
      setNodeData({
        ...nodeData,
        test_behavior: value as AnswerNodeData['test_behavior'],
      })
    },
    [nodeData, setNodeData]
  )

  return (
    <BasePanel title='Answer Configuration' nodeId={nodeId} data={data}>
      {/* Section 1: General Configuration */}
      <Section
        title='General'
        description='Configure message type and recipients'
        isRequired
        actions={
          <Select
            value={nodeData.messageType || 'reply'}
            onValueChange={handleMessageTypeChange}
            disabled={isReadOnly}>
            <SelectTrigger className='w-32' size='xs' variant='ghost'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='new'>New Message</SelectItem>
              <SelectItem value='reply'>Reply</SelectItem>
              <SelectItem value='replyAll'>Reply All</SelectItem>
            </SelectContent>
          </Select>
        }>
        {/* Email Fields and conditional fields */}
        <VarEditorField className='p-0'>
          <VarEditorFieldRow
            className=''
            title='Save as draft'
            description='Create a draft instead of sending immediately'
            type={BaseType.BOOLEAN}>
            <VarEditor
              nodeId={nodeId}
              value={nodeData.saveAsDraft ?? false}
              onChange={(value, isConstantMode) => {
                const fieldModes = { ...nodeData.fieldModes, saveAsDraft: isConstantMode }
                setNodeData({
                  ...nodeData,
                  saveAsDraft: value === true || value === 'true',
                  fieldModes,
                })
              }}
              fieldOptions={{ variant: 'switch' }}
              varType={BaseType.BOOLEAN}
              mode={VAR_MODE.PICKER}
              allowedTypes={[BaseType.BOOLEAN]}
              allowConstant
              isConstantMode={nodeData.fieldModes?.saveAsDraft ?? true}
              hideClearButton
            />
          </VarEditorFieldRow>

          {nodeData.messageType === 'new' && (
            <VarEditorFieldRow
              className=''
              title='Channel'
              description='Channel to send from'
              type={BaseType.STRING}
              isRequired
              validationError={showValidation ? getFieldErrorMessage('integrationId') : undefined}
              validationType={hasFieldErrorOfType('integrationId', 'error') ? 'error' : 'warning'}>
              <IntegrationPicker
                open={channelsOpen}
                onOpenChange={setChannelsOpen}
                selected={nodeData.integrationId ? [nodeData.integrationId] : []}
                onChange={(selected) => handleChannelChange(selected[0])}
                integrations={pickable}
                allowMultiple={false}>
                <Button variant='outline' size='xs'>
                  {selectedIntegration ? (
                    <>
                      {getIntegrationIcon(selectedIntegration.provider)}
                      {selectedIntegration.name || channelLabel(selectedIntegration)}
                    </>
                  ) : (
                    'Select channel'
                  )}
                </Button>
              </IntegrationPicker>
            </VarEditorFieldRow>
          )}

          {isReplyMode && (
            <VarEditorFieldRow
              className=''
              title='Reply To'
              description='Select Thread or Message to reply to'
              type={BaseType.RELATION}
              isRequired
              validationError={showValidation ? getFieldErrorMessage('recordId') : undefined}
              validationType={hasFieldErrorOfType('recordId', 'error') ? 'error' : 'warning'}
              onClear={
                nodeData.recordId
                  ? () => {
                      setNodeData({ ...nodeData, recordId: '' })
                      if (!showValidation) setShowValidation(true)
                    }
                  : undefined
              }>
              <VarEditor
                nodeId={nodeId}
                value={nodeData.recordId || ''}
                onChange={(value) => {
                  setNodeData({ ...nodeData, recordId: varEditorText(value) })
                  if (!showValidation) setShowValidation(true)
                }}
                varType={BaseType.RELATION}
                allowedTypes={[BaseType.RELATION, BaseType.STRING]}
                mode={VAR_MODE.PICKER}
                placeholder='Select Thread or Message'
                allowConstant={false}
                hideClearButton
              />
            </VarEditorFieldRow>
          )}

          {/* Subject field */}
          {hasSubject && (
            <VarEditorFieldRow
              title='Subject'
              description={
                isReplyMode
                  ? 'Email subject line (auto-resolves to Re: thread subject)'
                  : 'Email subject line (required)'
              }
              type={BaseType.STRING}
              isRequired={nodeData.messageType === 'new'}
              validationError={showValidation ? getFieldErrorMessage('subject') : undefined}
              validationType={hasFieldErrorOfType('subject', 'error') ? 'error' : 'warning'}
              onClear={
                nodeData.subject && (!isReplyMode || nodeData.subjectIsAuto === false)
                  ? () => {
                      setNodeData({ ...nodeData, subject: '' })
                      if (!showValidation) setShowValidation(true)
                    }
                  : undefined
              }>
              <div className='relative flex items-center'>
                {isReplyMode && (
                  <div className='shrink-0 me-0.5 z-10 @sm:absolute @sm:right-full @sm:top-1/2 @sm:-translate-y-1/2'>
                    <AutoResolveBadge
                      isAuto={nodeData.subjectIsAuto ?? true}
                      onChange={(isAuto) => setNodeData({ ...nodeData, subjectIsAuto: isAuto })}
                    />
                  </div>
                )}
                {!isReplyMode || nodeData.subjectIsAuto === false ? (
                  <VarEditor
                    nodeId={nodeId}
                    value={nodeData.subject || ''}
                    onChange={(value) => {
                      setNodeData({ ...nodeData, subject: varEditorText(value) })
                      if (!showValidation) setShowValidation(true)
                    }}
                    varType={BaseType.STRING}
                    allowedTypes={[BaseType.STRING]}
                    mode={VAR_MODE.RICH}
                    placeholder='Enter subject or use variables'
                    allowConstant={true}
                    hideClearButton
                  />
                ) : (
                  <span className='flex h-8 items-center text-xs text-muted-foreground px-2'>
                    Auto resolved
                  </span>
                )}
              </div>
            </VarEditorFieldRow>
          )}

          {/* To field */}
          <VarEditorFieldRow
            className=''
            title='To'
            description={isPhone ? 'Phone numbers to text' : 'Email recipients'}
            type={isPhone ? BaseType.PHONE : BaseType.EMAIL}
            isRequired={nodeData.messageType === 'new' || nodeData.toIsAuto === false}
            validationError={showValidation ? getFieldErrorMessage('to') : undefined}
            validationType={hasFieldErrorOfType('to', 'error') ? 'error' : 'warning'}>
            <div className='relative flex items-center'>
              {isReplyMode && (
                <div className='shrink-0 me-0.5 z-10 @sm:absolute @sm:right-full @sm:top-1/2 @sm:-translate-y-1/2'>
                  <AutoResolveBadge
                    isAuto={nodeData.toIsAuto ?? true}
                    onChange={(isAuto) => setNodeData({ ...nodeData, toIsAuto: isAuto })}
                  />
                </div>
              )}
              {!isReplyMode || nodeData.toIsAuto === false ? (
                <VarEditorArray
                  value={nodeData.to || []}
                  onChange={(values, modes) => {
                    setNodeData({ ...nodeData, to: values, toModes: modes })
                    if (!showValidation) setShowValidation(true)
                  }}
                  modes={nodeData.toModes}
                  varType={isPhone ? BaseType.PHONE : BaseType.EMAIL}
                  nodeId={nodeId}
                  disabled={isReadOnly}
                  allowConstant={true}
                  placeholder={
                    isPhone ? 'Enter number or select variable' : 'Enter email or select variable'
                  }
                  placeholderConstant={isPhone ? 'Enter phone number' : 'Enter email address'}
                />
              ) : (
                <span className='flex h-8 items-center text-xs text-muted-foreground px-2'>
                  Auto resolved
                </span>
              )}
            </div>
          </VarEditorFieldRow>

          {hasCc && (
            <>
              {/* CC field */}
              <VarEditorFieldRow
                className=''
                title='CC'
                description='Carbon copy recipients'
                type={BaseType.EMAIL}>
                <div className='relative flex items-center'>
                  {isReplyMode && (
                    <div className='shrink-0 me-0.5 z-10 @sm:absolute @sm:right-full @sm:top-1/2 @sm:-translate-y-1/2'>
                      <AutoResolveBadge
                        isAuto={nodeData.ccIsAuto ?? true}
                        onChange={(isAuto) => setNodeData({ ...nodeData, ccIsAuto: isAuto })}
                      />
                    </div>
                  )}
                  {!isReplyMode || nodeData.ccIsAuto === false ? (
                    <VarEditorArray
                      value={nodeData.cc || []}
                      onChange={(values, modes) =>
                        setNodeData({ ...nodeData, cc: values, ccModes: modes })
                      }
                      modes={nodeData.ccModes}
                      varType={BaseType.EMAIL}
                      nodeId={nodeId}
                      disabled={isReadOnly}
                      allowConstant={true}
                      placeholder='Enter email or select variable'
                      placeholderConstant='Enter email address'
                    />
                  ) : (
                    <span className='flex h-8 items-center text-xs text-muted-foreground px-2'>
                      Auto resolved
                    </span>
                  )}
                </div>
              </VarEditorFieldRow>

              {/* BCC field */}
              <VarEditorFieldRow
                title='BCC'
                description='Blind carbon copy recipients'
                type={BaseType.EMAIL}>
                <div className='relative flex items-center'>
                  {isReplyMode && (
                    <div className='shrink-0 me-0.5 z-10 @sm:absolute @sm:right-full @sm:top-1/2 @sm:-translate-y-1/2'>
                      <AutoResolveBadge
                        isAuto={nodeData.bccIsAuto ?? true}
                        onChange={(isAuto) => setNodeData({ ...nodeData, bccIsAuto: isAuto })}
                      />
                    </div>
                  )}
                  {!isReplyMode || nodeData.bccIsAuto === false ? (
                    <VarEditorArray
                      value={nodeData.bcc || []}
                      onChange={(values, modes) =>
                        setNodeData({ ...nodeData, bcc: values, bccModes: modes })
                      }
                      modes={nodeData.bccModes}
                      varType={BaseType.EMAIL}
                      nodeId={nodeId}
                      disabled={isReadOnly}
                      allowConstant={true}
                      placeholder='Enter email or select variable'
                      placeholderConstant='Enter email address'
                    />
                  ) : (
                    <span className='flex h-8 items-center text-xs text-muted-foreground px-2'>
                      Auto resolved
                    </span>
                  )}
                </div>
              </VarEditorFieldRow>
            </>
          )}
        </VarEditorField>
        {hasSubject && lacks('subject') > 0 && (
          <p className='pt-2 text-xs text-muted-foreground'>
            Subject, CC and BCC are only used when the reply goes out by email.
          </p>
        )}
      </Section>

      {/* Section 2: Message Content */}
      <Section title='Message' description='Compose your message' isRequired>
        <Editor
          title={<Label className='text-sm font-medium'>Message</Label>}
          value={nodeData.text || ''}
          onChange={handleTextChange}
          nodeId={nodeId}
          placeholder='Enter message content'
          readOnly={isReadOnly}
          minHeight={200}
        />
        {(canAttach || hasFiles) && (
          <Field title='Attachments' className='pt-2'>
            <VarEditorField className='rounded-lg min-h-9'>
              <VarEditorArray
                value={nodeData.attachmentFiles || []}
                onChange={(values, modes) =>
                  setNodeData({ ...nodeData, attachmentFiles: values, attachmentFilesModes: modes })
                }
                modes={nodeData.attachmentFilesModes}
                varType={BaseType.FILE}
                nodeId={nodeId}
                disabled={isReadOnly}
                allowConstant={true}
                placeholder='Select files or use variable'
                placeholderConstant='Select files...'
              />
            </VarEditorField>
            {hasFiles && lacks('attachments') > 0 && (
              <p className='pt-2 text-xs text-bad-500'>
                {canAttach
                  ? 'The step fails if the reply goes out on a channel that cannot send files.'
                  : 'This channel cannot send files. Remove them, or the step will fail.'}
              </p>
            )}
          </Field>
        )}
      </Section>

      <ErrorHandlingSection
        nodeId={nodeId}
        nodeType='answer'
        errorStrategy={nodeData.error_strategy}
        onChange={handleErrorStrategyChange}
      />

      {/* Section 3: Test Mode */}
      <Section
        title='Test Mode'
        description='Send behavior during testing and review'
        initialOpen={false}
        open={testBehavior !== 'default'}
        collapsible={testBehavior !== 'default'}
        className={testBehavior !== 'default' ? undefined : '[&_[data-slot=section]]:pb-0'}
        actions={
          <Select
            value={testBehavior}
            onValueChange={handleTestBehaviorChange}
            disabled={isReadOnly}>
            <SelectTrigger size='sm' variant='transparent'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='default'>Default (dry run during test runs)</SelectItem>
              <SelectItem value='live'>Live</SelectItem>
              <SelectItem value='dry_run'>Dry run (never send)</SelectItem>
              <SelectItem value='draft'>Draft</SelectItem>
            </SelectContent>
          </Select>
        }>
        {testBehavior === 'live' && (
          <Alert variant='blue'>
            <AlertTitle>Live Mode</AlertTitle>
            <AlertDescription>
              Test runs of this workflow will send real messages from the connected channel.
            </AlertDescription>
          </Alert>
        )}
        {(testBehavior === 'dry_run' || testBehavior === 'draft') && (
          <Alert variant='warning'>
            <AlertTitle>{testBehavior === 'draft' ? 'Draft Mode' : 'Dry Run Mode'}</AlertTitle>
            <AlertDescription>
              {testBehavior === 'draft'
                ? 'Replies are saved as drafts on the thread instead of being sent (even in live runs) until this is set back to Default.'
                : 'This node will not send real messages (even in live runs) until this is set back to Default.'}
            </AlertDescription>
          </Alert>
        )}
      </Section>
    </BasePanel>
  )
})
