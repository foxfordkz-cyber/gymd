import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowUp, Camera, Check, ClipboardPaste, Square, Undo2, X } from 'lucide-react'
import { dayWith, freshRows, writeCard } from './alone.js'
import { iso, num } from './day'
import { preparePhoto } from './Editor'
import { mealFrom, titleOf } from './foodSaid.js'
import { t } from './lang.js'
import { mealNow } from './nutrition'
import { pastedFrom } from './pastedDay.js'
import Pasted, { AskTable } from './Pasted'
import { Card, EatCard, isReady, noteText } from './TalkCards'
import { ErrorMsg } from './Tools'
import { SENT_WITH_QUESTION } from './sentToClaude'
import './talk.css'

const whole = (n) => num(Math.round(n))
const small = (name) => name[0].toLowerCase() + name.slice(1)

// --- the field ---

const nowIs = () => ({ today: iso(), hour: new Date().getHours() })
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

// The one place for questions: on the page of the day and at the lower edge of the helper. A day of food from
// another chat needs no second tap, it is sent as soon as it is pasted. `given` came from another app: it fills
// the field and waits for the person.
export function AskBar({ send, busy, stop, photo, dock, given }) {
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
  async function show(chosen) {
    err('')
    try {
      take(await preparePhoto(chosen))
    } catch (e) {
      err(e.message)
    }
  }
  function choose(event) {
    const chosen = event.target.files?.[0]
    event.target.value = ''
    if (chosen) show(chosen)
  }
  useEffect(() => {
    if (!given || given.taken) return
    given.taken = true
    if (given.text) type(given.text)
    if (given.photo) show(given.photo)
  }, [given])
  // True when the text is a day of food and has gone to its card.
  function sendDay(parts) {
    const day = !image && pastedFrom(parts, nowIs())
    if (!day) return false
    send(day)
    type('')
    err('')
    document.activeElement?.blur()
    return true
  }
  async function paste() {
    err('')
    try {
      const parts = await clipboard()
      if (sendDay(parts)) return
      if (parts.text?.trim()) type(parts.text.trim())
      else err('Буфер пуст. Сначала скопируй ответ своей ИИ.')
    } catch {
      err('Браузер не дал прочитать буфер. Вставь ответ в поле.')
      bar.current?.querySelector('textarea').focus()
    }
  }
  function change(value) {
    // The keyboard of a phone pastes without a paste event: many signs come at once.
    if (value.length - text.length > 40 && sendDay({ text: value })) return
    type(value)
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
          placeholder={dock ? 'Спроси что угодно' : 'Можно ещё фри?'}
          rows={1}
          maxLength={20000}
          enterKeyHint="send"
          autoComplete="off"
          value={text}
          onChange={(e) => change(e.target.value)}
          onPaste={(e) => {
            const [plain, html] = ['text/plain', 'text/html'].map((of) => e.clipboardData.getData(of))
            if (sendDay({ text: plain, html })) e.preventDefault()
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
          <button className="primary" aria-label="Спросить" disabled={!text.trim() && !image}>
            <ArrowUp />
          </button>
        )}
      </div>
      {photo && <input ref={file} type="file" accept="image/*" hidden onChange={choose} />}
    </form>
  )
}

// --- what a tap does and what takes it back ---

const DONE = { plan: 'Стоит в плане', goal: 'Цель поставлена' }
const PRESS = { plan: 'Поставить в план', goal: 'Поставить цель' }
const FREE = Array(7).fill(null)

// The record of today as it stands now. After an offline save it gets another id from the server.
const recordNow = ({ entry }, items) =>
  items.find((e) => e.id === entry.id) ??
  items.find(
    (e) =>
      String(entry.id).startsWith('local:') &&
      ['type', 'date', 'name', 'kcal', 'kg', 'hours'].every((key) => e[key] === entry[key]),
  )

async function save(card, rows, { goals, items, today, hour }, hands) {
  if (card.kind === 'plan') {
    const before = goals.week ?? FREE
    await hands.saveWeek(card.week)
    return { week: before }
  }
  if (card.kind === 'goal') {
    const keys = [
      ...Object.keys(card.patch),
      ...('weight' in card.patch && goals.weight ? ['pace'] : []),
    ]
    const before = Object.fromEntries(keys.map((key) => [key, goals[key] ?? null]))
    await hands.saveGoals(card.patch)
    return { goals: before }
  }
  if (card.kind === 'note' && card.note === 'water') {
    hands.drink(card.value)
    return { ml: card.value }
  }
  if (card.kind === 'note' && card.note === 'steps') {
    const before = items.find((e) => e.type === 'steps' && e.date === today)?.count
    await hands.walk(card.value)
    return { steps: before ?? null }
  }
  if (card.kind === 'note') {
    const prior = items.find((e) => e.type === card.note && e.date === today)
    const key = card.note === 'weight' ? 'kg' : 'hours'
    const { id, previous, pending, ...rest } = prior ?? { type: card.note, date: today }
    const entry = await hands.write({ ...rest, [key]: card.value }, prior ?? null, crypto.randomUUID())
    return { entry, ...(prior && { prior }) }
  }
  const meal = {
    ...mealFrom(rows),
    ...{ type: 'meals', date: card.date ?? today, meal: card.meal ?? mealNow(hour) },
  }
  return { entry: await hands.write(meal, null, crypto.randomUUID()) }
}

async function takeBack(saved, { items }, hands) {
  if (saved.week) return hands.saveWeek(saved.week)
  if (saved.goals) return hands.saveGoals(saved.goals)
  if (saved.ml) return hands.drink(-saved.ml)
  if (saved.steps) return hands.walk(saved.steps)
  const entry = recordNow(saved, items)
  if (!entry) throw Error('Этой записи уже нет в дневнике.')
  if (!saved.prior) return hands.erase(entry)
  const { id, previous, pending, ...rest } = saved.prior
  return hands.write(rest, entry, crypto.randomUUID())
}
const canUndo = (saved, items) =>
  saved.entry ? !!recordNow(saved, items) : saved.steps !== null || 'ml' in saved

// --- one question and its answer ---

const TONE = {
  ...{ training: 'training', rest: 'training', plan: 'training', exercise: 'training' },
  ...{ muscles: 'muscles', vitamins: 'vitamins', coach: 'week', sleep: 'week', water: 'week' },
  ...{
    steps: 'week',
    weight: 'summer',
    goal: 'summer',
    note: 'week',
    money: 'muscles',
    cheap: 'muscles',
  },
}
const FOOD = ['eat', 'write', 'day', 'week', 'pair', 'idea']
const toneOf = (card) => (FOOD.includes(card?.kind) ? 'eat' : (TONE[card?.kind] ?? 'muscles'))

function headOf({ head, card }) {
  if (card?.kind === 'eat') return card.is.verdict
  if (head) return head
  if (card?.kind === 'write')
    return `На ${small(card.meal)}: ${whole(mealFrom(card.rows).kcal)}\u00a0ккал.`
  if (card?.kind === 'note') return noteText(card)
  if (card?.kind === 'goal') return 'Новая цель.'
  return null
}

function Turn({ turn, talk, place, hands, answers, ask, connect }) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const { id, me, card, text, next, saved, act } = turn
  const own = turn.by !== 'claude'
  const foreign = own ? undefined : 'no'
  const put = (change) => talk.change(id, change)

  // Another portion: the same question with other grams.
  const change = (eaten, wanted) => {
    const is = dayWith(place.diary, eaten, wanted)
    const about = { ...turn.about, eaten, wanted, asked: wanted, over: is.state === 'over' }
    put(
      card.kind === 'eat'
        ? { card: { ...card, eaten, wanted, is }, about }
        : { card: writeCard({ ...card, rows: wanted }, place.diary), about },
    )
  }
  async function run(work) {
    lock(true)
    err('')
    try {
      await work()
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const store = (rows) =>
    run(async () => {
      const is = await save(card, rows, place.diary, hands)
      put({
        saved: { ...is, names: rows?.map(titleOf) ?? null },
        // The old goal stays on the card.
        ...(card.kind === 'goal' && { card: { ...card, was: is.goals } }),
      })
    })
  const undo = () =>
    run(async () => {
      await takeBack(saved, place.diary, hands)
      put({ saved: null, ...(card.kind === 'goal' && { card: { ...card, was: undefined } }) })
    })

  const fresh = card?.kind === 'eat' ? freshRows(card.eaten, card.is) : []
  const rows =
    card?.kind === 'eat' ? [...fresh, ...card.wanted] : card?.kind === 'write' ? card.rows : null
  const less = card?.kind === 'eat' && card.is.state === 'over' && card.is.less
  const waits = !turn.busy && (rows || ['note', 'plan', 'goal'].includes(card?.kind))
  const head = headOf(turn)
  return (
    <article className="talk-turn" id={'turn-' + id}>
      <p className="talk-me" translate={turn.chip ? undefined : 'no'}>
        {turn.image && <img src={turn.image} alt="Снимок к вопросу" />}
        {turn.photo && !turn.image && <Camera aria-label="Снимок к вопросу" />}
        {me}
      </p>
      <div
        className={'helper-body talk-it tone-' + toneOf(card)}
        role="group"
        aria-label="Ответ"
        aria-busy={turn.busy}
      >
        {head && (
          <h3 className="helper-verdict" translate={card?.kind === 'eat' ? undefined : foreign}>
            {head}
          </h3>
        )}
        {card?.is?.reason && <p>{card.is.reason}</p>}
        {rows ? (
          (card.is || card.kind === 'eat') && <EatCard card={card} change={!saved && !busy && change} />
        ) : card ? (
          <Card {...{ card, answers, hands, saved }} place={{ ...place.diary, ...place }} />
        ) : null}
        {text.map((line, i) => (
          <p key={i} translate={foreign}>
            {line}
          </p>
        ))}
        {turn.busy && (
          <p className="talk-waits" role="status">
            {turn.look ? 'Смотрю дневник' : 'Думаю над ответом'}
            <i />
            <i />
            <i />
          </p>
        )}
        <ErrorMsg value={turn.error || error} />
        {waits && !saved && (
          <div className="talk-keys">
            <button className="primary" disabled={busy} onClick={() => store(rows)}>
              {PRESS[card.kind] ??
                (rows?.length === 2 ? 'Записать оба' : rows?.length > 2 ? 'Записать всё' : 'Записать')}
            </button>
            {less && (
              <button className="secondary" disabled={busy} onClick={() => change(card.eaten, less)}>
                Взять {less.map(({ grams }) => whole(grams)).join(' и ')}&nbsp;г
              </button>
            )}
            {fresh.length > 0 && card.wanted.length > 0 && (
              <button className="secondary" disabled={busy} onClick={() => store(fresh)}>
                Только съеденное
              </button>
            )}
          </div>
        )}
        {saved && (
          <div className="talk-done" role="status">
            <Check />
            <span>
              {DONE[card.kind] ?? 'Записано'}
              {saved.names && saved.names.length < (rows?.length ?? 0) && `: ${saved.names.join(', ')}`}
            </span>
            {canUndo(saved, place.diary.items) && (
              <button className="text-btn" disabled={busy} onClick={undo}>
                <Undo2 />
                Отменить
              </button>
            )}
          </div>
        )}
        {act === 'aim' && (
          <button className="primary full" onClick={hands.aim}>
            Посчитать норму
          </button>
        )}
        {act === 'product' && (
          <button className="primary full" onClick={() => hands.open('product')}>
            Добавить продукт
          </button>
        )}
        {act === 'table' && <AskTable full />}
        {act === 'week' && (
          <button className="primary full" onClick={() => hands.toWeek(me)}>
            Поставить в план недели
          </button>
        )}
        {card?.kind === 'unknown' && (
          <button className="primary full" onClick={hands.build}>
            Выбрать из списка
          </button>
        )}
        {turn.connect && connect && (
          <button className="secondary full" onClick={connect}>
            Подключить Claude
          </button>
        )}
        {(turn.error || turn.retry) && place.online && (
          <button className="secondary full" onClick={() => ask(me, { again: id, image: turn.image })}>
            Спросить ещё раз
          </button>
        )}
      </div>
      {!turn.busy && next.length > 0 && (
        <div className="talk-next" role="group" aria-label="Дальше">
          {next.map((words) => (
            <button key={words} translate={foreign} onClick={() => ask(words, { chip: own })}>
              {words}
            </button>
          ))}
        </div>
      )}
      {!turn.busy &&
        own &&
        !turn.connect &&
        place.claude &&
        place.online &&
        !place.minor &&
        !isReady(card) && (
          <button
            className="text-btn talk-claude"
            onClick={() => ask(me, { force: true, chip: turn.chip })}
          >
            Спросить об этом Claude
          </button>
        )}
    </article>
  )
}

export const useTalk = (talk) => useSyncExternalStore(talk.hear, talk.get)

export default function Conversation({ talk, place, hands, answers, ask, connect }) {
  const turns = useTalk(talk)
  const last = turns.at(-1)?.id
  const first = useRef(true)
  // Said under the first question that goes there, not under every one.
  const told = turns.filter(({ by }) => by === 'claude').length === 1 && turns.at(-1).by === 'claude'
  // A new question goes to the upper edge, its answer grows below it and nothing jumps any more.
  useLayoutEffect(() => {
    const calm = first.current || matchMedia('(prefers-reduced-motion: reduce)').matches
    first.current = false
    document
      .getElementById('turn-' + last)
      ?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
  }, [last])
  return (
    <div className="talk">
      {turns.map((turn) =>
        turn.card?.kind === 'pasted' ? (
          <Pasted key={turn.id} {...{ turn, talk, place, hands }} />
        ) : (
          <Turn key={turn.id} {...{ turn, talk, place, hands, answers, ask, connect }} />
        ),
      )}
      {told && <small className="talk-sent">{SENT_WITH_QUESTION}</small>}
    </div>
  )
}
