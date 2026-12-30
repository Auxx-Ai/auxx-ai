// apps/web/src/components/global/setup-snippet-view.tsx

import CodeEditor from '~/components/workflow/ui/code-editor'
import { CodeLanguage } from '~/components/workflow/ui/code-editor/types'

export interface SetupSnippetBlock {
  language: CodeLanguage
  value: string
  title?: string
}

export interface SetupSnippet {
  label: string
  blocks: SetupSnippetBlock[]
  note: string
}

/** Read-only code blocks a customer pastes into their site, with a note below. */
export function SetupSnippetView({ snippet }: { snippet: SetupSnippet }) {
  return (
    <div className='space-y-3'>
      {snippet.blocks.map((block, i) => {
        const lines = block.value.split('\n').length
        const isShell = block.language === CodeLanguage.shell
        // header (28) + lines * 18 (CODE_EDITOR_LINE_HEIGHT) + 24px padding
        const minHeight = isShell ? 56 : 28 + lines * 18 + 24
        return (
          <CodeEditor
            key={`${snippet.label}-${i}`}
            language={block.language}
            value={block.value}
            readOnly
            title={block.title ?? snippet.label}
            minHeight={minHeight}
          />
        )
      })}
      <p className='text-sm text-muted-foreground'>{snippet.note}</p>
    </div>
  )
}
