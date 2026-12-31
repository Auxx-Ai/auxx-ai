// apps/web/src/components/workflow/nodes/core/answer/__tests__/reply-providers.test.ts

import { describe, expect, it } from 'vitest'
import { replyProviders } from '../reply-providers'

const channels = [
  { id: 'mail', provider: 'google' },
  { id: 'quo', provider: 'openphone' },
]
const trigger = (channelIds?: string[]) => [
  { id: 'trigger-1', data: { type: 'message-received', channelIds } },
]

describe('replyProviders', () => {
  it.each(['trigger-1.thread', '{{trigger-1.thread}}'])('reads the trigger behind %s', (ref) => {
    expect(replyProviders(ref, trigger(['quo']), channels)).toEqual(['openphone'])
  })

  it('counts every channel when the trigger listens to all of them', () => {
    expect(replyProviders('trigger-1.thread', trigger(), channels)).toEqual(['google', 'openphone'])
  })

  it('counts every channel when the reply points elsewhere', () => {
    expect(replyProviders('find-1.thread', trigger(['quo']), channels)).toHaveLength(2)
    expect(replyProviders(undefined, trigger(['quo']), channels)).toHaveLength(2)
  })

  it('keeps an unknown channel as an empty provider', () => {
    expect(replyProviders('trigger-1.thread', trigger(['gone']), channels)).toEqual([''])
  })
})
