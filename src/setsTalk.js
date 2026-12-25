// «Почему мне тяжело жим?», «что вчера не вышло?»: answers from the marks under the sets. Only what is written
// down is said, and what the next training asks for comes from the same place as on its page.
import { findExercise, inSeconds } from './catalog.js'
import { fmt, lasting, num, shift } from './day.js'
import { effort, outOf, passed, setMark, workingSets } from './feel.js'
import { exercise, strengthNames, strengthProgress, targets } from './lifting.js'
import { PLACES, mustRest, painNow } from './wellbeing.js'

// --- the question ---

const FAIL =
  /(?:^| )(?:не (?:вышл[аои]|вышел|выход[а-я]+|получил[а-я]+|получа[а-я]+|пошел|пошл[аои]|смогла?|доделала?|дожала?|дотянула?|осилила?|ид[еу]т)|шыкпа[а-я]*|жасай алма[а-я]*)(?= |$)/
const HARD = /(?:^| )(?:тяжел[а-я]*|тяжко|трудн[а-я]*|сложн[а-я]*|ауыр|киын)(?= |$)/
const EASY = /(?:^| )(?:легк[а-я]*|легче|женил)(?= |$)/
const WHY = /(?:^| )(?:почему|отчего|неге|неликтен)(?= |$)/
const WHEN = [
  [/(?:^| )(?:позавчера)(?= |$)/, 2],
  [/(?:^| )(?:вчера|на вчерашней тренировке|кеше)(?= |$)/, 1],
  [/(?:^| )(?:сегодня|бугин)(?= |$)/, 0],
  [
    /(?:^| )(?:(?:в|на) (?:прошл|последн)[а-я]+ (?:раз|тренировк[а-я]+)|(?:откен|сонгы) (?:жолы|рет|жаттыгу[а-я]*))(?= |$)/,
    'last',
  ],
]
const TRAINING =
  /(?:^| )(?:упражнени[а-я]*|тренировк[а-я]*|подход[а-я]*|да[её]тся|даются|ид[еу]т|где|жаттыгу[а-я]*)(?= |$)/
const ASKS = /(?:^| )(?:что|че|чо|где|как(?:ие|ое|ой)|не|кай|кандай)(?= |$)/
const SMALL =
  /^(?:я|мне|меня|у|мой|мои|что|че|чо|это|так|а|и|ну|в|во|на|при|из|стал[аои]?|был[аои]?|есть|ид[еу]т|да[её]тся|даются|делать|сделать|сейчас|вообще|всегда|где|как(?:ие|ое|ой)|упражнени[а-я]*|тренировк[а-я]*|подход[а-я]*|маган|менде|мен|не|кай|кандай|болды|болып|жатыр|жур|кетти|тур|екен|жаттыгу[а-я]*)$/

// { kind: 'sets', ask: 'why' | 'failed' | 'hard' | 'easy', name, ago } or null.
export function setsWords(said) {
  if (/\d/.test(said)) return null
  const plain = said
    .replace(/[,.:;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const asked = [
    ['failed', FAIL],
    ['hard', HARD],
    ['easy', EASY],
  ].find(([, words]) => words.test(plain))
  if (!asked) return null
  const [ask, words] = asked
  const when = WHEN.find(([name]) => name.test(plain))
  const left = [words, WHY, when?.[0]].reduce((all, one) => (one ? all.replace(one, ' ') : all), plain)
  const name = left
    .split(' ')
    .filter((word) => word && !SMALL.test(word))
    .join(' ')
  const why = WHY.test(plain)
  if (name) {
    const about = why || /(?:^| )(?:ид[еу]т|да[её]тся|даются)(?= |$)/.test(plain)
    return ask !== 'easy' && about ? { kind: 'sets', ask: 'why', name } : null
  }
  // «Мне тяжело» alone is no question about sets.
  if (!(ASKS.test(plain) && (when || TRAINING.test(plain)))) return null
  return { kind: 'sets', ask, ago: when?.[1] ?? null }
}

// --- the answer ---

// «Подтягиваний» is «Подтягивания»: the names of the diary first, then those that the site knows.
export function named(words, items) {
  const said = exercise(words)
    .split(' ')
    .filter((word) => word.length > 2)
    .map((word) => word.slice(0, Math.max(4, Math.min(7, word.length - 2))))
  if (!said.length) return null
  const fits = (name) => said.every((word) => exercise(name).includes(word))
  return strengthNames(items).find(fits) ?? findExercise(words)?.name ?? null
}

const about = { kind: 'sets' }
const say = (head, text = [], more = {}) => ({
  ...{ card: null, head, text: text.filter(Boolean), about },
  next: ['Что тренировать сегодня?', 'Какие мышцы отстают?'],
  ...more,
})
const HOW = 'После подхода можно отметить: легко, в самый раз, тяжело или не вышло.'
const names = (rows, most = 3) => [...new Set(rows.map(({ name }) => name))].slice(0, most).join(', ')
const card = (rows) => ({ kind: 'sets', of: rows.map(({ date, name }) => ({ date, name })) })
const has = (row, marks) => workingSets(row).some((set) => marks.includes(setMark(set)))
const trained = (items, today) =>
  items.filter((e) => e.type === 'workouts' && e.date <= today && workingSets(e).some(passed))

// What the marks make of the next training. The numbers wait on its page, here stands the way.
const NEXT = {
  more: 'В следующий раз можно чуть больше.',
  same: 'В следующий раз столько же, пока не станет легче.',
  less: 'В следующий раз подходов столько же, а повторов меньше.',
  easier: 'В следующий раз будет на шаг легче.',
  rest: 'Пока телу нужен отдых, больше прошлого раза не нужно.',
}
function ahead({ goals, items, today }, name, sets) {
  const careful = mustRest(items, goals.ease, today)
  return NEXT[targets(items, shift(today, 1), name, sets, undefined, careful)[0]?.by] ?? null
}

// What is written down about the days of a hard set. Said as something that may be the reason.
function reasons({ goals, items, today }, name) {
  const { sessions } = strengthProgress(items, name)
  const [now, before] = [sessions.at(-1), sessions.at(-2)]
  if (!now) return []
  const gap = before && Math.round((Date.parse(now.date) - Date.parse(before.date)) / 864e5)
  const slept = items.findLast((e) => e.type === 'sleep' && e.date === now.date)?.hours
  const pain = painNow(items, goals.ease, today)?.place
  return [
    pain &&
      `Недавно отмечена боль: ${PLACES[pain].name.toLowerCase()}. Через боль тренироваться не нужно.`,
    before?.best.kg > 0 &&
      now.best.kg > before.best.kg &&
      `Вес вырос с ${num(before.best.kg)} до ${num(now.best.kg)} кг, к нему нужно привыкнуть.`,
    slept > 0 && slept < 6.5 && `Сон в тот день был ${num(slept)} ч, сил от этого меньше.`,
    gap > 13 && `До этого был перерыв ${gap} дней, силы вернутся.`,
  ].filter(Boolean)
}

function why({ name: words }, diary) {
  const { items, today } = diary
  const name = named(words, items)
  if (!name) return null
  const rows = trained(items, today).filter((row) => exercise(row.name) === exercise(name))
  if (!rows.length)
    return say(`«${name}» пока не записано.`, ['После первой тренировки здесь будет видно, как идёт.'])
  const is = effort(items, name, today)
  const date = rows.reduce((last, row) => (row.date > last ? row.date : last), '')
  const own = rows.filter((row) => row.date === date)
  const known = reasons(diary, name)
  const more = { card: card(own) }
  if (!is?.marked) return say('Отметок к подходам пока нет.', [known[0], HOW], more)
  const { last, failedInRow } = is
  const timed = inSeconds(own[0])
  const did =
    last &&
    (timed ? `${lasting(last.did)} из ${lasting(last.aim)}` : outOf({ reps: last.did, aim: last.aim }))
  const head =
    failedInRow > 1
      ? failedInRow === 2
        ? 'Вышло не всё два раза подряд.'
        : 'Вышло не всё несколько раз подряд.'
      : last
        ? `В прошлый раз вышло ${did}.`
        : is.hard > 0
          ? 'Часть подходов отмечена как тяжёлая.'
          : 'По отметкам идёт нормально.'
  const tough = last || is.hard > 0
  return say(head, [tough && known[0], ahead(diary, name, workingSets(own[0]).length)], more)
}

const NOT_TRAINED = [
  'Сегодня тренировка не записана.',
  'Вчера тренировка не записана.',
  'Позавчера тренировка не записана.',
]
function onDay({ ask, ago }, diary) {
  const { items, today } = diary
  const all = trained(items, today)
  if (!all.length)
    return say('Тренировок пока нет.', ['После первой здесь будет видно, что идёт легко, а что тяжело.'])
  const latest = all.reduce((last, row) => (row.date > last ? row.date : last), '')
  const date = typeof ago === 'number' ? shift(today, -ago) : latest
  const rows = all.filter((row) => row.date === date)
  if (!rows.length)
    return say(NOT_TRAINED[ago], [`Последняя была ${fmt(latest)}.`], {
      next: ['Что не вышло на последней тренировке?'],
    })
  const marked = rows.filter((row) => row.setsData.some(setMark))
  const found = rows.filter((row) => has(row, ask === 'failed' ? ['failed'] : ['hard', 'failed']))
  if (found.length) {
    const [first] = found
    const stopped = first.setsData.filter((set) => setMark(set) === 'failed')
    const howFar = (set) =>
      inSeconds(first) ? `${lasting(set.reps ?? 0)} из ${lasting(set.aim)}` : outOf(set)
    return say(
      ask === 'failed' && found.length === 1
        ? `«${first.name}»: ${stopped.map(howFar).join(', ')}.`
        : ask === 'failed'
          ? `Вышло не всё: ${names(found)}.`
          : `Тяжело было: ${names(found)}.`,
      [ahead(diary, first.name, workingSets(first).length)],
      {
        card: card(found),
        next: found.slice(0, 2).map(({ name }) => `Почему тяжело ${name.toLowerCase()}?`),
      },
    )
  }
  const open = rows.reduce((sum, row) => sum + workingSets(row).filter((set) => !passed(set)).length, 0)
  return say(
    open
      ? `Не сделано подходов: ${open}.`
      : ask === 'failed'
        ? 'Все подходы сделаны.'
        : 'Тяжёлых подходов нет.',
    [marked.length ? null : HOW],
    { card: card(rows) },
  )
}

// What is easy or hard in the last trainings of every exercise of a month.
function overall({ ask }, diary) {
  const { items, today } = diary
  const recent = trained(items, today).filter((row) => row.date > shift(today, -30))
  const latest = new Map(
    [...recent].sort((a, b) => a.date.localeCompare(b.date)).map((row) => [exercise(row.name), row]),
  )
  const seen = [...latest.values()]
    .map((row) => ({ row, is: effort(items, row.name, today) }))
    .filter(({ is }) => is?.marked)
  if (!seen.length) return say('Отметок к подходам пока нет.', [HOW])
  const part = ({ is }) => (ask === 'easy' ? is.easy : is.hard + is.failed)
  const found = seen.filter((one) => part(one) > 0.5).sort((a, b) => part(b) - part(a))
  const rows = found.slice(0, 4).map(({ row }) => row)
  if (!rows.length)
    return say(ask === 'easy' ? 'Слишком лёгких сейчас нет.' : 'Слишком тяжёлых сейчас нет.', [
      'Это по отметкам последних тренировок.',
    ])
  return say(
    ask === 'easy' ? `Легко идёт: ${names(rows)}.` : `Тяжело идёт: ${names(rows)}.`,
    [ahead(diary, rows[0].name, workingSets(rows[0]).length)],
    { card: card(rows) },
  )
}

export const setsAnswer = (asked, diary) =>
  asked.ask === 'why'
    ? why(asked, diary)
    : asked.ago == null && asked.ask !== 'failed'
      ? overall(asked, diary)
      : onDay(asked, diary)
