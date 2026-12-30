// apps/web/src/components/workflow/panels/settings/workflow-website-form-section.tsx

import type { WorkflowWebsiteFormConfig } from '@auxx/database'
import { normalizeWebsiteDomain } from '@auxx/lib/website-forms/client'
import { extractFormInputConfigs } from '@auxx/lib/workflow-engine/client'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from '@auxx/ui/components/input-group'
import { Label } from '@auxx/ui/components/label'
import { RadioTab, RadioTabItem } from '@auxx/ui/components/radio-tab'
import { Switch } from '@auxx/ui/components/switch'
import { useStore } from '@xyflow/react'
import { Globe, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { SetupSnippetView } from '~/components/global/setup-snippet-view'
import { useEnv } from '~/providers/dehydrated-state-provider'
import Field from '../../ui/field'
import Section from '../../ui/section'
import { getWebsiteFormSnippets, type WebsiteFormFlavor } from './website-form-snippet'

interface WorkflowWebsiteFormSectionProps {
  value: WorkflowWebsiteFormConfig | undefined
  shareToken?: string | null
  onChange: (value: WorkflowWebsiteFormConfig) => void
}

/** Lets the workspace's own websites submit to this workflow's form. */
export function WorkflowWebsiteFormSection({
  value,
  shareToken,
  onChange,
}: WorkflowWebsiteFormSectionProps) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { apiUrl } = useEnv()
  // Only the form fields: React Flow replaces the node list on every drag frame.
  const fields = useStore(
    useShallow((state) =>
      state.nodes.filter((node) => node.data.type === 'form-input').map((node) => node.data)
    )
  )
  const [flavor, setFlavor] = useState<WebsiteFormFlavor>('html')
  const snippets = useMemo(
    () =>
      shareToken
        ? getWebsiteFormSnippets(
            apiUrl,
            shareToken,
            extractFormInputConfigs({ nodes: fields.map((data) => ({ data })) })
          )
        : null,
    [apiUrl, shareToken, fields]
  )
  const config = value ?? { enabled: false, allowedDomains: [] }

  const addDomain = () => {
    if (!draft.trim()) return
    const domain = normalizeWebsiteDomain(draft)
    if (!domain) {
      setError('Enter a website address like example.com')
      return
    }
    if (!config.allowedDomains.includes(domain)) {
      onChange({ ...config, allowedDomains: [...config.allowedDomains, domain] })
    }
    setDraft('')
    setError(null)
  }

  return (
    <Section
      title='Website Form'
      description='Let a form on your own website start this workflow'
      showEnable
      enabled={config.enabled}
      onEnableChange={(enabled) => onChange({ ...config, enabled })}>
      <div className='space-y-4'>
        <Field
          title='Allowed websites'
          description='Only these websites can send the form. Subdomains are included.'>
          <div className='space-y-2'>
            {config.allowedDomains.map((domain) => (
              <InputGroup key={domain}>
                <InputGroupAddon align='inline-start'>
                  <Globe className='size-3 text-muted-foreground' />
                </InputGroupAddon>
                <InputGroupText className='ms-1 flex-1 truncate'>{domain}</InputGroupText>
                <InputGroupAddon align='inline-end'>
                  <InputGroupButton
                    variant='destructive-hover'
                    className='rounded-lg'
                    aria-label={`Remove ${domain}`}
                    size='icon-xs'
                    onClick={() =>
                      onChange({
                        ...config,
                        allowedDomains: config.allowedDomains.filter((d) => d !== domain),
                      })
                    }>
                    <Trash2 />
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            ))}
            <InputGroup>
              <InputGroupInput
                value={draft}
                placeholder='example.com'
                aria-label='Website address'
                aria-invalid={!!error}
                onChange={(e) => {
                  setDraft(e.target.value)
                  setError(null)
                }}
                onKeyDown={(e) => e.key === 'Enter' && addDomain()}
                onBlur={addDomain}
              />
              <InputGroupAddon align='inline-end'>
                <InputGroupButton size='icon-xs' aria-label='Add website' onClick={addDomain}>
                  <Plus />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            {error && <p className='text-xs text-destructive'>{error}</p>}
            {!error && config.allowedDomains.length === 0 && (
              <p className='text-xs text-muted-foreground'>
                Add a website first. Until then, nobody can send this form.
              </p>
            )}
          </div>
        </Field>
        <div className='flex items-center justify-between'>
          <div>
            <Label htmlFor='websiteSpamCheck' className='cursor-pointer'>
              Spam check
            </Label>
            <p className='mt-1 text-xs text-muted-foreground'>
              Checks that a person is sending the form, not a bot.
            </p>
          </div>
          <Switch
            id='websiteSpamCheck'
            size='sm'
            className='ml-4'
            checked={config.spamCheck !== false}
            onCheckedChange={(spamCheck) => onChange({ ...config, spamCheck })}
          />
        </div>
        {snippets && (
          <Field title='Install' description='Add the form to your website.'>
            <RadioTab
              value={flavor}
              onValueChange={(v) => setFlavor(v as WebsiteFormFlavor)}
              size='sm'
              radioGroupClassName='grid w-full grid-cols-2'
              className='border border-primary-200 flex w-full mb-3'>
              <RadioTabItem value='html' size='sm'>
                {snippets.html.label}
              </RadioTabItem>
              <RadioTabItem value='js' size='sm'>
                {snippets.js.label}
              </RadioTabItem>
            </RadioTab>
            <SetupSnippetView key={flavor} snippet={snippets[flavor]} />
          </Field>
        )}
      </div>
    </Section>
  )
}
