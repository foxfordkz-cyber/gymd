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
  weeksInside,
} from './courseWords.js'
import { inOneRow, intoTheirDays, linesOf } from './courseWeeks.js'
import { counts, letters, trainingName } from './kazakh.js'
import { apart as homeApart, inDiaryWords } from './kazakhPlan.js'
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
// "Дорожка 20 мин, скорость 5.5, наклон 4": the units go without saying.
const BARE_PACE =
  /(скорость|жылдамдық|speed|наклон|уклон|еңіс|көлбеу|incline)(\s*[:=]?\s*)(\d{1,2}(?:[.,]\d{1,2})?)(?![\d.,]*\d|\s*(?:%|°|град|км|km|mph|[xх×*]|[-–—]\s*\d))/giu
const withUnits = (text) =>
  isWay(text) || timesOf(text).length
    ? text.replace(BARE_PACE, (all, word, gap, n) => {
        const fast = /^(?:с|ж|s)/iu.test(word)
        return Number(n.replace(',', '.')) <= (fast ? 20 : 15) ? all + (fast ? ' км/ч' : '%') : all
      })
    : text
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
  return { raw, text: withUnits(text), level, mark: mark.replace(/\d+/, ''), indent, quote }
}
// "Неделя 1: Пн: присед 3×10. Чт: тяга 3×10" is a week with two days in one line.
const DAY_HEAD = /(^|[;.]\s+|,\s+)([^:;.,–—\d][^:;.–—]{0,40}?)\s*(?::|\s[–—-])\s+(?=\S)/gu
// "1 неделя: пн жим ногами 3×10; чт приседания 3×10": nothing but a space behind the day.
const DAY_WORD = /(^|[;.]\s+|,\s+)(\p{L}{2,12})\s+(?=\p{L}{3})/gu
function daysApart(line) {
  const { text, raw, quote } = line
  if (quote || isRow(raw)) return [line]
  const week = weekLabel(text)
  const from = week ? week.end : 0
  const body = text.slice(from).replace(/^[\s:.,–—-]+/, '')
  const at = text.length - body.length
  const heads = []
  for (const found of body.matchAll(DAY_HEAD)) {
    const [, before, name] = found
    const start = found.index + before.length
    // "Пн, Ср: …" is one head. After a comma a new one needs numbers in front of it.
    if (before.startsWith(',') && !/\d/.test(body.slice(heads.at(-1) ?? 0, start))) continue
    const others = name
      .split(/[\s,/+&]+/)
      .filter((w) => w && !daysIn(w).length && !/^(?:и|and|мен|және|в|on)$/i.test(w))
    if (dayLabel(name)?.end === name.length || (daysIn(name).length && !others.length)) heads.push(start)
  }
  if (!heads.length)
    for (const { index, 1: before, 2: word } of body.matchAll(DAY_WORD)) {
      const start = index + before.length
      const comma = before.startsWith(',') && !/\d/.test(body.slice(heads.at(-1) ?? 0, start))
      if (!comma && daysIn(word).length === 1) heads.push(start)
    }
  if (heads.length < 2 || heads[0]) return [line]
  const piece = (words, level) => ({ ...line, raw: words, text: words, level, mark: '' })
  const days = heads.map((start, i) => tidy(body.slice(start, heads[i + 1])).replace(/[\s;,]+$/, ''))
  return [
    ...(week ? [piece(text.slice(0, at).replace(/[\s:.,–—-]+$/, ''), line.level)] : []),
    ...days.map((words) => piece(words, week ? line.level + 1 : line.level)),
  ]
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
const BEHIND =
  /(?:^|\s)(?:после|в конце|заверша|заканчива|after|at the end|(?:finish|end) (?:each|every)|сонында|аягында|кейин)/
const EACH_TIME =
  /кажд\p{L}*\s+(?:трениров|заняти)|(?:each|every)\s+(?:workout|session|training)|(?:^|\s)ар\s+жаттыгу/u
const BOTH = /^(?:екеуи|бари|оба|обе|и то,? и друг|всё вместе|все вместе|both)/
const EACH_SIDE =
  /(?:кажд\p{L}*|на) (?:сторон|ног|рук|бок)|ар (?:бир )?(?:жа[кг]|ая[кг]|кол|тарап)|(?:each|per) (?:side|leg|arm)/u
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
  if (/дорожк|жолында|(?:жугиру|журу) жол|treadmill/.test(line) || known(stages))
    return 'Беговая дорожка'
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
  const line = low(text)
  // "30 минут, наклон 5%" keeps the speed of the week before.
  const steeper = pace.up && /наклон|уклон|енис|колбеу|incline/.test(line) && timesOf(text).length > 0
  if (!pace.kmh && !steeper) return null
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
// How long a move takes when the plan does not say it.
const inFull = (move, joints) => {
  const { sec, reps, sides } = move
  return {
    name: move.name,
    ...(move.tip && { tip: move.tip }),
    ...(sec ? { sec } : reps ? { reps } : joints ? { reps: 10 } : { sec: 30 }),
    ...(sides === 2 && { sides: 2 }),
  }
}
// "Растяжка: квадрицепс 30 сек, грудь 30 сек" in one line, or null.
function stretchesIn(text) {
  const [, head, list] = /^([^:]{4,60}):\s+(.+)$/s.exec(text) ?? []
  const joints = !!head && JOINT.test(low(head))
  if (!head || !(joints || kindOf(head) === 'cool') || stagesIn(list)) return null
  const moves = movesIn(list.replace(/[.\s]+$/, ''), joints, true)
  if (!(moves?.length > 1)) return null
  const [part, name] = joints ? ['warm', 'Суставная разминка'] : ['cool', 'Растяжка']
  const own = moves.slice(0, MAX_MOVES).map((move) => inFull(move, joints))
  return { ...makePart(part, name), moves: own }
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

// What a later week says about the exercises that it does not name.
const EVERY =
  /^(?:(?:и|но|а)\s+)?(?:(?:во\s+)?(?:вс[её][хм]?|кажд\p{L}*|остальн\p{L}*|те же)\s+(?:упражнени\p{L}*|остальн\p{L}*)|(?:барлык|бари|калган|ар)\s+жаттыгу\p{L}*|(?:вс[её]|бари|барлыгы(?:н|на)?|all|everything)(?=\s+(?:по|only)?\s*\d)|(?:all|each|every|(?:the\s+)?same|other)\s+(?:the\s+)?(?:other\s+)?(?:exercises?|lifts?))(?!\p{L})/u
const SOME_SETS =
  /(?:^|\s)(?:по\s+|только\s+|only\s+)*(\d{1,2})\s*(?:[xх×*]\s*(\d{1,3})(?!\d)|(?:подход|сет|sets?|жиын|тасил)\p{L}*(?:\s*(?:по|of|[xх×])\s*(\d{1,3})(?!\d))?)/u
const OF_ALL =
  /(?:^|\s)(?:(?:of|for|in|on|во|на|для|в|к)\s+)?(?:everything|(?:all|each|every)\s+(?:exercises?|lifts?)|вс[её][хм]?\s+упражнени\p{L}*|кажд\p{L}*\s+упражнени\p{L}*|барлык\s+жаттыгу\p{L}*|ар\s+жаттыгу\p{L}*|барлыгы|бари|вс[её]|all)[\s.]*$/u
const EASY =
  /^(?:разгруз\p{L}*|л[её]гк\p{L}*|женил\p{L}*|deload|light|easy)(?:\s+(?:недел|апта|week)\p{L}*)?[\s,:.(–—-]*/u
const FILLER =
  /(?:^|\s)(?:фаз\p{L}*|этап\p{L}*|phase)\s*\d+|(?:^|\s)(?:only|each|just|только|повтор\p{L}*|раза?|рет\p{L}*|reps?|гана|енди|теперь|now|move|go|increas\p{L}*(?=.*\sto\s)|увелич\p{L}*(?=.*\sдо\s)|переход\p{L}*|жаса\p{L}*|орында\p{L}*|делай\p{L}*|делать|выполня\p{L}*)(?!\p{L})/gu
// "Недели 5–6: 4×10" speaks of all exercises.
const ONLY_PAIR = /^\s*(?:по\s+)?[1-9]\s*[xх×*]\s*\d{1,2}(?:\s+(?:each|кажд\p{L}*|барлыгы|все))?[\s.]*$/u
// "Всё то же, но по 12 повторений"
const ONLY_REPS =
  /^\s*(?:(?:по|now|only|теперь|енди)\s+)?(\d{1,2})\s*(?:повтор\p{L}*|раза?|reps?|рет\p{L}*|кайтала\p{L}*)(?:\s+(?:each|в подходе))?[\s.]*$/u
// The heading of a column with the sets of every exercise.
const OF_WEEK =
  /силов|упражнени|жаттыгу|(?:^|\s)куш(?!\p{L})|подход|повтор|тасил|кайталау|жиын|sets|reps|strength|exercise|lifting|weights|трениров|объем|зал(?!\p{L})/u
// "Все упражнения по 2 подхода", "same exercises, 2 sets each", and in a week alone "2 подхода".
function everyIn(text) {
  const line = low(text).replace(EASY, '').replace(/\)$/, '')
  const who = EVERY.exec(line)
  const of = !who && OF_ALL.exec(line)
  const rest = who ? line.slice(who[0].length) : of ? line.slice(0, of.index) : line
  const [, more] = ONLY_REPS.exec(rest) ?? []
  if (more) return { reps: Number(more) }
  const found = SOME_SETS.exec(rest)
  if (!found || /\p{L}{3}/u.test(rest.replace(found[0], ' ').replace(FILLER, ' '))) return null
  if (!who && !of && !/подход|сет|set|жиын|тасил/.test(found[0]) && !ONLY_PAIR.test(line)) return null
  const [sets, reps] = [Number(found[1]), Number(found[2] ?? found[3])]
  return sets >= 1 && sets <= 20 ? { sets, ...(reps && { reps }) } : null
}
// "60% of the usual weight" beside "2 sets each": the sets are read, the weight is shown as it stands.
const WEIGHT = /%|процент|(?:^|\s)вес|салма[кг]|weight|(?:^|\s)load|кг|kg/
const AS_BEFORE = /(?:^|\s)(?:те же|тот же|прежн|не меня|same|сол куй|озгер)/
function besideWeight(text) {
  const pieces = text.split(/[,;.]\s+/)
  const kilos = pieces.filter((piece) => WEIGHT.test(low(piece)))
  const every = kilos.length && everyIn(pieces.filter((piece) => !kilos.includes(piece)).join(' '))
  return every ? { every, kilos: kilos.filter((piece) => !AS_BEFORE.test(low(piece))) } : null
}
// "75 %", "70–75% от 1ПМ". "Объём снизить на 40%" and "60% of the usual weight" are no part of a maximum.
const PART = /(\d{1,3}(?:\s*[-–—]\s*\d{1,3})?)\s*%/
const partOfMost = (text) =>
  !/рабоч|обычн|usual|working|прошл|previous|last|объем|volume|колем|^\s*[-–—−+]/.test(low(text)) &&
  !CHANGES.test(low(text)) &&
  PART.exec(text)?.[0]
const AGAIN =
  /^(?:(?:вс[её]|дал)\s+)?(?:то же(?:\s+самое)?|т[еа] же|тот же|так же|такая же|повтор\p{L}*|как(?:\s+и)?|без изменени\p{L}*|(?:the\s+)?same|repeat|no changes?|бари\s+сол\p{L}*|сол\p{L}*\s+жаттыгу\p{L}*|калган\p{L}*\s+(?:бирдей|сол\p{L}*(?:\s+куйинде)?|озгермейди)|остальн\p{L}*\s+(?:так же|то же|без изменений|как было|по-?прежнему|прежн\p{L}*)|(?:the\s+)?rest\s+(?:stays\s+)?(?:the\s+)?same|кайтала\p{L}*|озгерис(?:сиз|\s+жок)|озгермейди)(?!\p{L})/u
const AGAIN_REST =
  /(?:недел\p{L}*|weeks?|апта\p{L}*|прошл\p{L}*|предыдущ\p{L}*|перв\p{L}*|last|previous|before|алдынгы|откен|самое|что|упражнени\p{L}*|exercises?|the|and|day|день|дня|кун\p{L}*|workout|тренировк\p{L}*)(?!\p{L})/gu
const PHASE_WORDS = /(?:этап|фаз|блок|phase|stage|block|кезен)\p{L}*/gu
const ORDINALS = [/перв/, /втор/, /трет/, /четв[её]рт/, /пят/, /шест/, /седьм/, /восьм/]
// "Same as week 1", "повторить неделю 2", "как третья", "бәрі сол": { week } or null.
function againIn(text) {
  const line = low(text)
  const like =
    /^(?:бари\s+|все\s+)?(\d{1,2})\s*-?\s*(?:ши|шы)?\s*-?\s*апта(?:дагыдай|ны\s+кайтала\p{L}*|(?:га|мен)\s+\p{L}+)[\s.]*$/u.exec(
      line,
    )
  if (like) return { week: Number(like[1]) }
  const nth = ORDINALS.findIndex(({ source }) =>
    new RegExp(
      `^(?:вс[её]\\s+)?как\\s+(?:и\\s+)?(?:в[ов]?\\s+)?${source}\\p{L}*(?:\\s+недел\\p{L}*)?[\\s.]*$`,
      'u',
    ).test(line),
  )
  if (nth >= 0) return { week: nth + 1 }
  const found = AGAIN.exec(line)
  if (!found) return null
  const rest = line.slice(found[0].length)
  const [, a, b] =
    /(?:недел\p{L}*|weeks?|апта\p{L}*)\s*(\d{1,2})|(\d{1,2})\s*-?\s*(?:\p{L}{1,3}\s*-?\s*)?(?:недел|week|апта)/u.exec(
      rest,
    ) ?? []
  const [, phase] = /(?:этап|фаз|блок|phase|stage|block|кезен)\p{L}*\s*(\d)(?!\d)/u.exec(rest) ?? []
  if (phase && !/\p{L}{3}/u.test(rest.replace(PHASE_WORDS, ' ').replace(AGAIN_REST, ' ')))
    return { phase: Number(phase) }
  const week = Number(a ?? b) || (/перв\p{L}*\s+недел/u.test(rest) ? 1 : null)
  if (/\p{L}{3}/u.test(rest.replace(AGAIN_REST, ' ')) || (!week && /\d/.test(rest))) return null
  return { week }
}
// "Всё то же самое, но 4 подхода": what comes after the "but".
function butIn(text) {
  const [, same, but] =
    /^(.{3,70}?)[\s,;:.–—-]+(?:но|а|только|бірақ|тек|but|only|just|with|со?)\s+(\S.*)$/iu.exec(text) ??
    []
  return same && againIn(same) ? { again: againIn(same), but } : null
}
const ADD = /^(?:\+\s*|(?:добав\p{L}*|плюс|минус|кос\p{L}*|add|plus|minus)\s*:?\s+)/u
// "Дорожка +2 минуты", "присед + 2,5 кг": how much more, not how much.
const OF_LOAD =
  /объем|volume|колем|подход|повтор|тасил|кайтала|жиын|(?:^|\s)(?:sets?|reps?|вес\p{L}*|load)(?!\p{L})|weight|салма[кг]|нагруз|жуктеме/u
const IF = /(?:^|\s)(?:если|когда|if|when|егер|болса)(?!\p{L})/u
const PLUS =
  /^[^\d+]*\p{L}{3}[^\d+]*\+\s*\d+(?:[.,]\d+)?\s*(?:мин|min|сек|sec|км|km|%|кг|kg|повтор|rep|раз|рет|подход|set|жиын|тасил)/u
// "1 жиын артық", "на один подход меньше".
const MORE_OR_LESS =
  /(?:^|\s)(?:\d{1,2}|один|одному|два|бир|еки|one|two)\s+(?:подход|сет|set|жиын|тасил|повтор|rep|рет)\p{L}*\s+(?:больше|меньше|артык|кем|аз|more|less|fewer|extra)(?!\p{L})|(?:^|\s)(?:half\s+(?:of\s+)?(?:the\s+)?(?:sets|volume|reps)|(?:половин\p{L}*|вдвое|в два раза)\s+(?:меньше\s+)?(?:подход|повтор|объем)\p{L}*|(?:подход|повтор|объем)\p{L}*\s+(?:вдвое|в два раза|пополам)|жарты(?:сы)?\p{L}*\s+(?:жиын|тасил))/u
// "Добавь по одному подходу в приседаниях", "+2,5 кг в жиме": a change that has no place in the plan.
const CHANGE =
  /^(?:по\s+)?(?:\d\S*|од(?:ин|ному|ну)|бир|one|a)\s*(?:подход|сет|set|повтор|rep|кг|kg|раз|мин|min|тасил|жиын|%|км|km)\p{L}*\s*(?:$|[.,]|(?:в|во|к|на|to|for|on|каждую|every)\s)/u
const CHANGES =
  /(?:^|\s)(?:увелич|прибав|добав|сниж|сниз|уменьш|убер|убав|increase|reduce|decrease|(?:cut|drop|remove)(?!\p{L})|half|еки есе|половин|вдвое|жарты|add(?!\p{L})|арттыр|азайт|кос(?:у|ып|ыныз)(?!\p{L}))/u
// "Жим ногами 55 кг": an exercise, a weight and nothing else.
const HEAVY = /^(\D{3,60}?)[\s:–—-]+(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:кг|kg)\.?$/iu
const SETS = /\d\s*[xх×*]\s*\d|\d\s+по\s+\d+(?!\s*(?:мин|min))|\d\s*(?:подход|сет|sets?|жиын|тасил)/u
const COUNTED =
  /^(?!.*(?:отдых|пауз|перерыв|демалыс|узилис|пульс|темп|вес|rest|break|pause)).*\p{L}{3}.*\d\s*(?:раз|сек|рет|reps?|sec)(?!\p{L}{3})/u
const UNITS =
  /(?:км|km)\s*\/?\s*(?:ч(?:ас)?|саг\p{L}*|h)?(?!\p{L})|в час|(?:^|[^\p{L}])(?:мин|min|сек|sec|подход|сет|sets?|повтор|раз|рет|reps?|наклон|уклон|енис|колбеу|incline|скорост|жылдамды|speed|жиын|тасил|пульс|each|кажд|сторон)\p{L}*|кг|kg/gu
const onlyNumbers = (text) => !/\p{L}{3}/u.test(low(text).replace(UNITS, ' '))
const isWay = (text) =>
  new RegExp(`(?:^|[^\\p{L}])(?:${RUN}|${WALK}|дорожк|treadmill)`, 'u').test(low(text))
const says = (text) =>
  !!(
    stagesIn(text) ||
    turnsIn(text) ||
    stepsIn(text) ||
    (timesOf(text).length && (isWay(text) || kindOf(text) || readPart(counts(text), null)?.timed)) ||
    everyIn(text) ||
    againIn(text) ||
    butIn(text) ||
    restIn(text) === 'cardio' ||
    ADD.test(low(text).replace(EASY, '')) ||
    MORE_OR_LESS.test(low(text)) ||
    HEAVY.test(text) ||
    (SETS.test(low(text)) && readLift(counts(text))) ||
    COUNTED.test(low(text))
  )
// "Бәрі сол, дорожка 12 мин, приседания 4*12" and "Дорожка 25 минут. Добавь подход": every piece asks for
// something of its own. Null when the line is one thing, with its advice or without.
function apart(text) {
  if (turnsIn(text) || stagesIn(text)?.length > 1) return null
  const pieces = text.split(/[;!]\s+|\.\s+(?=\p{Lu}|\+)/u).flatMap((sentence) => {
    const list = []
    for (const piece of sentence.split(/,\s+(?!что\s)(?:и\s+|and\s+)?|\s+\+\s+(?=\p{L})/u))
      if (list.length && (onlyNumbers(piece) || (Object.keys(paceOf(piece)).length && !isWay(piece))))
        list.push(list.pop() + ', ' + piece)
      else list.push(piece)
    return list.filter(says).length > 1 ? list : [sentence]
  })
  const known = pieces.filter(says).length
  return pieces.length > 1 && (known > 1 || (known && !readLift(counts(pieces[0])))) ? pieces : null
}
const STEADY = /(?:без остановк|тоқтама|токтама|non-?stop|непрерывн)\p{L}*/iu
const PACE_WORDS =
  /(?:бегов\p{L}*|дорожк\p{L}*|жол\p{L}*|treadmill|наклон\p{L}*|уклон\p{L}*|подъем\p{L}*|енис\p{L}*|колбеу\p{L}*|incline|grade|скорост\p{L}*|жылдамды\p{L}*|speed|разминк\p{L}*|заминк\p{L}*|кардио|cardio|warm-?up|cool-?down|кыздыр\p{L}*|созылу|первы\p{L}*|последни\p{L}*|затем|потом|сосын|then|ещ[её]|дальше|всего|мин\p{L}*|min\p{L}*|недел\p{L}*|with|for|the|при|для|this|общ\p{L}*|кажд\p{L}*|трениров\p{L}*|перед|после|конце|начале|жаттыгу\p{L}*|алдында|сонында|before|after|every|each|workouts?|session|растяжк\p{L}*|суставн\p{L}*)(?!\p{L})/gu
// The words of a treadmill line that are neither its time nor its pace: "пульс до 130", "без поручней".
function leftOf(text) {
  return joined(
    ...text.split(/[,;()]\s+|[()]|\s[–—-]\s|\.\s+|:\s+|→|\+/).flatMap((piece) => {
      let line = low(piece)
      for (const time of timesOf(piece).reverse())
        line = line.slice(0, time.at) + ' ' + line.slice(time.end)
      const left = line
        .replace(new RegExp(`${RUN}|${WALK}`, 'gu'), ' ')
        .replace(
          /\d+(?:[.,]\d+)?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?\s*(?:%|(?:км|km)\s*\/?\s*(?:ч(?:ас)?|саг\p{L}*|h)(?!\p{L})|mph|kph)/gu,
          ' ',
        )
        .replace(PACE_WORDS, ' ')
      return /\p{L}{3}|\d/u.test(left) ? [large(tidy(piece))] : []
    }),
  )
}
const DATES =
  /(?:январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр|кантар|акпан|наурыз|сауир|мамыр|маусым|шилде|тамыз|кыркуйек|казан|караша|желтоксан|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\p{L}*/gu
const onlyDates = (text) => /\d/.test(text) && !/\p{L}{2}|[xх×%]/u.test(low(text).replace(DATES, ' '))
const REST = /^(?:полн\p{L}*\s+)?(?:отдых|демалыс|rest|off)(?:\s+(?:недел|week|апта)\p{L}*)?[.!]?$/u
const NO_CARDIO =
  /^(?:отдых\s+от|без|no|skip)\s+(?:бегов\p{L}*\s+)?(?:дорожк|кардио|бега|cardio|treadmill)\p{L}*[.!]?$/u
const NO_TRAINING =
  /^(?:[^.\d]{0,30}?[\s,:–—-])?(?:тренирово\p{L}* нет|(?:нет|без) тренирово\p{L}*|no (?:training|workouts?|gym)|жаттыгу\p{L}* жок|отпуск|каникулы|vacation)[.!]?$/u
const restIn = (text) =>
  REST.test(low(text)) || NO_TRAINING.test(low(text))
    ? true
    : NO_CARDIO.test(low(text))
      ? 'cardio'
      : null
// "А: ноги", "Б — спина и плечи", "В (руки)": the letters are headings when the text has at least А and Б.
const LETTER = /^([а-гa-d])\s*(?:[:)]|\.(?=\s)|\s[–—-](?=\s)|\s*(?=\())\s*/u
function letterOf(text) {
  const found = LETTER.exec(low(text))
  const title = found && bare(text.slice(found[0].length).replace(/^\(([^()]*)\)/, '$1'))
  if (!title || title.length > 40 || /\d/.test(title) || !/\p{L}{2}/u.test(title)) return null
  if (kindOf(title) || findExercise(title)) return null
  return { key: { a: 'А', b: 'Б', c: 'В', d: 'Г' }[found[1]] ?? found[1].toUpperCase(), title }
}

// "Отырып-тұру, аяқпен басу, планка": exercises without a number, or null.
function namesIn(text) {
  const list = text.split(/\s*[,;]\s*|\s+\+\s+/).filter(Boolean)
  const known = list.filter((name) => name.length <= 60 && findExercise(name))
  return list.length > 1 && !/\d/.test(text) && known.length > list.length / 2 ? list.map(tidy) : null
}
// An exercise, its sets or a pace that stand in the text and nowhere in what was read.
function unsaid(lines, lifts, words, days) {
  const named = lifts.flatMap((l) => [l.name, l.note, ...(l.moves ?? []).map((m) => m.name)])
  const ids = new Set(named.map((name) => name && findExercise(name)?.id))
  const said = low([...named, ...words, ...lifts.map((l) => l.volume)].filter(Boolean).join(' | '))
  const paces = new Set(
    lifts.flatMap((l) => (l.stages ?? []).flatMap((s) => [...(s.kmh ?? []), ...(s.up ?? [])])),
  )
  const read = (n) =>
    new RegExp(`(?:^|[^\\d.,])${comma(n)}(?![\\d,]*\\d)`).test(said.replace(/\./g, ','))
  // The minutes of every walk and of its parts.
  const long = new Set(
    lifts.flatMap((l) => {
      const parts = (l.stages ?? []).map((s) => s.sec)
      return [(l.minutes ?? 0) * 60, ...parts, parts.reduce((a, b) => a + b, 0)]
    }),
  )
  return lines.flatMap(({ raw, text }) => {
    const cells = isRow(raw) ? cellsOf(raw).filter((c) => !empty(c)) : [text]
    const line = tidy(cells.join(' '))
    if (!line || said.includes(low(line))) return []
    // "Понедельник" alone in its line is the heading of a day.
    const [heading, ...more] =
      line.length <= 30 && !/отдых|демалыс|rest/.test(low(line)) ? daysIn(line) : []
    if (
      heading !== undefined &&
      !more.length &&
      low(line).split(/\s+/).length < 3 &&
      !days.includes(heading)
    )
      return [line]
    // A sentence is advice. What asks for something has a number or is a list.
    if (!(/\d/.test(line) || cells.some(namesIn))) return []
    const sets = [
      ...low(line).matchAll(
        /(?:^|[^\d.,])(\d{1,2})\s*[xх×]\s*(\d{1,3})(?![\d.,]*\d|\s*(?:кг|kg|мин|min|км|km))/g,
      ),
    ].some(
      ([, a, b]) =>
        !lifts.some(
          (l) => l.sets === Number(a) && (l.reps === Number(b) || l.volume?.match(/\d+/g)?.includes(b)),
        ) && !said.includes(b),
    )
    const pace = /mph/i.test(line) || !(isWay(line) || timesOf(line).length) ? {} : paceOf(line)
    const way = [...(pace.kmh ?? []), ...(pace.up ?? [])].some((n) => !paces.has(n) && !read(n))
    const lost = cells
      .flatMap((cell) => cell.split(/[,;:()]|\s[–—-]\s|\s\+\s/))
      .map((piece) => tidy(piece.replace(/\d.*$/s, '')))
      .some((piece) => {
        const drawn = jointsOf(piece).length > 0 || stretchOf(piece, '')
        const slope = isWay(line) && /наклон|уклон|incline/.test(low(piece))
        const item = !drawn && !slope && piece.length > 3 && piece.length <= 60 && findExercise(piece)
        return item && !item.cardio && !ids.has(item.id) && !said.includes(low(piece))
      })
    const times = isWay(line) && !PLUS.test(low(line)) && !turnsIn(line) ? timesOf(line) : []
    const minutes = times.some((t) => t.sec >= 300 && !long.has(t.sec) && !long.has(t.top))
    const day =
      days.length > 0 &&
      SETS.test(low(line)) &&
      [...line.matchAll(/\p{L}{2,}/gu)].some(([word]) => {
        const list = daysIn(word)
        return list.length === 1 && !days.includes(list[0])
      })
    return sets || way || lost || minutes || day ? [line] : []
  })
}

// "Верх: жим 4×8, тяга 4×8", "Push": a training that is called by what it is for.
const BODY_PART =
  '(?:верх\\p{L}*|низ\\p{L}*|ног[иа]|ягодиц\\p{L}*|спин[аы]|груд[ьи]|рук[иа]|плеч[иа]|бицепс|трицепс|пресс|кор|тела?|вс[её]|фулл?боди|push|pull|legs?|upper|lower|full|body|back|chest|arms|shoulders|glutes|core|аяк\\p{L}*|арка\\p{L}*|кеуде\\p{L}*|кол\\p{L}*|иык\\p{L}*|бокс\\p{L}*|дене\\p{L}*|жогаргы|томенги|бугил|болиги?)'
const SPLIT = new RegExp(
  `^${BODY_PART}(?:(?:\\s*[+,/&]\\s*|\\s+(?:и|and|мен|жане)\\s+|\\s+)${BODY_PART}){0,4}\\s*(?::|$)`,
  'u',
)

const ROLES = [
  ['total', /всего|итог|барлыг|жалпы|total/],
  ['speed', /скорост|жылдамд|speed|pace|темп/],
  ['up', /наклон|уклон|подъем|енис|колбеу|incline|grade/],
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

// The sets stand in one list and the exercises in another: "Недели 1–2: 3×10", "Неделя 3: 3×12" here and
// "1. Жим ногами" there. Every exercise without a number gets the sets of its weeks behind its name, and the
// plan is read as if it had been written that way. When the two lists are not clear, both stay as they are.
const SETS_ALONE =
  /^(\d{1,2})\s*(?:[xх×*]|(?:подход|сет|set|жиын|тасил)\p{L}*\s*(?:по|of|[xх×*])?)\s*(\d{1,3}(?:\s*[-–—]\s*\d{1,3})?)(?!\d)\s*(?:(?:повтор|раз|rep|рет|кайтала)\p{L}*\.?)?(?!\p{L}|\s*(?:кг|kg|сек|sec|мин|min|%))/u
const ABOUT_SETS =
  /подход|повтор|sets|reps|тасил|кайтала|жиын|силов|прогресс|progress|схем|scheme|нагрузк/
const HEAD_SETS = /подход|сет|sets|тасил|жиын/
const HEAD_REPS = /повтор|reps|кайтала|(?:^|\s)рет/
function setsOfWeek(name, body) {
  const [all, before] = /^\s*(?:\(([^()\d]*)\))?[\s:.,–—-]*/.exec(body)
  const line = low(body).slice(all.length)
  const easy = EASY.exec(line)?.[0] ?? ''
  const found = SETS_ALONE.exec(line.slice(easy.length))
  const sets = Number(found?.[1])
  if (!found || sets < 1 || sets > 10) return null
  const from = all.length + easy.length
  const behind = tidy(body.slice(from + found[0].length).replace(/[()]/g, ' '))
  if (SETS.test(low(behind))) return null
  const words = [before, body.slice(all.length, from), behind].map((w) => tidy(w ?? '')).filter(Boolean)
  return { sets, reps: found[2].replace(/\s/g, ''), words, name: tidy(name) }
}
// The rows "week, sets" of the whole text: { from, to, sets, reps, words, takes }, `takes` are their lines.
const BESIDE_SETS =
  /отдых|rest|демалыс|пауз|замет|коммент|note|фокус|focus|цель|goal|rpe|вес|weight|салма|%/
function weeksOfSets(lines) {
  const rows = []
  for (let i = 0; i < lines.length; i++) {
    const { raw, text, quote } = lines[i]
    if (!text || quote) continue
    if (!isRow(raw)) {
      const label = weekLabel(text)
      const row = label && !label.title && setsOfWeek(text.slice(0, label.end), text.slice(label.end))
      if (row) rows.push({ ...row, from: label.from, to: label.to, takes: [i] })
      continue
    }
    const end = lines.findIndex((l, n) => n > i && !isRow(l.raw))
    const own = lines.slice(i, end < 0 ? undefined : end)
    const takes = own.map((_, n) => i + n)
    const [head, ...body] = own.filter((l) => !/^[\s|:–—-]+$/.test(l.raw)).map((l) => cellsOf(l.raw))
    const heads = head.map(low)
    const sets = heads.findIndex((h, n) => n && HEAD_SETS.test(h) && !HEAD_REPS.test(h))
    const reps = heads.findIndex((h, n) => n && HEAD_REPS.test(h) && !HEAD_SETS.test(h))
    const two = sets > 0 && reps > 0
    const others = heads.flatMap((_, n) => (n && !(two ? [sets, reps] : [1]).includes(n) ? [n] : []))
    const found = body.map((cells) => {
      const [first] = cells
      // "Week 8 (deload)", "8 (deload)" or "8"
      const [number] = /^[\d\s–—-]*/.exec(first)
      const label = weekLabel(first) ?? weekLabel(number.trim(), true)
      const end = weekLabel(first)?.end ?? number.length
      const pair = two ? `${cells[sets]}×${cells[reps]}` : (cells[1] ?? '')
      const name = weekLabel(first) ? first.slice(0, end) : `${head[0]} ${number}`
      const row = label && cells.length === heads.length && setsOfWeek(name, pair)
      const words = [
        tidy(first.slice(end).replace(/[()]/g, ' ')),
        ...others.flatMap((n) =>
          empty(cells[n]) || !BESIDE_SETS.test(heads[n]) ? [] : [`${head[n]} ${cells[n]}`],
        ),
      ]
      return row && { ...row, ...label, takes, words: [...words, ...row.words].filter(Boolean) }
    })
    if (/недел|week|апта/.test(heads[0]) && found.every(Boolean)) {
      // Minutes and speeds beside the sets stay a table of their own.
      const left = others.filter((n) => !BESIDE_SETS.test(heads[n]))
      const cut = (cells, name) => {
        const row = `| ${[name, ...left.map((n) => cells[n])].join(' | ')} |`
        return { ...own[0], raw: row, text: row }
      }
      const weeks = (r) => `${r.from}–${r.to}`.replace(/^(\d+)–\1$/, '$1')
      if (left.length)
        found[0].instead = [cut(head, head[0]), ...body.map((c, n) => cut(c, weeks(found[n])))]
      rows.push(...found)
    }
    i += own.length - 1
  }
  return rows
}
// "Планка 40 сек", "Отжимания 12 раз": the number is its own, only the sets are missing.
const ONCE =
  /^(\D{3,60}?)[\s:–—-]*(\d{1,3}(?:[-–—]\d{1,3})?\s*(?:сек|sec|раз|рет|повтор|reps?)\p{L}*)\.?$/iu
// "Следи за коленями в приседаниях" names an exercise and is none.
const TELLS =
  /(?:^|\s)(?:не|если|вместо|можно|лучше|важно|нужно|надо|(?:следи|держи|главн|помни|дела[йе]|замени|меняй|раз(?:омни|минай|огре)|старай|начинай|техник|орнына|керек|болады|маныз|умытпа|тузу)\p{L}*|do|don'?t|keep|swap|replace|use|avoid|focus|remember|make|if|when|before|instead|you|your|is|are|егер)(?!\p{L})/u
const ADVICE_HEAD =
  /^(?:\p{L}+\s+)?(?:кенес|совет|важно|рекоменд|техник|примечан|замен|правил|ескерту|ереже|important|(?:tips?|notes?|rules|form)(?!\p{L}))/u
function joinLists(lines) {
  const as = { lines, said: [], lost: [] }
  // Two kinds of exercises may have two lists of weeks, each below its own.
  const runs = []
  for (const row of weeksOfSets(lines))
    if (row.from === 1) runs.push([row])
    else if (!runs.length || row.from <= runs.at(-1).at(-1).to) return as
    else runs.at(-1).push(row)
  const last = Math.max(0, ...runs.map((rows) => rows.at(-1).to))
  const takes = new Set(runs.flatMap((rows) => rows.flatMap((r) => r.takes)))
  const others = lines.filter((_, n) => !takes.has(n))
  if (!runs.length || others.some((l) => weekLabel(l.text)?.to > last)) return as

  // What stands below "Советы:" up to the next heading.
  const advice = new Set()
  let told = false
  for (const line of lines) {
    if (line.text && !line.mark && (line.level < 8 || /:$/.test(line.text)))
      told = ADVICE_HEAD.test(low(line.text))
    else if (told) advice.add(line)
  }
  const isName = (line) => {
    const { text, raw, quote } = line
    if (quote || isRow(raw) || advice.has(line) || TELLS.test(low(text))) return false
    if (!/^[^\d:]{3,}$/.test(text) || /[.!?]\s*\p{L}|[!?]$/u.test(text)) return false
    return !(kindOf(text) || isWay(text) || restIn(text) || againIn(text) || dayLabel(text))
  }
  // "Приседания, жим гантелей, тяга блока": short names, and at least one that the catalogue has.
  const split = (text) => text.split(/\s*[,;]\s*|\s+\+\s+/).filter(Boolean)
  const series = lines.map((line) => {
    const list = isName(line) ? split(line.text) : []
    const short = list.every((name) => name.length <= 60 && name.split(' ').length <= 5)
    return list.length > 1 && short && list.some((name) => findExercise(name)) ? list : null
  })
  const known = lines.map(
    (l, n) =>
      !series[n] && l.text.length <= 60 && isName(l) && !/[,;]/.test(l.text) && !!findExercise(l.text),
  )
  // An unknown name counts as an exercise in a list where at least half are known.
  const inList = (n) => {
    if (!lines[n].mark || !isName(lines[n]) || lines[n].text.split(' ').length > 6) return false
    let [a, b] = [n, n]
    while (lines[a - 1]?.mark) a--
    while (lines[b + 1]?.mark) b++
    const list = known.slice(a, b + 1)
    return list.filter(Boolean).length * 2 >= list.length
  }
  const above = (n) => lines.slice(0, n).findLastIndex((l) => l.text)

  const lost = []
  const more = []
  const joined = runs.map((rows, k) => {
    const alone = runs.length === 1
    const start = alone || !k ? 0 : Math.max(...runs[k - 1].at(-1).takes) + 1
    const end = alone || k === runs.length - 1 ? lines.length : Math.max(...rows.at(-1).takes) + 1
    const own = lines.slice(start, end)
    const taken = new Set(rows.flatMap((r) => r.takes))
    const head = above(Math.min(...taken))
    // "Приседания" and right below it its own weeks.
    if (rows.length < 2 || (known[head] && !known[above(head)])) return own
    const title = lines[head]
    if (title && !known[head] && !/\d/.test(title.text) && ABOUT_SETS.test(low(title.text)))
      taken.add(head)
    // A week that the list does not name goes on like the one before it.
    const amounts = (line, name, reps) => {
      const text = `${tidy(name)}: ${rows
        .map(
          (r, n) => `weeks ${r.from}–${(rows[n + 1]?.from ?? r.to + 1) - 1} ${r.sets}×${reps ?? r.reps}`,
        )
        .join(', ')}`
      count++
      return [{ ...line, raw: text, text }]
    }
    const timed = []
    let count = 0
    const once = (line) => {
      const [, name, reps] = (!line.quote && !isRow(line.raw) && ONCE.exec(line.text)) || []
      return name && findExercise(name) ? amounts(line, name, reps) : null
    }
    const full = (line, name) => {
      if (!findExercise(name)?.timed) return amounts(line, name)
      // Sets of repetitions say nothing about the seconds of a plank.
      timed.push(tidy(name))
      return []
    }
    const now = own.flatMap((line, at) => {
      const n = start + at
      const [first] = rows
      if (first.instead && n === first.takes[0]) return first.instead
      if (taken.has(n)) return []
      const single = once(line)
      if (single) return single
      if (series[n] || known[n] || inList(n))
        return (series[n] ?? [line.text]).flatMap((name) => full(line, name))
      // "Понедельник: жим ногами, тяга блока, планка 3×30 сек"
      const [, day, rest] = (!isRow(line.raw) && /^([^:]{1,40}):\s+(\S.*)$/.exec(line.text)) || []
      if (!day || line.quote || kindOf(day) || !(daysIn(day).length || dayLabel(day))) return [line]
      if (TELLS.test(low(rest))) return [line]
      const pieces = split(rest)
      const names = pieces.filter((p) => !/\d/.test(p) && p.length <= 60 && findExercise(p))
      if (names.length * 2 < pieces.length || pieces.some((p) => !/\d/.test(p) && isWay(p)))
        return [line]
      return [
        { ...line, raw: day + ':', text: day + ':' },
        ...pieces.flatMap((p) => {
          const under = { ...line, level: line.level + 1, mark: '-', raw: p, text: p }
          return once(under) ?? (/\d/.test(p) ? [under] : full(under, p))
        }),
      ]
    })
    if (count < 2) return own
    lost.push(...timed)
    more.push(...rows.flatMap((r) => (r.words.length ? [`${r.name}: ${r.words.join(', ')}`] : [])))
    return now
  })
  const number = (words) => /\d/.test(words.slice(words.indexOf(':')))
  return {
    lines: joined.flat(),
    said: more.filter((words) => !number(words)),
    lost: [...more.filter(number), ...lost],
  }
}

export function readCourse(source, today) {
  if (source.length > MAX_TEXT) return null
  const { lines, said, lost } = joinLists(
    letters(source)
      .split(/\r?\n/)
      .slice(0, MAX_LINES)
      .map((raw) => (raw.length > MAX_LINE || /\d{7}/.test(raw) ? '' : raw))
      .map(parse)
      .flatMap(daysApart),
  )
  const kinds = new Map()
  const facts = []
  const steps = []
  const advice = said
  const skipped = lost
  const unread = []
  const labels = []
  const buffers = []
  // "Неделя 3: 1 подход больше": what has no place in the plan is shown with its week.
  let weekName = ''
  const lose = (text) =>
    skipped.push(weekName && !weekLabel(text) ? `${weekName}: ${tidy(text)}` : tidy(text))
  // The level of the heading "Советы" that the line stands below, or null.
  let advising = null
  // The line of the text that is read now.
  let reading = 0
  // Whether the day had its exercises on the line of its name.
  let inOneLine = false
  // Exercises without numbers: { at, names, text }.
  const lists = []
  let length = null
  let perWeek = null
  let until = null
  let always = []
  let strength = false
  let subject = null
  let subjectRead = false
  let section = null
  let weeks = null
  let weekLevel = 0
  let kind = null
  let kindLevel = 0
  let run = null

  const lettered = new Set(lines.flatMap(({ text }) => letterOf(text)?.key ?? []))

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
  // "Как на этапе 2" is like the first week of the second phase.
  const weekOf = ({ week, phase }) =>
    week ?? (phase ? [...new Set(labels.map((l) => l.from))].sort((a, b) => a - b)[phase - 1] : null)
  // "Пн — Ноги" of the first week is "Ноги" of the second one.
  const calledSo = (name) =>
    name?.length > 2 &&
    [...kinds.values()].find((k) => [k.name, k.title, k.heard].some((n) => n && low(n) === low(name)))
  const kindFor = (key, found = {}) => {
    const known = !kinds.has(key) && !found.days?.length && calledSo(found.name)
    if (known) return known.key
    if (!kinds.has(key)) kinds.set(key, { key, name: '', days: [], ...found })
    const own = kinds.get(key)
    if (found.title && !own.title) own.title = found.title
    return key
  }
  // "День А (ноги): …" and "Вторник — Ноги": the kind of day and the words after it.
  const dayOf = (text, level = 8) => {
    const [, own, about] = /^([^:]{3,40}?)\s*:\s*(\S.*)$/s.exec(text) ?? []
    const known = own && !dayLabel(own) && !daysIn(own).length && calledSo(own)
    if (known) {
      const walk = facts.find((f) => f.kind === known.key && f.lift?.part === 'cardio')
      return {
        key: known.key,
        rest: walk && kindOf(own) === 'cardio' ? `${walk.lift.name} ${about}` : about,
      }
    }
    const letter = lettered.has('А') && lettered.has('Б') && letterOf(text)
    if (letter) {
      const { key, title } = letter
      return { key: kindFor(key, { name: key, title: trainingName(large(title)) }), rest: '' }
    }
    const label = dayLabel(text)
    if (label) {
      const rest = text.slice(label.end)
      const [all, title] = /^\s*\(([^()]{2,40})\)/.exec(rest) ?? ['']
      const more = tidy(rest.slice(all.length))
      // "День А — Ноги и ягодицы"
      const behind =
        !title &&
        !(section && (section.part === 'cool' || section.joints)) &&
        more.length <= 40 &&
        !/\d/.test(more) &&
        !kindOf(more) &&
        !namesIn(more) &&
        !againIn(more) &&
        !BOTH.test(low(more))
      const called = title || (behind && !findExercise(more) ? bare(more) : '')
      const own = called && !daysIn(called).length ? { title: trainingName(large(called)) } : {}
      return {
        key: kindFor(label.key, { name: label.key, days: daysIn(called), ...own }),
        rest: called && !title && (own.title || daysIn(called).length) ? '' : more,
      }
    }
    const split = SPLIT.exec(low(text))
    if (split && weeks) {
      const rest = tidy(text.slice(split[0].length))
      const title = tidy(text.slice(0, split[0].length))
      const alone = !rest && (/:$/.test(text) || level <= 7)
      if (alone || (rest && says(rest)))
        return { key: kindFor('s' + low(title), { name: trainingName(large(title)) }), rest }
    }
    if (/^(?:трениров|заним|дни|жаттыг|workouts?|train)/.test(low(text)) && !dayLabel(text)) return null
    const heading = text.length <= 200 && readHeading(text)
    if (!heading || heading.many || !heading.list.length || heading.list.length > 5) return null
    const rest = heading.full
    const titled =
      rest &&
      rest.length <= 40 &&
      !/\d/.test(rest) &&
      !kindOf(rest) &&
      !findExercise(rest) &&
      !againIn(rest)
    const key = 'd' + heading.list.join('')
    const name = titled && trainingName(large(bare(rest.replace(/^\(([^()]*)\)$/, '$1'))))
    kindFor(key, { days: heading.list, ...(titled && { name }) })
    if (titled && !kinds.get(key).name) kinds.get(key).name = name
    if (heading.home) kinds.get(key).home = true
    // "Сб — Кардио: дорожка 25 минут", and a week later only "Кардио: 27 минут".
    const [, heard] = /^([^:\d]{3,40}?)\s*:/.exec(rest ?? '') ?? []
    if (heard && !findExercise(heard)) kinds.get(key).heard = tidy(heard)
    return { key, rest: titled ? '' : rest }
  }
  const place = () => ({ weeks, kind })
  const emit = (lift, at = place()) => facts.push({ ...at, lift })
  const close = () => {
    if (!run) return
    const { stages, at, part, text, minutes, said } = run
    run = null
    emit(
      staged(part, placeless(stages), {
        minutes,
        note: joined(...said),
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
    // A line with sets, a treadmill or a change with a number is no advice: it has to be seen.
    const asks =
      SETS.test(low(line)) ||
      stagesIn(line) ||
      ((weeks || /недел|week|апта/.test(low(line))) && CHANGES.test(low(line)))
    // "Cut the volume in half" below its week changes the training as well, "если тяжело" is advice.
    const cut = weeks && CHANGES.test(low(line)) && OF_LOAD.test(low(line)) && !IF.test(low(line))
    // An exercise that found no place is no advice either.
    const named = words <= 6 && !/[.!]$/.test(text) && !TELLS.test(low(line))
    const lift = named && !isWay(line) && !kindOf(line) && findExercise(line)
    if (cut) lose(line)
    else if (lift && started) skipped.push(line)
    else if (started && /\d/.test(line) && asks) skipped.push(line)
    else if (started && (words > 2 || /[.!]$/.test(text))) {
      const known = adviceOf(tidy(text) + (/[.!]$/.test(text) ? '' : '.'))
      // The short words of a known advice may not swallow a number of the sentence.
      const whole = (line.match(/\d+/g) ?? []).every((n) => known.some((k) => k.includes(n)))
      advice.push(...(whole ? known : [line]))
    } else if (/\d/.test(line) && started) skipped.push(line)
    else unread.push(line)
  }
  const partHere = () => section?.part ?? 'cardio'
  // A piece of a line that nobody understood. A number or a change in it has to be seen.
  const missed = (text) => {
    if (/\d/.test(text) || ADD.test(low(text))) skipped.push(tidy(text))
    else tell(text)
  }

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
      // Fifteen minutes on a treadmill after the training are no cool-down.
      const belt = !said && !walk && /дорожк|жугиру жол|treadmill/.test(line)
      const long =
        when === 'cool' && (stages || belt) && time.sec >= 600 && cardioName(piece) === 'Беговая дорожка'
      const part = said ?? (cardio || long ? 'cardio' : when)
      if (!said && !cardio && !walk && !stages && !belt && !/разомн|потян|растян/.test(line)) return null
      if (stages) return staged(part, placeless(stages))
      const stretch = /растяж|созыл|stretch/.test(line) && part === 'cool'
      const name = stretch ? 'Растяжка' : belt && part === 'cardio' ? cardioName(piece) : undefined
      return makePart(part, name ?? PARTS[part], { minutes: time.sec / 60, note: walk })
    })
    if (!read.length || !read.every(Boolean)) return false
    // "После каждой тренировки: дорожка 20 минут" of the second phase is not for the first one. A line that
    // stands below the last week, and only there, is for all of them.
    const goesOn = lines.slice(reading + 1).some((l) => weekLabel(l.text)?.from > weeks?.[1])
    const before = (f) =>
      f.each || (f.weeks?.[1] < weeks[0] && read.some((l) => l.part === f.lift?.part))
    if (weeks && (goesOn || facts.some(before)))
      facts.push(...read.map((lift) => ({ weeks, kind: null, lift, each: true })))
    else always.push(...read)
    return true
  }

  // "Присед 3×12 (недели 1–6), 4×10 (недели 7–12)": the same exercise with the numbers of its weeks.
  const overWeeks = (text, at = place()) => {
    const found = weeksInside(text)
    if (found.length < 2 || found.some((w, i) => w.to < w.from || w.from <= (found[i - 1]?.to ?? 0)))
      return false
    // "Недели 1–2: 3×10, недели 3–4: 4×10" below the name of an exercise or of a treadmill.
    const above = found[0].at ? '' : (subject ?? (section?.part === 'cardio' ? section.text : ''))
    const [name] = /^\D*/.exec(text.slice(0, found[0].at))
    const first = /\d/.test(text.slice(0, found[0].at))
    const list = found.map(({ from, to, at: start, end }, i) => {
      const amount = first
        ? text.slice(i ? found[i - 1].end : name.length, start)
        : text.slice(end, found[i + 1]?.at)
      const line = [above, tidy(name), tidy(amount.replace(/^[\s),;:]+/, ''))].filter(Boolean).join(' ')
      return { weeks: [from, to], line }
    })
    const read = ({ line }) =>
      (SETS.test(low(line)) && readLift(counts(line))) || (timesOf(line).length && isWay(line))
    if (!list.every(read)) return false
    for (const { weeks: own, line } of list) {
      mark({ from: own[0], to: own[1] })
      if (!content(line, { ...at, weeks: own })) skipped.push(line)
    }
    if (above && above === subject) subjectRead = true
    if (above && above !== subject) section.used = true
    return true
  }

  // "1-2 апта дс ср жм - жим 3х10, жолмен жүру 15 мин": the walk is for these days too.
  const whoseWeek = (text) => {
    const day = !section && daysIn(text.slice(0, 30)).length ? dayOf(text) : null
    return day?.rest && kinds.get(day.key).days.length ? [day.rest, { weeks, kind: day.key }] : [text]
  }

  // "Дорожка в понедельник 18 минут, в пятницу 33 минуты", "15 мин, во вторую тренировку 30 мин": every
  // day has its own number, and what names no day is for the others.
  const keysIn = (text) => {
    const all = [...kinds.values()].filter((k) => k.key !== 'all')
    const nth = ORDINALS.findIndex(({ source }) =>
      new RegExp(`${source}\\p{L}*\\s+(?:трениров|день|дня)`, 'u').test(low(text)),
    )
    const list = [...text.matchAll(/\p{L}{2,}/gu)].flatMap(([word]) => daysIn(word))
    const found = list.map((day) => all.find((k) => k.days.includes(day))?.key)
    return nth >= 0 ? [...found, all[nth]?.key] : found
  }
  const overDays = (text, at) => {
    if (!isWay(text) || /[.!;]\s+\p{L}/u.test(text)) return false
    const pieces = []
    for (const piece of text.split(/[,;]\s+/))
      if (pieces.length && !timesOf(piece).length && Object.keys(paceOf(piece)).length)
        pieces.push(pieces.pop() + ', ' + piece)
      else pieces.push(piece)
    const list = pieces.map((piece) => ({ piece, times: timesOf(piece), keys: keysIn(piece) }))
    const named = list.flatMap((p) => p.keys)
    const common = list.filter((p) => !p.keys.length)
    if (!named.length || !named.every(Boolean) || common.length > 1) return false
    if (!list.every((p) => p.times.length === 1)) return false
    const walks = [...kinds.keys()].filter(
      (key) => !named.includes(key) && facts.some((f) => f.kind === key && f.lift?.part === 'cardio'),
    )
    for (const { piece, times, keys } of list) {
      const { kmh, up } = paceOf(piece)
      const pace = [kmh && kmh.join('-') + ' км/ч', up && up.join('-') + '%'].filter(Boolean)
      const line = [`${cardioName(text)} ${piece.slice(times[0].at, times[0].end)}`, ...pace].join(', ')
      for (const key of keys.length ? keys : walks) content(line, { ...at, kind: key })
    }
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
    if ((at.weeks || at.kind) && !section?.joints && section?.part !== 'cool') {
      if (overWeeks(text, at) || (at.weeks && overDays(text, at))) return true
      const stretches = stretchesIn(text)
      if (stretches) {
        emit(stretches, at)
        return true
      }
      // "Отдых и лёгкая ходьба 20 минут": the week has its walk and no exercises.
      const [resting] =
        (at.weeks &&
          /^(?:отдых|демалыс|rest|восстановлени\p{L}*)\s+(?:и|және|мен|and)\s+/iu.exec(text)) ||
        []
      if (resting && isWay(text) && timesOf(text).length) {
        facts.push({ ...at, rest: 'lifts' })
        return content(text.slice(resting.length), at, { alone })
      }
      if (at.weeks && restIn(text) === 'cardio') return !!facts.push({ ...at, rest: 'cardio' })
      const same = at.weeks && butIn(text)
      if (same) {
        if (weekOf(same.again)) facts.push({ ...at, as: weekOf(same.again) })
        if (!content(same.but, at, { alone })) lose(same.but)
        return true
      }
      const beside = at.weeks && besideWeight(text)
      if (beside) {
        facts.push({ ...at, every: beside.every })
        for (const piece of beside.kilos) {
          const percent = partOfMost(piece)
          if (percent) facts.push({ ...at, percent })
          else lose(piece)
        }
        return true
      }
      const pieces = apart(text)
      if (pieces) {
        for (const piece of pieces) {
          if (content(piece, at, { alone })) continue
          // "Кошка-корова 10 раз" of a list of moves, unknown to the catalogue.
          const own = COUNTED.test(low(piece)) && readOnce(counts(piece), 1)
          if (own) emit({ name: own.name, sets: 1, reps: own.reps, ...(own.sec && { sec: true }) }, at)
          else missed(piece)
        }
        return true
      }
      const less = low(text).replace(EASY, '')
      if (MORE_OR_LESS.test(low(text)) || (ADD.test(less) && less !== low(text))) return !!lose(text)
      const added = ADD.exec(low(text))
      if (added) {
        const rest = text.slice(added[0].length)
        if (CHANGE.test(low(rest)) || !content(rest, at, { alone })) lose(text)
        else facts.push({ ...at, more: true })
        return true
      }
      if (PLUS.test(low(text))) return !!lose(text)
      const every =
        at.weeks &&
        !((subject || section || at.kind) && (ONLY_PAIR.test(low(text)) || ONLY_REPS.test(low(text)))) &&
        everyIn(text)
      if (every) return !!facts.push({ ...at, every })
      if (EVERY.test(low(text)) && !againIn(text)) return !!lose(text)
      const heavy = at.weeks && HEAVY.exec(text)
      if (heavy) {
        const kg = heavy[2].replace('.', ',') + ' кг'
        return !!facts.push({ ...at, kg, name: tidy(heavy[1]), text: tidy(text) })
      }
      const again = at.weeks && againIn(text)
      if (again) {
        if (weekOf(again)) facts.push({ ...at, as: weekOf(again) })
        return true
      }
    }
    const lift = readLift(counts(text))
    // "Увеличить на 1 подход" is no exercise with that name.
    const called = low(lift?.name ?? '')
    const change =
      EASY.test(called) || ((CHANGES.test(called) || AGAIN.test(called)) && !findExercise(called))
    // "Проверь прогресс, попробуй на 2,5–5 кг больше, 3×8" is a task for the week.
    const task = /^(?:провер|попроб|постарай|try|test|check|тексер|байка)\p{L}*\s/u.test(called)
    if (at.weeks && called && (change || (task && !findExercise(called)))) return !!lose(text)
    const turns = turnsIn(text)
    if (turns) {
      emit(staged('cardio', turns, { name: 'Бег' }), at)
      return true
    }
    const stages = stagesIn(text)
    if (stages) {
      const part = /^\s*\p{L}/u.test(text) && kindOf(text) ? kindOf(text) : partHere()
      emit(
        staged(part, placeless(stages), {
          ...(part === 'cardio' && { name: cardioName(text + ' ' + (section?.text ?? ''), stages) }),
          note: leftOf(text),
        }),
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
    const way = isWay(text)
    if (
      !lift &&
      time &&
      time.sec >= 60 &&
      (way || (at.weeks && /^\s*(?:по\s+)?\d[\d\s.,–—-]*\p{L}+\.?\s*$/u.test(words)))
    ) {
      const kindHere = way ? 'cardio' : section?.part
      const part = kindOf(text) && kindOf(text) !== 'cardio' ? kindOf(text) : (kindHere ?? null)
      if (part && !(section?.moves.length || section?.part === 'cool')) {
        const steady = STEADY.test(words)
        const own = part === 'cardio' ? cardioName(text + ' ' + (section?.text ?? '')) : PARTS[part]
        const named = part === 'cardio' || !kindOf(text) ? null : readPart(text)?.part
        emit(
          named ??
            makePart(part, own, {
              minutes: time.sec / 60,
              note: joined(steady && 'Без остановки', leftOf(steady ? text.replace(STEADY, '') : text)),
            }),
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
      if (
        /\p{L}{3}/u.test(read.name) &&
        !/^(?:подход\p{L}*|повтор\p{L}*|раза?|сек\p{L}*|мин\p{L}*|рет|по)(?!\p{L})/u.test(low(read.name))
      ) {
        // A line without sets is no exercise for the reader of ordinary plans.
        if (!lift && !read.volume && /\d\s*(?:раза?|сек\p{L}*|рет|reps?|sec\p{L}*)\.?$/u.test(words)) {
          emit(inDiaryWords({ days: [{ name: '', lifts: [read] }], things: [] }).days[0].lifts[0], at)
          return true
        }
        keep(text, at)
        return true
      }
    }
    if (subject && /^\s*(?:по\s+)?\d/.test(text)) {
      const own = readLift(counts(subject + ' ' + text)) ?? readOnce(counts(subject + ' ' + text))
      if (own) {
        keep(subject + ' ' + text, at)
        subjectRead = true
        return true
      }
    }
    const names = alone && namesIn(text)
    if (names) return !!lists.push({ at, names, text: tidy(text) })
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
    // "| Дорожка | 15 мин |" above "| Скорость | 5,5 |" holds the minutes of the treadmill.
    roles.forEach((role, i) => {
      // "Тяга в наклоне" is no incline.
      if ((role === 'up' || role === 'speed') && rows.some((row) => SETS.test(low(row[i] ?? ''))))
        roles[i] = 'lift'
    })
    if ((roles.includes('speed') || roles.includes('up')) && !roles.includes('minutes')) {
      const minutes = heads.findIndex((head, i) => {
        const cells = rows.map((row) => row[i]).filter((c) => !empty(c))
        return isWay(head) && cells.length > 0 && cells.every((c) => timesOf(c).length === 1)
      })
      if (minutes >= 0) roles[minutes] = 'minutes'
    }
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
      const already = facts.length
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
      // A dash or "отдых" in a table means none, while a week that says nothing goes on.
      const none = (i) => !!row[i]?.trim() && empty(row[i])
      if (roles.includes('lift')) facts.push({ ...spot, listed: true })
      const timed = roles.flatMap((role, i) =>
        ['phase', 'run', 'walk', 'minutes', 'total'].includes(role) ? [i] : [],
      )
      if (facts.length === already && timed.length && timed.every(none))
        facts.push({ ...spot, rest: partHere() })
      roles.forEach((role, i) => {
        const dayKey = () => {
          const day = dayLabel(heads[i])
          const list = daysIn(heads[i])
          return day ? kindFor(day.key, { name: day.key }) : kindFor('d' + list.join(''), { days: list })
        }
        if (role === 'day' && none(i)) facts.push({ ...spot, kind: dayKey(), rest: true })
        if (handled.has(i) || empty(row[i])) return
        const cell = row[i]
        if (role === 'day') {
          const key = dayKey()
          const pieces = cell.split(/\s*(?:<br\s*\/?>|;)\s*/i)
          for (const piece of pieces) if (!content(piece, { ...spot, kind: key })) skipped.push(piece)
          facts.push({ ...spot, kind: key, listed: 'here' })
        } else if (role === 'lift') {
          const words = `${heads[i]} ${cell}`
          const lift = readLift(counts(words)) ?? readOnce(counts(words))
          if (lift) keep(words, spot)
          else skipped.push(words)
        } else if (role === 'percent' && partOfMost(cell)) facts.push({ ...spot, percent: tidy(cell) })
        else if (role === 'percent' && /%/.test(cell)) lose(`${heads[i]} ${cell}`)
        else if (role === 'steps') {
          const count = stepsIn(cell + ' шагов')
          if (count) steps.push({ from: label.from, to: label.to, count })
          else skipped.push(cell)
        } else if (role === 'often') perWeek ??= Number(/\d/.exec(cell)?.[0]) || null
        else if (role === 'total' || role === 'minutes') {
          if (!content(cell.replace(/^(\d+)$/, '$1 мин'), spot)) skipped.push(`${heads[i]} ${cell}`)
        } else if (
          ONLY_PAIR.test(low(cell)) &&
          /\p{L}{3}/u.test(heads[i]) &&
          !OF_WEEK.test(low(heads[i]))
        )
          // "Bent-over row" is not in the catalogue, and its 3×10 is not for the other exercises.
          keep(`${heads[i]} ${cell}`, spot)
        else if (!content(cell, spot) && !content(`${heads[i]} ${cell}`, spot))
          (/\d/.test(cell) ? skipped : unread).push(cell)
      })
    }
    if (any && section) section.used = true
    return any
  }

  function table(all) {
    // "| 1 (недели 1–4) |" below "Месяц" is a cell with its weeks.
    const inside = (cell) => {
      const [, inner] = /^[^()]{0,30}\(([^()]+)\)\s*$/.exec(cell ?? '') ?? []
      return inner && !weekLabel(cell) && weekLabel(inner) ? inner : cell
    }
    const [heads, ...body] = all.map((row, r) => row.map((cell, i) => (r && i ? cell : inside(cell))))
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
            .map((move) => inFull({ ...common, ...own, ...move }, joints))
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
    else if (minutes && part) {
      const stages = stagesIn(text)
      const note = leftOf(text)
      emit(
        stages
          ? staged(part, placeless(stages), { name, note })
          : makePart(part, name, { minutes, note }),
        at,
      )
    } else if (!before.said) unread.push(raw)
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
    const line = lines[(reading = i)]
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
    // "Силовая прогрессия:" ends the list of the treadmill above it.
    if (STRENGTH.test(folded) && section && level <= section.level && !/\d/.test(text)) finish()
    // "В конце дорожка: недели 1–4 10 минут, недели 5–8 15 минут" is for every day.
    const whose =
      BEFORE.test(folded) || BEHIND.test(folded) || EACH_TIME.test(folded)
        ? { weeks: null, kind: null }
        : place()
    if (overWeeks(text, whose)) continue
    const label = labelOf(text)
    if (label) {
      advising = null
      if (label.title && /\p{L}{2}/u.test(label.title)) unread.push(tidy(label.title))
      // "Неделя 1–2 — Адаптация" and "Неделя 1 (28 декабря – 3 января)" are only headings.
      const rests = restIn(label.rest)
      const inline =
        !!label.rest &&
        !onlyDates(label.rest) &&
        (/\d/.test(label.rest) || !!rests || !!againIn(label.rest) || !!everyIn(label.rest))
      close()
      if (section && !(section.level < level) && !inline) finish()
      const percent = !besideWeight(label.rest) && partOfMost(label.rest)
      const paced = /км|km|мин|min/.test(low(label.rest))
      mark(label)
      weekName = tidy(text.slice(0, text.length - label.rest.length))
      weeks = [label.from, label.to]
      weekLevel = level
      // Below "Понедельник" and "Приседания" the weeks are those of the exercise, and the day goes on.
      const below = kind && (kindLevel < level || (subject && inline))
      if ((!inline || !section) && !below) kind = null
      // "1-апта: дүйсенбі мен бейсенбі" names the days of the whole plan.
      const first = !inline && label.rest && !kinds.size ? daysIn(label.rest) : []
      const again = first.length || !label.rest ? [] : daysIn(label.rest)
      const changed = CHANGES.test(low(label.rest)) && OF_LOAD.test(low(label.rest))
      if (first.length) kinds.get(kindFor('all')).days = first
      else if (!inline && changed) skipped.push(text)
      else if (!inline && label.rest && String(again) !== String(kinds.get('all')?.days))
        unread.push(label.rest.replace(/^\(([^()]*)\)$/, '$1'))
      if (percent && !paced && !readLift(label.rest)) facts.push({ weeks, kind, percent })
      else if (rests) facts.push({ weeks, kind, rest: rests === true ? (section?.part ?? true) : rests })
      else if (inline) {
        const [, trainings] =
          /^(\d)\s*(?:трениров\p{L}*|workouts?|sessions?)[\s.]*$/u.exec(low(label.rest)) ?? []
        const often = Number(trainings) || timesAWeek(label.rest)
        if (often && !/\d.*\d/.test(label.rest)) perWeek ??= often
        else if (inline && content(...whoseWeek(label.rest))) {
          facts.push({ weeks, kind, brief: true })
          if (section) section.used = true
          weeks = null
        } else if (/\d/.test(label.rest)) {
          skipped.push(text)
        }
      }
      continue
    }
    if (weeks && !kind && restIn(text)) {
      facts.push({ weeks, kind, rest: restIn(text) })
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
    const day = opens ? null : dayOf(text, level)
    const alone =
      opens && level === 8 && !/:$/.test(text) && !isRow(next.raw) && !stageIn(next.text)?.sec
    if (alone && BEFORE.test(folded) && general(text)) continue
    if (opens) {
      advising = null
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
      advising = null
      // "Тренировка в понедельник и четверг" is a timetable, not a day.
      if (section && level <= section.level && !(section.part === 'cool' || section.joints)) finish()
      kind = day.key
      kindLevel = level
      inOneLine = /\d/.test(day.rest ?? '')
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
      if (day.rest && !content(day.rest, place(), { alone: true })) {
        const names = /\d/.test(day.rest) ? [] : day.rest.split(/\s*[,;]\s*/).filter(Boolean)
        if (names.length > 1) lists.push({ at: place(), names: names.map(tidy), text: tidy(day.rest) })
        else keep(day.rest)
      }
      continue
    }
    if (
      /^(?:кенес|совет|important|важно|tips?|notes?|примечани|ескерту)\p{L}*\s*:?$/u.test(folded) &&
      heading
    ) {
      advising = level
      continue
    }
    // "## Советы" and the points below it: "Спи 7–8 часов" is no part of the last training.
    if (advising !== null && level > advising) {
      advice.push(...adviceOf(text))
      continue
    }
    advising = null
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
    // "День 3: присед 4×8" and below it "Дорожка: 20 минут": the treadmill was for every day before.
    const forAll = (f) => f.kind == null && !(f.weeks?.[1] >= weeks[0]) && f.lift?.part === 'cardio'
    if (weeks && kind && inOneLine && isWay(text))
      if (facts.some(forAll) || always.some((lift) => lift.part === 'cardio')) kind = null
    const stage = !quote && stageIn(text)
    if (
      stage?.sec &&
      stagesIn(text)?.length === 1 &&
      !((kind || weeks) && apart(text)) &&
      !kindOf(text.replace(/^[\d\s–—-]*\p{L}*[\s:.–—-]*/u, ''))
    ) {
      const part = partHere()
      if (!BEHIND.test(folded) || !general(text)) {
        if (!run || !follows(run.stages, stage)) {
          close()
          const about = `${section?.text ?? ''} ${text}`
          run = { stages: [], at: place(), part, text: about, minutes: undefined, said: [] }
        }
        run.stages.push(stage)
        run.said.push(leftOf(text))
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
    if ((BEFORE.test(folded) || BEHIND.test(folded)) && timesOf(text).length) {
      // "Те же упражнения, 4 подхода. Дорожка в конце: 25 минут": only the second half is for the end.
      const pieces = (weeks && apart(text)) || [text]
      const ours = pieces.filter((piece) => !BEFORE.test(low(piece)) && !BEHIND.test(low(piece)))
      const others = pieces.filter((piece) => !ours.includes(piece))
      if (others.length && others.every((piece) => general(piece))) {
        for (const piece of ours) if (!content(piece, place(), { alone: true })) missed(piece)
        continue
      }
    }
    const lift = readLift(counts(text))
    const said = about(text)
    const item = !lift && text.length <= 100 && findExercise(text)
    if (item && !item.cardio && !weeks && lines.slice(i + 1).some((l) => weekLabel(l.text))) {
      if (subject && !subjectRead) skipped.push(subject)
      subject = text.length <= 40 && !said ? tidy(text) : item.name
      subjectRead = false
      continue
    }
    if (said) continue
    const stretches = !section && stretchesIn(text)
    if (stretches) {
      emit(stretches, BEHIND.test(folded) || BEFORE.test(folded) ? { weeks: null, kind: null } : place())
      continue
    }
    if (kind || weeks) {
      // A sentence below an empty line is advice, unless it is the first thing below its week.
      const above = lines.slice(0, i).findLast((l) => l.text)?.text ?? ''
      const sentence =
        !line.mark &&
        !lines[i - 1]?.text &&
        /[.!]$/.test(text) &&
        !lift &&
        !(weekLabel(above) && says(text))
      if (sentence) tell(text)
      else if (!content(text, place(), { alone: true })) keep(raw)
      continue
    }
    // "Тяга блока 3х12" between two exercises is one as well.
    const beside = [lines[i - 1], lines[i + 1]].some((l) => {
      const own = l?.text && SETS.test(low(l.text)) && readLift(counts(l.text))
      return own && findExercise(own.name)
    })
    const exact = lift && (findExercise(lift.name) || (beside && SETS.test(folded)))
    if (exact && lift.name.split(' ').length < 7 && !BEFORE.test(folded)) {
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
  if (subject && !subjectRead) skipped.push(subject)

  // Beside a list of exercises the short one of the next day is no title.
  for (const own of lists.length ? kinds.values() : []) {
    if (!own.title?.includes(',') || facts.some((f) => f.kind === own.key && f.lift)) continue
    if (lists.some(({ at }) => at.kind === own.key) || buffers.some(({ at }) => at.kind === own.key))
      continue
    lists.push({
      at: { weeks: null, kind: own.key },
      names: own.title.split(/\s*,\s*/),
      text: own.title,
    })
    delete own.title
  }
  // "А күні: отырып-тұру, аяқпен басу" and a table that has "3×10" for every week.
  const sums = facts.filter((f) => f.every?.sets && f.every.reps && f.kind == null)
  const full = labels.every(({ from }) => sums.some((f) => f.weeks[0] <= from && f.weeks[1] >= from))
  for (const { at, names, text } of lists) {
    if (!sums.length || !full) skipped.push(text)
    else
      for (const name of names)
        if (findExercise(name)?.timed) skipped.push(name)
        else keep(`${name} ${sums[0].every.sets}×${sums[0].every.reps}`, at)
  }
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
        // "| Дорожка | 20 минут, 5,5 км/ч, наклон 4% |" among the exercises of a table.
        const pace = paceOf(lift.part && !lift.stages ? (lift.note ?? '') : '')
        const walk = pace.kmh && lift.part === 'cardio' && lift.minutes
        const stages = walk && [{ sec: lift.minutes * 60, ...pace }]
        const way =
          stages &&
          staged('cardio', stages, { name: cardioName(lift.name, stages), note: leftOf(lift.note) })
        facts.push({ weeks: at.weeks, kind: key, lift: way || rest })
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
  // "Пн, Ср, Пт" alone above the weeks.
  const named = [...kinds.values()].filter((k) => k.days.length)
  const everyDay = whole?.days.length || used.length || named.length > 1 ? whole?.days : named[0]?.days
  const list = used.length
    ? used
    : facts.some((f) => f.lift)
      ? [{ key: null, name: '', days: everyDay ?? [] }]
      : []
  // "Тренировки: Пн, Ср, Пт" above the kinds А, Б and В names their days in turn.
  if (used.length > 1 && whole?.days.length >= used.length && used.every((k) => !k.days.length))
    whole.days.forEach((day, i) => used[i % used.length].days.push(day))
  const ORDER = { warm: 0, cardio: 2, cool: 3 }
  const own = intoTheirDays(
    facts,
    used.map((k) => k.key),
  )
  const how = { span, starts, weeks: total, lose: (text) => skipped.push(text) }
  const rows = list.map(({ key, name, title, days, home }) => {
    const lines = linesOf(own, key, how)
    const names = [...new Set(lines.map((l) => exercise(l.lift.name)))]
    const rank = ({ lift, from }) =>
      (ORDER[lift.part] ?? 1) * 1e6 + names.indexOf(exercise(lift.name)) * 1e3 + from
    lines.sort((a, b) => rank(a) - rank(b))
    return { name, ...(title && { title }), ...(home && { home }), days: [...days], lines }
  })
  // The squats at home are another exercise than those with the barbell, as in a plan of one week.
  const places = homeApart(rows.map(({ home, lines }) => ({ home, lifts: lines.map((l) => l.lift) })))
  rows.forEach((row, i) => {
    if (!row.home) return
    delete row.home
    row.name = (row.name ? 'Дома: ' + row.name : 'Дома').slice(0, 40)
    row.lines = row.lines.map((line, n) => ({ ...line, lift: places[i].lifts[n] }))
  })
  // The note has room for 500 signs. What does not fit is shown with the other words of the text.
  const { note, left } = joinedNote(advice)
  unread.push(...left)
  const phased = inOneRow(rows)
  phased.sort((a, b) => (a.days[0] ?? -1) - (b.days[0] ?? -1))
  const all = phased.flatMap((r) => r.lines.map((l) => l.lift))
  skipped.push(
    ...unsaid(
      lines,
      all,
      [note, ...skipped, ...unread, ...phased.flatMap((r) => [r.name, r.title])],
      phased.flatMap((r) => r.days),
    ),
  )
  return {
    weeks: total,
    ...(guess && { guess }),
    perWeek,
    until,
    kinds: phased,
    steps: steps.map(({ from, to, count }) => ({ from, to: span([from, to])[1], count })),
    note,
    strength: strength && !rows.some((r) => exercises(r.lines.map((l) => l.lift)).length),
    skipped: [...new Set(skipped)],
    unread: [...new Set(unread)],
  }
}
const joinedNote = (list) => {
  let note = ''
  const left = []
  for (const piece of new Set(list)) {
    const next = [note, piece.replace(/[\s.;,]+$/, '')].filter(Boolean).join('. ')
    if (next.length > 500) left.push(piece)
    else note = next
  }
  return { note, left }
}
