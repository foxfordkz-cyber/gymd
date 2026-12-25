// The small words of a plan that changes from week to week: weeks, days, times, speeds, dates. Russian,
// Kazakh and English. Every pattern runs on a folded line, see src/kazakh.js.
import { days as datesFrom } from './day.js'
import { fold } from './kazakh.js'

export const low = (text) => fold(text).toLowerCase()
const NUM = '\\d{1,3}(?:[.,]\\d{1,2})?'
const TO = '(?:\\s*[-–—]\\s*'
export const value = (s) => Number(s.replace(',', '.'))
const pair = (a, b) => (b && value(b) !== value(a) ? [value(a), value(b)] : [value(a)])

// "Неделя 1", "Недели 3–4", "1-апта", "Week 2", "Первая неделя". A number before the word may also be the
// length of the plan, "4 недели", so the reader asks whether the weeks go one after another.
const ORDINAL = [
  /^(?:перв|бирин|first)/,
  /^(?:втор|екин|second)/,
  /^(?:трет|ушин|third)/,
  /^(?:четв|торт|fourth)/,
  /^(?:пят|бесин|fifth)/,
  /^(?:шест|алтын|sixth)/,
  /^(?:седьм|жетин|seventh)/,
  /^(?:восьм|сегиз|eighth)/,
]
// "Неделя 1 — 20 минут" is the first week, "Недели 1 — 2" are two: a dash with spaces joins two weeks only
// when nothing is counted behind it.
const RANGE =
  '(\\d{1,2})(?:(?:[-–—]|\\s*(?:&|(?:и|to|and|мен|жане)(?=\\s))\\s*|\\s+[-–—]\\s+(?=\\d{1,2}\\s*(?:$|[:.)(|]|недел|апта|week)))(\\d{1,2})(?!\\d|[.,]\\d|[\\s\\u00a0]\\d{3}|\\s*(?:мин|min|сек|sec|раз|рет|км|km|подход|тыс)))?'
const WEEK = [
  new RegExp(`^(?:недел[иья]|нед\\.?|weeks?|wk|апта(?:лар)?)\\s*(?:№|#)?\\s*${RANGE}(?!\\d|[.,]\\d)`),
  new RegExp(
    `^${RANGE}\\s*-?\\s*(?:я|ая|й|ши|шы|ш[iи]|st|nd|rd|th)?\\s*-?\\s*(?:недел[яи]|нед\\.?|weeks?|апта(?:лар)?)(?!\\p{L})`,
    'u',
  ),
]
const NAMED = /^(\p{L}+)\s+(?:недел[яи]|week|апта)(?!\p{L})/u
const AFTER =
  /^\s*(?:и\s+(?:дальше|далее|потом)|и более|\+|and (?:beyond|on)|onwards?|жане (?:одан )?(?:ари|кейин)\p{L}*|из \d+|of \d+)/u
// "Фаза 1. База (недели 1–4)", "2-кезең: 5–8 апта", "Month 1 (weeks 1-4)": the weeks stand behind the name.
const PHASE =
  /^(?:(?:фаза|этап|блок|месяц|период|phase|block|stage|month|кезен)\s*(?:№\s*)?\d{0,2}|\d{1,2}\s*-?\s*(?:ши|шы|й|я|st|nd|rd|th)?\s*-?\s*(?:фаза|этап|блок|месяц|период|phase|block|stage|month|кезен|ай)(?!\p{L}))/u
const BEHIND_NAME =
  /[\s(:,–—-](?=(?:недел[ияь]|нед\.?|weeks?|апта(?:лар)?)\s*\d|\d{1,2}(?:\s*[-–—]\s*\d{1,2})?\s*-?\s*(?:недел[ияь]|нед(?!\p{L})|weeks?|апта))/u
// { from, to, end } or null; `end` is the place after the label. `bare` allows a cell with only a number.
export function weekLabel(text, bare = false) {
  const line = low(text)
  const phase = PHASE.exec(line)
  const behind = phase && BEHIND_NAME.exec(line.slice(phase[0].length, phase[0].length + 80))
  if (behind) {
    const at = phase[0].length + behind.index + 1
    const label = weekLabel(text.slice(at))
    return label && { ...label, end: at + label.end, title: text.slice(phase[0].length, at) }
  }
  let found = WEEK.map((p) => p.exec(line)).find(Boolean)
  if (!found && bare) found = new RegExp(`^${RANGE}$`).exec(line.trim())
  if (!found) {
    const named = NAMED.exec(line)
    const at = named ? ORDINAL.findIndex((p) => p.test(named[1])) : -1
    return at < 0 ? null : { from: at + 1, to: at + 1, end: named[0].length }
  }
  const from = Number(found[1])
  const to = Number(found[2] ?? from)
  if (from < 1 || to < from || to > 53) return null
  const more = AFTER.exec(line.slice(found[0].length))
  return { from, to, end: found[0].length + (more?.[0].length ?? 0) }
}

// "3×12 (недели 1–6), 4×10 (недели 7–12)" and "недели 1–6: 3×12, недели 7–12: 4×10": the weeks inside of a
// line, [{ from, to, at, end }].
const INSIDE = new RegExp(
  '(?:(?:недел[ияь]|нед\\.?|weeks?|апта(?:лар)?)\\s*(\\d{1,2})(?:\\s*[-–—]\\s*(\\d{1,2}))?|' +
    '(\\d{1,2})(?:\\s*[-–—]\\s*(\\d{1,2}))?\\s*-?\\s*(?:я|й|ши|шы)?\\s*-?\\s*(?:недел[ияь]|нед\\.?|weeks?|апта(?:лар)?))' +
    '(?!\\p{L})',
  'gu',
)
export function weeksInside(text) {
  const line = low(text)
  const list = []
  const next = new RegExp(INSIDE)
  for (let found; (found = next.exec(line));) {
    // "3×12 недели 1–6": the twelve are repetitions. Safari before 16.4 has no look-behind.
    if (/[\d.,×xх*]/.test(line[found.index - 1] ?? '')) {
      next.lastIndex = found.index + 1
      continue
    }
    const from = Number(found[1] ?? found[3])
    const to = Number(found[2] ?? found[4] ?? from)
    list.push({ from, to, at: found.index, end: found.index + found[0].length })
  }
  return list
}

// "4 недели", "на месяц", "4 аптаға да жарайды", "6-week plan".
export function lengthIn(text) {
  const line = low(text)
  const [, , last] =
    /(?:^|[^\d.,–—-])(\d{1,2}\s*[-–—]\s*)?(\d{1,2})\s*-?\s*(?:недел\p{L}*|недельн\p{L}*|week|апта\p{L}*)/u.exec(
      line,
    ) ?? []
  if (last) return Number(last) > 1 && Number(last) <= 53 ? Number(last) : null
  return /(?:на|за)\s+месяц|бир ай(?!\p{L})|for a month/u.test(line) ? 4 : null
}

// "3 раза в неделю", "аптасына 4 рет", "3 тренировки в неделю", "3x a week".
export function timesAWeek(text) {
  const line = low(text)
  const found =
    /(\d)\s*(?:[-–—]\s*\d\s*)?(?:раз\p{L}*|трениров\p{L}*|дн\p{L}*|заняти\p{L}*|пробеж\p{L}*)\s+(?:в|на)\s+неделю/u.exec(
      line,
    ) ??
    /аптасына\s+(\d)\s*(?:[-–—]\s*\d\s*)?(?:рет|кун)/u.exec(line) ??
    /(\d)\s*(?:[-–—]\s*\d\s*)?(?:x|times|days|sessions|workouts)?\s*(?:a|per|\/)\s*week/u.exec(line)
  const n = Number(found?.[1])
  return n >= 1 && n <= 7 ? n : null
}

const WEEKDAYS = [
  /^(?:понедельник\p{L}*|пн|дуйсенби\p{L}*|дс|mon(?:days?)?)$/u,
  /^(?:вторник\p{L}*|вт|сейсенби\p{L}*|сс|tue(?:s|sdays?)?)$/u,
  /^(?:сред(?:а|у|ы|е|ам)|ср|сарсенби\p{L}*|wed(?:nesdays?)?)$/u,
  /^(?:четверг\p{L}*|чт|бейсенби\p{L}*|бс|thu(?:rs|rsdays?)?)$/u,
  /^(?:пятниц\p{L}*|пт|жума(?:да|сы)?|жм|fri(?:days?)?)$/u,
  /^(?:суббот\p{L}*|сб|сенби\p{L}*|сн|sat(?:urdays?)?)$/u,
  /^(?:воскресень\p{L}*|вс|жексенби\p{L}*|жс|sun(?:days?)?)$/u,
]
const DAILY =
  /кажд(?:ый|ое|ую)\s+(?:день|вечер|утро|ночь)|ежедневн|кун сайын|кунде(?!\p{L})|ар кун|every ?(?:day|evening|morning)|daily/u
// The weekdays that a line names, Monday is 0.
export function daysIn(text) {
  const line = low(text)
  if (DAILY.test(line)) return [0, 1, 2, 3, 4, 5, 6]
  const words = line.split(/[^\p{L}]+/u)
  return WEEKDAYS.flatMap((names, i) => (words.some((w) => names.test(w)) ? [i] : []))
}

const LATIN = { a: 'А', b: 'Б', c: 'В', d: 'Г', а: 'А', б: 'Б', в: 'В', г: 'Г' }
const DAY =
  /^(?:(?:день|дни|трениров\p{L}*|day|workout|кун|жаттыгу)\s*(?:№\s*)?([а-гa-d]|[1-7])|([а-гa-d]|[1-7])\s*-?\s*(?:ш[ыи]\s+)?(?:день|кун[иы]?|жаттыгу|трениров\p{L}*))(?![\p{L}\d]|\s*(?:мин|раз|рет))/u
// "День А", "А күні", "Day 1": { key, end } or null.
export function dayLabel(text) {
  const found = DAY.exec(low(text))
  const key = found && (found[1] ?? found[2])
  // "Тренировка в понедельник" is no third day.
  const small = found?.[1] && /[а-гa-d]/.test(text[found[0].length - 1])
  if (small && !/^\s*(?:$|[:.(–—-])/.test(text.slice(found[0].length))) return null
  return key ? { key: LATIN[key] ?? key, end: found[0].length } : null
}

const TIME = new RegExp(
  `(${NUM})(?:\\s*[-–—]\\s*(${NUM}))?\\s*-?\\s*(минут\\p{L}*|мин(?!\\p{L})\\.?|min(?:ute)?s?(?!\\p{L})\\.?|секунд\\p{L}*|сек\\p{L}*\\.?|sec(?:ond)?s?(?!\\p{L})\\.?|час\\p{L}*|сагат\\p{L}*|hours?)`,
  'gu',
)
// Every time in a line: { at, end, sec, top }, the smaller number of a range counts and `top` is the larger.
export function timesOf(text) {
  return [...low(text).matchAll(TIME)].map((found) => {
    const [all, a, b, unit] = found
    const scale = /^(?:сек|sec)/.test(unit) ? 1 : /^(?:час|саг|hour)/.test(unit) ? 3600 : 60
    return {
      at: found.index,
      end: found.index + all.length,
      sec: Math.round(value(a) * scale),
      top: Math.round(value(b ?? a) * scale),
    }
  })
}

const KMH = new RegExp(
  `(${NUM})${TO}(${NUM}))?\\s*(км\\s*\\/?\\s*(?:ч(?:ас)?|саг\\p{L}*)|км в час|km\\s*\\/?\\s*h(?:r|our)?|kph|mph)(?!\\p{L})`,
  'u',
)
const UP = [
  new RegExp(
    `(?:наклон|уклон|подъем|енис|колбеу|incline|grade)\\p{L}*[\\s:–—-]*(${NUM})${TO}(${NUM}))?\\s*%?`,
    'u',
  ),
  new RegExp(`(${NUM})${TO}(${NUM}))?\\s*%`, 'u'),
]
const ONLY = new RegExp(`^\\s*(${NUM})${TO}(${NUM}))?\\s*%?\\s*$`)
// "5,5–6,0 км/ч, 4%": { kmh: [5.5, 6], up: [4] }. Treadmills here show kilometres, so miles become them.
export function paceOf(text) {
  const line = low(text)
  const speed = KMH.exec(line)
  const rest = speed ? line.replace(speed[0], ' ') : line
  const slope = UP.map((p) => p.exec(rest)).find(Boolean)
  const flat = !slope && /без (?:наклон|уклон)|no incline|наклон\p{L}* нет/u.test(rest)
  const scale = speed && /mph/.test(speed[3]) ? 1.609 : 1
  const kmh = speed && pair(speed[1], speed[2]).map((n) => Math.round(n * scale * 10) / 10)
  const up = slope ? pair(slope[1], slope[2]) : flat ? [0] : null
  const fits = (list, max) => list && list.every((n) => n <= max)
  return {
    ...(fits(kmh, 25) && { kmh }),
    ...(fits(up, 40) && { up }),
  }
}
// A cell below "Скорость" or "Наклон" may hold only the number.
export function numbersOf(text) {
  const found = ONLY.exec(low(text))
  return found ? pair(found[1], found[2]) : null
}

// "8 раз", "× 8", "7 рет", "8 повторов", "6 rounds".
export function roundsIn(text) {
  const line = low(text)
  const found =
    /(?:^|\s)[xх×*]\s*(\d{1,2})(?!\d)/u.exec(line) ??
    /(?:^|[^\d.,])(\d{1,2})\s*(?:[xх×*]|раз(?:а)?(?!\p{L})|рет(?!\p{L})|повтор|круг|цикл|подход|интервал|айналым|кайтала|rounds?|times|sets|reps)/u.exec(
      line,
    )
  const n = Number(found?.[1])
  return n >= 1 && n <= 40 ? n : null
}

// "5 000 шагов", "10 000 қадам", "8 тыс. шагов", "8k steps". The smaller number of a range counts.
export function stepsIn(text) {
  const found =
    /(\d{1,3}(?:[\s\u00a0.,]\d{3})+|\d{1,6})(?:\s*[-–—]\s*[\d\s\u00a0.,]{1,8})?\s*(тыс\p{L}*\.?|мын|k(?!\p{L}))?\s*(?:шаг|кадам|steps)/u.exec(
      low(text),
    )
  if (!found) return null
  const n = Number(found[1].replace(/\D/g, '')) * (found[2] ? 1000 : 1)
  return n >= 1000 && n <= 100000 ? n : null
}

const MONTHS = [
  /^(?:январ|кантар|jan)/,
  /^(?:феврал|акпан|feb)/,
  /^(?:март|наурыз|mar(?:ch)?$)/,
  /^(?:апрел|сауир|apr)/,
  /^(?:ма[йяе]$|мамыр|may$)/,
  /^(?:июн|маусым|jun)/,
  /^(?:июл|шилде|jul)/,
  /^(?:август|тамыз|aug)/,
  /^(?:сентябр|кыркуйек|sep)/,
  /^(?:октябр|казан|oct)/,
  /^(?:ноябр|караша|nov)/,
  /^(?:декабр|желтоксан|dec)/,
]
// The same days as «До Нового года», «До лета» for a goal with a date.
const SEASONS = [
  [/^нового$/, [0, 1]],
  [/^(?:весны|spring)$/, [2, 1]],
  [/^(?:лета|summer)$/, [5, 1]],
  [/^(?:осени|autumn)$/, [8, 1]],
]
const monthOf = (word) => MONTHS.findIndex((p) => p.test(word))
const two = (n) => String(n).padStart(2, '0')
// The last day that a line names: "до 15 марта", "до конца мая", "15 мамырға дейін", "until June 1", "до
// 01.05". The nearest such day after today, or null.
export function untilIn(text, today) {
  const line = low(text)
  const next = (month, day) => {
    const year = Number(today.slice(0, 4))
    const date = (y) => `${y}-${two(month + 1)}-${two(day || new Date(y, month + 1, 0).getDate())}`
    const real = (d) => datesFrom(d, 1)[0] === d
    return [date(year), date(year + 1)].find((d) => d > today && real(d)) ?? null
  }
  const before =
    /(?:^|\s)(?:до|по|until|till|through)\s+(конца\s+|(?:the\s+)?end of\s+)?(?:(\d{1,2})\s+)?(\p{L}+)(?:\s+(\d{1,2})(?!\d))?/gu
  for (const [, end, day, word, late] of line.matchAll(before)) {
    const month = monthOf(word)
    if (month >= 0) return next(month, end ? 0 : Number(day ?? late ?? 1))
    const [, season] = SEASONS.find(([words]) => words.test(word)) ?? []
    if (season) return next(...season)
  }
  const dotted = /(?:^|\s)(?:до|until)\s+(\d{1,2})[./](\d{1,2})(?!\d)/u.exec(line)
  if (dotted && dotted[2] >= 1 && dotted[2] <= 12) return next(dotted[2] - 1, Number(dotted[1]))
  const kazakh = /(?:(\d{1,2})\s+)?(\p{L}+)(\s+(?:айынын\s+)?(?:сонына|аягына))?\s+дейин/u.exec(line)
  const month = kazakh ? monthOf(kazakh[2]) : -1
  if (month >= 0) return next(month, kazakh[3] ? 0 : Number(kazakh[1] ?? 1))
  return null
}
