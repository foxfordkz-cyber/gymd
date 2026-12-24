// What a question says about the goal of the weight and its date, in any order of words: «63 кг к 1 мая»,
// «сдвинь дату на июнь», «жазға дейін 63 кг». The text comes in small letters, Kazakh ones written as Russian ones.
// Every word has to be known here, otherwise it is another question.
import { shift } from './day.js'

// --- a day in words ---

const MONTHS = [
  'янв|кантар',
  'фев|акпан',
  'март|наурыз',
  'апр|сауир',
  'ма[йяюе]|мамыр',
  'июн|маусым',
  'июл|шилде',
  'авг|тамыз',
  'сент|кыркуйек',
  'окт|казан',
  'нояб|караша',
  'дек|желтоксан',
].map((words) => RegExp(`^(?:${words})[а-я]*$`))
// The same days as the buttons of the goal page.
const SEASONS = [
  [/^(?:весн[а-я]+|коктем[а-я]*)$/, 3],
  [/^(?:лет[ауо]м?|жаз(?:га|да|дын|гы))$/, 6],
  [/^(?:осен[а-я]+|куз[а-я]*)$/, 9],
  [/^(?:зим[а-я]+|кыс[а-я]*)$/, 12],
]
const UNITS = [
  [/^(?:дн[а-я]+|день|кун[а-я]*)$/, 1],
  [/^(?:недел[а-я]+|апта[а-я]*)$/, 7],
  [/^(?:месяц[а-я]*|ай(?:да|дан|га|дын)?)$/, 'month'],
  [/^(?:год[а-я]*|лет|жыл(?:да|дан|га)?)$/, 'year'],
]
const COUNT = {
  ...{ один: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, полтора: 1.5 },
  ...{ бир: 1, еки: 2, уш: 3, торт: 4, бес: 5, алты: 6, жарты: 0.5 },
}
const numberIn = (word) => COUNT[word] ?? (/^\d{1,3}$/.test(word ?? '') ? Number(word) : null)

// The words of a day are taken out: { when, left }. `when` is one of { month, day, end, middle, year },
// { ahead: [count, unit] }. `moves`: «на месяц», «бір айға» is a step from another day.
export function dayIn(words) {
  const left = [...words]
  const take = (at, many, when) => {
    // «К», «до», «через» belong to the day.
    let from = at
    while (/^(?:к|ко|до|на|за|в|через|уже|самого)$/.test(left[from - 1] ?? '')) from--
    const lead = left.slice(from, at)
    left.splice(from, at - from + many)
    // «Мамырга дейин», «3 айдан кейин»
    if (/^(?:дейин|шейин|кейин|карай|ишинде)$/.test(left[from] ?? '')) lead.push(left.splice(from, 1)[0])
    const moves = when.ahead && (lead.includes('на') || /(?:га|ге)$/.test(words[at + many - 1]))
    return { when: { ...when, ...(moves && { moves }) }, left }
  }
  for (const [at, word] of words.entries()) {
    const date = /^(\d{1,2})\.(\d{1,2})(?:\.(20\d\d))?$/.exec(word)
    // «62.5» and «30.5 кг» are weights.
    const isDate = date?.[1] <= 31 && date[2] >= 1 && date[2] <= 12 && !/^к/.test(words[at + 1] ?? '')
    if (isDate)
      return take(at, 1, { month: Number(date[2]), day: Number(date[1]), year: Number(date[3]) || null })
    const month = MONTHS.findIndex((name) => name.test(word)) + 1
    if (month) {
      const day = /^\d{1,2}$/.test(words[at - 1] ?? '') ? Number(words[at - 1]) : null
      const part = /^(?:конц[ауе]|середин[аыеу])$/.exec(words[at - 1] ?? '')?.[0]
      const after = /^(?:аяг|сон|соны|ортас)[а-я]*$/.exec(words[at + 1] ?? '')?.[0]
      const year = /^20\d\d$/.test(words[at + 1] ?? '') ? Number(words[at + 1]) : null
      return take(day || part ? at - 1 : at, 1 + !!(day || part) + !!(year || after), {
        ...{ month, day, year },
        ...(/^конц/.test(part ?? '') || /^(?:аяг|сон)/.test(after ?? '') ? { end: true } : {}),
        ...(/^серед/.test(part ?? '') || /^ортас/.test(after ?? '') ? { middle: true } : {}),
      })
    }
    const season = SEASONS.find(([name]) => name.test(word))
    if (season) return take(at, 1, { month: season[1] })
    if (/^(?:нов[а-я]+|жана)$/.test(word) && /^(?:год[а-я]*|жыл[а-я]*)$/.test(words[at + 1] ?? ''))
      return take(at, 2, { month: 1 })
    if (/^полгода$/.test(word)) return take(at, 1, { ahead: [6, 'month'] })
    if (/^полмесяца$/.test(word)) return take(at, 1, { ahead: [15, 1] })
    const unit = UNITS.find(([name]) => name.test(word))?.[1]
    if (unit) {
      const count = numberIn(words[at - 1])
      if (count) return take(at - 1, 2, { ahead: [count, unit] })
      if (/^(?:через|за|на)$/.test(words[at - 1] ?? '')) return take(at, 1, { ahead: [1, unit] })
    }
  }
  return null
}

const two = (n) => String(n).padStart(2, '0')
const lastDay = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate()
function monthsOn(date, count) {
  const [year, month, day] = date.split('-').map(Number)
  const all = year * 12 + month - 1 + count
  const [y, m] = [Math.floor(all / 12), (all % 12) + 1]
  return `${y}-${two(m)}-${two(Math.min(day, lastDay(y, m)))}`
}
// The next such day after `today`, or `from` moved by a time. Null when there is no such day.
export function dateOf({ month, day, end, middle, year, ahead }, today, from = today) {
  if (ahead) {
    const [count, unit] = ahead
    if (typeof unit === 'number') return shift(from, Math.round(count * unit))
    const months = count * (unit === 'year' ? 12 : 1)
    return shift(monthsOn(from, Math.floor(months)), Math.round((months % 1) * 30))
  }
  const now = Number(today.slice(0, 4))
  for (const y of year ? [year] : [now, now + 1]) {
    const on = end ? lastDay(y, month) : middle ? 15 : (day ?? 1)
    if (on < 1 || on > lastDay(y, month)) return null
    const date = `${y}-${two(month)}-${two(on)}`
    if (date > today) return date
  }
  return null
}

// --- the question ---

const SMALL =
  /^(?:я|мне|меня|мой|моя|мою|моей|у|от|эт[ауо]|этой|ли|бы|а|и|да|ну|вот|так|уже|еще|сейчас|теперь|сегодня|пожалуйста|плиз|пж|к|ко|до|на|в|во|с|со|по|за|или|вообще|просто|примерно|хотя|чтобы?|быть|буду|стать|весить|вешу|давай|давайте|пусть|тогда|лучше|мен|маган|менин|енди|гой|гана|екен|мумкин|бойынша|деген|ма|ме|ба|бе|па|пе|дейин|карай|шейин|сон)$/
const WANT =
  /^(?:хочу|хочется|хотела?|надо|нужно|мечтаю|планирую|болгым|болайын|болсын|келеди|керек|калаймын)$/
const SET =
  /^(?:поставь|поставить|постав|сделай|сделать|задай|измени|изменить|поменяй|поменять|новая|новую|запиши|перенеси|перенести|перенос|сдвинь|сдвинуть|передвинь|отодвинь|подвинь|кой|койшы|койып|ауыстыр|озгерт|жылжыт|кошир|жаса)$/
const MOVE =
  /^(?:перенеси|перенести|перенос|сдвинь|сдвинуть|передвинь|отодвинь|подвинь|жылжыт|кошир|позже|позднее|раньше|кейинге|кейин)$/
const DROP = /^(?:убери|убрать|удали|удалить|сними|снять|отмени|отменить|без|алып|таста|ошир|жок)$/
const AIM = /^(?:цел[а-я]+|максат[а-я]*)$/
const DATE = /^(?:дат[а-я]+|срок[а-я]*|дедлайн[а-я]*|мерзим[а-я]*|кун(?:и|ы|ди|ды)?[а-я]{0,3})$/
const WEIGHT = /^(?:вес[ауео]?|весом|салма[кг][а-я]*|кг|кило[а-я]*)$/
const LESS =
  /^(?:похудеть|похудею|худеть|сбросить|скинуть|потерять|убрать|минус|уйти|арыктау|арыктагым|арыктайын|тастау|тастагым|тастайын|азайту)$/
const MORE =
  /^(?:набрать|прибавить|добрать|поправиться|вырасти|плюс|косу|косып|косайын|коскым|толыгу|толыккым)$/
const REACH =
  /^(?:успею|успеем|успеваю|успеть|дойду|дойти|дотяну|доберусь|приду|достигну|достичь|буду|реально|реальна|возможно|получится|смогу|можно|выйдет|отстаю|отстала?|опережаю|иду|когда|улгерем[а-я]*|жетем[а-я]*|жете|алам(?:ын)?|бола|болады|кашан|калдым|калып)$/
const ASKS =
  /^(?:успею|успеем|успеваю|успеть|дойду|дотяну|доберусь|приду|достигну|реально|реальна|возможно|получится|смогу|можно|выйдет|отстаю|отстала?|опережаю|когда|улгерем[а-я]*|жетем[а-я]*|кашан)$/
// «Успею?» alone is about the goal, «можно?» or «когда?» alone is not.
const SURE = (words) =>
  words.some((word) => /^(?:успе|дотян|дойд|дости|добер|отста|опереж|улгер|жетем)/.test(word)) ||
  (words.includes('когда') && words.includes('буду'))
const OWN = [SMALL, WANT, SET, MOVE, DROP, AIM, DATE, WEIGHT, LESS, MORE, REACH]

const value = (text) => Number(text.replace(',', '.'))
// { kind: 'way', ask, when, weight, change } or null. `ask` is `set`, `date`, `drop` or `reach`. `last` is what the
// answer before was about: after a question about the goal «а к июню?» is enough.
export function goalWords(said, last = null) {
  // «Не хочу 63 к маю», «не ставь цель».
  if (/(?:^| )не (?:хочу|надо|нужно|ставь|буду|переноси|меняй)(?: |$)/.test(said)) return null
  const spaced = said
    .replace(/(\d)[ ]?(кг|кило)/g, '$1 $2')
    .replace(/(^|\s)[-−–] ?(?=\d)/g, '$1минус ')
    .replace(/(^|\s)\+ ?(?=\d)/g, '$1плюс ')
    .replace(/(\d)-?(?:го|ого|му|е)(?= )/g, '$1')
    .replace(/(\d),(?=\d)/g, '$1.')
  const words = spaced.match(/\d+(?:\.\d+)*|\p{L}+/gu) ?? []
  if (!words.length || words.length > 14) return null
  const day = dayIn(words)
  const left = day?.left ?? words
  const numbers = left.filter((word) => /^\d/.test(word))
  const others = left.filter((word) => !/^\d/.test(word))
  if (numbers.length > 1 || !others.every((word) => OWN.some((list) => list.test(word)))) return null
  const has = (list) => others.some((word) => list.test(word))
  const goalTalk = ['way', 'weight', 'goal'].includes(last?.kind)
  const n = numbers.length ? value(numbers[0]) : null
  const when = day?.when ?? null
  const base = { kind: 'way', when, weight: null, change: null }

  if (n != null) {
    // «Похудеть на 5», «минус 5», but «похудеть до 65».
    const at = left.findIndex((word) => /^\d/.test(word))
    const until = /^(?:до|к)$/.test(left[at - 1] ?? '')
    const way = has(LESS) ? -1 : has(MORE) ? 1 : 0
    const part = n > 0 && n < 30 && way && !until
    if (!part && !(n >= 30 && n <= 300)) return null
    const is = { ...base, ...(part ? { change: way * n } : { weight: n }) }
    if (has(ASKS) && !has(SET) && !has(WANT))
      return when || goalTalk || has(AIM) || has(WEIGHT) || SURE(others) ? { ...is, ask: 'reach' } : null
    if (last?.kind === 'way' && /^(?:а|ал) /.test(said)) return { ...is, ask: 'set' }
    // A weight without a date stays a record of today unless a goal is named.
    return when || has(AIM) || has(LESS) || has(MORE) || (has(WANT) && has(WEIGHT))
      ? { ...is, ask: 'set' }
      : null
  }
  if (has(LESS) || has(MORE)) return null
  if (has(DROP) && has(DATE)) return { ...base, ask: 'drop' }
  if (when && (has(MOVE) || has(SET)) && (has(DATE) || has(AIM) || goalTalk))
    return { ...base, ask: 'date', back: has(/^раньше$/) }
  if (has(ASKS)) {
    const subject = has(AIM) || has(WEIGHT) || goalTalk || SURE(others)
    return subject || (when && has(/^(?:реальн[оа]|раньше|позже)$/)) ? { ...base, ask: 'reach' } : null
  }
  // «А к июню?», «давай к июлю» after an answer about the goal, or a wish.
  if (when && others.some((word) => /^давай/.test(word))) return { ...base, ask: 'date' }
  return when && goalTalk && !when.ahead ? { ...base, ask: 'reach' } : null
}
