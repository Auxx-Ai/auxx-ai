// packages/lib/src/workflow-engine/nodes/action-nodes/__tests__/answer-sms.test.ts

import { beforeEach, describe, expect, it, vi } from 'vitest'

const { sendMessage } = vi.hoisted(() => ({ sendMessage: vi.fn() }))
vi.mock('../../../../messages/message-sender.service', () => ({
  MessageSenderService: class {
    sendMessage = sendMessage
  },
}))
vi.mock('../../../../providers/provider-registry-service', () => ({
  ProviderRegistryService: class {},
}))

import { ExecutionContextManager } from '../../../core/execution-context'
import type { WorkflowNode } from '../../../core/types'
import { WorkflowNodeType } from '../../../core/types'
import { AnswerProcessor } from '../answer'

/** Every query answers with the channel's provider. */
function dbFor(provider: string) {
  const builder: any = {
    from: () => builder,
    where: () => builder,
    limit: async () => [{ provider }],
  }
  return { select: () => builder } as any
}

function run(data: Record<string, unknown>, phone = '(805) 555-0100', provider = 'openphone') {
  const context = new ExecutionContextManager(
    'wf',
    'exec',
    'org',
    'user',
    undefined,
    undefined,
    undefined,
    undefined,
    dbFor(provider)
  )
  context.setNodeVariable('form', 'phone', phone)
  const node = {
    id: 'sms',
    nodeId: 'sms',
    workflowId: 'wf',
    type: WorkflowNodeType.ANSWER,
    name: 'Text',
    data: {
      messageType: 'new',
      integrationId: 'quo',
      to: ['{{form.phone}}'],
      toModes: [false],
      text: 'Hello',
      ...data,
    },
  } as unknown as WorkflowNode
  return (new AnswerProcessor() as any).executeNode(node, context)
}

beforeEach(() => {
  sendMessage.mockReset()
  sendMessage.mockResolvedValue({ id: 'm1', threadId: 't1', sendStatus: 'SENT' })
})

describe('Answer step on a phone channel', () => {
  it('texts a number from a form, without a subject', async () => {
    const result = await run({})
    expect(result.output.sent).toBe(true)
    expect(sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        to: [expect.objectContaining({ identifier: '+18055550100', identifierType: 'PHONE' })],
        textPlain: 'Hello',
      })
    )
  })

  it('ignores Cc, Bcc and subject left over from an email setup', async () => {
    await run({ cc: ['a@b.co'], ccModes: [true], bcc: ['c@d.co'], bccModes: [true], subject: 'Hi' })
    const input = sendMessage.mock.calls[0]![0]
    expect(input.cc).toBeUndefined()
    expect(input.bcc).toBeUndefined()
    expect(input.subject).toBeFalsy()
  })

  it.each(['', '12345', 'a@b.co'])('refuses "%s" as a number', async (phone) => {
    expect((await run({}, phone)).error).toMatch(/Invalid phone number/)
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('refuses attachments and texts over the limit', async () => {
    const files = await run({ attachmentFiles: ['file:f1'], attachmentFilesModes: [true] })
    expect(files.error).toMatch(/attachments/)
    expect((await run({ text: 'x'.repeat(1601) })).error).toMatch(/too long: 1601 of 1600/)
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it.each([
    ['openphone', '(805) 555-0100'],
    ['google', 'a@b.co'],
  ])('leaves by the fail branch when %s refused the message', async (provider, to) => {
    sendMessage.mockResolvedValue({ id: 'm1', threadId: 't1', sendStatus: 'FAILED', error: 'No' })
    expect(await run({ subject: 'Hi' }, to, provider)).toEqual({
      status: 'failed',
      error: 'No',
      output: { sent: false, error: 'No' },
      outputHandle: 'fail',
    })
  })

  it('leaves by the fail branch when sending throws', async () => {
    sendMessage.mockRejectedValue(new Error('Offline'))
    expect(await run({})).toMatchObject({ error: 'Offline', outputHandle: 'fail' })
  })

  it('can be published without a subject, unlike an email', async () => {
    const processor = new AnswerProcessor() as any
    const node = { data: { messageType: 'new', integrationId: 'i', to: ['x'], text: 'Hello' } }
    const lookup = vi.spyOn(processor, 'getChannel')
    lookup.mockResolvedValue({ hasSubject: false })
    expect((await processor.validateNodeConfig(node)).valid).toBe(true)
    lookup.mockResolvedValue({ hasSubject: true })
    expect((await processor.validateNodeConfig(node)).errors).toEqual([
      'Subject is required for new messages',
    ])
  })

  it('keeps email channels as they were', async () => {
    expect((await run({}, 'a@b.co', 'google')).error).toMatch(/Subject is required/)
    await run({ subject: 'Hi' }, 'a@b.co', 'google')
    expect(sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Hi',
        to: [expect.objectContaining({ identifier: 'a@b.co', identifierType: 'EMAIL' })],
      })
    )
  })
})
