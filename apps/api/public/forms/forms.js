// apps/api/public/forms/forms.js
// Runs on customers' websites: no dependencies, no build step, one global (AuxxForms).
;(() => {
  if (window.AuxxForms) return

  const API = new URL('../', document.currentScript.src).href
  const API_ORIGIN = new URL(API).origin
  const REQUEST_TIMEOUT = 90_000
  const SPAM_CHECK_TIMEOUT = 120_000
  const MAX_IMAGE_SIDE = 2400
  const SHRINK_ABOVE_BYTES = 2 * 1024 * 1024

  const failure = (code, message, fields) => ({ ok: false, code, message, fields: fields ?? {} })
  const NETWORK_FAILURE = failure(
    'NETWORK_ERROR',
    'The form could not be sent. Check your connection and try again.'
  )

  async function request(path, init) {
    try {
      const response = await fetch(API + path, {
        ...init,
        credentials: 'omit',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT),
      })
      const body = await response.json()
      if (response.ok) return { ok: true, data: body.data }
      const { code, message, details } = body.error ?? {}
      return failure(code ?? 'UNAVAILABLE', message ?? 'Something went wrong.', details?.fields)
    } catch {
      return NETWORK_FAILURE
    }
  }

  function newId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  }

  /** Large photos become JPEG, and so do HEIC photos where the browser can read them. */
  async function shrinkImage(file) {
    const isHeic = /\.(heic|heif)$/i.test(file.name)
    const isPhoto = /^image\/(jpeg|png|webp)$/.test(file.type)
    if (!isHeic && !(isPhoto && file.size > SHRINK_ABOVE_BYTES)) return file
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      const context = canvas.getContext('2d')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
      if (!blob || (!isHeic && blob.size >= file.size)) return file
      return new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' })
    } catch {
      return file
    }
  }

  /** The check runs in a frame on our domain, because its key only works there. */
  function createSpamCheck(formId, container) {
    const frame = document.createElement('iframe')
    frame.src = `${API}${formId}/spam-check#${encodeURIComponent(location.origin)}`
    frame.title = 'Spam check'
    const hide = () => {
      frame.style.cssText =
        'position:absolute;width:300px;height:65px;border:0;opacity:0;pointer-events:none'
    }
    const show = () => {
      frame.style.cssText = container
        ? 'display:block;width:300px;height:65px;border:0'
        : 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);width:300px;height:65px;border:0;z-index:2147483647'
    }
    hide()

    let settle = null
    let ready = false
    const start = () => {
      if (ready && settle) frame.contentWindow.postMessage('auxx-form:run', API_ORIGIN)
    }
    addEventListener('message', (event) => {
      if (event.source !== frame.contentWindow || event.origin !== API_ORIGIN) return
      const { type, token } = event.data ?? {}
      if (type === 'auxx-form:ready') {
        ready = true
        start()
      } else if (type === 'auxx-form:interactive') show()
      else if (type === 'auxx-form:token') settle?.(token)
    })
    ;(container ?? document.body).append(frame)

    return () =>
      new Promise((resolve) => {
        const timer = setTimeout(() => settle?.(undefined), SPAM_CHECK_TIMEOUT)
        settle = (token) => {
          clearTimeout(timer)
          settle = null
          hide()
          resolve(token)
        }
        start()
      })
  }

  function create(formId, options = {}) {
    const id = encodeURIComponent(formId)
    let form = null
    let getSpamToken = null
    let sending = null
    // Kept until an answer arrives, so a retry after a lost connection isn't sent twice.
    let attempt = null

    async function load() {
      if (form?.ok) return form
      form = await request(id)
      if (form.ok && form.data.spamCheckSiteKey) {
        getSpamToken ??= createSpamCheck(id, options.container)
      }
      return form
    }
    const loading = load()

    async function send({ values = {}, files = {} }) {
      await loading
      const loaded = await load()
      if (!loaded.ok) return loaded

      const parts = []
      for (const [name, value] of Object.entries(files)) {
        const list = value instanceof File ? [value] : Array.from(value ?? [])
        for (const file of list) parts.push([name, await shrinkImage(file)])
      }

      const content = JSON.stringify([
        values,
        parts.map(([name, file]) => [name, file.name, file.size]),
      ])
      if (attempt?.content !== content) attempt = { content, id: newId() }

      let spamToken
      if (getSpamToken) {
        spamToken = await getSpamToken()
        if (!spamToken) {
          return failure('SPAM_CHECK_FAILED', 'The spam check failed. Please try again.')
        }
      }

      const body = new FormData()
      body.set(
        'payload',
        JSON.stringify({
          submissionId: attempt.id,
          values,
          spamToken,
          pageUrl: location.origin + location.pathname,
        })
      )
      for (const [name, file] of parts) body.append(name, file, file.name)

      const result = await request(`${id}/submissions`, { method: 'POST', body })
      if (!result.ok) return result
      attempt = null
      return { ok: true }
    }

    return {
      /** The form's fields, or a failure. */
      fields: async () => {
        await loading
        const loaded = await load()
        return loaded.ok ? { ok: true, fields: loaded.data.fields } : loaded
      },
      /** Never throws. A second call while one is running returns the first one's answer. */
      submit: (submission = {}) => {
        sending ??= send(submission).finally(() => {
          sending = null
        })
        return sending
      },
    }
  }

  /** Collect a form element's answers by input name, typed the way the workflow expects. */
  function collect(element, fields) {
    const data = new FormData(element)
    const values = {}
    const files = {}
    for (const { name, type } of fields) {
      if (type === 'file') {
        files[name] = data.getAll(name).filter((file) => file instanceof File && file.size > 0)
      } else if (type === 'boolean') {
        const value = data.get(name)
        values[name] = value !== null && value !== 'false'
      } else {
        const all = data.getAll(name).filter((value) => value !== '')
        if (all.length > 0) values[name] = all.length > 1 || type === 'tags' ? all : all[0]
      }
    }
    return { values, files }
  }

  /** Send a plain HTML form through Auxx. Fires `auxx:success` and `auxx:error` on it. */
  function attach(element) {
    if (element.dataset.auxxReady) return
    element.dataset.auxxReady = 'true'
    const client = create(element.dataset.auxxForm, {
      container: element.querySelector('[data-auxx-spam-check]'),
    })
    const status = element.querySelector('[data-auxx-status]')
    const say = (text) => {
      if (status) status.textContent = text
    }

    element.addEventListener('submit', async (event) => {
      event.preventDefault()
      const buttons = element.querySelectorAll('[type=submit], button:not([type])')
      const lock = (locked) => {
        for (const button of buttons) button.disabled = locked
      }
      lock(true)
      say('Sending…')
      const loaded = await client.fields()
      const result = loaded.ok ? await client.submit(collect(element, loaded.fields)) : loaded
      lock(false)

      if (result.ok) {
        say(element.dataset.auxxSuccess || 'Thank you. We received your message.')
        element.reset()
      } else {
        const details = Object.values(result.fields)
        say(details.length > 0 ? details.join('. ') : result.message)
      }
      element.dispatchEvent(
        new CustomEvent(result.ok ? 'auxx:success' : 'auxx:error', {
          bubbles: true,
          detail: result,
        })
      )
    })
  }

  window.AuxxForms = { create, attach }

  const attachAll = () => {
    for (const element of document.querySelectorAll('form[data-auxx-form]')) attach(element)
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', attachAll)
  else attachAll()
})()
