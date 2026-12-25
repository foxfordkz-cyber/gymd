// Reads a weekly plan written by a person or by any AI, and writes the request for such a plan.
import { catalog, findExercise, isMachine } from './catalog.js'
import { LONGEST, fmt, lasting, shift } from './day.js'
import { groupNames, plural } from './gym.js'
import { counts, letters } from './kazakh.js'
import { exercise, strengthNames, strengthProgress } from './lifting.js'
import {
  MAX_PARTS,
  addPart,
  append,
  exercises,
  follow,
  isGeneral,
  kindOf,
  moveParts,
  partRow,
  partText,
  partsIn,
  readPart,
} from './parts.js'
import {
  MAX_LIFTS,
  amount,
  dayList,
  dayNames,
  farFrom,
  plannedDays,
  shortDays,
  weekPatch,
} from './schedule.js'
import { WARM_SETS } from './planWords.js'
import { tidyPairs } from './pairs.js'
import { evenTimes } from './times.js'

// The field for a pasted plan holds as much. No plan for a week is longer, and no line of one is.
export const MAX_TEXT = 20000
const MAX_LINE = 1000
const MAX_LINES = 1000
// A number of a plan has six digits at the most. Patterns that count \d{1,6} stay quick on a line of
// twenty thousand digits, with \d+ each of them walked through it again from every digit.
const NOT_A_NUMBER = /\d{7}/

// Russian, English and Kazakh, which many type without its own letters: "дуйсенби", "жума".
const DAY_NAMES = [
  'понедельник|пон|пн|monday|mon|д[үуұ]йсенб[іи]|дс',
  'вторник|вт|tuesday|tues|tue|сейсенб[іи]|сс',
  'среда|ср|wednesday|wed|с[әаэ]рсенб[іи]',
  'четверг|чт|thursday|thurs|thu|бейсенб[іи]|бс',
  'пятница|пт|friday|fri|ж[ұуү]ма|жм(?=\\s*(?:[:.,;–—-]|$))',
  'суббота|сб|saturday|sat|сенб[іи]|сн',
  'воскресенье|вс|sunday|sun|жексенб[іи]|жс',
]
const WEEKDAYS = DAY_NAMES.map(
  (names) =>
    new RegExp(
      `^(?:${names})(?:де|да)?(?!\\p{L})\\.?(?:\\s+(?:к[үуұ]н(?:[іи]|дер[іи])|сайын)(?!\\p{L}))?`,
      'iu',
    ),
)
// "Тренировка на всё тело, Пн/Ср/Пт", "Do this Monday, Wednesday and Friday": what stands before the days
// and the days. One weekday at the end of a line may be a part of a sentence, two are a timetable.
const ANY_DAY = `(?:${DAY_NAMES.join('|')})(?:де|да)?(?!\\p{L})`
const DAYS_LAST = new RegExp(
  `^(.{0,80}?)(?:^|[\\s(,:–—-])(${ANY_DAY}(?:(?:[\\s,/+&.–—-]|и\\s|and\\s|ж[әа]не\\s){1,5}${ANY_DAY}){1,6})[\\s).:!]{0,5}$`,
  'iu',
)
const BEHIND = new RegExp(`\\((${ANY_DAY}(?:[\\s,/+&]{1,5}${ANY_DAY}){0,6})\\)[\\s.:]{0,5}$`, 'iu')
// "Каждый день: Кор", "По будням". They take the days that no other training asks for.
const MANY = [
  [
    /^(?:каждый день|ежедневно|every ?day|daily|к[үуұ]н сайын|к[үуұ]нде|[әа]р к[үуұ]н[іи]?)(?=\s*(?:[:–—-]|$))/iu,
    [0, 1, 2, 3, 4, 5, 6],
  ],
  [
    /^(?:(?:по\s+)?будн(?:и|ям|ие дни)|weekdays?|ж[ұуү]мыс к[үуұ]ндер[іи])(?=\s*(?:[:–—-]|$))/iu,
    [0, 1, 2, 3, 4],
  ],
  [/^(?:(?:по\s+)?выходны[ем]|weekends?|демалыс к[үуұ]ндер[іи])(?=\s*(?:[:–—-]|$))/iu, [5, 6]],
]
const NUMBERED =
  /^(?:(?:день|тренировка|day|workout|training|к[үу]н|жатты[ғг]у)\s*(?:№\s*)?(?:\d{1,6}|[a-zа-я])|(?:\d{1,6}(?:\s*-?\s*ш[іиы])?|б[іи]р[іи]нш[іи]|ек[іи]нш[іи]|[үу]ш[іи]нш[іи]|т[өо]рт[іи]нш[іи]|бес[іи]нш[іи]|алтыншы)\s*-?\s*(?:к[үу]н|жатты[ғг]у))(?!\p{L})/iu
const REST =
  /^(?:полный |активный |толы[қк] |белсенд[іи] )?(?:отдых|выходной|восстановление|демалыс|rest|off|recovery)/i
// "Полная тренировка (все 21 упражнение)" in a timetable owns the exercises listed below it.
const WHOLE =
  /полн|основн|вс[её] тело|силов|трениров|толы[қк]|нег[іи]зг[іи]|б[үу]к[іи]л|к[үу]ш|жатты[ғг]у|full|workout|training/i
const LIGHT =
  /^(?:лёгк|легк|разгруз|мобильн|растяж|разминк|зарядк|активн|прогулк|же[ңн][іи]л|созыл|[қк]ызды|бой жаз|серуен|белсенд|light|mobility|active)/i
const RUN = /(?:^|\s)(?:бег|пробежк\p{L}*|ж[үу]г[іи]р\p{L}*|run|running|jog|jogging)(?!\p{L})/iu
// An easy run is a training, an easy walk is a thing to do on a day of rest.
const isLight = (name) => LIGHT.test(name) && !RUN.test(name)
const PAUSE =
  /^(?:отдых|пауза|демалыс(?! к[үуұ]ндер)|[үу]з[іи]л[іи]с|rest)(?!\p{L}).*\d|^\D{0,40}\d{1,6}(?:\s*[-–—]\s*\d{1,6})?\s*(?:сек|мин)\p{L}*\s+(?:демалыс|[үу]з[іи]л[іи]с|тыны[ғг]у)\p{L}*[.!]?$/iu
// "Қалған күндері демалыс" says nothing new.
const OTHERS = /^(?:[қк]ал[ғг]ан|бас[қк]а) к[үу]ндер\p{L}*\s*[:–—-]?\s*демалыс/iu
// "Сосын 15 минут жүгіру жолында"
const THEN = /^([ \t*•–—-]*)(?:сосын|[со]дан кей[іи]н)\s+/gimu
// A training that is named without a weekday or a number.
const TITLE =
  /^(?:тренировка|план тренировки|жатты[ғг]у(?: жоспары)?|workout|training)\s*[:–—-]\s*(?=\p{L})/iu
const TIMES = '\\s*[xх×*]\\s*'
const RANGE = '(\\d{1,6})(?:\\s*[-–—]\\s*\\d{1,6})?'
const TILL_FAILURE =
  '(?:un)?til(?:l)? failure|to failure|до упора|шег[іи]не дей[іи]н|шарша[ғг]анша|болдыр[ғг]анша|барынша|[қк]анша (?:шы[қк]са|келсе)|шама\\S* (?:кел|жет)генше'
const LOADED = new RegExp(
  `(\\d{1,6}(?:[.,]\\d{1,6})?)\\s*(?:кг|kg)?${TIMES}(\\d{1,6})${TIMES}(\\d{1,6})`,
  'i',
)
const SETS = new RegExp(
  `(\\d{1,6})(?:\\s*[-–—]\\s*\\d{1,6})?${TIMES}(?:по\\s*)?(?:${RANGE}|(макс|max|до отказа|${TILL_FAILURE}|amrap))`,
  'i',
)
const WORDS = new RegExp(
  `(\\d{1,6})(?:\\s*[-–—]\\s*\\d{1,6})?\\s*(?:подход[а-я]*|сет[а-я]*|sets?)[\\s,.:;–—-]*(?:(?:по|of|на|x|х|×)\\s*)?(?:${RANGE}|(макс|max|до отказа|${TILL_FAILURE}|amrap))`,
  'i',
)
// "Присед 4 по 12", but "гантели 2 по 12 кг" are two dumbbells.
const BY = new RegExp(`(\\d{1,6})\\s*по\\s*${RANGE}(?!\\d|[.,]\\d|\\s*[-–—]\\s*\\d|\\s*(?:кг|kg))`, 'i')
// "12-10-8-6" and "5/5/5" name every set.
const LADDER = /(?:^|\s)(\d{1,2})(?:(?:\s*[-–—/]\s*|,)\d{1,2}){2,7}(?!\d|\s*[-–—/]|[.,]\d)/
const ONLY_SETS = /(\d{1,6})\s*(?:подход\p{L}*|сет\p{L}*|sets?|жиын\p{L}*|т[әа]с[іи]л\p{L}*)(?!\p{L})/iu
// What a number counts, by the words right after it. "40 с" is a time, "10 с гантелями" is not.
const TIME = "(?:сек|sec|мин|min)[а-яa-z]*\\.?|[сs](?![а-яёa-z]|\\s+[а-яёa-z])|''|[′″'\"]"
const COUNTED = {
  time: new RegExp(`^(?:s(?![a-z])|\\s*(?:${TIME}))`, 'i'),
  way: /^\s*(?:км|km|м(?:етр[а-я]*)?|m(?:et(?:er|re)s?)?)(?![а-яёa-z])/i,
  reps: /^\s*(?:повт|раз(?![а-яё])|рет(?![а-яё])|[қк]айталау|касан|прыж|шаг|reps?(?![a-z])|times|jumps?|steps?|на (?:кажд[а-я]* )?ног|per leg|each leg)/i,
}
const LASTS = new RegExp(`${RANGE}\\s*(${TIME})`, 'i')
// "40 сек x 3", "1 мин, 3 подхода": the time comes before the sets.
const TIME_FIRST = new RegExp(
  `${RANGE}\\s*(${TIME})\\s*(?:[xх×*]\\s*(\\d{1,6})|[,–—-]?\\s*(\\d{1,6})\\s*(?:подход|сет|sets?|раз))`,
  'i',
)
// "Выпады на каждую ногу 3x10", "3 x әр аяққа 10 рет": the side goes behind the number.
const SIDE_FIRST = new RegExp(
  '^(\\D{1,80}?[\\s:,(–—-]|.{0,80}?[xх×*]\\s*)' +
    '((?:на |для |по )?кажд\\p{L}*\\s(?:ног|рук|сторон|бок)\\p{L}*|(?:per|each)\\s(?:leg|arm|side)' +
    '|[әа]р\\s(?:б[іи]р\\s)?(?:ая|[қк]ол|жа[қк]|тарап|б[үу]й)\\p{L}*)[\\s:–—-]*' +
    '(\\d{1,3}(?:\\s*[xх×*]\\s*\\d{1,3})?(?:\\s*[-–—]\\s*\\d{1,3})?(?:\\s*(?:раз|повтор|рет|сек|reps?)\\p{L}*)?)(?!\\d)',
  'iu',
)
// "Суперсет 1: A 3x12 + B 3x12" and "Суперсет (3 подхода):" above its exercises.
const SUPERSET =
  /^(?:(?:супер|три|би)[\s-]?сет\p{L}*|(?:super|tri|giant)[\s-]?sets?)(?!\p{L})\s*(?:№\s*)?(?:(?:\d{1,2}|[a-zа-я])(?=\s*[:.(–—-]))?\s*(?=[:.(–—-])/iu
const SHARED =
  /^[\s:.(–—-]*(\d{1,2})\s*(?:подход|сет|sets?|круг|раунд|rounds?|жиын|айналым)\p{L}*[\s:.)]*$/iu
const BREAK = /отдых|пауз|перерыв|демалыс|[үу]з[іи]л[іи]с|тыны[ғг]|rest|break/i
// Words that sets and repetitions alone would lose: "8–12 на ногу", "до отказа", "60 кг", "12, 10, 8".
const SPECIAL =
  /\d\s*[-–—/]\s*\d|\d{1,6},\d{1,6},\d{1,6}|\d\s*[мm](?![а-яёa-z])|сторон|ног[уи]|рук[уи]|кажд|отказ|макс|кг|[әа]р ?(?:б[іи]р ?)?(?:ая|[қк]ол|жа[қк]|тарап|б[үу]й)|ек[іи] (?:ая|[қк]ол|жа[қк])|шег[іи]не|шарша|болдыр|барынша|[қк]анша|шама\S* (?:кел|жет)|each|side|leg|arm|max|amrap|failure|упора|kg/i
// "Кеңес: 7-8 сағат ұйықта" is no thing to tick off.
const ADVICE = /^(?:ке[ңн]ес|ескерту|ма[ңн]ызды)(?!\p{L})|(?:^|\s)[ұу]й[ықк]/iu
const LENGTH =
  /\d{1,6}\s*(?:[-–—]\s*\d{1,6}\s*)?(?:мин|min|са[ғг]ат|км|km|шаг|[қк]адам|step)|жарты са[ғг]ат/i
// "Отжимания 15 раз" is one round of a circuit, "3 круга" stands above or below the exercises.
const ONCE = new RegExp(
  `${RANGE}\\s*(?:раза?|повтор[а-я]*|рет(?:тен)?|[қк]айталау[а-я]*|reps?|(сек[а-я]*|sec[a-z]*)|(мин[а-я]*|min[a-z]*))(?![а-яёa-z]|\\s+(?:в|per|a)\\s)`,
  'i',
)
const ROUNDS =
  /^(\D{0,40}?)(\d{1,6})(?:\s*[-–—]\s*\d{1,6})?\s*(?:круг(?:а|ов)?|раунд(?:а|ов)?|айналым[а-я]*|ше[ңн]бер[а-я]*|rounds?|circuits?)(?![а-яёa-z])|^(повтор[а-я]*\s+\D{0,20}?)(\d{1,6})\s*раза?(?![а-яёa-z])/i
const MARKER = /^[\s#>*_]*([-–—•·▪◦+*](?=\s)|\d{1,6}[.)])/
// "Рабочие подходы 4x8" below "1. Жим лёжа" is no exercise of its own.
const NO_NAME = /^(?:рабоч|подход|сет|повтор|темп|отдых|пауз|об[ъь][её]м|work|sets?|reps?|tempo|rest)/i
const within = (n, max) => Math.min(max, Math.max(1, Number(n)))

const plain = (line) =>
  line
    .replace(/<br\s*\/?>/gi, '; ')
    .replace(/<[^<>]*>/g, ' ')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/^[#>\s]+/, '')
    .replace(/[*_`~]+/g, (mark, at, all) =>
      // "3*8" is a multiplication, "**bold**" is not.
      mark === '*' && /\d/.test(all[at - 1] ?? '') && /[\p{L}\d]/u.test(all[at + 1] ?? '') ? '×' : '',
    )
    .replace(/^\s*(?:[-–—•·▪◦+]|\d{1,6}[.)](?!\d)|[a-zа-я]\d[.):])\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
const trimmed = (s) => neat(s.replace(/\d{1,6}(?:[.,]\d{1,6})?\s*(?:кг|kg)(?![а-яa-z])/gi, ''))
// The same for a line whose weights are still to be read.
const neat = (s) =>
  s
    .replace(/^\s*\(([^()]*)\)\s*$/, '$1')
    .replace(/^[\s,]*(?:в\s+)?\d{1,2}[:.]\d{2}(?!\d)/i, '')
    .replace(/\(\s*\)/g, '')
    .replace(/^[\s\-–—:;,.|/)]+|[\s\-–—:;,.|/(@]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()

// English names become the Russian ones of the catalogue, so that the diary keeps one history.
function titled(name) {
  const item = findExercise(name)
  if (item && (!/[а-яё]/i.test(name) || exercise(item.name) === exercise(name))) return item.name
  return name[0].toUpperCase() + name.slice(1)
}

const cut = (s, max) => (s.length > max ? s.slice(0, max).replace(/[\s,.;]+\S*$/, '') + '…' : s)
export const joined = (...parts) =>
  cut(
    parts
      .filter(Boolean)
      .map((p) => p.replace(/[\s.;,|]+$/, ''))
      .join('. '),
    240,
  )
const inOrder = (s) =>
  s
    .replace(
      /\s*(?:повт[а-я]*|раза?|рет(?:тен)?|[қк]айталау[а-я]*|reps?)(?![а-яa-z])(?:\.(?!\s+(?:отдых|пауза|демалыс|rest)))?/gi,
      '',
    )
    .replace(/(\d)\s*[-–—]\s*(?=\d)/g, '$1–')
    .replace(/(\d|кг|kg)\s*[xх×*]\s*(?=[\dмmпaшбқк])/gi, '$1 × ')
    .trim()

const toSeconds = (n, unit) => (/^(?:мин|min|[′'](?!'))/i.test(unit) ? n * 60 : Number(n))
// A number and the words after it: { n: 40, unit: 'time' }. A pause after the sets is not a time to hold.
function measure(n, after) {
  if (n === undefined) return {}
  const unit = Object.keys(COUNTED).find((key) => COUNTED[key].test(after))
  if (unit !== 'time') return { n: Number(n), unit }
  const [word] = COUNTED.time.exec(after)
  // "60 сек. отдых" is a pause, "60 секунд. Отдых: 45 секунд" begins a new sentence.
  const next = after.slice(word.length).trim().split(' ')[0]
  if (BREAK.test(next) && !(word.endsWith('.') && /^\p{Lu}/u.test(next))) return {}
  return { n: toSeconds(n, word.trim()), unit }
}

// A plan may count any exercise in seconds, and `sec` says so. An exercise that is always done for a
// time gets its usual seconds when the plan counts it otherwise, and `said` keeps what the plan asked for.
function counted(name, sets, { n, unit }) {
  const item = findExercise(name)
  const lift = { name: titled(name.slice(0, 120)), sets: within(sets, 20) }
  if (unit !== 'time' && !item?.timed) return { ...lift, reps: within(n ?? 10, 1000) }
  if (n !== undefined && (unit === 'time' || !unit))
    return { ...lift, reps: within(n, LONGEST), sec: true }
  const usual = { ...lift, reps: item.aim[1], sec: true }
  if (n === undefined) return usual
  // Five hundred metres on a machine cannot become a time. The line stays a thing to do.
  if (unit === 'way' && item.cardio) return null
  const said = unit === 'way' ? n + ' м' : n + ' ' + plural(n, 'повтор', 'повтора', 'повторов')
  return { ...usual, said }
}

// The name stands before the numbers or after them.
function naming(before, after) {
  // "Поза ворона (Crow Pose)" is one exercise with one name.
  const head = /[а-яё]/i.test(before)
    ? trimmed(before.replace(/\([^()а-яё]*[a-z][^()а-яё]*\)/gi, ''))
    : before
  const leads = head.length > 2
  // "3x40 сек планка": the unit is not a part of the name.
  const name = leads ? head : trimmed(after.replace(COUNTED.time, '').split(/[,;(]/)[0])
  return name.length < 3 || !/\p{L}{3}/u.test(name) ? null : { name, leads }
}

// "3 × 10–15 повт. Плавное движение": the point also ends the sentence.
const ENDS = /^(\s*(?:повт[а-я]*|раза?|рет(?:тен)?|[қк]айталау[а-я]*|reps?))\.?\s+(?=(\S))/i
const parted = (after) => after.replace(ENDS, (all, word, next) => (/\p{Lu}/u.test(next) ? '. ' : all))

// "RPE 8" and "RIR 1-2" right behind the numbers say how hard, not how much.
const HOW_HARD = /[\s,(@]*((?:RPE|RIR)\s*[:=]?\s*\d{1,2}(?:[.,]5)?(?:\s*[-–—]\s*\d{1,2}(?:[.,]5)?)?)\)?/i
// `volume` keeps the words of the plan where a pair of numbers is not enough, `note` what else the line
// says: "2–3 × 10–20 на руку", "отдых 2 мин".
function wording(line, numbers, after, loaded) {
  const hard = HOW_HARD.exec(after)
  const text = inOrder(parted(hard ? after.replace(hard[0], ' ') : after))
  // The amount ends at the first sign, and the rest keeps its own commas.
  const [first, sign = '', ...more] = text.split(/(\s*[;|]\s*|,(?!\d)\s*|\.\s+|\s*\()/)
  const words = inOrder(numbers + (/^\s/.test(after) ? ' ' : '') + first)
  const kg = /\d{1,6}(?:[.,]\d{1,6})?\s*(?:кг|kg)(?![а-яa-z])/i.exec(line)?.[0]
  const volume = cut(!kg || words.includes(kg) ? words : `${words}, ${kg}`, 60)
  const rest = more.join('').replace(/\s*\|\s*/g, '. ')
  const pieces = (sign.includes('(') ? rest.replace(')', '') : rest).match(/.*?[;,.]\s|.+$/g) ?? []
  const note = joined(hard?.[1], pieces.filter((m) => trimmed(m) || !kg).join(''))
  return { ...((loaded || SPECIAL.test(volume)) && { volume }), ...(note && { note }) }
}

// "12-10-8-6": as many sets as numbers.
function readLadder(line) {
  const found = LADDER.exec(line)
  // "Темп 3-1-2-0" is about the speed.
  if (!found || /(?:темп|tempo)\D*$/i.test(line.slice(0, found.index))) return null
  const counts = found[0].match(/\d{1,6}/g)
  return Object.assign([found[0], counts.length, counts[0]], { index: found.index })
}

// "Присед 4 12" and "присед 4/12" after the name of an exercise.
function readPair(line) {
  const found = /\s([2-8])[\s/](\d{1,2})$/.exec(line)
  if (!(found?.[2] >= 3) || !findExercise(line.slice(0, found.index))) return null
  found[0] = ` ${found[1]}×${found[2]}`
  return found
}

// "Жим лёжа 4x8, последние 2 подхода до отказа": the amount that stands first is the one of the exercise.
const firstOf = (a, b) => (a && b && b.index < a.index ? b : (a ?? b))

// "Приседания 3x8-10", "4 подхода по 8 жим лёжа", "Bench press 60x8x4", "40 сек x 3 планка".
function readLift(source) {
  const line = evenTimes(source).replace(SIDE_FIRST, '$1$3 $2')
  const loaded = LOADED.exec(line)
  const first = loaded ? null : TIME_FIRST.exec(line)
  const found =
    loaded ??
    first ??
    firstOf(WORDS.exec(line), SETS.exec(line)) ??
    BY.exec(line) ??
    readLadder(line) ??
    readPair(line)
  if (!found) return readSets(line)
  const after = line.slice(found.index + found[0].length)
  const named = naming(trimmed(line.slice(0, found.index)).replace(/\s+[xх×]$/i, ''), after)
  if (!named) return null
  const lift = (sets, amount) => {
    const read = counted(named.name, sets, amount)
    return read && { ...read, ...wording(line, found[0], named.leads ? after : '', loaded) }
  }
  if (first) return lift(first[3] ?? first[4], { n: toSeconds(first[1], first[2]), unit: 'time' })
  const amount = measure(loaded ? found[3] : found[2], after)
  // "24 кг x 3 x 40 сек" ends with the time.
  if (loaded && amount.unit === 'time') return lift(found[2], amount)
  // "60x8x4" begins with the weight, "5x5x80" ends with it.
  if (loaded) return lift(Number(found[3]) > 12 ? found[1] : found[3], { n: Number(found[2]) })
  // "12x3" means three sets of twelve.
  if (Number(found[1]) > 8 && amount.n < 7 && amount.unit !== 'time')
    return lift(amount.n, { ...amount, n: Number(found[1]) })
  return lift(found[1], amount)
}

// "Выпады 3 подхода", "3 подхода планка 40 сек", "Приседания 4 подхода, отдых 2 мин".
function readSets(line) {
  const found = ONLY_SETS.exec(line)
  if (!found) return null
  const after = line.slice(found.index + found[0].length)
  const time = LASTS.exec(after)
  const between = time ? after.slice(0, time.index) : after
  const named = naming(trimmed(line.slice(0, found.index)), between)
  if (!named) return null
  const lasts = time && findExercise(named.name)?.timed && !BREAK.test(between)
  const amount = lasts ? { n: toSeconds(time[1], time[2]), unit: 'time' } : {}
  return {
    ...counted(named.name, found[1], amount),
    ...wording(line, found[0], named.leads ? after : '', false),
  }
}

// One set: "Отжимания 15 раз", "Планка 40 секунд", in a circuit also "Бёрпи 10" and "Бег на месте 1 минута".
function readOnce(source, rounds = 0) {
  // "Планка 1:30" cannot be an hour of the day.
  const clock = /^(\D*\p{L})[\s:–—-]+\d{1,2}:[0-5]\d$/u.exec(source)
  const line = evenTimes(clock && findExercise(clock[1])?.timed ? source + ' мин' : source)
  const found = ONCE.exec(line) ?? (rounds ? new RegExp(RANGE + '$').exec(line) : null)
  if (!found) return null
  const name = trimmed(line.slice(0, found.index)) || trimmed(line.slice(found.index + found[0].length))
  if (name.length < 3 || !/\p{L}{3}/u.test(name) || name.split(' ').length > 6) return null
  const item = findExercise(name)
  if (!rounds && !item) return null
  // A plank may take minutes. "Бёрпи 5 минут" is a thing to do.
  if (found[3] && !rounds && !(item.timed && !item.cardio)) return null
  const unit = found[2] || found[3] ? 'time' : found[0] === found[1] ? undefined : 'reps'
  const words = inOrder(line.slice(found.index))
  const volume = cut(rounds ? `${rounds} × ${words}` : words, 60)
  return {
    ...counted(name, rounds || 1, { n: found[1] * (found[3] ? 60 : 1), unit }),
    ...(SPECIAL.test(words) && { volume }),
  }
}

// A row of a table: "Жим лёжа | 4 | 8-10" or "Жим лёжа | 4x8".
function readRow(cells) {
  if (cells.some((c) => c.split(/[;,](?!\d)/).filter(readLift).length > 1)) return null
  const at = cells.findIndex((c) => /\p{L}{3}/u.test(c))
  if (at < 0) return null
  const counts = cells.slice(at + 1).filter((c) => /^\d{1,6}/.test(c) && !/кг|kg/i.test(c))
  if (counts.length > 1 && counts.every((c) => !SETS.test(c))) {
    const [whole, n] = new RegExp('^' + RANGE).exec(evenTimes(counts[1]))
    const lift = counted(
      cells[at],
      parseInt(counts[0]),
      measure(n, evenTimes(counts[1]).slice(whole.length)),
    )
    const volume = cut(inOrder(`${counts[0]}×${counts[1]}`), 60)
    return lift && { ...lift, ...(SPECIAL.test(volume) && { volume }) }
  }
  const whole = readLift(cells.slice(at).join(' | '))
  return whole && !whole.name.includes('|') ? whole : null
}

// "Четверг (дома): Всё тело", "Дүйсенбі (зал): Аяқ". The place is not a part of the name.
const PLACED =
  /^[\s:–—-]*\(\s*(?:(дома|[үу]й(?:де)?|(?:at\s+)?home)|(?:в\s+)?зал[еа]?|залда|(?:в\s+)?тренаж[её]рн\p{L}+ зал\p{L}?|(?:at the\s+)?gym)\s*\)/iu

// "Вторник и четверг: Верх", "День 1 (вт) — Ноги", "Day 2: Push". Returns the days and the rest.
function readHeading(line) {
  let rest = line
    .replace(
      /^(?:график|расписание|дни(?: тренировок)?|тренировки|кесте|жатты[ғг]у(?:лар| к[үу]ндер[іи])|schedule|training days)\s*[:–—-]\s*/i,
      '',
    )
    .replace(/^(?:в|во|on)\s+/i, '')
  const numbered = NUMBERED.exec(rest)
  if (numbered) rest = rest.slice(numbered[0].length)
  const many = numbered ? null : MANY.find(([words]) => words.test(rest))
  if (many) {
    rest = rest.replace(many[0], '')
    // "Каждый день: 8000 шагов" or "прогулка 30 минут" is advice.
    if (
      /ккал|kcal/i.test(rest) ||
      (!readLift(rest) && !readOnce(trimmed(rest)) && /\d/.test(rest)) ||
      REST.test(trimmed(rest))
    )
      return null
    return { list: many[1], many: true, rest: trimmed(rest), full: trimmed(rest) }
  }
  const list = []
  let dashes = 0
  for (;;) {
    const next = rest.replace(/^(?:[\s,/+&(\-–—:.]|и\s|and\s|ж[әа]не\s|[мпб]ен\s)+/i, '')
    const day = WEEKDAYS.findIndex((names) => names.test(next))
    if (day < 0) break
    if (list.length && /^\s*[-–—]\s*$/.test(rest.slice(0, rest.length - next.length))) dashes++
    if (!list.includes(day)) list.push(day)
    rest = next.replace(WEEKDAYS[day], '')
  }
  // "День 1: Верх тела (Понедельник)"
  const behind = numbered && !list.length && BEHIND.exec(rest)
  if (behind) {
    list.push(...readHeading(behind[1]).list)
    rest = rest.slice(0, behind.index)
  }
  const place = PLACED.exec(rest)
  if (place) rest = rest.slice(place[0].length)
  // "Пн-Пт" is five days. "Пн-Чт: Верх" next to "Вт-Пт: Низ" are two days each.
  const [from, to] = list
  const range = dashes === 1 && list.length === 2 && to - from >= 4
  if (range) list.splice(0, 2, ...Array.from({ length: to - from + 1 }, (_, i) => from + i))
  if (!numbered && !list.length) return null
  // A sentence that merely begins with a weekday is not a heading.
  if (list.length && /^\s+\p{L}/u.test(rest) && rest.length > 40 && !SETS.test(rest)) return null
  return {
    list,
    range,
    label: numbered?.[0],
    ...(place?.[1] && { home: true }),
    rest: neat(rest.replace(/\([^()]*(?:мин|min|час|са[ғг]ат|hour)[^()]*\)/gi, '')),
    full: neat(rest),
  }
}

// What the columns of a table hold, by the words above them.
const COLUMNS = [
  ['sets', /подход|сет|sets?(?!\p{L})|жиын|т[әа]с[іи]л/iu],
  ['reps', /повтор|раз(?!\p{L})|reps?(?!\p{L})|repetitions|[қк]айталау|рет(?!\p{L})/iu],
  ['rest', BREAK],
  ['weight', /^(?:рабочий )?вес|weight|load|салма[қк]/iu],
  ['day', /^(?:день|дни|day|к[үу]н)/iu],
  ['name', /упражнени|exercise|movement|жатты[ғг]у/iu],
  ['time', /время|time|duration|уа[қк]ыт/iu],
]
const emptyCell = (c) => /^(?:[\s:–—-]*|нет|жо[қк]|no|none)$/i.test(c)
const cellsOf = (raw) =>
  raw
    .replace(/^\s*\|/, '')
    .replace(/\|\s*$/, '')
    .split(/[|\t]/)
    .map(plain)

// "| Упражнение | Подходы | Повторения | Отдых |": { heads, name: 0, sets: 1, reps: 2, rest: 3 } or null.
function readHead(raw) {
  const heads = cellsOf(raw)
  if (heads.length < 2 || /\d/.test(raw)) return null
  const at = { heads }
  heads.forEach((head, i) => {
    const kinds = COLUMNS.filter(([, words]) => words.test(head)).map(([kind]) => kind)
    // "Подходы × повторения" is one column with both, "Отдых между подходами" is only the rest.
    if (kinds.includes('rest')) at.rest ??= i
    else if (kinds.includes('sets') && kinds.includes('reps')) at.sets = at.reps = i
    else if (kinds.length) at[kinds[0]] ??= i
  })
  at.reps ??= at.time
  return at.name !== undefined && at.sets !== undefined ? at : null
}

// The cells that say what to do, in the order that readRow knows, and the words of all the others.
function underHead(head, raw) {
  const cells = cellsOf(raw)
  const cell = (kind) =>
    head[kind] === undefined || emptyCell(cells[head[kind]] ?? '') ? '' : cells[head[kind]]
  const name = cell('name')
  if (!/\p{L}{3}/u.test(name) || !/^\d/.test(cell('sets'))) return null
  const kg = /^\d{1,3}(?:[.,]\d{1,2})?(?:\s*[-–—]\s*\d{1,3})?\s*(?:кг|kg)/i.exec(cell('weight'))?.[0]
  const used = ['name', 'sets', 'reps', 'day', ...(kg ? ['weight'] : [])].map((kind) => head[kind])
  const more = cells.map((c, i) => {
    const said = emptyCell(c) || used.includes(i) || !/\p{L}/u.test(head.heads[i] ?? '')
    return said ? '' : `${head.heads[i]} ${c}`
  })
  const counts = head.sets === head.reps ? [cell('sets')] : [cell('sets'), cell('reps')]
  // "до отказа" is no number that a cell of its own could be read from.
  const amounts = counts[1] && !/^\d/.test(counts[1]) ? [counts.join('×')] : counts.filter(Boolean)
  return { day: cell('day'), row: [name, ...amounts], kg, more: joined(...more) }
}

// "Подходы: 4", "Повторения: 8-10", "Отдых: 90 сек" on lines of their own.
const FIELDS = [
  ['rest', /^(?:отдых|пауза|перерыв|rest|демалыс|[үу]з[іи]л[іи]с)[^:\d]{0,30}[:–—-]\s*(.+)$/iu],
  [
    'sets',
    /^(?:(?:количество|число|кол-во)\s)?(?:подход|сет|sets?|жиын|т[әа]с[іи]л)\p{L}*\s*[:–—-]\s*(\d.*)$/iu,
  ],
  [
    'reps',
    /^(?:(?:количество|число|кол-во)\s)?(?:повтор|reps?|repetition|[қк]айталау|рет|время|time|duration|hold|уа[қк]ыт)\p{L}*\s*[:–—-]\s*(.+)$/iu,
  ],
  ['kg', /^(?:(?:рабочий )?вес|weight|load|салма[қк])\p{L}*\s*[:–—-]\s*(.+)$/iu],
]
function readFields(line) {
  const found = {}
  for (const piece of plain(line).split(/\s*[;|•]\s*|,\s*(?=\p{L})/u)) {
    const kind = FIELDS.find(([, words]) => words.test(piece))
    if (!kind || found[kind[0]]) return null
    found[kind[0]] = kind[1].exec(piece)[1].trim()
    if (kind[0] === 'rest') found.rest = piece
  }
  return found
}
// An exercise and the fields below it become one line: "Жим лёжа 4×8-10, Отдых: 90 сек".
function foldFields(lines) {
  const out = []
  let open = null
  const write = ({ at, sets, reps, kg, rest }) => {
    const n = !reps || !/^\d{1,4}(?:\s*[-–—]\s*\d{1,4})?$/.test(reps) ? reps : reps + ' повторений'
    const amount = sets && reps ? `${sets}×${reps}` : sets ? `${sets} подхода` : n
    out[at] = [out[at].replace(/[\s:*_–—-]+$/, '') + ' ' + amount, kg, rest].filter(Boolean).join(', ')
  }
  const close = () => {
    if (open) write(open)
    open = null
  }
  for (const line of lines) {
    const fields = /^[\s*_•·▪◦+–—-]*\p{L}/u.test(line) ? readFields(line) : null
    if (fields && open && !Object.keys(fields).some((kind) => open[kind])) {
      Object.assign(open, fields)
      continue
    }
    if (fields?.sets || fields?.reps) {
      const at = out.findLastIndex((l) => l.trim())
      const name = plain(out[at] ?? '').replace(/:$/, '')
      const names = /\p{L}{3}/u.test(name) && name.length <= 80 && !/[|\t]/.test(out[at])
      if (names && !kindOf(name) && !readLift(name) && !readHeading(name) && !readFields(name)) {
        close()
        open = { at, ...fields }
        continue
      }
    }
    // Advice may stand between the fields, the next exercise ends them.
    if (open && line.trim() && (findExercise(plain(line)) || readLift(plain(line)))) close()
    out.push(line)
  }
  close()
  return out
}

// "жим лежа 4×10 и отжимания 3×15": every exercise with its numbers, or null when there is one.
function several(line) {
  const pieces = line.split(/(\s*[;+/]\s*|,(?!\d)\s*|\s(?:и|and|ж[әа]не|потом|затем|then)\s)/iu)
  const list = [pieces[0]]
  for (let i = 1; i < pieces.length; i += 2) {
    const [sign, piece] = [pieces[i], pieces[i + 1]]
    const lift = /\p{L}{3}/u.test(piece) && readLift(piece)
    // "последние 2 подхода до отказа" is no exercise.
    const own = lift && (/[;+/]/.test(sign) || findExercise(lift.name)) && readLift(list.at(-1))
    if (own) list.push(piece)
    else list.push(list.pop() + sign + piece)
  }
  return list.length > 1 ? list : null
}
// "Суперсет: сгибания на бицепс + разгибания на трицепс 3x12" has one amount for both.
function inSuperset(line) {
  const pieces = line.split(/\s*\+\s*/)
  const shared = pieces.length > 1 && !/\d/.test(pieces.slice(0, -1).join('')) && readLift(pieces.at(-1))
  if (!shared) return line
  const amount = pieces.at(-1).slice(pieces.at(-1).search(/\d/))
  return pieces.map((piece, i) => (i < pieces.length - 1 ? `${piece} ${amount}` : piece)).join(' + ')
}

// "Становая тяга 2 разминочных подхода, затем 4x6", "Жим лёжа: разминка 2x10, рабочие 4x8": the warm-up sets
// go into the note and the working ones stay the numbers of the exercise.
const WARM_PIECE =
  /[\s,;:(+]*((?:\d\s*(?:[-–—]\s*\d\s*)?)?(?:разминочн\p{L}*(?:\s+(?:подход|сет)\p{L}*)?|warm[\s-]?up\s+sets?|разминк\p{L}*(?=[\s:]*\d{1,2}\s*[xх×*]))(?:[\s:–—-]*\d{1,2}\s*[xх×*]\s*\d{1,3})?(?:\s+по\s+\d{1,3})?)\s*(?:[,;+)]\s*|(?:затем|потом|then|и)\s)+(?:(?:затем|потом|then)\s+)?(?:рабоч\p{L}*(?:\s+(?:подход|сет)\p{L}*)?[\s:–—-]*)?/iu
function withoutWarm(line) {
  const found = WARM_PIECE.exec(line)
  if (!found || !/\p{L}{3}/u.test(line.slice(0, found.index))) return { line }
  const rest = line.slice(0, found.index) + ' ' + line.slice(found.index + found[0].length)
  return readLift(rest) ? { line: rest, warm: found[1].trim() } : { line }
}
// "A1.", "B2)" before an exercise: the same letter is done in turn.
const LETTER = /^[\s>*_•·▪–—-]*([A-FА-Е])(\d?)\s*[.):]\s*(?=[*_\s]*\p{L}{2})/u
const SUPERSET_OF = [
  [/^(?:три|tri)/i, 3],
  [/^giant/i, 6],
]

// The lines that can be read, and those that are too long or hold a number that no plan has.
function prepare(text) {
  const lost = []
  const fits = text.length <= MAX_TEXT
  const head = fits ? text : text.slice(0, MAX_TEXT).replace(/\n[^\n]*$/, '')
  const all = letters(head)
    .replace(THEN, '$1')
    .split(/\r?\n/)
    .map((line) => line.replace(/(\S)[ \u00a0]{2,}/g, '$1 ').trimEnd())
    .filter((line, i, list) => line || list[i - 1])
  const lines = all
    .slice(0, MAX_LINES)
    .map((line) =>
      // The number of a video says nothing about the exercise.
      line.replace(/https?:\/\/\S{1,500}/g, (link) => {
        if (!NOT_A_NUMBER.test(link)) return link
        lost.push(cut(link, 200))
        return ''
      }),
    )
    .filter((line) => {
      const readable = line.length <= MAX_LINE && !NOT_A_NUMBER.test(line)
      if (!readable) lost.push(line.length > 200 ? line.slice(0, 200) + '…' : line.trim())
      return readable
    })
  const whole = fits && all.length <= MAX_LINES
  return { lines: foldFields(lines.map(counts)), lost, whole, head }
}

function readNorm(text) {
  const find = (...patterns) => {
    for (const p of patterns) {
      const n = Number(p.exec(text)?.[1]?.replace(/[\s\u00a0]/g, ''))
      if (n) return n
    }
    return null
  }
  const kcal = find(/(\d[\d \u00a0]{2,5})(?:\s*[-–—]\s*\d[\d \u00a0]{2,5})?\s*(?:ккал|kcal)/i)
  // Less than this is not a norm to put into a diary without a doctor.
  if (!(kcal >= 1200 && kcal <= 6000)) return null
  const norm = {
    kcal,
    protein: find(
      /(?:белк[а-я]*|а[қк]уыз|protein)[\s:–—-]*(\d{2,3})/i,
      /(\d{2,3})\s*(?:г|g)\s*(?:белк|а[қк]уыз|protein)/i,
    ),
    fat: find(/(?:жир[а-я]*|май|fats?)[\s:–—-]*(\d{2,3})/i, /(\d{2,3})\s*(?:г|g)\s*(?:жир|май|fat)/i),
    carbs: find(
      /(?:углевод[а-я]*|к[өо]м[іи]рсу[а-я]*|carbs?)[\s:–—-]*(\d{2,3})/i,
      /(\d{2,3})\s*(?:г|g)\s*(?:углев|к[өо]м[іи]рсу|carb)/i,
    ),
  }
  return Object.fromEntries(Object.entries(norm).filter(([, n]) => n))
}

export const nameOfDay = (lifts) =>
  groupNames(exercises(lifts), 3).slice(0, 40) ||
  (lifts.some((lift) => lift.part === 'cardio') && !exercises(lifts).length ? 'Кардио' : 'Тренировка')

// Returns { days: [{ days, name, lifts }], things: [{ name, days }], norm, skipped, unread, whole }. A lift
// with `said` was counted differently in the plan. `skipped` are lines that may belong to a training,
// `unread` the words around the plan. `whole` is false when the text was too long and only its beginning was read.
export function readWeek(text) {
  const { lines, lost, whole, head } = prepare(text)
  const days = [],
    things = [],
    skipped = lost,
    unread = []
  let current = null,
    // The exercise that the line above was about.
    last = null,
    // Weekdays listed one under another.
    run = []
  const norm = readNorm(head)
  // Parts of a training whose exercises have not come yet.
  let early = []
  // "| День | Упражнения | Кардио |" above the rows of a table.
  let columns = []
  // "| Упражнение | Подходы | Повторения | Отдых |"
  let table = null
  // The line "Суперсет (3 подхода):" whose exercises are counted for one round.
  let superset = null
  // The exercises that are done in turn: { id, most, count, letter }. `add` gives them the number.
  let group = null
  let groups = 0
  const lettered = new Set()
  const together = (most, letter) => (group = { id: ++groups, most, count: 0, letter })
  // "3 круга" of the training, and the exercises that were read for one round.
  let rounds = 0
  const once = new Set()
  // The training was found by its name in the timetable and not by a weekday.
  let byName = false
  const empty = (d) => !exercises(d.lifts).length && d.days.length > 0 && d.name
  const merge = (list) => {
    const [first, ...others] = list
    first.days = [...new Set(list.flatMap((d) => d.days))].sort()
    for (const d of others) {
      moveParts(d.lifts, first.lifts)
      if (d.extra) first.extra = d.extra
      days.splice(days.indexOf(d), 1)
    }
    return (current = first)
  }
  // Exercises under a timetable belong to the training it names, not to its last line: "Вт, Чт, Сб:
  // полная тренировка / Ср: лёгкий день / Вс: отдых", then one list.
  const free = () =>
    days.filter(
      (d) => empty(d) && !(REST.test(d.name) || isLight(d.name) || kindOf(d.name) === 'cardio'),
    )
  const awaited = () => {
    const waiting = free()
    const same = waiting.map((d) => waiting.filter((o) => exercise(o.name) === exercise(d.name)))
    const rank = (list) => (WHOLE.test(list[0].name) ? 10 : 0) + list.flatMap((d) => d.days).length
    const best = same.reduce((a, b) => (a && rank(a) > rank(b) ? a : b), null)
    return best && merge(best)
  }
  const timetable = () => run.length > 1 && run.every(empty)
  const resting = () =>
    current && empty(current) && REST.test(current.name) && !/^(?:актив|белсенд)/i.test(current.name)
  const close = () => {
    if (timetable() || resting()) current = null
    run = []
    last = null
    reading.gap()
  }
  const add = (lift) => {
    if (!current && !awaited()) {
      days.push((current = { days: [], name: '', lifts: early }))
      early = []
    }
    const { lifts } = current
    const twin = lifts.find((l) => exercise(l.name) === exercise(lift.name))
    if (twin && amount(twin) !== amount(lift)) skipped.push(lift.name + ' ' + amount(lift))
    if (!twin) {
      if (group && group.count++ < group.most) lift.pair = group.id
      if (exercises(lifts).length < MAX_LIFTS) lifts.push(lift)
      else skipped.push(lift.name)
    }
    run = []
    return lift
  }
  const home = () => (current ?? awaited())?.lifts ?? early
  const put = (line) => {
    const part = readPart(line, readLift(line))?.part
    if (part) return append(home(), part)
    const pieces = several(line)
    if (pieces) return pieces.map(put).findLast(Boolean)
    // "Всё тело: приседания 3x8" names the day first.
    const title = /^([^\d:]{3,40}):\s+(?=\S)/.exec(line)
    const named = title && !findExercise(title[1]) && readLift(line.slice(title[0].length))
    const lift = named && findExercise(named.name) ? named : readLift(line)
    if (!lift) return null
    // A sentence of advice may hold numbers too.
    const words = lift.name.split(' ').length
    if (words > 10 || (words > 6 && /[.;]\s/.test(lift.name))) return null
    add(lift)
    if (lift === named && current.lifts.length === 1) current.name ||= title[1].trim()
    return lift
  }
  // An exercise without the number of sets.
  const single = (line) => {
    const lift = readOnce(line)
    if (lift) once.add(lift)
    return lift ?? counted(trimmed(line), findExercise(line)?.aim?.[0] ?? 3, {})
  }
  const reading = follow({
    home,
    put,
    read: readLift,
    skip: (line) => skipped.push(line),
    known: (line) => {
      const item = line.length <= 60 && !/[:.]$/.test(line) && findExercise(line)
      return item && !item.cardio ? single(line) : null
    },
  })
  // "3 круга:" above the exercises, "Повторить 3 раза" below them, "3 круга: отжимания 15 раз, …".
  const circuit = (line) => {
    const found = readLift(line) ? null : ROUNDS.exec(line)
    if (!found || (found[1] && findExercise(found[1]))) return false
    reading.end()
    rounds = within(found[2] ?? found[4], 20)
    for (const lift of current?.lifts ?? []) if (once.has(lift)) lift.sets = rounds
    for (const piece of line.slice(found[0].length).split(/[;,](?!\d)/)) {
      const lift = readOnce(trimmed(piece), rounds)
      if (lift && !PAUSE.test(trimmed(piece))) add(lift)
      else if (/\p{L}{3}/u.test(piece)) skipped.push(trimmed(piece))
    }
    last = null
    return true
  }
  const open = ({ list, label, rest, full, many, range, home: atHome }) => {
    reading.end()
    group = null
    byName = false
    // "Тренировка: ноги" and "Четверг" below it.
    if (
      list.length &&
      current &&
      !current.days.length &&
      !current.lifts.length &&
      !(rest && current.name)
    )
      current.days = list
    // A table may repeat the weekday in every row. "Тренировка А" may stand in a timetable above.
    const known = list.length
      ? days.filter((d) => d.days.join() === list.join()).slice(0, 1)
      : days.filter((d) => empty(d) && (exercise(d.name) + ' ').startsWith(exercise(label) + ' '))
    if (known.length) merge(known)
    else days.push((current = { days: list, name: '', lifts: [] }))
    if (!run.includes(current)) run.push(current)
    if (many || range) Object.assign(current, { many, range })
    if (atHome) current.home = true
    rounds = 0
    for (const part of early.splice(0)) skipped.push(partText(part))
    if (!rest) return
    current.full ??= full
    const singleLift = many && !readLift(rest) && readOnce(rest)
    if (singleLift) return add(singleLift)
    const laps = readLift(rest) ? null : ROUNDS.exec(rest)
    if (laps && !laps[1] && /^\s*:/.test(rest.slice(laps[0].length))) return circuit(rest)
    if (laps) rounds = within(laps[2] ?? laps[4], 20)
    if (!readLift(rest)) {
      const inside = partsIn(kindOf(rest) ? full : rest)
      if (inside && !REST.test(inside.name) && !isLight(inside.name)) {
        // They stand in the heading, so their place among the exercises is found at the end.
        current.extra = [...(current.extra ?? []), ...inside.parts]
        rest = inside.name
      }
      if (known.length && !list.length) current.name = rest
      return (current.name ||= rest)
    }
    // "Вторник: Ноги. Приседания 3x8, жим ногами 3x12".
    rest.split(/[;,](?!\d)/).forEach((part, i) => {
      const title = i || readPart(part) ? null : /^([^\d:]{3,40})[:.]\s+(?=\S)/.exec(part)
      if (title) current.name ||= title[1].trim()
      if (put(title ? part.slice(title[0].length) : part)) return
      if (!i || !(current.name || exercises(current.lifts).length)) current.name ||= trimmed(part)
      else if (part.trim()) skipped.push(part.trim())
    })
  }
  // "3. Верх тела" and a list of exercises with another marker below it.
  const overList = (at, marker, indent) => {
    const next = lines.slice(at + 1).find((l) => l.trim())
    const own = next && MARKER.exec(next)?.[1].replace(/\d{1,6}/, '')
    if (!own || (own === marker && /^\s*/.exec(next)[0].length <= indent)) return false
    const lift = readLift(plain(next.split(/[|\t]/)[0]))
    return !!lift && !NO_NAME.test(lift.name)
  }
  for (const [at, raw] of lines.entries()) {
    // A table copied from a chat comes with tabs instead of lines.
    const parts = raw
      .split(/[|\t]/)
      .map(plain)
      .map((c, i) => (columns[i] && /^[~≈]?\s*\d/.test(c) ? columns[i] + ': ' + c : c))
      .filter((c) => c && !/^(?:[\s:–—-]*|нет|жо[қк]|no|none)$/i.test(c))
    if (!parts.length) {
      if (!raw.trim()) {
        columns = []
        table = null
      }
      close()
      continue
    }
    const isTable = /[|\t]/.test(raw)
    const columnsHere = isTable && readHead(raw)
    if (columnsHere) {
      table = columnsHere
      last = null
      continue
    }
    const under = isTable && table ? underHead(table, raw) : null
    if (under?.day) {
      const day = under.day.replace(/^(?=\d{1,2}$)/, 'День ')
      open(readHeading(day) ?? { list: [], label: day, rest: day, full: day })
    }
    // "Приседания 3x8 | Отдых: 90 сек" is an exercise and not a table.
    const pause = under ? under.more : parts.filter((c) => PAUSE.test(c)).join(', ')
    const cells = under ? under.row : parts.filter((c) => !PAUSE.test(c))
    if (!cells.length) {
      if (last) last.lift.note = joined(last.lift.note, pause)
      else if (days.length) skipped.push(pause)
      continue
    }
    const marker = MARKER.exec(raw)?.[1].replace(/\d{1,6}/, '')
    const indent = /^\s*/.exec(raw)[0].length
    if (cells.length > 1) {
      last = null
      const heading = under ? null : readHeading(cells[0])
      const row = heading ? cells.slice(1) : cells
      if (!heading && /^(?:день|дни|day|к[үу]н)/i.test(cells[0]) && !/\d/.test(raw)) {
        columns = raw.split(/[|\t]/).map((c) => (kindOf(plain(c)) ? plain(c) : ''))
        continue
      }
      const piece = heading && columns.some(Boolean) ? null : partRow(row, readLift)
      if (piece) {
        const rest = heading && trimmed([heading.rest, piece.before].join(' '))
        if (heading) open({ ...heading, rest, full: rest })
        const line = under?.more ? `${piece.line}, ${under.more}` : piece.line
        reading.take(line, { marker, indent, lift: readLift(line) })
        continue
      }
      reading.end()
      const lift = readRow(row)
      if (heading) {
        const named = lift ? '' : [heading.rest, ...row].filter(Boolean).join(', ')
        open(lift ? heading : { ...heading, rest: named, full: named })
      }
      if (lift && under?.kg) lift.volume = `${amount(lift)}, ${under.kg}`
      if (lift) add(pause ? { ...lift, note: joined(lift.note, pause) } : lift)
      else if (!heading && !row.map((cell) => put(cell)).some(Boolean))
        (/\d/.test(raw) ? skipped : unread).push([...cells, under?.more].filter(Boolean).join(' '))
      continue
    }
    let [line] = cells
    if (OTHERS.test(line)) {
      close()
      continue
    }
    const letter = LETTER.exec(raw)
    if (letter?.[2]) {
      if (group?.letter !== letter[1]) lettered.add(together(6, letter[1]).id)
    } else {
      if (group?.letter) group = null
      // "C. Планка" after "A1" and "B2" stands alone.
      if (letter && lettered.size) line = line.replace(/^\p{L}\s*[.):]\s*/u, '')
    }
    // "(перед этим 2 разминочных подхода по 10)" and "Разминочные подходы: 2x10" are about the exercise above.
    const bare = trimmed(line)
    if (last && WARM_SETS.test(bare) && !findExercise(bare.replace(WARM_SETS, ''))) {
      last.lift.note = joined(last.lift.note, line)
      continue
    }
    const cleaned = withoutWarm(line)
    line = cleaned.line
    const marked = !!marker
    const bold = /^\s*(?:#|\*\*|__)/.test(raw)
    // Only the first week of a longer program fits a week that repeats.
    if (
      days.length &&
      /^(?:(?:неделя|week|апта)\s*(?:№\s*)?[2-9]|(?:[2-9]\s*-?\s*(?:ш[іиы])?|ек[іи]нш[іи])\s*-?\s*апта)/i.test(
        line,
      )
    ) {
      skipped.push(line + ' и всё после неё')
      break
    }
    const title = line.length <= 60 && TITLE.test(line) ? trimmed(line.replace(TITLE, '')) : ''
    const heading =
      readHeading(line) ??
      readHeading(title) ??
      (title && !readLift(title) && { list: [], label: title, rest: title, full: title })
    if (heading) {
      last = null
      // "Вторник" and "Тренировка: ноги" below it.
      if (
        !heading.list.length &&
        heading.label === title &&
        current &&
        !current.name &&
        !current.lifts.length
      )
        current.name = title
      else open(heading)
      continue
    }
    const label = SUPERSET.exec(line)?.[0]
    if (label) {
      const rest = line.slice(label.length)
      const shared = SHARED.exec(rest)
      together(SUPERSET_OF.find(([words]) => words.test(label))?.[1] ?? (shared ? 6 : 2))
      if (shared) {
        reading.end()
        rounds = within(shared[1], 20)
        superset = { marker, indent }
        last = null
        continue
      }
      const inside = rest.replace(/^[\s:.–—-]+/, '')
      // "Суперсет:" above its exercises.
      if (!inside) {
        reading.end()
        last = null
        continue
      }
      line = inSuperset(inside) || line
    }
    // The next point of the list stands outside the superset.
    if (superset && marker === superset.marker && indent <= superset.indent) {
      rounds = 0
      superset = group = null
    }
    const dated = readLift(line) ? null : DAYS_LAST.exec(line)
    if (dated && !REST.test(dated[1]) && !kindOf(dated[1])) {
      const title = neat(dated[1])
      const named = title.length <= 40 && !/[.!?]/.test(title) ? title : ''
      last = null
      open({ ...readHeading(dated[2]), rest: named, full: named })
      current.timetable = line
      continue
    }
    // "В конце каждой тренировки пресс 3х20" belongs to no single day.
    if (days.length && isGeneral(line) && readLift(line)) {
      skipped.push(line)
      last = null
      continue
    }
    // A timetable may end without an empty line: "Вс: отдых" and then "1. Разминка".
    const section = (bold || /^[.)]$/.test(marker ?? '')) && !readLift(line)
    const ends = resting()
      ? section || readLift(line) || kindOf(line) === 'warm'
      : timetable() && section
    if (ends && free().some((d) => d !== current)) close()
    const same = days.filter(
      (d) => empty(d) && !isLight(d.name) && exercise(d.name) === exercise(trimmed(line)),
    )
    // "Кардио" may be a day of the timetable above or a part of this training.
    const lone =
      same.length > 0 && (!kindOf(line) || byName || !current || !exercises(current.lifts).length)
    if (!lone && !marker && circuit(line)) continue
    // Twenty minutes on a treadmill below a circuit are cardio and not one of its stations.
    const part = readPart(line)
    const apart = part?.sure || part?.part.minutes >= 5
    const lap = rounds && !lone && !readLift(line) && !apart && readOnce(line, rounds)
    if (lap) {
      last = { lift: add(lap), marked, indent }
      continue
    }
    // Nobody warms up eleven times. A text that repeats itself would only take long to read.
    if (!lone && (part || kindOf(line)) && home().filter((l) => l.part).length >= MAX_PARTS) {
      skipped.push(line)
      last = null
      continue
    }
    if (lone) reading.end()
    else if (reading.take(line, { marker, indent, bold, lift: readLift(line) })) {
      if (pause) skipped.push(pause)
      last = null
      continue
    }
    const holder = current ?? free()[0]
    if (!lone && section && !/\d/.test(line) && holder?.days.length && overList(at, marker, indent)) {
      close()
      unread.push(line)
      continue
    }
    const lift = lone ? null : put(line)
    if (lift) {
      if (pause) lift.note = joined(lift.note, pause)
      if (cleaned.warm) lift.note = joined(cleaned.warm, lift.note)
      last = { lift, marked, indent }
      continue
    }
    if (/ккал|kcal/i.test(line)) {
      if (!norm) skipped.push(line)
      continue
    }
    if (marker && circuit(line)) continue
    const pausing = /^(?:отдых|rest|пауза|демалыс(?! к[үуұ]ндер)|[үу]з[іи]л[іи]с)(?!\p{L})/iu.test(line)
    if (!days.length || pausing) {
      // "Отдых" alone says nothing new. Advice about it is shown to the person.
      if (days.length ? line.split(' ').length > 2 : early.length) skipped.push(line)
      else if (!pausing) unread.push(line)
      continue
    }
    // "2. БАЛАНС" is a chapter of the plan.
    const chapter = !/\d/.test(line) && line.length <= 60 && line === line.toUpperCase()
    if (chapter) {
      close()
      if (!lone) unread.push(line)
    }
    if (lone) {
      merge(same)
      byName = true
    }
    if (lone || chapter) continue
    // A line without a number under a numbered exercise tells how to do it.
    const advice = last?.marked && !marked
    const known = findExercise(line)
    const held = line.length <= 60 ? readOnce(line) : null
    const metres = known?.cardio && /\d\s*(?:м|m)(?!\p{L})/iu.test(line)
    // "Держи планку 20 сек" below an exercise is advice, "Планка 40 сек" is the next exercise.
    if (held?.sec && (!advice || exercise(findExercise(held.name).name) === exercise(held.name))) {
      last = { lift: add(single(line)), marked, indent }
    } else if (line.length <= 60 && (LENGTH.test(line) || metres) && !ADVICE.test(line)) {
      // "Каждый день: прогулка 30 минут"
      const [words, list] = MANY.find(([words]) => words.test(line)) ?? []
      const day = isGeneral(line) ? null : list ? { days: list } : (current ?? awaited())
      if (day) things.push({ name: list ? trimmed(line.replace(words, '')) : line, day })
      else skipped.push(line)
      last = null
    } else if (!advice && line.length <= 60 && !/[:.]$/.test(line) && known) {
      last = { lift: add(single(line)), marked, indent }
    } else if (
      last &&
      (marked ? indent > last.indent : advice || line.length > 40 || /[.!]$/.test(line))
    )
      last.lift.note = joined(last.lift.note, line)
    else (current ? skipped : unread).push(line)
  }
  reading.settle(days)
  // "План на Пн/Ср/Пт" above "День 1", "День 2" and "День 3" gives them their weekdays.
  for (const day of days.filter((d) => d.timetable && !d.lifts.length)) {
    const open = days.filter((d) => !d.days.length && d.lifts.length)
    if (open.length === day.days.length) open.forEach((d, i) => (d.days = [day.days[i]]))
    else skipped.push(day.timetable)
    days.splice(days.indexOf(day), 1)
  }
  for (const day of days) delete day.timetable
  // "A1" to "A5" in a training A are only numbers. Two or three with one letter are done in turn.
  for (const { lifts } of days)
    for (const id of new Set(lifts.map((lift) => lift.pair))) {
      const own = lifts.filter((lift) => lift.pair === id)
      const counted = lettered.has(id) && (own.length > 3 || own.length === exercises(lifts).length)
      if (counted && own.length > 2) for (const lift of own) delete lift.pair
    }
  for (const day of days) day.lifts = tidyPairs(day.lifts)
  // "Ежедневно: пей больше воды" is no training.
  for (const day of days.filter((d) => d.many && !d.lifts.length && !d.extra)) {
    skipped.push(day.full ?? '')
    days.splice(days.indexOf(day), 1)
  }
  for (const day of days
    .filter((d) => d.many || d.range)
    .sort((a, b) => a.days.length - b.days.length)) {
    const others = new Set(days.flatMap((d) => (d === day || d.many ? [] : d.days)))
    const free = day.days.filter((d) => !others.has(d))
    // "Пн-Пт: Верх" and "Ср: Низ": Monday and Friday were meant.
    if (free.length < day.days.length) day.days = day.range ? [day.days[0], day.days.at(-1)] : free
    delete day.many
    delete day.range
  }
  for (const day of days) {
    for (const part of day.extra ?? []) day.lifts = addPart(day.lifts, part)
    delete day.extra
  }
  for (const part of early) skipped.push(partText(part))
  // Without a training there is nothing to warm up for.
  for (const day of days) {
    if (!day.name && !exercises(day.lifts).length && day.lifts.some((lift) => lift.part === 'cardio'))
      day.name = 'Кардио'
    const off = !day.name || REST.test(day.name) || isLight(day.name)
    if (!off || exercises(day.lifts).length) continue
    for (const part of day.lifts.splice(0)) things.push({ name: partText(part), day })
  }
  // A light day has nothing to count in sets. It becomes a thing to tick off.
  const light = (d) => !d.lifts.length && isLight(d.name) && (!REST.test(d.name) || LENGTH.test(d.full))
  for (const day of days.filter(light)) things.push({ name: cut(day.full, 120), day })
  // "Среда: отдых, прогулка 30 минут"
  for (const day of days.filter((d) => !d.lifts.length && !light(d) && REST.test(d.name))) {
    const more = trimmed(day.full.replace(REST, ''))
    if (LENGTH.test(more)) things.push({ name: cut(more, 120), day })
  }
  const training = days.filter(
    (d) => d.lifts.length || (d.name && !REST.test(d.name) && !light(d) && d.days.length),
  )
  for (const day of training) {
    const own = day.name.replace(/\s*\([^()]*(?:упражн|жатты[ғг]у|exercis)[^()]*\)/i, '')
    const name = REST.test(own) || !own ? nameOfDay(day.lifts) : own
    day.name = (name[0].toUpperCase() + name.slice(1)).slice(0, 40)
    delete day.full
  }
  // The same thing on several days becomes one weekly habit.
  const habits = []
  for (const { name, day } of things) {
    const same = habits.find((t) => exercise(t.name) === exercise(name))
    if (same) same.days = [...new Set([...same.days, ...day.days])].sort()
    else habits.push({ name: name[0].toUpperCase() + name.slice(1), days: [...day.days] })
  }
  for (const thing of habits) if (!thing.days.length) skipped.push(thing.name)
  return { days: training, things: habits.filter((t) => t.days.length), norm, skipped, unread, whole }
}

const SPREAD = [[], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]]

// "День 1", "День 2" without weekdays take the days the person already trains on. A weekday holds
// one training: the first that asks for it.
export function spread(list, goals) {
  const taken = new Set()
  const rows = list.map((row) => {
    const free = row.days.filter((d) => !taken.has(d))
    free.forEach((d) => taken.add(d))
    return { ...row, days: free }
  })
  const own = plannedDays(goals)
  const order = [...(own.length >= list.length ? own : (SPREAD[list.length] ?? [])), 0, 1, 2, 3, 4, 5, 6]
  const waiting = rows.filter((r) => !r.days.length)
  for (const [i, row] of waiting.entries()) {
    // The same training again takes the days it already has.
    // Reserve one free day for each remaining training before repeating this one.
    const room = Math.max(1, 7 - taken.size - (waiting.length - i - 1))
    const same = own
      .filter((d) => !taken.has(d) && exercise(goals.week[d].name) === exercise(row.name))
      .slice(0, room)
    if (same.length) {
      same.forEach((d) => taken.add(d))
      row.days = same
      continue
    }
    // One training joins the others, so it looks for a free day.
    const day = rows.length === 1 && own.length ? farFrom(own) : order.find((d) => !taken.has(d))
    if (day === undefined) break
    taken.add(day)
    row.days = [day]
  }
  return rows
}

// The part of the goals that changes when a plan that was read goes into the week.
export function weekFrom(goals, { days, things, norm }, keep, today, newId) {
  const week = keep && goals.week ? [...goals.week] : Array(7).fill(null)
  for (const row of days)
    for (const d of row.days)
      week[d] = { name: row.name, lifts: row.lifts.map(({ said, ...lift }) => lift) }
  const habits = [...(goals.habits ?? [])]
  for (const { name, days: on } of things) {
    const at = habits.findIndex((h) => exercise(h.name) === exercise(name))
    if (at >= 0) habits[at] = { ...habits[at], days: [...new Set([...habits[at].days, ...on])].sort() }
    else habits.push({ id: newId(), name, days: on, since: today })
  }
  return { ...weekPatch(goals, week, today), ...norm, ...(things.length ? { habits } : {}) }
}

const AIMS = { lose: 'похудеть и сохранить мышцы', keep: 'держать вес и форму', gain: 'набрать мышцы' }
const PLACE = { gym: 'в тренажёрном зале', home: 'дома, без оборудования' }
const number = (n) => String(Math.round(n * 10) / 10).replace('.', ',')

const timedNames = catalog
  .filter((x) => x.timed && !isMachine(x))
  .map((x) => x.name)
  .join(', ')

// The request for the person's own AI: the form of the answer and everything the diary knows.
export function askWeek({ goals, items, date, days, place, wish }) {
  const about = goals.about ?? {}
  const recent = items.filter((e) => e.date > shift(date, -30) && e.date <= date)
  const mean = (type, key) => {
    const known = recent.filter((e) => e.type === type && e.date > shift(date, -14) && e[key] != null)
    return known.length ? known.reduce((sum, e) => sum + e[key], 0) / known.length : null
  }
  const kg = items.findLast((e) => e.type === 'weight' && e.kg != null && e.date <= date)?.kg
  const sleep = mean('sleep', 'hours')
  const body = [
    about.sex && (about.sex === 'm' ? 'мужчина' : 'женщина'),
    about.born && `возраст ${Number(date.slice(0, 4)) - about.born}`,
    about.height && `рост ${number(about.height)} см`,
    kg && `вес ${number(kg)} кг`,
  ].filter(Boolean)
  const lifts = strengthNames(recent)
    .slice(0, 12)
    .map((name) => {
      const { sessions, seconds } = strengthProgress(recent, name)
      const last = sessions.at(-1)
      const best =
        last &&
        (last.best.kg ? number(last.best.kg) + ' кг × ' : '') +
          (seconds ? lasting(last.best.reps) : last.best.reps)
      return best && `${name}: ${best}, ${fmt(last.date, { day: 'numeric', month: 'long' })}`
    })
    .filter(Boolean)
  const now = plannedDays(goals).map(
    (i) =>
      `${shortDays[i]}: ${goals.week[i].name} (${goals.week[i].lifts.map((l) => (l.part ? `${l.name} ${amount(l)}`.trim() : l.name)).join(', ')})`,
  )
  const facts = [
    days.length > 0 && `Дни тренировок: ${dayList(days)}`,
    `Тренируюсь ${PLACE[place]}`,
    about.aim && `Цель: ${AIMS[about.aim]}`,
    goals.goal && `Своими словами: ${goals.goal}`,
    body.length > 0 && 'Обо мне: ' + body.join(', '),
    goals.kcal &&
      `Норма в день: ${goals.kcal} ккал` +
        [
          ['protein', 'белки'],
          ['fat', 'жиры'],
          ['carbs', 'углеводы'],
        ]
          .map(([key, label]) => (goals[key] != null ? `, ${label} ${goals[key]} г` : ''))
          .join(''),
    sleep && `Сплю в среднем ${number(sleep)} ч`,
    lifts.length > 0 && 'Лучшие подходы последних тренировок:\n  ' + lifts.join('\n  '),
    now.length > 0 && 'Нынешний план:\n  ' + now.join('\n  '),
  ].filter(Boolean)
  const [one, two] = days.length ? days : [1, 3]
  return [
    'Составь мне план тренировок на неделю.' + (wish.trim() ? ' ' + wish.trim() : ''),
    facts.map((f) => '- ' + f).join('\n'),
    'Ответ я вставлю в дневник Gymd, поэтому пришли только план строго в таком виде, без таблиц и пояснений:',
    `${dayNames[one]}: Ноги\nРазминка 10 минут\nПриседания 3x8\nПланка 3x40 сек` +
      (two == null
        ? '\nКардио 15 минут'
        : `\n\n${dayNames[two]}: Верх\nРазминка 5 минут\nЖим лёжа 4x8\nКардио 15 минут`),
    'В строке упражнения одно название, подходы и повторы. Разминку, кардио и заминку пиши отдельными строками с минутами. До 8 упражнений в день, без рекордных нагрузок. ' +
      `На время, а не на повторы: ${timedNames}. Там пиши «3x40 сек». ` +
      'Если даёшь суперсет, начни строки его упражнений с «A1.» и «A2.», следующего с «B1.» и «B2.». ' +
      'Запас сил и разминочные подходы добавь в ту же строку: «Жим лёжа 4x8, запас 2, 2 разминочных подхода». ' +
      'Если упражнение есть в списке, пиши его точно так: ' +
      catalog.map((x) => x.name).join(', ') +
      '.',
  ].join('\n\n')
}
