// apps/web/src/components/workflow/panels/settings/website-form-snippet.test.ts

import { BaseType } from '@auxx/lib/workflow-engine/client'
import { describe, expect, it } from 'vitest'
import { getWebsiteFormSnippets } from './website-form-snippet'

const snippets = getWebsiteFormSnippets('https://api.test/api/v1', 'share-1', [
  { nodeId: 'a', label: 'Name "<b>"', inputType: BaseType.STRING, required: true },
  {
    nodeId: 'b',
    label: 'Photos',
    fieldName: 'pics',
    inputType: BaseType.FILE,
    typeOptions: { file: { allowMultiple: true } },
  },
])

describe('getWebsiteFormSnippets', () => {
  it('writes an input per field and escapes labels', () => {
    const html = snippets.html.blocks[0]!.value
    expect(html).toContain('<form data-auxx-form="share-1">')
    expect(html).toContain('Name &quot;&lt;b&gt;&quot;')
    expect(html).toContain('<input type="file" name="pics" multiple>')
    expect(html).toContain('src="https://api.test/api/v1/forms/assets/forms.js"')
  })

  it('separates values and files in the JavaScript version', () => {
    const js = snippets.js.blocks[0]!.value
    expect(js).toContain('pics: fileInput.files,')
    expect(js.indexOf('files: {')).toBeGreaterThan(js.indexOf('values: {'))
  })
})
