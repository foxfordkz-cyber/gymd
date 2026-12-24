// Reads a plan that changes from week to week: tables, headings and lists in Russian, Kazakh or English.
// A text without weeks gives null and stays with weekText.js, which also reads the exercises in here.
import { findExercise } from './catalog.js'
import {
  daysIn,
  dayLabel,
  lengthIn,
  low,
  numbersOf,
  paceOf,
  roundsIn,
  stepsIn,
  timesAWeek,
  timesOf,
  untilIn,
  weekLabel,
} from './courseWords.js'
import { counts, letters, trainingName } from './kazakh.js'
import { inDiaryWords } from './kazakhPlan.js'
import { exercise } from './lifting.js'
import { PARTS, exercises, kindOf, makePart, readPart } from './parts.js'
import { adviceOf, jointsOf, stretchOf } from './stretches.js'
import { evenClock } from './times.js'
import { MAX_TEXT, joined, readHeading, readLift, readOnce, readWeek } from './weekText.js'

const MAX_LINE = 1000
const MAX_LINES = 600
const MAX_STAGES = 60
const MAX_MOVES = 20

const large = (s) => s && s[0].toUpperCase() + s.slice(1)
const comma = (n) => String(n).replace('.', ',')
const tidy = (s) =>
  s
    .replace(/\(\s*\)/g, '')
    .replace(/^[\s\-–—:;,.|/)]+|[\s\-–—:;,|/(]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
const bare = (s) => tidy(s).replace(/^[«"“„']+|[»"”']+$/g, '')

// One line with what its marks say: a heading, a point of a list, a quote.
function parse(raw) {
  const line = raw
    .replace(/(\d)\uFE0F?\u20E3/g, '$1. ')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
  const hashes = /^\s*(#{1,6})\s/.exec(line)?.[1].length
  const quote = /^\s*>/.test(line)
  const rest = line.replace(/^[\s#>]+/, '')
  const indent = /^\s*/.exec(line)[0].length
  const mark = /^(?:[*_]*)([-–—•·▪◦+*](?=\s)|\d{1,2}[.)](?!\d))/.exec(rest)?.[1] ?? ''
  const body = mark ? rest.slice(rest.indexOf(mark) + mark.length) : rest
  const bold = /^\s*(?:\*\*|__)[^*_]+(?:\*\*|__)[\s:.]*$/.test(body)
  const text = evenClock(
    body.replace(/[*_`~]+/g, (sign, at, all) =>
      sign === '*' && /\d/.test(all[at - 1] ?? '') && /[\p{L}\d]/u.test(all[at + 1] ?? '') ? '×' : '',
    ),
    (n) => comma(Math.round((n / 60) * 100) / 100) + ' мин',
  )
    .replace(/\s+/g, ' ')
    .trim()
  // The smaller the level, the bigger the heading.
  const level = hashes ?? (bold ? 7 : /\d/.test(mark) ? 8 : mark ? 10 + indent : 8)
  return { raw, text, level, mark: mark.replace(/\d+/, ''), indent, quote }
}
const isRow = (raw) => /\|.*\||\S\t\S/.test(raw.trim()) || /\S\s\|\s\S.*\s\|\s/.test(raw)
const cellsOf = (raw) =>
  raw
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/[|\t]/)
    .map((c) => parse(c.trim()).text)
const empty = (c) => !c || /^[\s:–—-]*$/.test(c) || /^(?:нет|жок|отдых|демалыс|rest|off)$/.test(low(c))

const JOINT = /сустав|буын|joint|mobility/
const STRENGTH = /силов|куш жатты|strength|weights/
// "Перед каждой тренировкой", "соңында"
const BEFORE = /(?:^|\s)(?:перед|до (?:начала|тренир)|в начале|before|алдында|басында)/
const BEHIND = /(?:^|\s)(?:после|в конце|after|at the end|сонында|аягында|кейин)/
const BOTH = /^(?:екеуи|бари|оба|обе|и то,? и друг|всё вместе|все вместе|both)/
const EACH_SIDE =
  /кажд\p{L}* (?:сторон|ног|рук|бок)|ар (?:бир )?(?:жа[кг]|ая[кг]|кол|тарап)|(?:each|per) (?:side|leg|arm)/u
const ADVICE = /^(?:кенес|совет|важно|ескерту|маныз|tip|note|помни)/
const BODY = /^(?:упражнени|жаттыгулар|exercises|комплекс)\p{L}*\s*:?$/u

const RUN = '(бег\\p{L}*|беж\\p{L}*|пробеж\\p{L}*|жугир\\p{L}*|run\\p{L}*|jog\\p{L}*)'
const WALK =
  '(ходьб\\p{L}*|шагом|пешком|ид(?:и|ти|ём|ем)(?!\\p{L})|жаяу(?:\\s+жур\\p{L}*)?|журу|журис\\p{L}*|walk\\p{L}*)'
const WAYS = new RegExp(`(?:^|[^\\p{L}])(?:${RUN}|${WALK})(?!\\s+жол)`, 'gu')

// "1 мин бега + 2 мин ходьбы × 8": the turns one after another, or null for anything else.
function turnsIn(text, rounds) {
  const line = low(text)
  const ways = [...line.matchAll(WAYS)].map((f) => ({ way: f[1] ? 'run' : 'walk', at: f.index }))
  const times = timesOf(text)
  if (ways.length < 2 || times.length < ways.length || new Set(ways.map((w) => w.way)).size < 2)
    return null
  const turns = ways.map(({ way }, i) => ({ sec: times[i].sec, way }))
  const whole = Math.max(0, ...times.slice(ways.length).map((t) => t.sec))
  const words = ways.length
    ? times.slice(0, ways.length).reduceRight((s, t) => s.slice(0, t.at) + ' ' + s.slice(t.end), line)
    : line
  const each = turns.reduce((sum, t) => sum + t.sec, 0)
  const count = rounds ?? roundsIn(words) ?? (whole > each ? Math.round(whole / each) : 1)
  if (!each || count * turns.length > MAX_STAGES) return null
  return Array.from({ length: count }, () => turns).flat()
}
const sumOf = (stages) => Math.round(stages.reduce((sum, s) => sum + s.sec, 0) / 6) / 10

const known = (stages) => stages.some((s) => s.up?.some((n) => n > 0))
function cardioName(text, stages = []) {
  const line = low(text)
  if (/дорожк|жолында|treadmill/.test(line) || known(stages)) return 'Беговая дорожка'
  if (stages.some((s) => s.way === 'run') || new RegExp(RUN, 'u').test(line)) return 'Бег'
  if (stages.length || new RegExp(WALK, 'u').test(line)) return 'Ходьба'
  return PARTS.cardio
}
const staged = (kind, stages, { name, minutes, note } = {}) => ({
  ...makePart(kind, name ?? (kind === 'cardio' ? cardioName('', stages) : PARTS[kind]), {
    minutes: minutes ?? sumOf(stages),
    note,
  }),
  stages,
})

// "0–4 мин: 5 км/ч, наклон 1%" holds a place in the time, "12 мин: 5,5 км/ч, 5%" only a length.
function stageIn(text) {
  const pace = paceOf(text)
  if (!pace.kmh) return null
  const line = low(text)
  const place =
    /^\D{0,12}?(\d{1,3}(?:[.,]\d)?)\s*[-–—]\s*(\d{1,3}(?:[.,]\d)?)\s*-?\s*(?:мин|min)\p{L}*[\s:.–—-]/u.exec(
      line,
    ) ?? /^(?:мин\p{L}*|min\p{L}*)\s*(\d{1,3})\s*[-–—]\s*(\d{1,3})/u.exec(line)
  if (place) {
    const [from, to] = [place[1], place[2]].map((s) => Number(s.replace(',', '.')) * 60)
    if (to > from) return { ...pace, sec: to - from, from }
  }
  const [time] = timesOf(text)
  return time ? { ...pace, sec: time.sec } : { ...pace }
}
// "2 мин 5 км/ч → 11 мин 5,5 км/ч, 5% → 2 мин 5 км/ч": all of them, or one, or null.
function stagesIn(text) {
  const pieces = text
    .split(/\s*(?:→|->|=>|;|\s\+\s|(?:,\s*)?(?:затем|потом|сосын|then)\s)\s*/iu)
    .filter(Boolean)
  const list = pieces.map(stageIn)
  return list.length && list.every((s) => s?.sec) ? list : null
}
const placeless = (stages) => stages.map(({ from, ...stage }) => stage)
const follows = (list, stage) =>
  stage.from === undefined || stage.from === list.reduce((sum, s) => sum + s.sec, 0)

// How long a stretch is held and how often a move is done: "20–30 секунд на каждую сторону", "10 раз".
function amountIn(text) {
  const line = low(text)
  const [time] = timesOf(text)
  const reps =
    /(?:^|[^\d.,])(\d{1,3})\s*(?:[-–—]\s*\d{1,3}\s*)?(?:раз(?:а)?(?!\p{L})|рет(?:тен)?(?!\p{L})|повтор|reps?(?!\p{L})|times)|[xх×]\s*(\d{1,3})(?!\d)/u.exec(
      line,
    )
  const n = Number(reps?.[1] ?? reps?.[2])
  return {
    ...(time && time.sec <= 600 && { sec: time.top <= 600 ? time.top : time.sec }),
    ...(time && time.top > time.sec && time.top <= 600 && { said: `По ${time.sec}–${time.top} секунд` }),
    ...(!time && n >= 1 && n <= 200 && { reps: n }),
    ...(EACH_SIDE.test(line) && { sides: 2 }),
  }
}
const AMOUNT =
  /(?:^|\s)(?:по\s+)?\d{1,3}(?:\s*[-–—]\s*\d{1,3})?\s*(?:сек\p{L}*|мин\p{L}*|sec\p{L}*|min\p{L}*|раза?(?!\p{L})|рет(?:тен)?(?!\p{L})|повтор\p{L}*|reps?(?!\p{L}))\.?(?:\s*(?:на|для)\s+кажд\p{L}*\s+\p{L}+|\s*(?:әр|ар)\s+\p{L}+|\s*(?:each|per)\s+\p{L}+)?/giu
const VERB =
  /^(?:круг\p{L}*|круговы\p{L}* движени\p{L}*|вращени\p{L}*|мах\p{L}*|наклон\p{L}*|поворот\p{L}*)\s+/iu

// "Квадрицепс: стоя, пятка к ягодице", "круги тазом и коленями 10 раз": the moves of one line.
function movesIn(text, joints, sure) {
  const [, head, tip] = /^(.{2,60}?)\s*(?::|\s[–—-])\s+(.+)$/su.exec(text) ?? [null, text, '']
  const list = tip && !tip.includes(':') && !(joints && jointsOf(tip).length > 1) ? null : text
  if (!list) return moveOf(head, tip, joints, sure)
  let verb = ''
  let last = {}
  const pieces = text
    .split(joints ? /\s*[,;+]\s*(?!\d)/ : /\s*[,;+]\s*(?!\d)|\s+(?:и|және|and)\s+/iu)
    .filter((s) => /\p{L}{2}/u.test(s))
  const moves = pieces.map((piece) => {
    verb = VERB.exec(piece)?.[0] ?? verb
    const own =
      moveOf(piece, '', joints, false) ?? (joints && verb && moveOf(verb + piece, '', joints, false))
    return own || (sure && moveOf(piece, '', joints, true)) || null
  })
  if (!moves.some(Boolean) || (!sure && !moves.every(Boolean))) return null
  // "круги плечами, круги руками по 10 раз": the number belongs to both.
  for (const move of moves.flat().reverse()) {
    if (!move) continue
    if (move.reps || move.sec) last = { reps: move.reps, sec: move.sec }
    else Object.assign(move, last.reps ? { reps: last.reps } : last.sec ? { sec: last.sec } : {})
  }
  return moves.flat().filter(Boolean)
}
function moveOf(head, tip, joints, sure) {
  const amount = amountIn(head + ' ' + tip)
  const name = bare(head.replace(AMOUNT, ' '))
  const more = bare(tip.replace(AMOUNT, ' '))
  if (!/\p{L}{2}/u.test(name)) return null
  if (joints) {
    const found = jointsOf(name + ' ' + more)
    if (found.length) return found.map((move) => ({ name: move.name, ...amount }))
  }
  const found = joints ? null : stretchOf(name, more)
  if (found?.fits)
    return [{ name: found.move.name, ...amount, ...(found.move.sides === 1 ? { sides: 1 } : {}) }]
  // Words that the site has no drawing for stay the way the plan has them.
  if (!found && (!sure || name.split(' ').length > 8)) return null
  return [
    { name: large(name).slice(0, 120), ...(more && { tip: large(more).slice(0, 240) }), ...amount },
  ]
}

const ROLES = [
  ['total', /всего|итог|барлыг|жалпы|total/],
  ['speed', /скорост|жылдамд|speed|pace|темп/],
  ['up', /наклон|уклон|подъем|енис|incline|grade/],
  ['percent', /%|1\s*пм|1\s*rm|процент|интенсивн/],
  ['steps', /шаг|кадам|steps/],
  ['often', /(?:раз|трениров|дн)\p{L}* в неделю|аптасына|per week|a week|частот|frequency/u],
  ['rest', /отдых|демалыс|rest|пауза/],
  ['words', /комментар|замет|цель|фокус|кенес|максат|notes?|goal|focus/],
  ['rounds', /повтор|раунд|круг|цикл|подход|кайтала|айналым|rounds|reps|repeat|sets|интервал/],
  ['minutes', /врем|уакыт|time|длительн|продолж|минут|мин(?!\p{L})|duration|узакты/u],
]
const roleOf = (head) => ROLES.find(([, words]) => words.test(low(head)))?.[0] ?? null
const wayOf = (head) => {
  const [, run, walk] =
    new RegExp(`^(?:${RUN}|${WALK})(?:\\s*\\([^()]*\\))?$`, 'u').exec(low(head).trim()) ?? []
  return run ? 'run' : walk ? 'walk' : null
}

export function readCourse(source, today) {
  if (source.length > MAX_TEXT) return null
  const lines = letters(source)
    .split(/\r?\n/)
    .slice(0, MAX_LINES)
    .map((raw) => (raw.length > MAX_LINE || /\d{7}/.test(raw) ? '' : raw))
    .map(parse)
  const kinds = new Map()
  const facts = []
  const steps = []
  const advice = []
  const skipped = []
  const unread = []
  const labels = []
  const buffers = []
  let length = null
  let perWeek = null
  let until = null
  let always = []
  let strength = false
  let subject = null
  let section = null
  let weeks = null
  let weekLevel = 0
  let kind = null
  let kindLevel = 0
  let run = null

  const last = () => labels.at(-1)?.to ?? 0
  // Weeks go one after another. Every section of a plan may count them again from the first.
  const labelOf = (text, alone) => {
    const label = weekLabel(text, alone)
    if (!label || label.from > last() + 1) return null
    const more = tidy(text.slice(label.end))
    // "4 недели" is the length of the plan and not its fourth week.
    if (label.from !== 1 && label.from <= last() && !labels.some((l) => l.from === label.from))
      return null
    return { ...label, rest: more }
  }
  const mark = ({ from, to }) => labels.push({ from, to })
  const kindFor = (key, found = {}) => {
    if (!kinds.has(key)) kinds.set(key, { key, name: '', days: [], ...found })
    const own = kinds.get(key)
    if (found.title && !own.title) own.title = found.title
    return key
  }
  // "День А (ноги): …" and "Вторник — Ноги": the kind of day and the words after it.
  const dayOf = (text) => {
    const label = dayLabel(text)
    if (label) {
      const rest = text.slice(label.end)
      const [all, title] = /^\s*\(([^()]{2,40})\)/.exec(rest) ?? ['']
      const own = title && !daysIn(title).length ? { title: trainingName(large(title)) } : {}
      return {
        key: kindFor(label.key, { name: label.key, days: title ? daysIn(title) : [], ...own }),
        rest: tidy(rest.slice(all.length)),
      }
    }
    if (/^(?:трениров|заним|дни|жаттыг|workouts?|train)/.test(low(text)) && !dayLabel(text)) return null
    const heading = text.length <= 200 && readHeading(text)
    if (!heading || heading.many || !heading.list.length || heading.list.length > 5) return null
    const rest = heading.full
    const titled = rest && rest.length <= 40 && !/\d/.test(rest) && !kindOf(rest) && !findExercise(rest)
    const key = 'd' + heading.list.join('')
    kindFor(key, { days: heading.list, ...(titled && { name: trainingName(large(rest)) }) })
    if (titled && !kinds.get(key).name) kinds.get(key).name = trainingName(large(rest))
    return { key, rest: titled ? '' : rest }
  }
  const place = () => ({ weeks, kind })
  const emit = (lift, at = place()) => facts.push({ ...at, lift })
  const close = () => {
    if (!run) return
    const { stages, at, part, text, minutes } = run
    run = null
    emit(
      staged(part, placeless(stages), {
        minutes,
        ...(part === 'cardio' && { name: cardioName(text, stages) }),
      }),
      at,
    )
  }
  // Lines that weekText.js reads: exercises with their notes, tables of exercises.
  const keep = (line, at = place()) => {
    // "5×5 70%": without its words the reader would take the percent for nothing.
    const raw = line.replace(
      /([xх×]\s*\d{1,3})\s*(?:[@(,]|по|на)?\s*(\d{2,3})\s*%(?:\s*(?:от\s+)?1\s*(?:пм|rm))?\)?/giu,
      '$1, $2 % от максимума',
    )
    const same = buffers.at(-1)
    if (same && same.at.kind === at.kind && String(same.at.weeks) === String(at.weeks))
      same.lines.push(raw)
    else buffers.push({ at, lines: [raw] })
  }
  const tell = (text) => {
    const line = tidy(text)
    if (!/\p{L}{2}/u.test(line)) return
    const words = line.split(' ').length
    const started = facts.length + buffers.length + steps.length > 0 || always.length || section?.used
    if (started && (words > 2 || /[.!]$/.test(text)))
      advice.push(...adviceOf(tidy(text) + (/[.!]$/.test(text) ? '' : '.')))
    else if (/\d/.test(line) && started) skipped.push(line)
    else unread.push(line)
  }
  const partHere = () => section?.part ?? 'cardio'

  // "Перед каждой тренировкой: 5 минут быстрой ходьбы", "соңында 5 минут созылу".
  const general = (text) => {
    const pieces = text.split(
      /[,;.]\s+(?=(?:а |и )?(?:в конце|после|сонында|соңында|аягында|at the end|after))/iu,
    )
    const read = pieces.map((piece) => {
      const line = low(piece)
      const when = BEFORE.test(line) ? 'warm' : BEHIND.test(line) ? 'cool' : null
      const [time] = timesOf(piece)
      if (!when || !time || time.sec < 60 || time.sec > 7200) return null
      const stages = stagesIn(piece)
      const words = piece.slice(0, time.at) + ' ' + piece.slice(time.end)
      const said = words
        .split(/[\s,:;.()–—-]+/)
        .map((w, i, all) => kindOf(all.slice(i, i + 2).join(' ')))
        .find((k) => k && k !== 'cardio')
      const walk = /быстр\p{L}* (?:ходьб|шаг)|жылдам жур|brisk/u.test(line)
        ? 'Быстрая ходьба'
        : new RegExp(WALK, 'u').test(line)
          ? 'Ходьба'
          : ''
      const cardio = !said && /кардио|cardio/.test(line)
      const part = said ?? (cardio ? 'cardio' : when)
      if (!said && !cardio && !walk && !stages && !/разомн|потян|растян/.test(line)) return null
      if (stages) return staged(part, placeless(stages))
      const name = /растяж|созыл|stretch/.test(line) && part === 'cool' ? 'Растяжка' : undefined
      return makePart(part, name ?? PARTS[part], { minutes: time.sec / 60, note: walk })
    })
    if (!read.length || !read.every(Boolean)) return false
    always.push(...read)
    return true
  }

  // What a line, a cell or the words after "Неделя 1:" ask for. Says whether it was understood.
  function content(text, at = place(), { alone = false } = {}) {
    if (empty(text)) return true
    const count = stepsIn(text)
    if (count) {
      if (at.weeks) steps.push({ from: at.weeks[0], to: at.weeks[1], count })
      return !!at.weeks
    }
    const lift = readLift(counts(text))
    const turns = turnsIn(text)
    if (turns) {
      emit(staged('cardio', turns, { name: 'Бег' }), at)
      return true
    }
    const stages = stagesIn(text)
    if (stages) {
      const part = /^\s*\p{L}/u.test(text) && kindOf(text) ? kindOf(text) : partHere()
      emit(
        staged(
          part,
          placeless(stages),
          part === 'cardio' ? { name: cardioName(text + ' ' + (section?.text ?? ''), stages) } : {},
        ),
        at,
      )
      return true
    }
    if (section?.part === 'cool' || section?.joints) {
      const each = amountIn(text)
      if (
        Object.keys(each).length &&
        !/\p{L}{3}/u.test(
          low(text)
            .replace(AMOUNT, ' ')
            .replace(/(?:по|на|удерж|держ|кажд|сторон|ар|жак|each|side|hold)\p{L}*/gu, ''),
        )
      ) {
        section.each.push({ weeks: at.weeks, ...each })
        return (section.used = true)
      }
    }
    const [time] = timesOf(text)
    const words = low(text)
    const way = new RegExp(`(?:^|[^\\p{L}])(?:${RUN}|${WALK})`, 'u').exec(words)
    if (
      !lift &&
      time &&
      time.sec >= 60 &&
      (way || (at.weeks && /^\s*(?:по\s+)?\d[\d\s.,–—-]*\p{L}+\.?\s*$/u.test(words)))
    ) {
      const kindHere = way ? 'cardio' : section?.part
      const part = kindOf(text) && kindOf(text) !== 'cardio' ? kindOf(text) : (kindHere ?? null)
      if (part && !(section?.moves.length || section?.part === 'cool')) {
        const steady = /без остановк|тоқтама|токтама|non-?stop|непрерывн/.test(words)
        const own = part === 'cardio' ? cardioName(text + ' ' + (section?.text ?? '')) : PARTS[part]
        const named = part === 'cardio' || !kindOf(text) ? null : readPart(text)?.part
        emit(
          named ?? makePart(part, own, { minutes: time.sec / 60, note: steady ? 'Без остановки' : '' }),
          at,
        )
        return true
      }
    }
    const far =
      /(\d{1,2}(?:[.,]\d{1,2})?)(?:\s*[-–—]\s*\d{1,2}(?:[.,]\d{1,2})?)?\s*(?:км|km)(?![\p{L}/]|\s*\/)/u.exec(
        words,
      )
    if (!lift && !time && way && far) {
      emit(makePart('cardio', cardioName(text), { volume: far[1].replace('.', ',') + ' км' }), at)
      return true
    }
    const part = readPart(counts(text), lift)
    if (part?.timed && part.part.minutes) {
      emit(inDiaryWords({ days: [{ name: '', lifts: [part.part] }], things: [] }).days[0].lifts[0], at)
      return true
    }
    if (lift || readOnce(counts(text))) {
      const read = lift ?? readOnce(counts(text))
      // "3 подхода по 20 секунд" below "Планка каждый день".
      if (/\p{L}{3}/u.test(read.name) && !/^(?:подход|повтор|раз|сек|мин|рет|по)/.test(low(read.name))) {
        keep(text, at)
        return true
      }
    }
    if (subject && /^\s*(?:по\s+)?\d/.test(text)) {
      const own = readLift(counts(subject + ' ' + text)) ?? readOnce(counts(subject + ' ' + text))
      if (own) {
        keep(subject + ' ' + text, at)
        return true
      }
    }
    if (alone && findExercise(text) && text.length <= 60) {
      keep(text, at)
      return true
    }
    return false
  }

  // A table whose rows are weeks. One whose columns are weeks is turned over before.
  function weekRows(heads, rows, at) {
    const roles = heads.map((head, i) => {
      if (i === at) return 'week'
      const day = dayLabel(head)
      const list = daysIn(head)
      if (day || list.length) return 'day'
      const cells = rows.map((row) => row[i]).filter((c) => !empty(c))
      const paced = cells.length > 0 && cells.every((c) => paceOf(c).kmh)
      if (paced && (timesOf(head).length || cells.every((c) => timesOf(c).length))) return 'phase'
      const way = wayOf(head)
      if (way && cells.every((c) => timesOf(c).length || /^\d+$/.test(c))) return way
      const role = roleOf(head)
      if (role && !(role === 'rounds' && findExercise(head))) return role
      return findExercise(head) && cells.some((c) => /\d/.test(c)) ? 'lift' : 'other'
    })
    const col = (row, role) => row[roles.indexOf(role)]
    let any = false
    for (const row of rows) {
      const label = labelOf(row[at], true)
      if (!label) {
        skipped.push(row.filter((c) => !empty(c)).join(' '))
        continue
      }
      mark(label)
      any = true
      const spot = { weeks: [label.from, label.to], kind }
      const minutesOf = (cell) => timesOf(cell ?? '')[0]?.sec ?? (numbersOf(cell ?? '')?.[0] ?? 0) * 60
      const total = minutesOf(col(row, 'total'))
      const phases = roles.flatMap((role, i) => (role === 'phase' && !empty(row[i]) ? [i] : []))
      const stages = phases.map((i) => ({
        sec: (timesOf(row[i])[0] ?? timesOf(heads[i])[0]).sec,
        ...paceOf(row[i]),
      }))
      const own = { name: partHere() === 'cardio' ? cardioName(section?.text ?? '', stages) : undefined }
      const handled = new Set([at, ...phases])
      const use = (...names) => roles.forEach((role, i) => names.includes(role) && handled.add(i))
      if (stages.length) {
        emit(staged(partHere(), stages, own), spot)
        use('total')
      } else if (roles.includes('run') || roles.includes('walk')) {
        const ways = roles.flatMap((role, i) =>
          (role === 'run' || role === 'walk') && !empty(row[i])
            ? [{ sec: minutesOf(row[i]), way: role }]
            : [],
        )
        const turns = ways.filter((w) => w.sec > 0)
        const each = turns.reduce((sum, t) => sum + t.sec, 0)
        const n =
          Number(/\d+/.exec(col(row, 'rounds') ?? '')?.[0]) ||
          (total > each && each ? Math.round(total / each) : 1)
        const all = Array.from({ length: Math.min(n, MAX_STAGES / 2) }, () => turns).flat()
        if (all.length > 1) emit(staged('cardio', all, { name: 'Бег' }), spot)
        else if (all.length)
          emit(
            makePart('cardio', all[0].way === 'run' ? 'Бег' : 'Ходьба', { minutes: all[0].sec / 60 }),
            spot,
          )
        use('run', 'walk', 'rounds', 'total')
      } else if (minutesOf(col(row, 'minutes')) && (roles.includes('speed') || roles.includes('up'))) {
        const cell = (role) => (empty(col(row, role)) ? null : col(row, role))
        const pace = {
          ...(cell('speed') && { kmh: paceOf(cell('speed')).kmh ?? numbersOf(cell('speed')) }),
          ...(cell('up') && { up: paceOf(cell('up')).up ?? numbersOf(cell('up')) }),
        }
        const sec = minutesOf(col(row, 'minutes'))
        const right = Object.values(pace).every(Boolean) && Object.keys(pace).length
        const one = [{ sec, ...pace }]
        if (right)
          emit(
            staged(
              partHere(),
              one,
              partHere() === 'cardio' ? { name: cardioName(section?.text ?? '', one) } : {},
            ),
            spot,
          )
        else
          emit(
            makePart(
              partHere(),
              partHere() === 'cardio' ? cardioName(section?.text ?? '') : PARTS[partHere()],
              { minutes: sec / 60 },
            ),
            spot,
          )
        use('minutes', 'speed', 'up', 'total')
      }
      roles.forEach((role, i) => {
        if (handled.has(i) || empty(row[i])) return
        const cell = row[i]
        if (role === 'day') {
          const day = dayLabel(heads[i])
          const list = daysIn(heads[i])
          const key = day
            ? kindFor(day.key, { name: day.key })
            : kindFor('d' + list.join(''), { days: list })
          const pieces = cell.split(/\s*(?:<br\s*\/?>|;)\s*/i)
          for (const piece of pieces) if (!content(piece, { ...spot, kind: key })) skipped.push(piece)
        } else if (role === 'lift') {
          const words = `${heads[i]} ${cell}`
          const lift = readLift(counts(words)) ?? readOnce(counts(words))
          if (lift) keep(words, spot)
          else skipped.push(words)
        } else if (role === 'percent') facts.push({ ...spot, percent: tidy(cell) })
        else if (role === 'steps') {
          const count = stepsIn(cell + ' шагов')
          if (count) steps.push({ from: label.from, to: label.to, count })
          else skipped.push(cell)
        } else if (role === 'often') perWeek ??= Number(/\d/.exec(cell)?.[0]) || null
        else if (role === 'total' || role === 'minutes') {
          if (!content(cell.replace(/^(\d+)$/, '$1 мин'), spot)) skipped.push(`${heads[i]} ${cell}`)
        } else if (!content(cell, spot) && !content(`${heads[i]} ${cell}`, spot))
          (/\d/.test(cell) ? skipped : unread).push(cell)
      })
    }
    if (any && section) section.used = true
    return any
  }

  function table(rows) {
    const [heads, ...body] = rows
    if (!body.length) return false
    // Weeks above the columns: "| Упражнение | Неделя 1 | Неделя 2 |".
    const across = heads.flatMap((head, i) => (weekLabel(head) ? [i] : []))
    if (across.length > 1) {
      const before = heads.map((_, i) => i).filter((i) => !across.includes(i))
      const names = body.map((row) => {
        const [name = '', ...more] = before.map((i) => row[i]).filter((c) => !empty(c))
        return { name, sets: more.find((c) => /^\d{1,2}$/.test(c)) }
      })
      const over = across.map((i) => [
        heads[i],
        ...body.map((row, r) =>
          names[r].sets && /^\d/.test(row[i] ?? '') ? `${names[r].sets}×${row[i]}` : (row[i] ?? ''),
        ),
      ])
      return weekRows(['', ...names.map((n) => n.name)], over, 0)
    }
    const at = heads.findIndex((head) =>
      /^(?:№\s*)?(?:недел\p{L}*|нед\.?|апта(?:лар)?|weeks?)$/u.test(low(head).trim()),
    )
    const column =
      at >= 0 ? at : body.length > 1 && body.every((row) => weekLabel(row[0] ?? '')) ? 0 : -1
    if (column >= 0 && body.some((row) => weekLabel(row[column] ?? '', true)))
      return weekRows(heads, body, column)
    // "| Минуты | Скорость | Наклон |"
    const roles = heads.map(roleOf)
    if (!roles.includes('speed')) return false
    const list = body.map((row) => {
      const cell = (role) => (roles.includes(role) ? (row[roles.indexOf(role)] ?? '') : '')
      const time = /^\s*(\d{1,3})\s*[-–—]\s*(\d{1,3})/.exec(cell('minutes') || row[0])
      const single = timesOf(cell('minutes') || row[0])[0]
      const kmh = paceOf(cell('speed')).kmh ?? numbersOf(cell('speed'))
      const up = cell('up') ? (paceOf(cell('up')).up ?? numbersOf(cell('up'))) : null
      if (!kmh || (!time && !single)) return null
      const sec = time ? (time[2] - time[1]) * 60 : single.sec
      return sec > 0 ? { sec, kmh, ...(up && { up }) } : null
    })
    if (!list.length || !list.every(Boolean)) return false
    emit(
      staged(
        partHere(),
        list,
        partHere() === 'cardio' ? { name: cardioName(section?.text ?? '', list) } : {},
      ),
    )
    if (section) section.used = true
    return true
  }

  const finish = () => {
    close()
    if (!section) return
    const { part, joints, moves, each, minutes, used, text, at, raw, name } = section
    const before = section
    section = null
    if (moves.length) {
      const spans = each.some((e) => e.weeks) ? each.filter((e) => e.weeks) : [{ weeks: at.weeks }]
      const common = each.find((e) => !e.weeks) ?? {}
      const byKind = [...new Set(moves.map((m) => m.kind))]
      for (const { weeks: span, ...own } of spans)
        for (const key of byKind) {
          const list = moves
            .filter((m) => m.kind === key)
            .flatMap((m) => m.list)
            .map((move) => {
              const { sec, reps, sides } = { ...common, ...own, ...move }
              return {
                name: move.name,
                ...(move.tip && { tip: move.tip }),
                ...(sec ? { sec } : reps ? { reps } : joints ? { reps: 10 } : { sec: 30 }),
                ...(sides === 2 && { sides: 2 }),
              }
            })
            .slice(0, MAX_MOVES)
          const note = own.said ?? common.said
          emit(
            { ...makePart(part, name, { minutes, note }), moves: list },
            { weeks: span ?? at.weeks, kind: key ?? at.kind },
          )
        }
      return
    }
    if (used) return
    // Nothing below the heading was about stages or moves: it is an ordinary warm-up.
    const found = readPart(counts(text))
    if (found && minutes) content(text, at)
    else if (minutes && part) emit(makePart(part, name, { minutes }), at)
    else if (!before.said) unread.push(raw)
  }
  const openSection = (line, part, joints, said) => {
    finish()
    const text = line.text.replace(/^\d+\.\s*/, '')
    const time = timesOf(text)[0]
    const minutes = time && time.sec >= 60 ? time.top / 60 : undefined
    const name = joints
      ? 'Суставная разминка'
      : part === 'cool'
        ? /растяж|созыл|stretch/.test(low(text))
          ? 'Растяжка'
          : PARTS.cool
        : PARTS[part]
    section = {
      part,
      joints,
      minutes,
      name,
      text,
      raw: text,
      level: line.level,
      at: place(),
      moves: [],
      each: [],
      used: false,
      said,
    }
    const each = amountIn(text)
    if (part === 'cool' && each.sec && each.sec < 60) section.each.push({ weeks: null, ...each })
  }

  // The words about the whole plan: its length, its last day and its weekdays.
  const about = (text) => {
    const list = readLift(counts(text)) ? [] : daysIn(text)
    const last = untilIn(text, today)
    const long = lengthIn(text)
    const often = timesAWeek(text)
    if (last) until ??= last
    if (long) length ??= long
    if (often) perWeek ??= often
    if (list.length && !weeks && !kind) {
      const whole = kinds.get(kindFor('all'))
      if (!whole.days.length) whole.days = list
    }
    return !!(last || long || often || (list.length && !weeks))
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const { raw, text, level, quote } = line
    if (!text) {
      if (run && !lines[i + 1]?.text) close()
      if (buffers.length) buffers.at(-1).lines.push('')
      continue
    }
    if (/^[-–—*_=\s]+$/.test(raw)) continue
    if (isRow(raw)) {
      const rows = []
      const raws = []
      for (; i < lines.length && lines[i].raw.trim() && isRow(lines[i].raw); i++) {
        raws.push(lines[i].raw)
        if (!/^[\s|:–—-]+$/.test(lines[i].raw)) rows.push(cellsOf(lines[i].raw))
      }
      i--
      close()
      if (!table(rows)) for (const row of raws) keep(row)
      continue
    }
    const folded = low(text)
    if (STRENGTH.test(folded)) strength = true
    const label = labelOf(text)
    if (label) {
      const inline = !!label.rest
      close()
      if (section && !(section.level < level) && !inline) finish()
      const percent = /(\d{1,3}(?:\s*[-–—]\s*\d{1,3})?)\s*%/.exec(label.rest)
      const paced = /км|km|мин|min/.test(low(label.rest))
      mark(label)
      weeks = [label.from, label.to]
      weekLevel = level
      if (!inline || !section) if (!(kind && kindLevel < level)) kind = null
      if (percent && !paced && !readLift(label.rest)) facts.push({ weeks, kind, percent: percent[0] })
      else if (inline) {
        const often = timesAWeek(label.rest)
        if (often && !/\d.*\d/.test(label.rest)) perWeek ??= often
        else if (content(label.rest)) {
          if (section) section.used = true
          weeks = null
        } else if (/\d/.test(label.rest)) {
          skipped.push(text)
        }
      }
      continue
    }
    // "Разминка", "## 3. Созылу (5 минут, соңында)", "Сосын 1–2 минут буындар:"
    const title = text.replace(/^(?:сосын|затем|потом|then)\s+/iu, '')
    const heading = level <= 8 || /:$/.test(text)
    const joints = JOINT.test(folded) && heading && text.length <= 80 && !stagesIn(text)
    const part = joints ? 'warm' : kindOf(title)
    const next = lines.slice(i + 1).find((l) => l.text)
    const opens =
      part &&
      text.length <= 100 &&
      !turnsIn(text) &&
      !(timesAWeek(text) && !next) &&
      next &&
      (level < 8 ||
        /:$/.test(text) ||
        isRow(next.raw) ||
        next.level > level ||
        (level === 8 && ((!weeks && labelOf(next.text)) || stageIn(next.text) || dayLabel(next.text))))
    const day = opens ? null : dayOf(text)
    const alone =
      opens && level === 8 && !/:$/.test(text) && !isRow(next.raw) && !stageIn(next.text)?.sec
    if (alone && BEFORE.test(folded) && general(text)) continue
    if (opens) {
      const said = about(text)
      close()
      // A bigger heading ends the week above it. In the last week a new section may be for all of them.
      const later = lines.slice(i + 1).some((l) => weekLabel(l.text)?.from > (weeks?.[1] ?? 99))
      if (weeks && (level < weekLevel || (level === weekLevel && !later && level < 8))) weeks = null
      if (kind && level <= kindLevel) kind = null
      openSection(line, part, joints, said)
      continue
    }
    if (day) {
      close()
      // "Тренировка в понедельник и четверг" is a timetable, not a day.
      if (section && level <= section.level && !(section.part === 'cool' || section.joints)) finish()
      kind = day.key
      kindLevel = level
      if (section && (section.part === 'cool' || section.joints)) {
        const rest = low(day.rest)
        if (BOTH.test(rest)) {
          section.moves.push({
            kind,
            list: section.moves
              .filter((m) => m.kind !== kind)
              .flatMap((m) => m.list)
              .filter((m, n, all) => all.findIndex((o) => o.name === m.name) === n),
          })
          continue
        }
        const list = day.rest && movesIn(day.rest, section.joints, true)
        if (list) section.moves.push({ kind, list })
        else if (day.rest) tell(day.rest)
        continue
      }
      if (day.rest && !content(day.rest, place(), { alone: true })) keep(day.rest)
      continue
    }
    // Below a heading of stretches or joints every point of the list is one move.
    if (section && (section.part === 'cool' || section.joints) && !quote && !BODY.test(folded)) {
      const each = amountIn(text)
      const left = folded
        .replace(AMOUNT, ' ')
        .replace(
          /(?:по|на|удерж|держ|кажд|сторон|ар|жак|тарап|each|per|side|hold|позици|раст)\p{L}*/gu,
          ' ',
        )
      if (Object.keys(each).length && !/\p{L}{3}/u.test(left)) {
        section.each.push({ weeks: null, ...each })
        continue
      }
      const point = line.mark && line.level >= 8
      const list =
        (point || !/[.!]$/.test(text)) && text.length <= 300 && movesIn(text, section.joints, !!point)
      if (list && (!weeks || level > weekLevel)) {
        section.moves.push({ kind, list })
        section.used = true
        continue
      }
    }
    if (BODY.test(folded)) continue
    const stage = !quote && stageIn(text)
    if (
      stage?.sec &&
      stagesIn(text)?.length === 1 &&
      !kindOf(text.replace(/^[\d\s–—-]*\p{L}*[\s:.–—-]*/u, ''))
    ) {
      const part = partHere()
      if (!BEHIND.test(folded) || !general(text)) {
        if (run && follows(run.stages, stage)) run.stages.push(stage)
        else {
          close()
          run = { stages: [stage], at: place(), part, text: section?.text ?? '', minutes: undefined }
        }
        if (section) section.used = true
      }
      continue
    }
    if (quote || ADVICE.test(folded)) {
      if (!/\s/.test(tidy(text))) continue
      advice.push(
        ...adviceOf(text.replace(/^[^:]{3,20}:\s*(?=\S)/, (all) => (ADVICE.test(low(all)) ? '' : all))),
      )
      continue
    }
    if ((BEFORE.test(folded) || BEHIND.test(folded)) && timesOf(text).length && general(text)) continue
    const lift = readLift(counts(text))
    const said = about(text)
    const item = !lift && text.length <= 100 && findExercise(text)
    if (item && !item.cardio && !weeks && lines.slice(i + 1).some((l) => weekLabel(l.text))) {
      subject = text.length <= 40 && !said ? tidy(text) : item.name
      continue
    }
    if (said) continue
    if (kind || weeks) {
      const sentence = !line.mark && !lines[i - 1]?.text && /[.!]$/.test(text) && !lift
      if (sentence) tell(text)
      else if (!content(text, place(), { alone: true })) keep(raw)
      continue
    }
    if (lift && findExercise(lift.name) && lift.name.split(' ').length < 7 && !BEFORE.test(folded)) {
      keep(raw)
      continue
    }
    if (section && !section.used && content(text)) {
      section.used = true
      continue
    }
    tell(text)
  }
  finish()

  // The exercises are read by the reader of ordinary plans, one place of the plan at a time.
  for (const { at, lines: own } of buffers) {
    const found = inDiaryWords(readWeek(own.join('\n')))
    for (const day of found.days) {
      const named = found.days.length > 1 || day.days.length > 0
      const key =
        named && !at.kind
          ? kindFor(day.days.length ? 'd' + day.days.join('') : day.name, {
              name: day.name,
              days: day.days,
            })
          : at.kind
      for (const lift of day.lifts) {
        const { said, ...rest } = lift
        facts.push({ weeks: at.weeks, kind: key, lift: rest })
      }
    }
    for (const thing of found.things) skipped.push(thing.name)
    for (const line of [...found.skipped, ...found.unread]) if (line) tell(line)
  }

  const max = labels.reduce((n, l) => Math.max(n, l.to), 0)
  // "Сохрани эту разминку" names no weeks. Four are offered, and the person chooses.
  const guess = !max && !length
  const total = max || length || 4
  // Without weeks only a treadmill with its speeds or stretches for days А and Б need this reader.
  const lifts = facts.flatMap((f) => f.lift ?? [])
  const letterDays = [...kinds.values()].filter((k) => /^[А-Г]$/.test(k.name)).length > 1
  const guided = lifts.some((l) => (l.stages?.length > 1 && l.stages[0].kmh) || (l.moves && letterDays))
  if (max < 2 && (!guided || exercises(lifts).length)) return null
  if (!facts.some((f) => f.lift) && !steps.length && !always.length) return null

  // A week that the plan does not name goes on like the one before it.
  const starts = [...new Set(labels.map((l) => l.from))].sort((a, b) => a - b)
  const ends = new Set(labels.map((l) => l.to))
  const span = (range) => {
    if (!range) return [1, total]
    const next = starts.find((n) => n > range[1])
    const covered =
      ends.has(range[1]) && labels.some((l) => l.from <= range[1] + 1 && l.to >= range[1] + 1)
    return [range[0], covered || range[1] === max ? range[1] : next ? next - 1 : range[1]]
  }
  for (const lift of always) facts.push({ weeks: null, kind: null, lift })
  const whole = kinds.get('all')
  kinds.delete('all')
  const used = [...kinds.values()].filter((k) => facts.some((f) => f.kind === k.key && f.lift))
  const list = used.length
    ? used
    : facts.some((f) => f.lift)
      ? [{ key: null, name: '', days: whole?.days ?? [] }]
      : []
  const ORDER = { warm: 0, cardio: 2, cool: 3 }
  const rows = list.map(({ key, name, title, days }) => {
    const lines = []
    const own = facts.filter(
      (f) => f.lift && (f.kind === null || f.kind === undefined || f.kind === key),
    )
    for (const { weeks: range, lift } of own) {
      const [from, to] = span(range)
      const percent =
        !lift.part &&
        facts.find(
          (f) =>
            f.percent && f.weeks[0] <= from && f.weeks[1] >= to && (f.kind === null || f.kind === key),
        )
      const said = percent
        ? { ...lift, note: joined(lift.note, `${/[\d–—-]+/.exec(percent.percent)[0]} % от максимума`) }
        : lift
      const same = JSON.stringify(said)
      const before = lines.find((l) => l.to === from - 1 && JSON.stringify(l.lift) === same)
      if (before) before.to = to
      else if (!lines.some((l) => l.from === from && l.to === to && JSON.stringify(l.lift) === same))
        lines.push({ from, to, lift: said })
    }
    const names = [...new Set(lines.map((l) => exercise(l.lift.name)))]
    const rank = ({ lift, from }) =>
      (ORDER[lift.part] ?? 1) * 1e6 + names.indexOf(exercise(lift.name)) * 1e3 + from
    lines.sort((a, b) => rank(a) - rank(b))
    return { name, ...(title && { title }), days: [...days], lines }
  })
  rows.sort((a, b) => (a.days[0] ?? -1) - (b.days[0] ?? -1))
  return {
    weeks: total,
    ...(guess && { guess }),
    perWeek,
    until,
    kinds: rows,
    steps: steps.map(({ from, to, count }) => ({ from, to: span([from, to])[1], count })),
    note: joinedNote(advice),
    strength: strength && !rows.some((r) => exercises(r.lines.map((l) => l.lift)).length),
    skipped: [...new Set(skipped)],
    unread: [...new Set(unread)],
  }
}
const joinedNote = (list) => {
  let note = ''
  for (const piece of new Set(list)) {
    const next = [note, piece.replace(/[\s.;,]+$/, '')].filter(Boolean).join('. ')
    if (next.length > 500) break
    note = next
  }
  return note
}
