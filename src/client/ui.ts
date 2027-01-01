/**
 * The settings surface.
 *
 * Rendered into a shadow root rather than a host slot: this package is meant to
 * be installable from npm by any DSH profile, so it cannot depend on a slot id
 * that a given DSH release may or may not declare. A shadow root also keeps the
 * styles out of the host page in both directions.
 *
 * Everything here is plain DOM — no React import — which keeps the browser
 * bundle free of runtime dependencies.
 */

import { isPlayableUrl, looksLikeAudioUrl, type SoundSettings, type SoundSource } from './settings.ts'
import { PRESETS } from './presets.ts'

/** Callbacks the page wires to storage and playback. */
export interface PanelOptions {
  /** Current settings, read on every render. */
  getSettings(): SoundSettings
  /** Persist a changed settings object. */
  save(settings: SoundSettings): void
  /** Import and validate a chosen file; resolves to an error message or null. */
  importFile(file: File): Promise<string | null>
  /** Forget the imported file. */
  clearFile(): Promise<void>
  /** Label for the imported clip, or '' when none is stored. */
  clipLabel(): string
  /** Play the current sound; resolves to an error message or null. */
  test(): Promise<string | null>
  /** Audition one preset bank sound; resolves to an error message or null. */
  preview(presetId: string): Promise<string | null>
}

const STYLE = `
:host { all: initial; color-scheme: light dark; }
.panel {
  position: fixed; z-index: 2147483000;
  width: 272px; max-height: 64vh; overflow: auto;
  font: 12px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
  color: var(--dsw-alias-label-primary, #e6e8ee);
  background: var(--dsw-alias-bg-overlay, #1b1e26);
  border: 1px solid var(--dsw-alias-border-l1, #2f3542);
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(0,0,0,.35); padding: 10px 12px;
}
.header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.title { font-weight: 600; font-size: 13px; }
.close { background: none; border: 0; color: var(--dsw-alias-label-secondary, #9aa4b8); font-size: 14px; cursor: pointer; padding: 0 4px; }
.close:hover { color: var(--dsw-alias-label-primary, #e6e8ee); }
.row { display: flex; align-items: center; gap: 6px; margin: 5px 0; }
.row.compact { margin: 2px 0; }
.row.column { flex-direction: column; align-items: stretch; gap: 3px; }
label { color: var(--dsw-alias-label-secondary, #c3c9d6); }
input[type=text], input[type=number] {
  width: 100%; box-sizing: border-box; padding: 4px 6px; border-radius: 5px;
  border: 1px solid var(--dsw-alias-border-l2, #39414f);
  background: var(--dsw-alias-bg-layer-2, #12151b);
  color: var(--dsw-alias-label-primary, #e6e8ee); font: inherit;
}
input[type=range] { width: 100%; }
input[type=checkbox], input[type=radio] { accent-color: #4f6ef7; }
button.action {
  padding: 4px 8px; border-radius: 5px; border: 1px solid var(--dsw-alias-border-l2, #39414f);
  background: var(--dsw-alias-bg-layer-2, #232936);
  color: var(--dsw-alias-label-primary, #e6e8ee); font: inherit; cursor: pointer;
}
button.action:hover { filter: brightness(1.15); }
/* Fixed accent, not --dsw-alias-brand-primary: that token is the on-brand text
   color (light in dark theme, dark in light theme), so as a background it
   inverts. #4f6ef7 reads on white text in both themes. */
button.primary { background: #4f6ef7; border-color: #4f6ef7; color: #fff; }
button.primary:hover { filter: brightness(1.12); }
.hint { color: var(--dsw-alias-label-secondary, #8792a6); font-size: 10.5px; margin-top: 4px; }
.status { color: var(--dsw-alias-state-success-primary, #7dd3a0); font-size: 11px; min-height: 14px; margin-top: 4px; }
.error { color: var(--dsw-alias-state-error-primary, #f08a8a); }
.trigger {
  position: fixed; right: 14px; top: 50%; transform: translateY(-50%); z-index: 2147483000;
  width: 32px; height: 32px; border-radius: 16px; cursor: pointer;
  display: flex; align-items: center; justify-content: center; padding: 0;
  touch-action: none; user-select: none;
  border: 1px solid var(--dsw-alias-border-l2, #39414f);
  background: var(--dsw-alias-bg-layer-1, #1b1e26);
  box-shadow: 0 4px 14px rgba(0,0,0,.3);
}
.trigger:hover { filter: brightness(1.15); }
.hidden { display: none; }
`

/** Simplified flat bell, orange body with a pink clapper — no emoji. */
const BELL_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">' +
  '<path d="M12 3.2a5.4 5.4 0 0 1 5.4 5.4v3.1l1.7 2.9a.9.9 0 0 1-.78 1.35H5.68a.9.9 0 0 1-.78-1.35l1.7-2.9V8.6A5.4 5.4 0 0 1 12 3.2z" fill="#ff8a3d"/>' +
  '<path d="M10.2 17.6h3.6a1.8 1.8 0 0 1-3.6 0z" fill="#ff5c8a"/></svg>'

/** Build one labelled checkbox bound to a settings field. */
function checkbox(label: string, checked: boolean, onChange: (value: boolean) => void): HTMLLabelElement {
  const row = document.createElement('label')
  row.className = 'row'
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.checked = checked
  input.addEventListener('change', () => { onChange(input.checked) })
  const text = document.createElement('span')
  text.textContent = label
  row.append(input, text)
  return row
}

/**
 * Mount the floating bell and its settings panel.
 * @param options - storage and playback callbacks.
 * @returns disposer that removes every node it created.
 */
export function mountSettingsPanel(options: PanelOptions): () => void {
  const host = document.createElement('div')
  host.setAttribute('data-dsh-plugin-sound', '')
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = STYLE

  const trigger = document.createElement('button')
  trigger.className = 'trigger'
  trigger.type = 'button'
  trigger.title = 'Notification sound settings'
  trigger.setAttribute('aria-label', 'Notification sound settings')
  trigger.innerHTML = BELL_SVG

  const panel = document.createElement('div')
  panel.className = 'panel hidden'

  const status = document.createElement('div')
  status.className = 'status'
  let statusTimer: ReturnType<typeof setTimeout> | undefined
  const setStatus = (text: string, isError = false): void => {
    status.textContent = text
    status.classList.toggle('error', isError)
    if (statusTimer !== undefined) clearTimeout(statusTimer)
    if (text !== '') statusTimer = setTimeout(() => { if (status.textContent === text) status.textContent = '' }, 4000)
  }

  const render = (): void => {
    const settings = options.getSettings()
    panel.replaceChildren()

    const header = document.createElement('div')
    header.className = 'header'
    const title = document.createElement('span')
    title.className = 'title'
    title.textContent = 'Notification sound'
    const close = document.createElement('button')
    close.className = 'close'
    close.type = 'button'
    close.textContent = '✕'
    close.addEventListener('click', () => { panel.classList.add('hidden') })
    header.append(title, close)

    const enabled = checkbox('Play a sound when a turn finishes', settings.enabled, (value) => {
      update({ enabled: value })
    })

    const sourceRow = document.createElement('div')
    sourceRow.className = 'row column'
    const sourceLabel = document.createElement('label')
    sourceLabel.textContent = 'Sound'
    const sources: Array<[SoundSource, string]> = [
      ['builtin', 'Built-in sounds (presets, no file needed)'],
      ['file', 'Imported file (WAV / OGG / MP3)'],
      ['url', 'Direct audio URL'],
    ]
    sourceRow.append(sourceLabel)
    for (const [value, text] of sources) {
      const option = document.createElement('label')
      option.className = 'row'
      const radio = document.createElement('input')
      radio.type = 'radio'
      radio.name = 'dsh-sound-source'
      radio.checked = settings.source === value
      radio.addEventListener('change', () => { if (radio.checked) update({ source: value }) })
      const label = document.createElement('span')
      label.textContent = text
      option.append(radio, label)
      sourceRow.append(option)
    }

    const presetRow = document.createElement('div')
    presetRow.className = 'row column'
    const presetLabel = document.createElement('label')
    presetLabel.textContent = 'Preset'
    presetRow.append(presetLabel)
    for (const preset of PRESETS) {
      const option = document.createElement('div')
      option.className = 'row compact'
      const radio = document.createElement('input')
      radio.type = 'radio'
      radio.name = 'dsh-sound-preset'
      radio.checked = settings.preset === preset.id
      radio.addEventListener('change', () => { if (radio.checked) update({ preset: preset.id }) })
      const text = document.createElement('span')
      text.textContent = preset.label
      const previewButton = document.createElement('button')
      previewButton.className = 'action'
      previewButton.type = 'button'
      previewButton.textContent = '▶'
      previewButton.title = `Preview ${preset.label}`
      previewButton.style.padding = '2px 6px'
      previewButton.addEventListener('click', () => {
        void options.preview(preset.id).then((message) => {
          if (message !== null) setStatus(message, true)
        })
      })
      option.append(radio, text, previewButton)
      presetRow.append(option)
    }

    const fileRow = document.createElement('div')
    fileRow.className = 'row column'
    const fileLabel = document.createElement('label')
    fileLabel.textContent = options.clipLabel() === '' ? 'No file imported yet' : `Imported: ${options.clipLabel()}`
    const fileActions = document.createElement('div')
    fileActions.className = 'row'
    const picker = document.createElement('input')
    picker.type = 'file'
    picker.accept = 'audio/*,.wav,.ogg,.mp3,.m4a,.flac'
    picker.className = 'hidden'
    picker.addEventListener('change', () => {
      const file = picker.files?.[0]
      if (file === undefined) return
      void options.importFile(file).then((error) => {
        if (error !== null) { setStatus(error, true); return }
        update({ source: 'file' })
        setStatus('Imported.')
        render()
      })
    })
    const importButton = document.createElement('button')
    importButton.className = 'action'
    importButton.type = 'button'
    importButton.textContent = 'Choose file…'
    importButton.addEventListener('click', () => { picker.click() })
    fileActions.append(importButton)
    if (options.clipLabel() !== '') {
      const clearButton = document.createElement('button')
      clearButton.className = 'action'
      clearButton.type = 'button'
      clearButton.textContent = 'Remove'
      clearButton.addEventListener('click', () => {
        void options.clearFile().then(() => { setStatus('Removed.'); render() })
      })
      fileActions.append(clearButton)
    }
    fileRow.append(fileLabel, fileActions, picker)

    const urlRow = document.createElement('div')
    urlRow.className = 'row column'
    const urlLabel = document.createElement('label')
    urlLabel.textContent = 'Audio URL (https, .mp3/.ogg/.wav)'
    const urlInput = document.createElement('input')
    urlInput.type = 'text'
    urlInput.placeholder = 'https://example.com/ding.mp3'
    urlInput.value = settings.url
    urlInput.addEventListener('change', () => { update({ url: urlInput.value, source: 'url' }) })
    urlRow.append(urlLabel, urlInput)
    if (settings.url !== '' && !isPlayableUrl(settings.url)) {
      const urlHint = document.createElement('div')
      urlHint.className = 'hint'
      urlHint.textContent = 'Use an https:// link. Plain http is accepted only for localhost, and a URL carrying a username or password is refused.'
      urlRow.append(urlHint)
    } else if (settings.url !== '' && !looksLikeAudioUrl(settings.url)) {
      const urlHint = document.createElement('div')
      urlHint.className = 'hint'
      urlHint.textContent = 'That looks like a web page. Open it, copy the direct audio link (ending in .mp3, .ogg, or .wav), and paste that instead.'
      urlRow.append(urlHint)
    }

    const volumeRow = document.createElement('div')
    volumeRow.className = 'row column'
    const volumeLabel = document.createElement('label')
    volumeLabel.textContent = `Volume: ${Math.round(settings.volume * 100)}%`
    const volume = document.createElement('input')
    volume.type = 'range'
    volume.min = '0'
    volume.max = '100'
    volume.step = '5'
    volume.value = String(Math.round(settings.volume * 100))
    volume.addEventListener('input', () => {
      volumeLabel.textContent = `Volume: ${volume.value}%`
      update({ volume: Number(volume.value) / 100 }, false)
    })
    volumeRow.append(volumeLabel, volume)

    const hiddenOnly = checkbox('Only when this window is not focused', settings.onlyWhenHidden, (value) => {
      update({ onlyWhenHidden: value })
    })
    const mainOnly = checkbox('Ignore background sessions (subagents)', settings.onlyMainSession, (value) => {
      update({ onlyMainSession: value })
    })

    const minRow = document.createElement('div')
    minRow.className = 'row'
    const minLabel = document.createElement('label')
    minLabel.textContent = 'Skip turns shorter than'
    const minInput = document.createElement('input')
    minInput.type = 'number'
    minInput.min = '0'
    minInput.max = '600'
    minInput.step = '1'
    minInput.value = String(Math.round(settings.minTurnMs / 1000))
    minInput.style.width = '56px'
    minInput.addEventListener('change', () => {
      update({ minTurnMs: Math.max(0, Math.min(600, Number(minInput.value) || 0)) * 1000 })
    })
    const seconds = document.createElement('span')
    seconds.textContent = 's'
    minRow.append(minLabel, minInput, seconds)

    const actions = document.createElement('div')
    actions.className = 'row'
    const testButton = document.createElement('button')
    testButton.className = 'action primary'
    testButton.type = 'button'
    testButton.textContent = 'Test sound'
    testButton.addEventListener('click', () => {
      void options.test().then((message) => {
        if (message === null) setStatus('Played.')
        else setStatus(message, true)
      })
    })
    actions.append(testButton)

    const hint = document.createElement('div')
    hint.className = 'hint'
    hint.textContent = 'You are responsible for the rights to any audio you import or link. Nothing is uploaded anywhere.'

    panel.append(header, enabled, sourceRow, presetRow, fileRow, urlRow, volumeRow, hiddenOnly, mainOnly, minRow, actions, status, hint)
  }

  /** Apply one change, persist it, and re-render the panel. */
  function update(patch: Partial<SoundSettings>, rerender = true): void {
    options.save({ ...options.getSettings(), ...patch })
    if (rerender) render()
  }

  /** Trigger size in pixels; mirrors the .trigger CSS. */
  const TRIGGER_SIZE = 32
  /** Pointer travel below which a press still counts as a click. */
  const DRAG_THRESHOLD = 4

  let suppressClick = false

  /** Clamp a position so the trigger stays fully on screen. */
  function clampTriggerPos(x: number, y: number): { x: number, y: number } {
    return {
      x: Math.min(Math.max(x, 0), Math.max(0, globalThis.innerWidth - TRIGGER_SIZE)),
      y: Math.min(Math.max(y, 0), Math.max(0, globalThis.innerHeight - TRIGGER_SIZE)),
    }
  }

  /** Move the trigger to a viewport position and drop the default anchoring. */
  function setTriggerPos(x: number, y: number): void {
    const pos = clampTriggerPos(x, y)
    trigger.style.left = `${Math.round(pos.x)}px`
    trigger.style.top = `${Math.round(pos.y)}px`
    trigger.style.right = 'auto'
    trigger.style.transform = 'none'
  }

  /** Anchor the open panel beside the trigger, on the side with more room. */
  function placePanel(): void {
    if (panel.classList.contains('hidden')) return
    const rect = trigger.getBoundingClientRect()
    const gap = 10
    const panelWidth = 272
    const leftRoom = rect.left - gap - panelWidth
    const rightRoom = globalThis.innerWidth - rect.right - gap - panelWidth
    let left = leftRoom >= 0 ? rect.left - gap - panelWidth
      : rightRoom >= 0 ? rect.right + gap
      : Math.max(8, (globalThis.innerWidth - panelWidth) / 2)
    left = Math.min(Math.max(left, 8), Math.max(8, globalThis.innerWidth - panelWidth - 8))
    const height = panel.offsetHeight
    let top = rect.top + rect.height / 2 - height / 2
    top = Math.min(Math.max(top, 8), Math.max(8, globalThis.innerHeight - height - 8))
    panel.style.left = `${Math.round(left)}px`
    panel.style.top = `${Math.round(top)}px`
  }

  /** Persist the trigger's current position through the settings store. */
  function persistTriggerPos(): void {
    const rect = trigger.getBoundingClientRect()
    options.save({ ...options.getSettings(), iconPos: { x: Math.round(rect.left), y: Math.round(rect.top) } })
  }

  interface DragState {
    pointerId: number
    startX: number
    startY: number
    origX: number
    origY: number
    moved: boolean
  }
  let drag: DragState | undefined

  trigger.addEventListener('pointerdown', (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const rect = trigger.getBoundingClientRect()
    drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, origX: rect.left, origY: rect.top, moved: false }
    trigger.setPointerCapture(event.pointerId)
  })

  trigger.addEventListener('pointermove', (event: PointerEvent) => {
    if (drag === undefined || event.pointerId !== drag.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    drag.moved = true
    setTriggerPos(drag.origX + dx, drag.origY + dy)
    placePanel()
  })

  const endDrag = (event: PointerEvent): void => {
    if (drag === undefined || event.pointerId !== drag.pointerId) return
    const moved = drag.moved
    drag = undefined
    if (trigger.hasPointerCapture(event.pointerId)) trigger.releasePointerCapture(event.pointerId)
    if (moved) {
      suppressClick = true
      persistTriggerPos()
      placePanel()
    }
  }
  trigger.addEventListener('pointerup', endDrag)
  trigger.addEventListener('pointercancel', endDrag)

  // Restore the dragged position, and keep it on screen when the window changes.
  const savedPos = options.getSettings().iconPos
  if (savedPos !== undefined) setTriggerPos(savedPos.x, savedPos.y)
  const onResize = (): void => {
    const rect = trigger.getBoundingClientRect()
    const clamped = clampTriggerPos(rect.left, rect.top)
    if (clamped.x !== rect.left || clamped.y !== rect.top) setTriggerPos(clamped.x, clamped.y)
    placePanel()
  }
  globalThis.addEventListener('resize', onResize)

  trigger.addEventListener('click', () => {
    if (suppressClick) { suppressClick = false; return }
    const open = panel.classList.contains('hidden')
    if (open) { render(); placePanel() }
    panel.classList.toggle('hidden', !open)
  })

  shadow.append(style, trigger, panel)
  document.body.append(host)

  return () => {
    host.remove()
    globalThis.removeEventListener('resize', onResize)
    if (statusTimer !== undefined) clearTimeout(statusTimer)
  }
}
