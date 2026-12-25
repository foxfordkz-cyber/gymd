// The conversation of one person on this phone. It lives outside the page, so an answer goes on while the helper
// is closed. What the site knows is answered at once, everything else goes to Claude and arrives in pieces. The
// server keeps nothing: the last turns travel with every question.
import { alone, careFor, dayWith, kindWords, unsure, writeCard } from './alone.js'
import { careOf, isUrgent, noDeficit, plain } from './askedAbout.js'
import { addsTask, cardTopics } from './cardTopics.js'
import { iso, num, recall, remember } from './day.js'
import { titleOf } from './foodSaid.js'
import { weightForDoctor } from './health.js'
import { lang } from './lang.js'
import { readWeek } from './weekText.js'

const KEPT = 24
const SENT = 8
const EARLIER = 1500
const QUIET = 20000
const LONGEST = 600

// --- the stream ---

// Every event of the server is one line «data: {…}». A piece of the network may end in the middle of it.
export async function* eventsOf(body) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let rest = ''
  for (;;) {
    const { done, value } = await reader.read()
    rest += done ? decoder.decode() : decoder.decode(value, { stream: true })
    const lines = rest.split('\n\n')
    rest = lines.pop()
    for (const line of done && rest ? [...lines, rest] : lines) {
      const data = line.replace(/^data: ?/, '')
      try {
        yield JSON.parse(data)
      } catch {
        // Half a line at the end of a broken connection.
      }
    }
    if (done) return
  }
}

const LOST = 'Ответ не дошёл. Проверь интернет и спроси ещё раз.'
async function* asking(body, account, stop) {
  let response
  // A connection that says nothing for a while is a lost one.
  let timer
  const wait = () => {
    clearTimeout(timer)
    timer = setTimeout(() => stop.abort(), QUIET)
  }
  wait()
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Gymd-Account': account },
      body: JSON.stringify(body),
      signal: stop.signal,
      cache: 'no-store',
    })
    if (!response.ok) {
      const data = await response.json().catch(() => null)
      if (response.status === 401) window.dispatchEvent(new CustomEvent('expired', { detail: account }))
      throw Object.assign(Error(data?.error || LOST), { status: response.status })
    }
    for await (const event of eventsOf(response.body)) {
      wait()
      yield event
    }
  } catch (error) {
    throw error.status ? error : Error(LOST)
  } finally {
    clearTimeout(timer)
  }
}

// --- what travels with a question ---

const foods = (rows) => rows.map((row) => `${titleOf(row)} ${num(row.grams)} г`).join(', ')
// The answer in words, for the memory of the next question. The foods go along: «а мороженое?» needs them.
export function saidIn({ card, head, text, saved }) {
  const eaten = card?.kind === 'eat' && card.eaten.length ? `Уже съедено: ${foods(card.eaten)}.` : ''
  const about =
    card?.kind === 'eat'
      ? `Спрошено: ${foods(card.wanted)}. ${card.is?.verdict ?? ''}`
      : card?.kind === 'write'
        ? `Предложено записать: ${foods(card.rows)}.`
        : card?.kind === 'pair'
          ? `Сравнение: ${foods(card.rows)}.`
          : card?.kind === 'tasks'
            ? `Показаны задания: ${card.cards.map(({ name }) => name).join(', ')}.`
            : ''
  return [eaten, about, head, ...text, saved && !saved.undone && 'Записано касанием человека.']
    .filter(Boolean)
    .join(' ')
    .slice(0, 1200)
}
const answered = (turn) => !turn.busy && !turn.error && saidIn(turn)
export function memoryOf(turns) {
  const all = turns.filter(answered).map((turn) => ({ me: turn.me.slice(0, 600), it: saidIn(turn) }))
  const talk = all.slice(-SENT)
  // What does not fit any more is told in one line each, the newest first.
  let earlier = ''
  for (const { me, it } of all.slice(0, -SENT).reverse()) {
    // The first «: » is the border between the two.
    const line = `${me.slice(0, 90).replaceAll(': ', ', ')}: ${it.slice(0, 140)}`
    if (earlier.length + line.length > EARLIER - 2) break
    earlier = line + (earlier && '\n') + earlier
  }
  return { talk, ...(earlier && { earlier }) }
}

// A card that came from the server gets the numbers of this phone.
function withDay(card, diary) {
  if (card.kind === 'eat') return { ...card, is: dayWith(diary, card.eaten, card.wanted) }
  if (card.kind === 'write') return writeCard(card, diary)
  if (card.kind === 'training' && card.name) return { kind: 'exercise', name: card.name }
  return card
}
const aboutOf = (card) =>
  card?.kind === 'eat'
    ? {
        ...{ kind: 'eat', eaten: card.eaten, wanted: card.wanted, asked: card.wanted },
        over: card.is?.state === 'over',
      }
    : card?.rows
      ? { kind: card.kind, eaten: [], wanted: card.rows, asked: card.rows }
      : { kind: card?.kind ?? null }

// What the next question may mean by «а мороженое?». Food that a tap has written down is a part of the day,
// asked about once more it would count twice.
function leftToAsk({ about, saved } = {}) {
  if (!about?.wanted || !saved?.names) return about ?? null
  const open = (rows) => rows?.filter((row) => !saved.names.includes(titleOf(row)))
  return { ...about, wanted: open(about.wanted), asked: open(about.asked) }
}

const NO_KEY = {
  card: null,
  head: 'На это нужен Claude, он ещё не подключён.',
  text: ['Про еду, тренировки, вес, сон, воду и деньги Gymd отвечает сам.'],
  next: ['Сколько мне ещё можно?', 'Что тренировать сегодня?', 'Как прошла неделя?'],
}
const OFFLINE = {
  ...NO_KEY,
  head: 'Нет сети, а на это нужен Claude.',
  text: ['Про еду, тренировки, вес и сон Gymd отвечает и без сети.'],
}
const YOUNG = {
  ...NO_KEY,
  head: 'На это Gymd пока не отвечает.',
  text: ['До 18 лет отвечает сам сайт, без Claude. Готовые вопросы работают.'],
}
const PHOTO = {
  ...NO_KEY,
  head: 'Фото смотрит Claude, а его сейчас нет.',
  text: ['Напиши словами, что на тарелке, и Gymd посчитает.'],
}

const LONG = {
  ...NO_KEY,
  head: 'Вопрос слишком длинный.',
  text: [`Помещается ${LONGEST} знаков. План недели можно вставить целиком.`],
}

// A plan from another chat is no question. It goes to the page that reads plans.
function pasted(text) {
  if (text.length < 40 || !text.includes('\n')) return null
  const days = readWeek(text).days.filter((d) => d.lifts.length).length
  return days > 0
    ? {
        ...NO_KEY,
        head: 'Это план тренировок.',
        text: ['Проверь его на следующей странице, потом он встанет в неделю.'],
        next: [],
        act: 'week',
      }
    : null
}

// --- the conversation ---

export function conversation(id, demo) {
  const key = 'talk-' + id
  const kept = demo ? null : recall(key, null)
  // Yesterday's talk has yesterday's numbers.
  let day = iso()
  let turns = kept?.date === day ? kept.turns : []
  let stop = null
  const hears = new Set()

  const keep = () => {
    if (demo) return
    const list = turns.filter((turn) => !turn.busy).slice(-KEPT)
    remember(key, list.length ? { date: iso(), turns: list.map(({ image, ...turn }) => turn) } : null)
  }
  const set = (next) => {
    turns = next
    for (const hear of hears) hear()
  }
  const patch = (at, change) =>
    set(
      turns.map((turn) =>
        turn.id === at ? { ...turn, ...(typeof change === 'function' ? change(turn) : change) } : turn,
      ),
    )
  const before = (at) => {
    const until = at ? turns.findIndex((turn) => turn.id === at) : turns.length
    return leftToAsk(
      turns
        .slice(0, until)
        .filter((turn) => !turn.error)
        .at(-1),
    )
  }

  async function claude(turn, { diary, account }) {
    stop?.abort()
    const mine = (stop = new AbortController())
    const { talk, earlier } = memoryOf(
      turns.slice(
        0,
        turns.findIndex(({ id }) => id === turn.id),
      ),
    )
    // A whole talk is longer than what is sent of it, and these two must not be forgotten.
    const said = turns.map(({ me }) => me)
    const care = [
      ...(said.some((me) => careOf(me) === 'eating') ? ['eating'] : []),
      ...(said.some(noDeficit) ? ['baby'] : []),
    ]
    const body = {
      ...{ text: turn.me, date: diary.today, hour: diary.hour, talk, lang },
      ...(earlier && { earlier }),
      ...(care.length && { care }),
      ...(turn.image && { image: turn.image }),
    }
    const on = {
      card: ({ card }) => {
        const own = withDay(card, diary)
        patch(turn.id, { card: own, about: aboutOf(own) })
      },
      look: ({ look }) => patch(turn.id, { look }),
      head: ({ head }) => patch(turn.id, { head }),
      text: ({ text }) => patch(turn.id, (now) => ({ text: [...now.text, text] })),
      next: ({ next }) => patch(turn.id, { next }),
      clear: () => patch(turn.id, { head: null, text: [] }),
      error: ({ error }) => {
        throw Error(error)
      },
    }
    let finished = false
    try {
      for await (const event of asking(body, account, mine)) {
        if (event.done) finished = true
        for (const kind of Object.keys(on)) if (event[kind] !== undefined) on[kind](event)
      }
      if (!finished) throw Error(LOST)
    } catch (error) {
      if (!turns.find(({ id }) => id === turn.id)?.stopped)
        patch(
          turn.id,
          turn.care ? { ...kindWords(turn.care), by: null, error: null } : { error: error.message },
        )
    } finally {
      patch(turn.id, { busy: false, look: null })
      if (stop === mine) stop = null
      keep()
    }
  }

  // The coaching cards are a large file, so their answer comes a moment later. `otherwise` stands when no
  // card fits or the file could not be loaded.
  async function tasks(turn, { diary, account }, otherwise) {
    let found = null
    try {
      const { cardTalk } = await import('./cardTalk.js')
      found = await cardTalk(turn.me, {
        ...diary,
        id: demo ? null : account,
        noGoal: turns.some(({ me }) => noDeficit(me)) || weightForDoctor(diary.goals),
      })
    } catch {
      // Without a network the first question gets the usual answer.
    }
    const stopped = turns.find(({ id }) => id === turn.id)?.stopped
    patch(turn.id, { ...(!stopped && (found ?? otherwise)), busy: false })
    keep()
  }

  // The words of care stand at once, a checked card may follow them.
  async function careful(turn, { diary }) {
    let found = null
    try {
      const { careTalk } = await import('./cardTalk.js')
      found = await careTalk(turn.me, diary)
    } catch {
      // Without a network the words are enough.
    }
    if (found && !turns.find(({ id }) => id === turn.id)?.stopped) patch(turn.id, found)
    keep()
  }

  // The person has asked something else or does not want to wait. What has arrived stays.
  function halt() {
    const now = turns.find((turn) => turn.busy)
    if (!now) return
    const empty = !now.head && !now.text.length && !now.card
    patch(now.id, { stopped: true, ...(empty && { head: 'Ответ остановлен.' }) })
    stop?.abort()
  }

  // Who has said in this talk that they are pregnant or under 18 gets no goal of the weight and no norm.
  const within = (me, own, goals) => {
    const patch = own?.card?.kind === 'goal' ? own.card.patch : {}
    const wished = own?.about?.kind === 'way' || 'pace' in patch || 'kcal' in patch
    return wished && ([me, ...turns.map((turn) => turn.me)].some(noDeficit) || weightForDoctor(goals))
      ? { ...kindWords('baby'), text: ['Сейчас важно есть досыта. О весе лучше поговорить с врачом.'] }
      : own
  }

  // `place` is how the question is answered now: { diary, claude, online, minor, account }.
  function ask(question, place, { image = null, chip = false, again = null, force = false } = {}) {
    const me = question.trim() || 'Это можно?'
    halt()
    if (day !== iso()) {
      day = iso()
      turns = []
    }
    const last = before(again)
    const care = image ? null : careFor(me, plain)
    const own =
      image || care || force
        ? null
        : (pasted(me) ?? within(me, alone(me, place.diary, last), place.diary.goals))
    const reach = place.claude && !place.minor
    const turn = {
      ...{ id: crypto.randomUUID(), me, chip, photo: !!image, image, care },
      ...{
        card: null,
        head: null,
        text: [],
        next: [],
        error: null,
        busy: false,
        about: null,
        saved: null,
      },
    }
    const topics = image || care ? null : cardTopics(me)
    let otherwise = null
    if (own) {
      Object.assign(turn, own)
      if (addsTask(topics, own.about)) otherwise = own
    } else if (isUrgent(care)) Object.assign(turn, kindWords(care))
    else if (me.length > LONGEST) Object.assign(turn, LONG)
    else if (reach && place.online) Object.assign(turn, { busy: true, by: 'claude' })
    else if (care) Object.assign(turn, kindWords(care))
    else {
      const names = image ? null : unsure(me, place.diary, last)
      if (names)
        Object.assign(turn, {
          card: { kind: 'unknown' },
          head: `Не знаю, что внутри: ${names.map((name) => `«${name}»`).join(', ')}.`,
          text: ['Калории есть на упаковке. Или выбери похожее блюдо из списка.'],
        })
      else Object.assign(turn, place.minor ? YOUNG : image ? PHOTO : place.claude ? OFFLINE : NO_KEY)
      turn.retry = reach && !place.online
      turn.connect = !place.claude && !place.minor
      if (topics) {
        const { card, head, text, next, retry, connect } = turn
        otherwise = { card, head, text, next, retry, connect }
        Object.assign(turn, { card: null, head: null, text: [], next: [], retry: false, connect: false })
      }
    }
    if (otherwise) turn.busy = true
    set([...turns.filter(({ id }) => id !== again), turn])
    keep()
    if (otherwise) tasks(turn, place, otherwise)
    else if (turn.busy) claude(turn, place)
    else if (care && !isUrgent(care)) careful(turn, place)
    return turn
  }

  return {
    get: () => turns,
    hear: (fn) => {
      hears.add(fn)
      return () => hears.delete(fn)
    },
    ask,
    // Another portion on the card, or what a tap has saved.
    change: (at, change) => {
      patch(at, change)
      keep()
    },
    stop: halt,
    clear: () => {
      stop?.abort()
      set([])
      keep()
    },
  }
}

const open = new Map()
export function talkOf(id, demo) {
  if (!open.has(id)) open.set(id, conversation(id, demo))
  return open.get(id)
}
// After the sign-out nothing of the talk stays on the phone.
export function forgetTalk(id) {
  open.get(id)?.clear()
  open.delete(id)
  remember('talk-' + id, null)
}
