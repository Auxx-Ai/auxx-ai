// apps/web/src/components/workflow/panels/settings/website-form-snippet.ts

import type { FormInputConfig } from '@auxx/lib/workflow-engine/client'
import { BaseType, deriveFieldName } from '@auxx/lib/workflow-engine/client'
import type { SetupSnippet } from '~/components/global/setup-snippet-view'
import { CodeLanguage } from '../../ui/code-editor/types'

const INPUT_TYPES: Partial<Record<BaseType, string>> = {
  [BaseType.EMAIL]: 'email',
  [BaseType.URL]: 'url',
  [BaseType.NUMBER]: 'number',
  [BaseType.PHONE]: 'tel',
  [BaseType.DATE]: 'date',
  [BaseType.FILE]: 'file',
  [BaseType.BOOLEAN]: 'checkbox',
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function fieldHtml(field: FormInputConfig): string {
  const name = escapeHtml(fieldName(field))
  const label = escapeHtml(field.label)
  const required = field.required ? ' required' : ''

  const options = field.inputType === BaseType.ENUM ? field.typeOptions?.enum?.options : undefined
  if (options) {
    const list = options
      .map((o) => `      <option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`)
      .join('\n')
    return `  <label>${label}\n    <select name="${name}"${required}>\n${list}\n    </select>\n  </label>`
  }

  const type = INPUT_TYPES[field.inputType] ?? 'text'
  const multiple =
    field.inputType === BaseType.FILE && field.typeOptions?.file?.allowMultiple ? ' multiple' : ''
  return `  <label>${label} <input type="${type}" name="${name}"${multiple}${required}></label>`
}

const fieldName = (field: FormInputConfig) => field.fieldName || deriveFieldName(field.label)

export type WebsiteFormFlavor = 'html' | 'js'

/** What to paste: a ready-made form, or the calls for a form the site already has. */
export function getWebsiteFormSnippets(
  apiUrl: string,
  shareToken: string,
  fields: FormInputConfig[]
): Record<WebsiteFormFlavor, SetupSnippet> {
  const script = `<script src="${apiUrl}/forms/assets/forms.js"></script>`
  const isFile = (field: FormInputConfig) => field.inputType === BaseType.FILE
  const values = fields
    .filter((field) => !isFile(field))
    .map((field) => `        ${fieldName(field)}: '…',`)
  const files = fields
    .filter(isFile)
    .map((field) => `        ${fieldName(field)}: fileInput.files,`)
  const filesBlock = files.length > 0 ? `\n      files: {\n${files.join('\n')}\n      },` : ''

  return {
    html: {
      label: 'Ready-made form',
      blocks: [
        {
          language: CodeLanguage.html,
          value: `<form data-auxx-form="${escapeHtml(shareToken)}">
${fields.map(fieldHtml).join('\n')}
  <div data-auxx-spam-check></div>
  <button type="submit">Send</button>
  <p data-auxx-status role="status"></p>
</form>
${script}`,
        },
      ],
      note: 'Paste where the form should appear and style it like the rest of your site. Publish the workflow first.',
    },
    js: {
      label: 'Own form',
      blocks: [
        {
          language: CodeLanguage.html,
          value: `${script}
<script>
  const form = AuxxForms.create('${shareToken}')

  // Call this when your form is submitted.
  async function send() {
    const result = await form.submit({
      values: {
${values.join('\n')}
      },${filesBlock}
    })
    if (result.ok) {
      // Show your thank-you message.
    } else {
      // result.message, and result.fields with a message per field name.
    }
  }
</script>`,
        },
      ],
      note: 'For a form your site already has. Large photos are made smaller before they are sent.',
    },
  }
}
