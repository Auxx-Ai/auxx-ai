// packages/lib/src/workflow-engine/nodes/action-nodes/answer.ts

import { database, schema } from '@auxx/database'
import { IdentifierType, ParticipantRole } from '@auxx/database/enums'
import type { DraftAttachment } from '@auxx/types/draft'
import type { RecordId } from '@auxx/types/resource'
import { getDefinitionId, getInstanceId, isRecordId } from '@auxx/types/resource'
import { formatPhoneNumber } from '@auxx/utils'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { getComposerCapabilities, identifierTypeForProvider } from '../../../channels/capabilities'
import { DraftService } from '../../../drafts/draft-service'
import { MessageSenderService } from '../../../messages/message-sender.service'
import type {
  ParticipantInput,
  SendMessageInput,
} from '../../../messages/types/message-sending.types'
import { ProviderRegistryService } from '../../../providers/provider-registry-service'
import { executeResourceQuery } from '../../../resources/resource-fetcher'
import type { AnswerNodeData as CatalogAnswerNodeData } from '../../catalog/nodes/answer'
import type { ExecutionContextManager } from '../../core/execution-context'
import type {
  NodeData,
  NodeExecutionResult,
  ValidationResult,
  WorkflowNode,
} from '../../core/types'
import { NodeRunningStatus, TEST_RECORD_ID, WorkflowNodeType } from '../../core/types'
import { BaseNodeProcessor } from '../base-node'

/**
 * Configuration for the Answer node — the config subset of the catalog's
 * `AnswerNodeData` (node-catalog Phase 1; this file previously shadowed it),
 * over the engine's `NodeData` base.
 */
type AnswerNodeData = NodeData &
  Pick<
    CatalogAnswerNodeData,
    | 'messageType'
    | 'integrationId'
    | 'recordId'
    | 'toIsAuto'
    | 'ccIsAuto'
    | 'bccIsAuto'
    | 'subjectIsAuto'
    | 'to'
    | 'toModes'
    | 'cc'
    | 'ccModes'
    | 'bcc'
    | 'bccModes'
    | 'text'
    | 'subject'
    | 'attachmentFiles'
    | 'attachmentFilesModes'
    | 'saveAsDraft'
    | 'test_behavior'
  >

/** What the sending channel supports. */
interface SendChannel {
  isPhone: boolean
  hasSubject: boolean
  hasCc: boolean
  hasAttachments: boolean
  maxLength?: number
}

/**
 * Flatten one attachment row into bare file ids.
 *
 * A row reaches here as a `file:<id>` string, a JSON array of them (the picker
 * writes several files into one row that way), a resolved variable that may be an
 * array, an `{ id }` object, or a comma-joined string. The `file:` prefix is the
 * picker's own marker — `MessageSenderService.prepareAttachments` resolves the
 * bare id against `MediaAsset` first and `FolderFile` second, so it must come off.
 */
function toFileIds(value: unknown): string[] {
  if (value == null) return []
  if (Array.isArray(value)) return value.flatMap(toFileIds)
  if (typeof value === 'object') {
    const id = (value as { id?: unknown }).id
    return typeof id === 'string' ? toFileIds(id) : []
  }
  if (typeof value !== 'string') return []
  const raw = value.trim()
  if (!raw) return []
  if (raw.startsWith('[')) {
    try {
      return toFileIds(JSON.parse(raw))
    } catch {
      // Not JSON after all — fall through to the plain-string handling
    }
  }
  return raw
    .split(',')
    .map((part) => part.trim().replace(/^file:/, ''))
    .filter(Boolean)
}

/**
 * Answer node that sends a new message or a reply, by email or as a text
 */
export class AnswerProcessor extends BaseNodeProcessor {
  readonly type: WorkflowNodeType = WorkflowNodeType.ANSWER

  protected async executeNode(
    node: WorkflowNode,
    contextManager: ExecutionContextManager
  ): Promise<Partial<NodeExecutionResult>> {
    try {
      const result = await this.composeAndSend(node, contextManager)
      contextManager.setNodeVariable(node.nodeId, 'error', null)
      return result
    } catch (cause) {
      const error = cause instanceof Error ? cause.message : String(cause)
      contextManager.setNodeVariable(node.nodeId, 'sent', false)
      contextManager.setNodeVariable(node.nodeId, 'error', error)
      // Without a wired fail branch the engine stops the run, as a throw would
      return {
        status: NodeRunningStatus.Failed,
        error,
        output: { sent: false, error },
        outputHandle: 'fail',
      }
    }
  }

  private async composeAndSend(
    node: WorkflowNode,
    contextManager: ExecutionContextManager
  ): Promise<Partial<NodeExecutionResult>> {
    const config = node.data as AnswerNodeData
    const context = contextManager.getContext()

    // 1. Validate required fields
    if (!config.text) {
      throw new Error('Message text is required')
    }
    // Every outbound message (sent or drafted) is attributed to an acting user.
    const userId = context.userId
    if (!userId) {
      throw new Error('Answer node requires an acting user on the execution context')
    }

    // Get messageType (default to 'reply' for backward compatibility)
    const messageType = config.messageType || 'reply'
    const isReply = messageType === 'reply' || messageType === 'replyAll'

    // 2. Resolve variables in text and in the attachment picker rows
    const resolvedText = await this.interpolateVariables(config.text, contextManager)
    const attachmentIds = await this.resolveAttachmentIds(config, contextManager)

    // 3. Get thread context based on messageType
    let threadId: string | undefined
    let integrationId: string
    let resolvedSubject = ''
    let resolvedTo: string[] = []
    let resolvedCc: string[] = []
    let resolvedBcc: string[] = []
    let channel: SendChannel

    if (isReply) {
      // Resolve recordId — supports both new format ("thread:abc") and legacy resourceId
      const rawRecordId = config.recordId
      if (!rawRecordId) {
        throw new Error('Reply target (recordId) is required for reply messages')
      }
      const resolvedRecordId = String(await this.resolveVariableValue(rawRecordId, contextManager))

      // Parse recordId to get entity type and instance id
      let resourceType: 'thread' | 'message'
      let resourceInstanceId: string

      if (isRecordId(resolvedRecordId as RecordId)) {
        const defId = getDefinitionId(resolvedRecordId as RecordId)
        resourceInstanceId = getInstanceId(resolvedRecordId as RecordId)
        if (defId === 'thread' || defId === 'message') {
          resourceType = defId
        } else {
          throw new Error(`Unsupported resource type in recordId: ${defId}`)
        }
      } else {
        // Fallback: treat plain ID as thread (backward compatibility)
        resourceType = 'thread'
        resourceInstanceId = resolvedRecordId
      }

      // Check for test sentinel — skip DB lookup and use context.message data
      if (resourceInstanceId === TEST_RECORD_ID) {
        contextManager.log('INFO', node.name, 'Test mode: using trigger message data for reply')
        threadId = undefined
        integrationId = context.message?.integrationId || config.integrationId || 'unknown'
        const baseSubject = context.message?.subject || 'Test message'

        if (config.subjectIsAuto !== false) {
          resolvedSubject = baseSubject.startsWith('Re:') ? baseSubject : `Re: ${baseSubject}`
        } else if (config.subject) {
          resolvedSubject = await this.interpolateVariables(config.subject, contextManager)
        }

        if (config.toIsAuto !== false) {
          resolvedTo = context.message?.from?.identifier ? [context.message.from.identifier] : []
        }

        if (messageType === 'replyAll' && config.ccIsAuto !== false) {
          // Use cc from context.message participants if available
          resolvedCc = []
        }
      } else {
        // Production path: fetch the real resource from DB
        const resource = await this.getResource(
          resourceInstanceId,
          resourceType,
          context.organizationId,
          context.db
        )

        if (!resource) {
          throw new Error(`${resourceType} not found: ${resourceInstanceId}`)
        }

        // Extract threadId and integrationId
        threadId = resourceType === 'thread' ? resource.id : resource.threadId
        integrationId = resource.integrationId

        // Auto-resolve subject
        if (config.subjectIsAuto !== false) {
          resolvedSubject = resource.subject?.startsWith('Re:')
            ? resource.subject
            : `Re: ${resource.subject || 'Your message'}`
        } else if (config.subject) {
          resolvedSubject = await this.interpolateVariables(config.subject, contextManager)
        }

        // Look up the latest inbound message once. It backs both the machine-mail refusal
        // backstop (which applies regardless of To auto/manual) and participant auto-resolution
        // (which only runs when To/Cc are auto) — so the query never runs twice.
        const latestInbound = await this.getLatestInboundMessage(threadId, context.db)

        // Hard-tier refusal backstop: never auto-reply into a thread whose latest inbound
        // message is machine-generated mail (bounces/NDRs). This runs before composing or
        // sending on BOTH the auto-To and manual-To paths, and regardless of any
        // trigger-level machine-mail opt-in. You can run a workflow on a bounce; you can't
        // answer one.
        if (latestInbound?.machineMailTier === 'hard') {
          const reason = (latestInbound.metadata as { machineMail?: { reason?: string } } | null)
            ?.machineMail?.reason
          throw new Error(
            `Refusing to auto-reply to machine-generated mail (${reason ?? 'unknown'}) — bounces/NDRs must not be answered`
          )
        }

        // Auto-resolve recipients from thread
        if (
          config.toIsAuto !== false ||
          (messageType === 'replyAll' && config.ccIsAuto !== false)
        ) {
          const participants = latestInbound
            ? await this.getThreadParticipants(latestInbound.id, integrationId, context.db)
            : { sender: null, otherRecipients: [] }

          if (config.toIsAuto !== false) {
            resolvedTo = participants.sender ? [participants.sender] : []
          }

          if (messageType === 'replyAll' && config.ccIsAuto !== false) {
            resolvedCc = participants.otherRecipients
          }
        }
      }

      channel = await this.getChannel(integrationId, context.db)
      const { isPhone, hasSubject, hasCc } = channel

      // Manually resolved fields override auto
      if (config.toIsAuto === false) {
        if (!config.to || config.to.length === 0) {
          throw new Error('At least one recipient is required')
        }
        resolvedTo = await this.resolveAddresses(config.to, config.toModes, contextManager, isPhone)
      }

      // Channels without Cc, Bcc or a subject ignore leftovers from an email setup
      if (!hasSubject) resolvedSubject = ''
      if (!hasCc) {
        resolvedCc = []
      } else if (config.ccIsAuto === false && config.cc) {
        resolvedCc = await this.resolveEmailArray(config.cc, config.ccModes, contextManager)
      }

      if (hasCc && config.bccIsAuto === false && config.bcc) {
        resolvedBcc = await this.resolveEmailArray(config.bcc, config.bccModes, contextManager)
      }
    } else {
      // New message
      if (!config.integrationId) {
        throw new Error('Integration ID is required for new messages')
      }
      integrationId = config.integrationId
      threadId = undefined

      if (!config.to || config.to.length === 0) {
        throw new Error('At least one recipient is required')
      }

      channel = await this.getChannel(integrationId, context.db)
      const { isPhone, hasSubject, hasCc } = channel
      resolvedTo = await this.resolveAddresses(config.to, config.toModes, contextManager, isPhone)
      resolvedCc =
        config.cc && hasCc
          ? await this.resolveEmailArray(config.cc, config.ccModes, contextManager)
          : []
      resolvedBcc =
        config.bcc && hasCc
          ? await this.resolveEmailArray(config.bcc, config.bccModes, contextManager)
          : []

      if (hasSubject) {
        if (!config.subject?.trim()) {
          throw new Error('Subject is required for new messages')
        }
        resolvedSubject = await this.interpolateVariables(config.subject, contextManager)
      }
    }

    // Ensure we have at least one recipient
    if (resolvedTo.length === 0) {
      throw new Error('No recipients resolved — at least one To address is required')
    }

    // 4. Process recipients - convert email strings to ParticipantInput format
    //
    // Phone channels key people by number. `MessageSenderService.resolveRecipients`
    // normalises the type for channels whose recipient model fixes it (Messenger, Instagram).
    const identifierType = channel.isPhone ? IdentifierType.PHONE : IdentifierType.EMAIL
    if (attachmentIds.length > 0 && !channel.hasAttachments) {
      throw new Error('This channel cannot send attachments')
    }
    if (channel.maxLength && resolvedText.length > channel.maxLength) {
      throw new Error(
        `Message is too long: ${resolvedText.length} of ${channel.maxLength} characters`
      )
    }
    const toParticipants: ParticipantInput[] = resolvedTo.map((email) => ({
      identifier: email,
      identifierType,
      name: undefined,
    }))

    const ccParticipants: ParticipantInput[] | undefined =
      resolvedCc.length > 0
        ? resolvedCc.map((email) => ({
            identifier: email,
            identifierType,
            name: undefined,
          }))
        : undefined

    const bccParticipants: ParticipantInput[] | undefined =
      resolvedBcc.length > 0
        ? resolvedBcc.map((email) => ({
            identifier: email,
            identifierType,
            name: undefined,
          }))
        : undefined

    // 5. Determine effective send mode. test_behavior overrides the global debug flag in both
    // directions; 'live' does NOT override a configured saveAsDraft (live means "don't
    // simulate", not "skip the configured draft step").
    const behavior = config.test_behavior ?? 'default'
    const isDebug = contextManager.isDebugMode()
    type SendMode = 'send' | 'dryRun' | 'draft'
    const mode: SendMode =
      behavior === 'dry_run'
        ? 'dryRun'
        : behavior === 'draft'
          ? 'draft'
          : config.saveAsDraft
            ? 'draft'
            : behavior === 'live'
              ? 'send'
              : isDebug
                ? 'dryRun'
                : 'send'
    // Auditability: stamp the override in metadata when a non-default behavior is set
    const testBehaviorMetadata = behavior !== 'default' ? { testBehavior: behavior } : {}

    // Draft path — runs even in dry-run mode (drafts are safe, non-destructive)
    if (mode === 'draft') {
      if (!context.db) {
        throw new Error('A database connection is required to save the answer as a draft')
      }
      try {
        const draftService = new DraftService(context.db, context.organizationId, userId)

        // resolvedText is plain text (tiptap stringified with \n line breaks).
        // Convert to simple HTML paragraphs for the draft editor (which renders bodyHtml).
        const bodyHtml = resolvedText
          .split('\n')
          .map((line) => `<p>${line || '<br>'}</p>`)
          .join('')

        const draftContent = {
          subject: resolvedSubject || null,
          bodyHtml,
          bodyText: resolvedText,
          recipients: {
            to: resolvedTo.map((email) => ({
              identifier: email,
              identifierType,
            })),
            cc: resolvedCc.map((email) => ({
              identifier: email,
              identifierType,
            })),
            bcc: resolvedBcc.map((email) => ({
              identifier: email,
              identifierType,
            })),
          },
          attachments: await this.loadDraftAttachments(
            attachmentIds,
            context.organizationId,
            context.db
          ),
        }

        contextManager.log('INFO', node.name, 'Creating draft', {
          messageType,
          integrationId,
          threadId,
          subject: resolvedSubject,
          recipientCount: resolvedTo.length,
          attachmentCount: draftContent.attachments.length,
        })

        const draft = await draftService.upsert({
          integrationId,
          threadId: threadId || null,
          content: draftContent,
        })

        contextManager.log('INFO', node.name, 'Draft created successfully', {
          draftId: draft.id,
          threadId,
        })

        contextManager.setNodeVariable(node.nodeId, 'sent', false)
        contextManager.setNodeVariable(node.nodeId, 'message_id', draft.id)
        contextManager.setNodeVariable(node.nodeId, 'thread_id', threadId || '')
        contextManager.setNodeVariable(node.nodeId, 'timestamp', new Date().toISOString())
        contextManager.setNodeVariable(node.nodeId, 'integration_id', integrationId)
        contextManager.setNodeVariable(node.nodeId, 'message_type', messageType)
        contextManager.setNodeVariable(node.nodeId, 'is_draft', true)
        contextManager.setNodeVariable(node.nodeId, 'draft_id', draft.id)

        return {
          status: NodeRunningStatus.Succeeded,
          output: {
            sent: false,
            isDraft: true,
            draftId: draft.id,
            threadId: threadId || undefined,
            messageType,
            integrationId,
            subject: resolvedSubject || undefined,
            to: resolvedTo,
            cc: resolvedCc.length > 0 ? resolvedCc : undefined,
            bcc: resolvedBcc.length > 0 ? resolvedBcc : undefined,
            text: resolvedText,
            attachmentIds,
            timestamp: new Date().toISOString(),
            recipientCount: resolvedTo.length + resolvedCc.length + resolvedBcc.length,
          },
          metadata: {
            messageType,
            integrationId,
            saveAsDraft: true,
            ...testBehaviorMetadata,
          },
          outputHandle: 'source',
        }
      } catch (error) {
        contextManager.log('ERROR', node.name, 'Failed to create draft', {
          error: error instanceof Error ? error.message : String(error),
        })
        throw error
      }
    } else if (mode === 'dryRun') {
      // Dry run send path (existing behavior)
      contextManager.log('INFO', node.name, 'DryRun: Skipping message send', {
        messageType,
        integrationId,
        threadId,
        subject: resolvedSubject,
        toCount: toParticipants.length,
        ccCount: ccParticipants?.length || 0,
        bccCount: bccParticipants?.length || 0,
        textLength: resolvedText.length,
        attachmentCount: attachmentIds.length,
      })

      const fakeMessageId = `dry-run-${node.nodeId}-${Date.now()}`
      const fakeThreadId = threadId || `dry-run-thread-${Date.now()}`

      contextManager.setNodeVariable(node.nodeId, 'sent', true)
      contextManager.setNodeVariable(node.nodeId, 'message_id', fakeMessageId)
      contextManager.setNodeVariable(node.nodeId, 'thread_id', fakeThreadId)
      contextManager.setNodeVariable(node.nodeId, 'timestamp', new Date().toISOString())
      contextManager.setNodeVariable(node.nodeId, 'integration_id', integrationId)
      contextManager.setNodeVariable(node.nodeId, 'message_type', messageType)
      contextManager.setNodeVariable(node.nodeId, 'is_draft', false)
      contextManager.setNodeVariable(node.nodeId, 'draft_id', '')

      return {
        status: NodeRunningStatus.Succeeded,
        output: {
          sent: true,
          dryRun: true,
          messageId: fakeMessageId,
          threadId: fakeThreadId,
          messageType,
          integrationId,
          subject: resolvedSubject || undefined,
          to: resolvedTo,
          cc: resolvedCc.length > 0 ? resolvedCc : undefined,
          bcc: resolvedBcc.length > 0 ? resolvedBcc : undefined,
          text: resolvedText,
          attachmentIds,
          timestamp: new Date().toISOString(),
          recipientCount: resolvedTo.length + resolvedCc.length + resolvedBcc.length,
        },
        metadata: {
          messageType,
          integrationId,
          dryRun: true,
          ...testBehaviorMetadata,
        },
        outputHandle: 'source',
      }
    }

    // 6. Send message via MessageSenderService
    try {
      const providerRegistry = new ProviderRegistryService(context.organizationId)
      const messageSender = new MessageSenderService(
        context.organizationId,
        providerRegistry,
        context.db
      )

      const sendInput: SendMessageInput = {
        userId,
        organizationId: context.organizationId,
        integrationId,
        threadId,
        subject: resolvedSubject,
        textPlain: resolvedText,
        textHtml: undefined,
        to: toParticipants,
        cc: ccParticipants,
        bcc: bccParticipants,
        signatureId: undefined,
        draftMessageId: undefined,
        attachmentIds: attachmentIds.length > 0 ? attachmentIds : undefined,
      }

      contextManager.log('INFO', node.name, 'Sending message', {
        messageType,
        integrationId,
        threadId,
        subject: resolvedSubject,
        recipientCount: toParticipants.length,
        attachmentCount: attachmentIds.length,
      })

      const result = await messageSender.sendMessage(sendInput)

      // A refused message comes back as FAILED instead of an error
      if (result.sendStatus === 'FAILED') {
        throw new Error(result.error || 'The message could not be sent')
      }

      contextManager.log('INFO', node.name, 'Message sent successfully', {
        messageId: result.id,
        threadId: result.threadId,
      })

      // 7. Set output variables for downstream nodes
      contextManager.setNodeVariable(node.nodeId, 'sent', true)
      contextManager.setNodeVariable(node.nodeId, 'message_id', result.id)
      contextManager.setNodeVariable(node.nodeId, 'thread_id', result.threadId)
      contextManager.setNodeVariable(node.nodeId, 'timestamp', new Date().toISOString())
      contextManager.setNodeVariable(node.nodeId, 'integration_id', integrationId)
      contextManager.setNodeVariable(node.nodeId, 'message_type', messageType)
      contextManager.setNodeVariable(node.nodeId, 'is_draft', false)
      contextManager.setNodeVariable(node.nodeId, 'draft_id', '')

      return {
        status: NodeRunningStatus.Succeeded,
        output: {
          sent: true,
          messageId: result.id,
          threadId: result.threadId,
          messageType,
          integrationId,
          subject: resolvedSubject || undefined,
          to: resolvedTo,
          cc: resolvedCc.length > 0 ? resolvedCc : undefined,
          bcc: resolvedBcc.length > 0 ? resolvedBcc : undefined,
          text: resolvedText,
          attachmentIds,
          timestamp: new Date().toISOString(),
          recipientCount:
            toParticipants.length + (ccParticipants?.length || 0) + (bccParticipants?.length || 0),
        },
        metadata: {
          messageType,
          integrationId,
          dryRun: false,
          ...testBehaviorMetadata,
        },
        outputHandle: 'source',
      }
    } catch (error) {
      contextManager.log('ERROR', node.name, 'Failed to send message', {
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  /** What the sending channel supports. An unknown channel is treated as email. */
  private async getChannel(integrationId: string, db: any): Promise<SendChannel> {
    const rows = db
      ? await db
          .select({ provider: schema.Integration.provider })
          .from(schema.Integration)
          .where(eq(schema.Integration.id, integrationId))
          .limit(1)
      : []
    const provider: string | undefined = rows?.[0]?.provider
    const capabilities = provider ? getComposerCapabilities(provider) : undefined
    return {
      isPhone: identifierTypeForProvider(provider) === IdentifierType.PHONE,
      hasSubject: capabilities?.subject ?? true,
      hasCc: capabilities?.ccBcc ?? true,
      hasAttachments: capabilities?.attachments ?? true,
      maxLength: capabilities?.maxMessageLength,
    }
  }

  /** Resolve the To list: E.164 numbers on a phone channel, email addresses otherwise. */
  private async resolveAddresses(
    values: string[],
    modes: boolean[] | undefined,
    contextManager: ExecutionContextManager,
    isPhone: boolean
  ): Promise<string[]> {
    if (!isPhone) return this.resolveEmailArray(values, modes, contextManager)
    const numbers: string[] = []
    for (const value of values) {
      if (!value) continue
      const raw = await this.interpolateVariables(value, contextManager)
      const number = formatPhoneNumber(raw)
      if (!number) throw new Error(`Invalid phone number: ${raw || '(empty)'}`)
      numbers.push(number)
    }
    return [...new Set(numbers)]
  }

  /**
   * Resolve an array of email addresses, handling both constants and variables
   */
  private async resolveEmailArray(
    emails: string[],
    modes: boolean[] | undefined,
    contextManager: ExecutionContextManager
  ): Promise<string[]> {
    const resolved: string[] = []

    for (let i = 0; i < emails.length; i++) {
      const email = emails[i]
      if (!email) continue
      const isConstant = modes?.[i] ?? false

      if (isConstant) {
        resolved.push(email)
      } else {
        const resolvedEmail = await this.interpolateVariables(email, contextManager)

        if (!this.isValidEmail(resolvedEmail)) {
          throw new Error(`Invalid email address: ${resolvedEmail}`)
        }

        resolved.push(resolvedEmail)
      }
    }

    return resolved
  }

  /**
   * Resolve the attachment picker rows to bare file ids.
   *
   * Constant rows carry the picker's `file:<id>` references; variable rows are
   * resolved first and may come back as an array, a single id, or a comma-joined
   * string. Ids are deduped — the same file picked twice must attach once.
   */
  private async resolveAttachmentIds(
    config: AnswerNodeData,
    contextManager: ExecutionContextManager
  ): Promise<string[]> {
    const rows = config.attachmentFiles ?? []
    const ids: string[] = []
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      if (!row) continue
      const isConstant = config.attachmentFilesModes?.[i] ?? true
      // A row that IS a single reference is read as a value, not interpolated:
      // an upstream node's file list is an array, and interpolation would
      // stringify it before it could be flattened.
      const soleReference = row.trim().match(/^\{\{\s*([^{}]+?)\s*\}\}$/)
      const value = soleReference
        ? await contextManager.getVariable(soleReference[1] as string)
        : isConstant && !row.includes('{{')
          ? row
          : await this.resolveVariableValue(row, contextManager)
      ids.push(...toFileIds(value))
    }
    return [...new Set(ids)]
  }

  /**
   * Hydrate file ids into the `DraftAttachment` shape the draft editor renders.
   *
   * A draft stores denormalized name/size/mimeType, so the send path's lazy
   * `prepareAttachments` resolution isn't enough here. Ids are looked up in both
   * tables the picker can produce — `FolderFile` (the file browser) and
   * `MediaAsset` (uploads) — and an id that resolves to neither is dropped rather
   * than failing the node, matching the send path's behaviour for a missing file.
   */
  private async loadDraftAttachments(
    ids: string[],
    organizationId: string,
    db: any
  ): Promise<DraftAttachment[]> {
    if (ids.length === 0 || !db) return []

    const [files, assets] = await Promise.all([
      db
        .select({
          id: schema.FolderFile.id,
          name: schema.FolderFile.name,
          size: schema.FolderFile.size,
          mimeType: schema.FolderFile.mimeType,
        })
        .from(schema.FolderFile)
        .where(
          and(
            inArray(schema.FolderFile.id, ids),
            eq(schema.FolderFile.organizationId, organizationId)
          )
        ),
      db
        .select({
          id: schema.MediaAsset.id,
          name: schema.MediaAsset.name,
          size: schema.MediaAsset.size,
          mimeType: schema.MediaAsset.mimeType,
        })
        .from(schema.MediaAsset)
        .where(
          and(
            inArray(schema.MediaAsset.id, ids),
            eq(schema.MediaAsset.organizationId, organizationId)
          )
        ),
    ])

    const byId = new Map<string, DraftAttachment>()
    const collect = (rows: any[], type: 'file' | 'asset') => {
      for (const row of rows ?? []) {
        if (!row?.id || byId.has(row.id)) continue
        byId.set(row.id, {
          id: row.id,
          name: row.name || 'attachment',
          size: Number(row.size || 0),
          mimeType: row.mimeType || 'application/octet-stream',
          type,
        })
      }
    }
    collect(files, 'file')
    collect(assets, 'asset')

    // Preserve the configured order
    return ids.map((id) => byId.get(id)).filter((a): a is DraftAttachment => !!a)
  }

  /**
   * Basic email validation
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  /**
   * Fetch specific resource type from database
   */
  private async getResource(
    resourceId: string,
    resourceType: 'thread' | 'message',
    organizationId: string,
    db: any
  ): Promise<{
    id: string
    threadId: string
    integrationId: string
    subject?: string | null
  } | null> {
    if (resourceType === 'thread') {
      const thread = await executeResourceQuery(
        'thread',
        organizationId,
        {
          where: eq(schema.Thread.id, resourceId),
          limit: 1,
        },
        'findOne'
      )

      if (!thread) return null

      return {
        id: thread.id,
        threadId: thread.id,
        integrationId: thread.integrationId,
        subject: thread.subject,
      }
    } else {
      const message = await executeResourceQuery(
        'message',
        organizationId,
        {
          where: eq(schema.Message.id, resourceId),
          limit: 1,
        },
        'findOne'
      )

      if (!message) return null

      return {
        id: message.id,
        threadId: message.threadId,
        integrationId: message.integrationId,
        subject: message.subject,
      }
    }
  }

  /**
   * Find the latest inbound message in a thread, returning its id, machine-mail tier,
   * and metadata (which carries the detection reason).
   *
   * Selecting these here lets the caller enforce the hard-tier machine-mail refusal
   * backstop without a second query, on both the auto-To and manual-To reply paths.
   */
  private async getLatestInboundMessage(
    threadId: string,
    db: any
  ): Promise<{ id: string; machineMailTier: 'hard' | 'soft' | null; metadata: unknown } | null> {
    const latestMessage = await db
      .select({
        id: schema.Message.id,
        machineMailTier: schema.Message.machineMailTier,
        metadata: schema.Message.metadata,
      })
      .from(schema.Message)
      .where(and(eq(schema.Message.threadId, threadId), eq(schema.Message.isInbound, true)))
      .orderBy(desc(schema.Message.receivedAt))
      .limit(1)

    return latestMessage[0] ?? null
  }

  /**
   * Extract the reply recipients from a message's participants.
   *
   * `sender` prefers the `REPLY_TO` participant and falls back to `FROM` — honoring a
   * sender's explicit Reply-To header (e.g. `support@` on an automated notification). The
   * integration's own email is filtered out of every role, so a Reply-To pointing back at
   * us falls through to `FROM`. The chosen sender is never duplicated into `otherRecipients`.
   */
  private async getThreadParticipants(
    messageId: string,
    integrationId: string,
    db: any
  ): Promise<{
    sender: string | null
    otherRecipients: string[]
  }> {
    // Get the integration's email to filter it out from recipients
    const integration = await db
      .select({ email: schema.Integration.email })
      .from(schema.Integration)
      .where(eq(schema.Integration.id, integrationId))
      .limit(1)

    const integrationEmail = integration[0]?.email?.toLowerCase()

    // Get all participants on this message with their roles
    const messageParticipants = await db
      .select({
        role: schema.MessageParticipant.role,
        identifier: schema.Participant.identifier,
      })
      .from(schema.MessageParticipant)
      .innerJoin(
        schema.Participant,
        eq(schema.MessageParticipant.participantId, schema.Participant.id)
      )
      .where(eq(schema.MessageParticipant.messageId, messageId))

    let fromEmail: string | null = null
    let replyToEmail: string | null = null
    const recipientCandidates: string[] = []

    for (const p of messageParticipants) {
      const identifier = p.identifier
      const email = identifier?.toLowerCase()
      if (!email) continue
      // Skip the integration's own email in every role (also handles a Reply-To that
      // points back at us — it's dropped and sender falls back to FROM).
      if (integrationEmail && email === integrationEmail) continue

      if (p.role === ParticipantRole.REPLY_TO) {
        if (!replyToEmail) replyToEmail = identifier
      } else if (p.role === ParticipantRole.FROM) {
        if (!fromEmail) fromEmail = identifier
      } else if (p.role === ParticipantRole.TO || p.role === ParticipantRole.CC) {
        recipientCandidates.push(identifier)
      }
    }

    // Prefer Reply-To, fall back to From
    const sender = replyToEmail ?? fromEmail

    // Build otherRecipients from TO/CC, deduped and excluding the chosen sender
    const seen = new Set<string>()
    if (sender) seen.add(sender.toLowerCase())
    const otherRecipients: string[] = []
    for (const identifier of recipientCandidates) {
      const email = identifier.toLowerCase()
      if (seen.has(email)) continue
      seen.add(email)
      otherRecipients.push(identifier)
    }

    return { sender, otherRecipients }
  }

  /**
   * Extract variables from all fields that support variable references
   */
  protected extractRequiredVariables(node: WorkflowNode): string[] {
    const config = node.data as AnswerNodeData
    const variables = new Set<string>()

    if (config.text) {
      this.extractVariableIds(config.text).forEach((v) => variables.add(v))
    }

    if (config.subject && config.subjectIsAuto === false) {
      this.extractVariableIds(config.subject).forEach((v) => variables.add(v))
    }

    if (config.recordId) {
      this.extractVariableIds(config.recordId).forEach((v) => variables.add(v))
    }

    const extractFromEmailArray = (emails: string[] | undefined, modes: boolean[] | undefined) => {
      if (!emails) return
      emails.forEach((email, i) => {
        const isConstant = modes?.[i] ?? true
        if (!isConstant) {
          this.extractVariableIds(email).forEach((v) => variables.add(v))
        }
      })
    }

    if (config.toIsAuto === false) {
      extractFromEmailArray(config.to, config.toModes)
    }
    if (config.ccIsAuto === false) {
      extractFromEmailArray(config.cc, config.ccModes)
    }
    if (config.bccIsAuto === false) {
      extractFromEmailArray(config.bcc, config.bccModes)
    }

    // Variable-mode attachment rows
    config.attachmentFiles?.forEach((row, i) => {
      const isConstant = config.attachmentFilesModes?.[i] ?? true
      if (!row) return
      const ids = this.extractVariableIds(row)
      if (ids.length > 0) ids.forEach((v) => variables.add(v))
      else if (!isConstant) variables.add(row)
    })

    return Array.from(variables)
  }

  /**
   * Validate node configuration
   */
  protected async validateNodeConfig(node: WorkflowNode): Promise<ValidationResult> {
    const errors: string[] = []
    const warnings: string[] = []
    const config = node.data as AnswerNodeData

    if (!config.text?.trim()) {
      errors.push('Message text is required')
    }

    const messageType = config.messageType || 'reply'
    const isReply = messageType === 'reply' || messageType === 'replyAll'

    if (messageType === 'new') {
      if (!config.integrationId) {
        errors.push('Integration is required for new messages')
      }
      // Only some channels have a subject
      if (
        !config.subject?.trim() &&
        !(
          config.integrationId &&
          !(await this.getChannel(config.integrationId, database)).hasSubject
        )
      ) {
        errors.push('Subject is required for new messages')
      }
      if (!config.to || config.to.length === 0) {
        errors.push('At least one recipient is required')
      }
    } else if (isReply) {
      if (!config.recordId) {
        errors.push('Reply target (recordId) is required for replies')
      }
      // To only required when not auto-resolved
      if (config.toIsAuto === false && (!config.to || config.to.length === 0)) {
        errors.push('At least one recipient is required when To is in manual mode')
      }
    }

    // Validate email arrays have matching modes arrays
    if (config.to && config.toModes && config.to.length !== config.toModes.length) {
      warnings.push('To addresses and modes array length mismatch')
    }

    if (config.cc && config.ccModes && config.cc.length !== config.ccModes.length) {
      warnings.push('CC addresses and modes array length mismatch')
    }

    if (config.bcc && config.bccModes && config.bcc.length !== config.bccModes.length) {
      warnings.push('BCC addresses and modes array length mismatch')
    }

    return { valid: errors.length === 0, errors, warnings }
  }
}
