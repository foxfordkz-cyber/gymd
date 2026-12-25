import React, { useEffect, useRef, useState } from 'react'
import { ArrowUp, Camera, ClipboardPaste, Square, X } from 'lucide-react'
import { ErrorMsg } from './Tools'
import { t } from './lang'
import { dayFrom } from './later'
import './talk.css'

// Read at the tap itself, Safari allows it only then.
async function clipboard() {
  // The copy of a table may be plain cells without their rows, the HTML beside it has them.
  if (navigator.clipboard.read)
    try {
      const parts = { text: '', html: '' }
      for (const item of await navigator.clipboard.read())
        for (const [key, type] of [
          ['text', 'text/plain'],
          ['html', 'text/html'],
        ])
          if (item.types.includes(type)) parts[key] ||= await (await item.getType(type)).text()
      return parts
    } catch (e) {
      if (e.name === 'NotAllowedError') throw e
    }
  return { text: await navigator.clipboard.readText() }
}

// The one place for questions: on the page of the day and at the lower edge of the helper. `photo` makes
// a chosen picture small, without it there is no camera. `wake` is called when somebody begins to write, and
// `note` says before the first question where the words go. A day of food from another chat needs no second tap,
// it is sent as soon as it is pasted. `given` came from another app: it fills the field and waits for the person.
// `food` are the words over the field on the page of food.
export default function AskBar({ send, busy, stop, photo, dock, wake, note, given, food }) {
  const [near, come] = useState(false)
  const [text, type] = useState('')
  const [image, take] = useState(null)
  const [error, err] = useState('')
  const file = useRef(null)
  const bar = useRef(null)
  const field = useRef(null)
  const rows = useRef('')
  function ask(event) {
    event?.preventDefault()
    if (!text.trim() && !image) return
    send(text, image)
    type('')
    take(null)
    err('')
    // The keyboard goes away, the answer needs the room.
    document.activeElement?.blur()
  }
  function choose(event) {
    const chosen = event.target.files?.[0]
    event.target.value = ''
    if (chosen) show(chosen)
  }
  async function show(chosen) {
    err('')
    try {
      take(await photo(chosen))
    } catch (e) {
      err(e.message)
    }
  }
  useEffect(() => {
    if (!given || given.taken) return
    given.taken = true
    if (given.text) type(given.text)
    if (given.photo && photo) show(given.photo)
  }, [given])
  // True when the text is a day of food and has gone to its card. The reader may still be on its way: who goes on
  // writing meanwhile keeps the words.
  async function sendDay(parts, before) {
    const day = !image && (await dayFrom(parts))
    if (!day || field.current?.value !== before) return false
    send(day)
    type('')
    err('')
    document.activeElement?.blur()
    return true
  }
  async function paste() {
    err('')
    wake?.()
    try {
      const parts = await clipboard()
      if (await sendDay(parts, '')) return
      if (parts.text?.trim()) type((now) => now || parts.text.trim())
      else err('Буфер пуст. Сначала скопируй ответ своей ИИ.')
    } catch {
      err('Браузер не дал прочитать буфер. Вставь ответ в поле.')
      field.current?.focus()
    }
  }
  function change(value) {
    type(value)
    // The keyboard of a phone pastes without a paste event: many signs come at once.
    if (value.length - text.length > 40) sendDay({ text: value, html: rows.current }, value)
    rows.current = ''
  }
  // The keyboard of a phone covers the lower half of a full sheet: the sheet becomes shorter by it.
  useEffect(() => {
    const view = window.visualViewport
    const sheet = dock && bar.current.closest('dialog')
    if (!view || !sheet) return
    const fit = () => {
      const keyboard = innerHeight - view.height > 120 && view.scale < 1.05
      sheet.style.height = keyboard ? view.height + 'px' : ''
      sheet.style.marginTop = keyboard ? view.offsetTop + 'px' : ''
    }
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
      sheet.style.height = sheet.style.marginTop = ''
    }
  }, [dock])
  return (
    <form className={'talk-bar' + (dock ? ' dock' : '')} ref={bar} onSubmit={ask}>
      {image && (
        <span className="talk-shot">
          <img src={image} alt="Снимок к вопросу" />
          <button type="button" aria-label="Убрать снимок" onClick={() => take(null)}>
            <X />
          </button>
        </span>
      )}
      {image && photo && !text && !busy && (
        <button
          type="button"
          className="talk-note"
          onClick={() => {
            send(t('Запиши эту еду'), image)
            take(null)
          }}
        >
          Записать эту еду
        </button>
      )}
      {food && <b>{food}</b>}
      <ErrorMsg value={error} />
      <div>
        {photo && (
          <button
            type="button"
            className="icon"
            aria-label="Снимок к вопросу"
            onClick={() => file.current.click()}
          >
            <Camera />
          </button>
        )}
        <textarea
          ref={field}
          aria-label={food ?? 'Спроси своими словами'}
          placeholder={dock ? 'Спроси что угодно' : food ? '2 яйца и кофе' : 'Можно ещё фри?'}
          rows={1}
          maxLength={20000}
          enterKeyHint="send"
          autoComplete="off"
          value={text}
          onFocus={() => {
            come(true)
            wake?.()
          }}
          onChange={(e) => change(e.target.value)}
          onPaste={(e) => {
            rows.current = e.clipboardData.getData('text/html')
          }}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && ask(e)}
        />
        {busy ? (
          <button type="button" className="primary" aria-label="Остановить ответ" onClick={stop}>
            <Square />
          </button>
        ) : !text && !image ? (
          <button type="button" className="talk-paste" aria-label="Вставить" onClick={paste}>
            <ClipboardPaste />
            <span>Вставить</span>
          </button>
        ) : (
          <button
            className="primary"
            aria-label={food ? 'Посчитать' : 'Спросить'}
            disabled={!text.trim() && !image}
          >
            <ArrowUp />
          </button>
        )}
      </div>
      {note && near && <small className="talk-sent">{note}</small>}
      {photo && <input ref={file} type="file" accept="image/*" hidden onChange={choose} />}
    </form>
  )
}
