// «Съела бургер, если потом фри, хватит или нельзя?»: what was eaten, what is wanted, and whether to write it
// down. The words around the foods are a short list. A word that is not on it goes to the reader of foods, and
// what the reader does not know either makes the whole sentence one for Claude.

const list = (words) => new Set(words.split(' '))
// Before the foods in Russian, after them in Kazakh.
const ATE = list(
  'съел съела сьел сьела сел поел поела ел ела выпил выпила пил пила скушал скушала кушал кушала перекусил перекусила слопал слопала ' +
    'навернул навернула умял умяла закинул закинула схомячил схомячила позавтракал позавтракала пообедал пообедала поужинал поужинала',
)
const ATE_AFTER = list('жедим иштим жеппин ишиппин жеп ишип')
const WANTS = list(
  'можно могу влезет влезает хватит хочу хочется буду если съем сьем поем возьму выпью съесть сьесть поесть взять выпить навернуть слопать закинуть норм нормально стоит пойдет ' +
    'нельзя жесем ишсем алсам жеуге ишуге бола болады болама жегим ишким болар келеди',
)
// They belong to what comes next only when something is asked.
const LATER = list('потом затем теперь еще ище исчо тогда тагы енди кейин сосын')
const WRITE = list('запиши записать записывай запишите добавь внеси занеси отметь жаз жазып жазшы')
const FILL = list(
  'я мне уже тоже ну вот щас сейчас сегодня только ли это то бы же просто пожалуйста плиз будет было маган бугин казир гана ма ме ба бе па пе ' +
    'екен ше шыгар кой койдым алдым коймен койшы рахмет ок окей ладно туда сверху ' +
    'его ее их осыны соны оны',
)
// Between two foods they stay for the reader, elsewhere they say nothing. «Мен» is «and» or «I».
const JOINTS = list('и да та де те мен пен бен')
// With one of these the sentence asks something else.
const STOP = list(
  'не без вместо кроме или лучше каждый каждую каждое перед после до сколько почему зачем что чем как какой какая какие когда где кому ' +
    'рецепт приготовить заменить вредно полезно ребенку ребенок собаке мужу жене никогда ничего все всегда вообще утра ночь ночью вес кг ' +
    'емес орнына немесе алде неше канша неге калай кашан кандай кайсысы кайсы',
)
const PHRASES =
  /(?:хватит или нельзя|или нельзя|или хватит|или нет|или (?:уже )?(?:перебор|много)|не (?:слишком )?много(?: ли)?|не перебор(?: ли)?|(?:это |уже )?(?:много|перебор)|выйду за норму|перебор будет|будет (?:много|перебор)|норма (?:болады|бола) ма|коп пе|коп болмай ма|только что|после (?:этого|того|него|нее|них)|и вс[её]|вс[её] нормально|все в порядке|бола ма|болады ма|коп емес пе)(?![а-я])/g
const MEALS = [
  ['Завтрак', /(?:на |в )?завтрак(?:е|ом)?|утром|танертен(?:ги аска)?|тангы ас(?:та|ка)?/],
  ['Обед', /(?:на |в )?обед(?:е|ом)?|днем|туски ас(?:та|ка)?|тусте/],
  ['Ужин', /(?:на |в )?ужин(?:е|ом)?|вечером|кешки ас(?:та|ка)?|кешке|кешкисин/],
  ['Перекус', /(?:на |в )?перекус(?:е|ом)?/],
]
const PAST = [
  [2, /позавчера/],
  [1, /вчера|кеше/],
]
const TOKEN = /\d+(?:[.,]\d+)?|\p{L}+(?:-\p{L}+)*|[^\s\p{L}\d]/gu
const word = (token) => /^\p{L}/u.test(token)

const BOTH =
  /^(?:а |и |ал |если )*(?:съем |сьем )?(?:оба|обе|и то и другое|вместе|все вместе|екеуин|екеуи|барин|бирге)(?: сразу| вместе| бирге| де| можно| съесть| съем| жесем| жеуге| бола| ма)*$/
const HALF =
  /^(?:а |ал |если )*(?:половин[ау]|половинку|полпорции|жартысын|жартысы)(?: можно| съем| жесем| бола| ма)*$/
const NOTE =
  /^(?:да |ок |иа )?(?:запиши|записывай|запиши (?:оба|обе|это|все|их)|беру|жазып кой|екеуин (?:де )?жаз(?:ып кой)?|жаз)$/

export function eatWords(text, plain, read, last = null) {
  const spoken = plain(text).replace(/[?!.…\s]+$/u, '')
  const before = last?.wanted?.length ? last : null
  if (before) {
    if (NOTE.test(spoken))
      return {
        kind: 'write',
        rows: [...(before.eaten ?? []), ...before.wanted],
        meal: null,
        ago: 0,
        rest: [],
      }
    if (HALF.test(spoken))
      return {
        kind: 'eat',
        eaten: before.eaten ?? [],
        wanted: before.wanted.map((row) => ({ ...row, grams: Math.round(row.grams / 2) })),
        rest: [],
      }
    if (BOTH.test(spoken) && (before.asked ?? before.wanted).length > 1)
      return { kind: 'eat', eaten: before.eaten ?? [], wanted: before.asked ?? before.wanted, rest: [] }
  }

  // The letters keep their places, so what is left is cut out of the words of the person.
  const blank = (part) => ' '.repeat(part.length)
  let said = plain(text)
  const asks = /\?\s*$/.test(text)
  let judged = false
  said = said.replace(PHRASES, (part) => {
    judged = true
    return /после|только что/.test(part) ? blank(part) : '?' + ' '.repeat(part.length - 1)
  })
  // A whole word, without looking behind: an old Safari cannot read such an expression.
  const whole = (words) => RegExp(`(^|[^а-я])(${words.source})(?![а-я])`)
  const has = (words) => whole(words).test(said)
  const without = (words) => said.replace(whole(words), (_, before, part) => before + blank(part))
  let meal = null
  for (const [name, words] of MEALS) {
    if (!has(words)) continue
    meal ??= name
    said = without(words)
  }
  let ago = 0
  for (const [days, words] of PAST) {
    if (!has(words)) continue
    ago = days
    said = without(words)
    break
  }

  const clauses = []
  let now = null
  const open = (kind = null) => clauses.push((now = { kind, late: false, link: false, parts: [] }))
  open()
  let write = false,
    first = null
  for (const found of said.matchAll(TOKEN)) {
    const [token] = found
    const place = [found.index, found.index + token.length]
    if (!word(token)) {
      if (/^[,.;?!:]$/.test(token)) {
        if (now.parts.length || now.kind) open()
      } else now.parts.push(place)
      continue
    }
    if (STOP.has(token)) return null
    first ??= token
    if (WRITE.has(token)) write = true
    else if (ATE.has(token)) {
      if (now.parts.length && now.kind) open()
      now.kind = 'ate'
    } else if (ATE_AFTER.has(token)) {
      now.kind = 'ate'
      open()
    } else if (WANTS.has(token)) {
      if (now.kind === 'ate') open()
      now.kind = 'want'
    } else if (LATER.has(token)) {
      if (now.parts.length) open()
      now.late = true
    } else if (['а', 'но', 'ал', 'бирак'].includes(token)) {
      if (now.parts.length) open()
      now.link = true
    } else if (JOINTS.has(token)) {
      if (now.parts.length) now.parts.push(place)
    } else if (!FILL.has(token)) now.parts.push(place)
  }

  // «Фри ещё влезет?»: the verb after the food belongs to it.
  clauses.forEach((clause, i) => {
    const next = clauses[i + 1]
    if (!clause.kind && clause.parts.length && next?.kind === 'want' && !next.parts.length)
      clause.kind = 'want'
  })

  const wanting = clauses.some(({ kind }) => kind === 'want')
  const asked = asks || judged || wanting || ['а', 'ал'].includes(first)
  const eaten = [],
    wanted = [],
    rest = []
  let kind = null
  for (const clause of clauses) {
    const own = clause.kind ?? (asked && (clause.late || clause.link) ? 'want' : null)
    kind = own ?? (kind === 'ate' ? 'ate' : asked && !write ? 'want' : 'ate')
    const words = phrase(text, said, clause.parts)
    if (!words) continue
    const is = read(words)
    rest.push(...is.rest)
    ;(kind === 'want' ? wanted : eaten).push(...is.rows)
  }
  if (!eaten.length && !wanted.length && !rest.length) {
    // «Можно мне это сегодня?» after «Сколько калорий в плове?»
    if (!before || !wanting || ago) return null
    return { kind: 'eat', eaten: before.eaten ?? [], wanted: before.wanted, rest: [], sure: true }
  }
  if (ago && (wanted.length || !eaten.length)) return null
  // «Самса» alone asks as well, «съела самсу» tells.
  const told = write || clauses.some((clause) => clause.kind === 'ate')
  // The sentence is about eating even when the food in it is unknown.
  const sure = told || wanting
  if (!wanted.length && (told || !eaten.length))
    return { kind: told ? 'write' : 'eat', rows: eaten, meal, ago, rest, wanted: [], eaten, sure }
  if (write) return { kind: 'write', rows: [...eaten, ...wanted], meal, ago, rest, sure }
  if (!wanted.length) wanted.push(...eaten.splice(0))
  // «А мороженое?» after a yes comes on top of what was asked before. After «выше нормы» it stands instead of
  // it, «ещё мороженое» and «и мороженое» never do.
  if (before && !eaten.length && spoken.length < 40) {
    const more = !before.over || /^(?:и|еще|ище|тагы|плюс|вместе с) /.test(spoken)
    return {
      kind: 'eat',
      eaten: before.eaten ?? [],
      wanted: more ? [...before.wanted, ...wanted] : wanted,
      // For «оба вместе».
      asked: [...(before.asked ?? before.wanted), ...wanted].slice(-6),
      ...{ rest, sure: true },
    }
  }
  return { kind: 'eat', eaten, wanted, rest, sure }
}

// The words of a clause in one piece. A joint at its edge joins nothing.
function phrase(text, said, parts) {
  const list = [...parts]
  const loose = ([from, to]) => /^(?:и|да|та|де|те|мен|пен|бен|[-–—+/])$/.test(said.slice(from, to))
  while (list.length && loose(list.at(-1))) list.pop()
  while (list.length && loose(list[0])) list.shift()
  let out = ''
  list.forEach(([from, to], i) => {
    const gap = i ? text.slice(list[i - 1][1], from) : ''
    out += (i ? (/^\s*$/.test(gap) ? gap.slice(0, 1) : ' ') : '') + text.slice(from, to)
  })
  return out.trim()
}
