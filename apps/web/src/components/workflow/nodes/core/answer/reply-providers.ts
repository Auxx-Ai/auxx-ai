// apps/web/src/components/workflow/nodes/core/answer/reply-providers.ts

interface TriggerNode {
  id: string
  data?: Record<string, unknown>
}

interface ReplyChannel {
  id: string
  provider: string
}

/**
 * Providers a reply can go out on: those of the "message received" trigger the
 * reply points at, otherwise every channel. A channel we cannot find is ''.
 */
export function replyProviders(
  recordId: string | undefined,
  nodes: TriggerNode[],
  channels: ReplyChannel[]
): string[] {
  const nodeId = recordId?.replace(/^\{\{\s*/, '').split('.')[0]
  const trigger = nodes.find((n) => n.id === nodeId && n.data?.type === 'message-received')
  const channelIds = (trigger?.data?.channelIds as string[] | undefined) ?? []
  const providers = channelIds.length
    ? channelIds.map((id) => channels.find((c) => c.id === id)?.provider ?? '')
    : channels.map((c) => c.provider)
  return [...new Set(providers)]
}
