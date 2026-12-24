import React, { useEffect, useRef, useState } from 'react'
import { ArrowUp, Camera, Square, X } from 'lucide-react'
import { ErrorMsg } from './Tools'
import './talk.css'

// The one place for questions: on the page of the day and at the lower edge of the helper. `photo` makes
// a chosen picture small, without it there is no camera. `wake` is called when somebody begins to write, and
// `note` says before the first question where the words go.
export default function AskBar({ send, busy, stop, photo, dock, wake, note }) {
  const [near, come] = useState(false)
  const [text, type] = useState('')
  const [image, take] = useState(null)
  const [error, err] = useState('')
  const file = useRef(null)
  const bar = useRef(null)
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
  async function choose(event) {
    const chosen = event.target.files?.[0]
    event.target.value = ''
    if (!chosen) return
    err('')
    try {
      take(await photo(chosen))
    } catch (e) {
      err(e.message)
    }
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
          aria-label="Спроси своими словами"
          placeholder={dock ? 'Спроси что угодно' : 'Можно ещё картошку фри?'}
          rows={1}
          maxLength={6000}
          enterKeyHint="send"
          autoComplete="off"
          value={text}
          onFocus={() => {
            come(true)
            wake?.()
          }}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && ask(e)}
        />
        {busy ? (
          <button type="button" className="primary" aria-label="Остановить ответ" onClick={stop}>
            <Square />
          </button>
        ) : (
          <button className="primary" aria-label="Спросить" disabled={!text.trim() && !image}>
            <ArrowUp />
          </button>
        )}
      </div>
      {note && near && <small className="talk-sent">{note}</small>}
      {photo && <input ref={file} type="file" accept="image/*" hidden onChange={choose} />}
    </form>
  )
}
