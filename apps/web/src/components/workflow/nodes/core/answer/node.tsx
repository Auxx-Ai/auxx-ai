// apps/web/src/components/workflow/nodes/core/answer/node.tsx

import { memo } from 'react'
import {
  hasFailBranch as hasFailBranchFor,
  NodeFailBranch,
} from '~/components/workflow/nodes/shared/node-fail-branch'
import type { NodeProps } from '~/components/workflow/types'
import { NodeSourceHandle, NodeTargetHandle } from '~/components/workflow/ui/node-handle'
import { BaseNode } from '../../shared/base/base-node'
import type { AnswerNodeData } from './types'

export const AnswerNode = memo<NodeProps<AnswerNodeData>>(({ id, data, selected }) => {
  const hasFailBranch = hasFailBranchFor(data)
  const totalSourceHandles = hasFailBranch ? 2 : 1
  const augmentedData = { ...data, _sourceHandleCount: totalSourceHandles }

  return (
    <BaseNode id={id} data={augmentedData} selected={selected} className='answer-node'>
      <NodeTargetHandle id={id} data={{ ...augmentedData, selected }} handleId='target' />
      <NodeSourceHandle
        id={id}
        data={{ ...augmentedData, selected }}
        handleId='source'
        handleIndex={0}
        handleTotal={totalSourceHandles}
      />
      {hasFailBranch && (
        <div className='pb-2'>
          <NodeFailBranch id={id} data={augmentedData} selected={selected} />
        </div>
      )}
    </BaseNode>
  )
})

AnswerNode.displayName = 'AnswerNode'
