// apps/homepage/src/app/builder/_components/copy-commands.tsx
'use client'

import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '~/lib/utils'

/** Terminal commands, one per line, with a button that copies them all. */
export function CopyCommands({
  commands,
  className,
}: {
  commands: readonly string[]
  className?: string
}) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = () =>
    navigator.clipboard.writeText(commands.join('\n')).then(
      () => setCopied(true),
      () => setCopied(false)
    )

  return (
    <div className={cn('bg-muted relative rounded-lg', className)}>
      <pre className='overflow-x-auto p-4 font-mono text-[13px] leading-6'>
        <code>{commands.join('\n')}</code>
      </pre>
      <button
        type='button'
        onClick={copy}
        className='bg-background hover:bg-card absolute right-2.5 bottom-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium'>
        {copied ? <Check className='size-3.5' /> : <Copy className='size-3.5' />}
        <span aria-live='polite'>{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  )
}
