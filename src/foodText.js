// Reads a sentence about food, "я ел кашу 40г добрый день и 2 ломтика хлеба", in Russian or in Kazakh, without a
// connection. Every food and every number comes from the table, the dishes or the person's own products. What
// is not understood stays as it was written.
import { energy } from './nutrition.js'
import { dishShares, onPlate } from './micro.js'
import { believable } from './foodLimits.js'
import { NO_MISTAKE, isOrdinary } from './plainWords.js'
import { MOST, firstGrams, pieceOf, shortName, titleOf } from './plateFoods.js'
import { portions } from './foodPortions.js'
import { isRefused, isTelling, storyOf } from './foodStory.js'
import { inPlainLetters, isAdded, isNot, kazakhFoodAt, mistypedInKazakh } from './kazakhFoods.js'
import {
  ASK,
  ATE,
  BREADS,
  BUTTERED,
  BY_RECIPE,
  CHANGED,
  CHICKEN,
  COOKED,
  CUTS,
  DRINKS,
  DRY,
  FATTY,
  FILLED,
  FILLINGS,
  FOODS,
  FORMS,
  FROM,
  GLASS,
  KAZAKH_ONLY,
  LIQUIDS,
  MEATS,
  MEASURES,
  LAVASH,
  NEXT,
  NO_USUAL,
  NOT_INSIDE,
  NOT_THAT,
  NUMBERS,
  ON,
  OF_FOOD,
  OTHER,
  OWN_ENDING,
  PLAIN,
  RAW,
  SALADS,
  SIZE,
  SIZES,
  SKIP,
  SOUNDS,
  SOUPS,
  SPOON,
  SPOONS,
  TWINS,
  UNWEIGHED,
  WEIGHTS,
  SHARED,
  WHOLE,
  WITH,
  WITHOUT,
  isAside,
} from './foodWords.js'

const round = (n) => Math.round(n * 10) / 10

// Endings of Russian nouns and adjectives.
const ENDING =
  /^(?:[аяоеуюыиьй]|[еоаыия]й|[ое]ю|[ое]м|[ая]м|[ая]х|[ая]ми|[ое]в|ью|[ыи]м|[ыи]х|[ыи]ми|[ая]я|[ое]е|[ыи]е|[ое]го|[ое]му|[ую]ю|ь[яеиюё]|ь[ея][мв]|ьями|ьях)?$/
const lexicon = FOODS.flatMap(([food, words, more]) =>
  words.split('|').map((phrase) => ({
    food,
    ...more,
    words: phrase
      .split(' ')
      .map((word) => ({ stem: word.replace(/^.*=/, ''), whole: word.includes('=') })),
  })),
).sort((a, b) => b.words.length - a.words.length || b.words[0].stem.length - a.words[0].stem.length)
const singles = lexicon.filter(({ words }) => words.length === 1)
const guessed = singles.filter(({ strict }) => !strict)

const isWord = (word, { stem, whole }) =>
  whole ? word === stem : word.startsWith(stem) && ENDING.test(word.slice(stem.length))

// One wrong, missing, extra or swapped letter, two in a long word.
function apart(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return 9
  let before = [],
    last = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] !== b[j - 1]))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        row[j] = Math.min(row[j], before[j - 2] + 1)
    }
    ;[before, last] = [last, row]
  }
  return last[b.length]
}

// A letter that sounds alike is a smaller mistake than another one: "агурец", "памидор".
const sound = (text) =>
  text.replace(/[оеяэыдбгвзжъь]/g, (letter) => SOUNDS[letter]).replace(/(.)\1+/g, '$1')

// The food behind a word with a typing mistake, or nothing when two foods are equally near. A word is compared
// with hundreds of others, so the answer is kept.
const guesses = new Map()
function similar(word) {
  if (!guesses.has(word)) {
    if (guesses.size > 2000) guesses.clear()
    guesses.set(word, nearest(word))
  }
  return guesses.get(word)
}
// Foods of three letters: «мёт» sounds like «мёд» and «рисм» is «рисом» without a letter.
const short = guessed.filter(({ words: [{ stem }] }) => stem.length === 3)
const shortOne = (word) =>
  short.find(({ words: [{ stem }] }) =>
    word.length === 3
      ? sound(word) === sound(stem) && word[0] === stem[0]
      : word.replace(/м$/, '') === stem,
  )
const mistyped = (word) => {
  const right = mistypedInKazakh(word, apart)
  return right && foodAt([right], 0, true)
}
function nearest(word) {
  if (NO_MISTAKE.test(inPlainLetters(word))) return null
  if (word.length < 5) {
    const found = shortOne(word)
    if (found) return found
  }
  if (word.length < 4) return null
  let best = null,
    least = 9
  for (const entry of guessed) {
    const { stem, whole } = entry.words[0]
    if (stem.length < 4 || (word[0] !== stem[0] && sound(word[0]) !== sound(stem[0]))) continue
    const most = stem.length > 7 ? 2 : stem.length > 5 ? 1.5 : 1
    // The ending is not a mistake: the beginning of the word is compared with the stem.
    for (
      let size = whole ? word.length : stem.length - 1;
      size <= Math.min(word.length, stem.length + 1);
      size++
    ) {
      if (!whole && !ENDING.test(word.slice(size))) continue
      const start = word.slice(0, size)
      const alike = sound(start) === sound(stem)
      if (!alike && stem.length < 5 && size < stem.length && word.length > size) continue
      // «Творк»: one letter is missing and the next one sounds alike.
      const miss = alike
        ? 0.5
        : Math.min(apart(start, stem, most), 0.5 + apart(sound(start), sound(stem), 1))
      if (miss > most || (!alike && stem.length < 5 && miss >= 1 && word.length < 5)) continue
      if (miss < least || (miss === least && stem.length > best.words[0].stem.length)) {
        best = entry
        least = miss
      } else if (miss === least && best.food !== entry.food && stem.length === best.words[0].stem.length)
        best = { ...best, unsure: true }
    }
  }
  return best && !best.unsure ? best : null
}

const TOKEN =
  /(?<mix>[23]\s?в\s?1(?!\d)|7\s?-?\s?(?:up|ап)(?![a-zа-я]))|(?<half>(?:1\/[2-8]|2\/3|3\/4)(?![\d/])|[½¼¾⅓⅔])|(?:(?<low>\d+(?:[.,]\d+)?)\s?(?:[-–—−]|\.{2,3}|…)\s?)?(?<number>\d+(?:[.,]\d+)?)(?<percent>\s?%)?|(?<times>[*×✕])|(?<tbsp>(?:ст\.?\s?л(?:ож[а-я]*)?|столов[а-я]*\s+лож[а-я]*|ас\s+[қк]асы[қкғг][а-яі]*)\.?(?![а-яәғқңөұүһі]))|(?<tsp>(?:ч\.?\s?л(?:ож[а-я]*)?|чайн[а-я]*\s+лож[а-я]*|ш[аә]й\s+[қк]асы[қкғг][а-яі]*)\.?(?![а-яәғқңөұүһі]))|(?<scoop>мерн[а-я]*\s+лож[а-я]*)|(?<short>(?:гр?|кг|мл|л|шт)\.(?=\s*[а-яәғқңөұүһі\d(]))|(?<word>по-[а-я]+ски(?![а-я])|[a-zа-яәғқңөұүһі]+)|(?<open>[«“„"])|(?<close>[»”])|(?<sign>[,;.:\n+!?()&/])/gu
const HALVES = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3 }
const partOf = (text) => HALVES[text] ?? Number(text[0]) / Number(text[2])

// «100-150 г» is the middle of the two. «Яйца 2-100 г» and «200-1 шт» are two numbers with a dash between them.
const isRange = (low, high) =>
  low > 0 && high <= low * 5 && (high > low || (low >= 10 && high * 5 >= low))
const middle = (low, high) => Math.round((low + high) * 50) / 100
const numberIn = (text) => Number(text.replace(',', '.'))

function lettersOf(text) {
  const small = [...text].map((letter) => {
    const low = letter.toLowerCase()
    return low.length === letter.length ? low : letter
  })
  return small
    .join('')
    .replaceAll('ё', 'е')
    .replaceAll('ə', 'ә')
    .replace(/[a-zа-яәғқңөұүһі]+/g, (word) =>
      /[а-яәғқңөұүһі]/.test(word) ? word.replace(/[aceopxykmthbi]/g, (letter) => TWINS[letter]) : word,
    )
}

const measureOf = (word) => {
  const plain = inPlainLetters(word)
  return Object.keys(MEASURES).find((key) => MEASURES[key][0].test(plain))
}

// «Торт» is four without the letter of its own: "торт жумыртка". Beside a number, at the end and in a line
// with Kazakh letters it is a cake.
const isCake = (line, word, to) =>
  word === 'торт' && (/[әғқңөұүһі]/.test(line) || !/^ +[а-я]/.test(line.slice(to)))

// Words, amounts and signs, every one with its place in the text.
function tokensOf(text) {
  const line = lettersOf(text)
  const kazakh =
    /[әғқңөұүһі]/.test(line) ||
    /(?:^|[^а-я])(?:жед[иы]м|жеп|и[шч]т[иы]м|жеген|и[шч]кен|жемед[иы]м|и[шч]пед[иы]м|жане|тил[иы]м|еки|бир|жарты|касык|кесе|[мпб]ен|ет|нан(?:мен)?|сут(?:пен)?|шай|кант(?:пен)?|алма|балык|тауык|жумыртка|картоп|сорпа|ботка|куриш|кеше|танертен|тусте|кешке|[а-я]{3,}(?:[аеиоуыюя]мен|[кпстфхчшщ]пен|[бвгджзлмнр]бен))(?![а-я])/.test(
      line,
    )
  const tokens = []
  let quote = false
  for (const found of line.matchAll(TOKEN)) {
    const { mix, half, low, times, number, percent, tbsp, tsp, scoop, short, word } = found.groups
    const { open, close, sign } = found.groups
    const from = found.index
    const to = from + found[0].length
    const add = (token) => tokens.push({ from, to, ...token })
    // Straight quotes open and close with the same sign.
    if (open && !(quote && open === '"')) quote = true
    else if (open || close) quote = false
    else if (quote && word) add({ word, quoted: true })
    // «Кофе 3 в 1» and «7 up» are names, not three or seven of something.
    else if (mix) add({ word: mix.replace(/[\s-]/g, '').replace('ап', 'up') })
    else if (half) add({ number: partOf(half), part: true })
    else if (number) {
      const [first, last] = [low, number].map((text) => text && numberIn(text))
      const both = low && isRange(first, last)
      if (low && !both) add({ number: first, digits: true, to: from + low.length })
      const value = both ? middle(first, last) : last
      if (percent) add({ word: String(value).replace('.', ',') + '%', percent: value })
      else
        add({
          number: value,
          digits: true,
          // Two or three cups are cups and not two and a half litres.
          ...(both && { range: Number.isInteger(first) && Number.isInteger(last) }),
          dash: /[-–—−]\s*$/.test(line.slice(0, from)),
        })
    } else if (times) add({ word: 'x' })
    else if (tbsp || tsp || scoop) add({ measure: tbsp ? 'tbsp' : tsp ? 'tsp' : 'scoop', exact: true })
    else if (short) add({ measure: measureOf(short.slice(0, -1)) })
    else if (sign) add({ sign })
    else if (word) {
      const plain = inPlainLetters(word)
      const amount =
        !(KAZAKH_ONLY.test(plain) && !kazakh) && !isCake(line, word, to) && NUMBERS.get(plain)
      const joined = /^пол(?=[а-я]{3})/.test(word) && halfOf(word.slice(3))
      if (amount) add({ number: amount, word, said: true })
      else if (joined) {
        tokens.push({ from, to: from + 3, number: 0.5 })
        tokens.push({ from: from + 3, to, ...joined })
      } else {
        const measure = !OTHER.test(plain) && measureOf(word)
        add(measure ? { measure, word } : { word })
      }
    }
  }
  return { tokens, kazakh }
}

const isDigits = (token) => token?.digits && token.number > 0
// «От 100 до 150 г», «100 или 150 г», «100 г - 150 г», «100+50 г»: two numbers are one, and so are their units.
function twoNumbers(tokens) {
  const out = []
  for (let i = 0; i < tokens.length; i++) {
    const [a, b, c, d] = tokens.slice(i, i + 4)
    const between = isDigits(a) && isDigits(c) && /^(?:до|или|либо|не|немесе|я)$/.test(b.word)
    if (between && isRange(a.number, c.number)) {
      if (out.at(-1)?.word === 'от') out.pop()
      out.push({ ...c, from: a.from, number: middle(a.number, c.number), range: true })
      i += 2
    } else if (isDigits(a) && b?.sign === '+' && isDigits(c)) {
      out.push({ ...c, from: a.from, number: a.number + c.number })
      i += 2
    } else if (
      isDigits(a) &&
      b?.measure &&
      isDigits(c) &&
      c.dash &&
      d?.measure === b.measure &&
      isRange(a.number, c.number) &&
      // «Рис 100 г - 150 г курицы» are two foods.
      [out.at(-1), tokens[i + 4]].some((beside) => !beside || beside.sign)
    ) {
      out.push({ ...c, from: a.from, number: middle(a.number, c.number) }, d)
      i += 3
    } else out.push(a)
  }
  return out
}

// "Полбанки", "полбатона", "пол-яблока".
function halfOf(rest) {
  const measure = measureOf(rest)
  if (measure) return { measure, word: rest }
  return singles.some(({ words }) => isWord(rest, words[0])) ? { word: rest } : null
}

// Numbers next to each other are one: "сто пятьдесят", "екі жүз", "2 с половиной".
function joinNumbers(tokens) {
  const out = []
  for (const token of tokens) {
    const last = out.at(-1)
    // «1 1/2 стакана», «1½».
    if (token.part && Number.isInteger(last?.number)) {
      out[out.length - 1] = { ...last, number: last.number + token.number, digits: false, to: token.to }
      continue
    }
    if (token.number != null && last?.number != null && token.said && last.said) {
      // «Две-три котлеты», «екі-үш кесе».
      if (token.number === last.number + 1 && last.number < 10) {
        out[out.length - 1] = { ...last, number: last.number + 0.5, to: token.to }
        continue
      }
      const both =
        token.number === 100 && last.number < 10
          ? last.number * 100
          : last.number >= 10 &&
              token.number < 10 ** Math.floor(Math.log10(last.number)) &&
              token.number >= 1
            ? last.number + token.number
            : null
      if (both) {
        out[out.length - 1] = { ...last, number: both, to: token.to }
        continue
      }
    }
    const [half, , whole] = [token, last, out.at(-2)]
    if (half.number === 0.5 && last?.word === 'с' && whole?.number >= 1) {
      out.splice(-2, 2, { ...whole, number: whole.number + 0.5, to: token.to })
      continue
    }
    if (/^(?:жарым|половиной)$/.test(token.word) && last?.number >= 1) {
      out[out.length - 1] = { ...last, number: last.number + 0.5, to: token.to }
      continue
    }
    out.push(token)
  }
  return out
}

// «В 8 вечера» is 20. Lunch is at one or two, nobody writes 13.
const hourIn = (text) => {
  const hour = Number(/\d+/.exec(text)[0])
  if (/утра|ночи/.test(text)) return hour
  return hour < 12 && (/вечера|дня/.test(text) || hour < 4) ? hour + 12 : hour
}
const GREETING =
  /^\s*(?:(?:добр[а-я]+ (?:день|утро|вечер)|здравствуй(?:те)?|привет|салем|сәлем|салам)\s*[,!.]+\s*)+/i
// «50/50» is no weight.
const EVEN = /\b50\s*\/\s*50\b/g
const TIME =
  /(?:^|[\s(,])(?:(?:в|сағат|сагат)\s+\d{1,2}(?:[:.-]\d\d)?\s*(?:утра|вечера|дня|ночи|часов|часа|час|-?[дт][ае])?|\d{1,2}:\d\d|\d{1,2}-[дт][ае]|\d{1,2}\s+(?:час(?:а|ов)?\s+)?(?:утра|вечера|дня|ночи))(?=[\s,.:;)]|$)(?!\s*(?:г|мл|шт|кг)(?![а-я]))/gi

// «Куриные котлеты» are cutlets and «яблочный сок» is juice: the food in the adjective tells which ones and
// is not on the plate a second time. The word belongs to the noun after it or to the one before it.
function describes(tokens, at, food, last, kazakh) {
  const words = tokens.map((token) => token.word ?? '')
  const word = words[at]
  // «Арахисовая паста» is no pasta.
  const inside = tokens[at + 1]?.word === 'в' ? 2 : 1
  if (NOT_THAT.some(([first, second]) => first.test(word) && second.test(tokens[at + inside]?.word)))
    return { kind: 'name', other: true, many: inside + 1 }
  // "Тауық котлеті", a cutlet of chicken: in Kazakh the ending of the second word joins the two.
  const owned = kazakh && food?.many === 1 && !food.kind && tokens[at + 1]
  if (
    owned?.word &&
    !owned.measure &&
    owned.number == null &&
    !OWN_ENDING.test(inPlainLetters(owned.word))
  ) {
    const head = /[ыі]$/.test(owned.word) && foodAt(words, at + 1, kazakh)
    if (head?.many === 1 && !head.kind)
      return SALADS.has(food.food) && head.as === 'Салат'
        ? { ...food, many: 2, salad: true }
        : told(head.food, food)
  }
  // «Филе трески» and «стейк лосося» name the fish.
  if (CUTS.test(word) && food?.many === 1 && MEATS.has(foodAt(words, at + 1, kazakh)?.food))
    return { kind: 'skip', many: 1 }
  if (food?.many > 1 || !OF_FOOD.test(word) || SIZE.some((size) => size.test(word))) return null
  let next = at + 1
  while (tokens[next]?.word && !tokens[next].measure && isPlain(tokens[next].word)) next++
  const noun = tokens[next]
  if (
    noun?.word &&
    noun.number == null &&
    noun.percent == null &&
    !noun.measure &&
    !isJoint(inPlainLetters(noun.word))
  ) {
    const own = food ?? similar(word)
    // «Капустный салат» is cabbage.
    if (/^салат/.test(noun.word) && SALADS.has(own?.food))
      return { ...own, kind: 'food', many: next - at + 1, salad: true }
    return told(foodAt(words, next, kazakh)?.food, own)
  }
  if (last && (last.kind === 'food' || last.other) && !BREADS.has(food?.food)) return { kind: 'name' }
  return null
}
// «Картофельное пюре» says nothing new, «куриное пюре» does.
const told = (dish, own) =>
  typeof dish === 'string' &&
  dish !== 'oil' &&
  [own?.food].flat().some((id) => dishShares(dish).some((part) => part.id === id))
    ? { kind: 'skip', many: 1 }
    : { kind: 'name', ahead: true }
const isPlain = (word) => {
  const plain = inPlainLetters(word)
  return [PLAIN, CHANGED, COOKED, OF_FOOD].some((some) => some.test(plain))
}
const isJoint = (plain) =>
  [WITH, WITHOUT, FROM, ON, NEXT, SKIP].some((some) => some.test(plain)) || plain === 'по'

const pick = ({ number, said, digits, range }) => ({ number, said, digits, range })

// From words to things: a food, an amount, a joint between foods, a word nobody knows.
function things(tokens, kazakh) {
  const out = []
  const words = tokens.map((token) => (token.quoted ? '' : (token.word ?? '')))
  const plainWords = words.map(inPlainLetters)
  for (let i = 0; i < tokens.length;) {
    const token = tokens[i]
    const { from, to, word } = token
    const add = (thing, many = 1) => {
      out.push({
        from,
        to: tokens[i + many - 1].to,
        words: words.slice(i, i + many).filter(Boolean),
        ...thing,
      })
      i += many
    }
    if (token.sign) add({ kind: 'next', strong: true })
    else if (token.quoted) add({ kind: 'name', words: [word] })
    else if (token.percent != null) add({ kind: 'percent', percent: token.percent })
    else if (token.number != null) add({ kind: 'number', ...pick(token) })
    else {
      const plain = inPlainLetters(word ?? '')
      let food = word && foodAt(words, i, kazakh)
      const about = word && !token.measure && describes(tokens, i, food, out.at(-1), kazakh)
      if (about?.kind === 'name' || about?.kind === 'skip') {
        add(about, about.many)
        continue
      }
      food = about ?? food
      // "Батон" and "булка" are food and a measure at once, "банан" is not a "бан".
      if (token.measure && !(food && food.many > 1))
        add({ kind: 'measure', measure: token.measure, exact: token.exact })
      else if (food) add({ kind: food.kind ?? 'food', ...food }, food.many)
      else if (WITH.test(plain)) add({ kind: 'with' })
      else if (WITHOUT.test(plain)) add({ kind: 'without' })
      else if (FROM.test(plain)) add({ kind: 'from' })
      else if (ON.test(plain) && words[i + 1] === 'пару') add({ kind: 'state' }, 2)
      // «На завтрак», «на обед»: a time of the day, nothing is cooked on it.
      else if (ON.test(plain) && /^(?:завтрак|обед|ужин|полдник|перекус|ноч)/.test(words[i + 1] ?? ''))
        add({ kind: 'skip' }, 2)
      else if (ON.test(plain) && SHARED[words[i + 1]])
        add({ kind: 'shared', by: SHARED[words[i + 1]] }, 2)
      else if (/^(?:по)?полам$/.test(plain)) add({ kind: 'shared', by: 2 })
      else if (ON.test(plain)) add({ kind: 'on' })
      else if (plain === 'по') add({ kind: 'per' })
      else if (/^[xх]$/.test(plain) && /^(?:number|measure)$/.test(out.at(-1)?.kind))
        add({ kind: 'times' })
      // «2 йогурта х 125 г» are two of 125 g each.
      else if (/^[xх]$/.test(plain) && tokens[i + 1]?.number) add({ kind: 'per' })
      else if (kazakh && isAdded(word)) add({ kind: 'added' })
      else if (kazakh && isNot(word)) add({ kind: 'not' })
      else if (NEXT.test(plain) || (kazakh && /^(?:мен|пен|бен)$/.test(plain))) add({ kind: 'next' })
      else if (WHOLE.test(plain) && (tokens[i + 1]?.measure || foodAt(words, i + 1, kazakh)))
        add({ kind: 'number', number: 1, said: true, entire: true })
      else if (DRY.test(plain) || RAW.test(plain) || COOKED.test(plain))
        add({ kind: 'state', dry: DRY.test(plain), raw: RAW.test(plain) })
      else if (SIZE.some((size) => size.test(plain)))
        add({ kind: 'size', size: SIZE.findIndex((size) => size.test(plain)) })
      else if (
        !OTHER.test(plain) &&
        (SKIP.test(plain) ||
          isAside(plain) ||
          PLAIN.test(plain) ||
          isOrdinary(plain) ||
          plain.length < 2 ||
          isTelling(plainWords, i))
      )
        add({ kind: 'skip' })
      else {
        const near =
          !OTHER.test(plain) && !CHANGED.test(plain) && (similar(word) ?? (kazakh && mistyped(word)))
        if (near) add({ kind: 'food', ...calledSo(near) })
        else add({ kind: 'name', other: OTHER.test(plain), changed: CHANGED.test(plain) })
      }
    }
  }
  return oneFood(out)
}

const AND_OF = /^[мпб]ен$/
const ROLLED = new Set(['doner', 170778])
// Two names of one food next to each other are one food: «мороженое пломбир», «рамен доширак», «суп лагман»,
// «курица гриль ножка».
function oneFood(list) {
  const out = []
  list.forEach((thing, i) => {
    // «Қияр мен қызанақтан салат»: what is said of the second is true of the first.
    const [joint, other, after] = list.slice(i + 1)
    if (thing.kind !== 'food' || joint?.kind !== 'next' || !AND_OF.test(joint.words[0])) return
    if (other?.of) thing.of = joint.skipped = true
    // «Сүт пен қант қосылған шай»: both are added.
    if (other?.kind === 'food' && after?.kind === 'added') thing.beside = joint.skipped = true
  })
  for (const thing of list) {
    if (thing.skipped) continue
    // Only words that say how it was made may stand between the two names.
    const at = out.findLastIndex(({ kind, changed }) => kind !== 'skip' && kind !== 'state' && !changed)
    const last = thing.kind === 'food' && out[at]?.kind === 'food' ? out[at] : null
    // «Донер в лаваше»: the bread is what the doner is rolled in.
    if (last && thing.as === 'Лаваш' && ROLLED.has(last.food) && out.at(-1).words[0] === 'в') continue
    const same = last && String(last.food) === String(thing.food)
    const part = last && !same && CHICKEN.has(last.food) && CHICKEN.has(thing.food)
    const soup = last && !same && SOUPS.has(last.food) && SOUPS.has(thing.food)
    if (same && (last.as ?? '') === (thing.as ?? '')) {
      last.to = thing.to
      last.words = [...last.words, ...thing.words]
    } else if (same || part || (soup && [last.as, thing.as].includes('Суп'))) {
      // The word that says more stays: the leg, the lagman, the cup of ice cream.
      const general = part ? last.food === 171477 : last.as && (last.as === 'Суп' || !thing.as)
      Object.assign(last, calledSo(general ? thing : last), {
        to: thing.to,
        words: [...last.words, ...thing.words],
      })
    } else out.push(thing)
  }
  return out
}

const russianAt = (words, at) =>
  lexicon.find(({ words: own }) => {
    if (at + own.length > words.length) return false
    const said = words.slice(at, at + own.length)
    return (
      own.every((word, n) => isWord(said[n], word)) ||
      (own.length === 2 && isWord(said[0], own[1]) && isWord(said[1], own[0]))
    )
  })

// What an entry of the lexicon says about the food.
const calledSo = ({ food, as, one, piece }) => ({ food, as, one, piece })

// "Сүтпен" comes with another food and "сиыр етінен" is what it is made of.
const joinedBy = (ending) => ({ beside: /[мбп]ен$/.test(ending), of: /[дтн][ае]н$/.test(ending) })
const LOAN = /^(.+?)([мбп]ен|[дтн][ыіи][ңн]|[дтн][ыіи]|[дт][ае]н|н[ае]н|[дт][ае]|[ғгқк][ае]|с[ыіи])$/
function foodAt(words, at, kazakh) {
  const plain = words[at]
  if (!plain) return null
  // «В собственном соку» is not juice.
  if (/^собственн/.test(plain) && /^сок/.test(words[at + 1] ?? '')) return { kind: 'skip', many: 2 }
  const found = russianAt(words, at)
  if (found) return { ...calledSo(found), many: found.words.length }
  const said = kazakhFoodAt(words, at, kazakh)
  // "Картошкамен", "бургердің", "торттың": a Russian word with a Kazakh ending.
  const loan = kazakh && !said && LOAN.exec(plain)
  const stem = loan && loan[1].length > 2 && russianAt([loan[1]], 0)
  if (stem) return { ...calledSo(stem), many: 1, ...joinedBy(loan[2]) }
  if (OTHER.test(plain)) return null
  if (!said) {
    // "Ет сорпасы", "картоп пюресі": the same word with the ending that joins it to the one before.
    const bare = kazakh && at > 0 ? plain.replace(/с[ыі]$|([^аеёиоуыэюяіөүұә])[ыі]$/, '$1') : plain
    return bare !== plain && bare.length > 3 ? foodAt([bare], 0, kazakh) : null
  }
  if (said.none) return { kind: 'skip', many: said.many }
  if (said.empty) return { kind: 'skip', many: said.many }
  const russian = said.russian.split(' ').filter(Boolean)
  const known = russian.length ? russianAt(russian, 0) : null
  if (known) return { ...calledSo(known), many: said.many, beside: said.beside, of: said.of }
  return { kind: 'name', other: true, many: said.many }
}

const isInstrumental = (word = '') => /(?:[оеё]м|[оеё]й|ью|[ая]ми|[мбп]ен)$/.test(word)

// An amount is a number, a measure or both: "40 г", "тарелка", "граммов 300", "2 по 100 г".
function amounts(list) {
  const out = []
  for (let i = 0; i < list.length;) {
    const [first, second, third] = list.slice(i, i + 3)
    const put = (thing, many) => {
      out.push({ kind: 'amount', from: first.from, to: list[i + many - 1].to, words: [], ...thing })
      i += many
    }
    const skipped = second?.kind === 'skip' && third?.kind === 'measure' ? 1 : 0
    if (first.kind === 'number' && second?.kind === 'times' && third?.kind === 'number') {
      const unit = list[i + 3]?.kind === 'measure' ? list[i + 3] : null
      put({ number: first.number * third.number, measure: unit?.measure }, unit ? 4 : 3)
    } else if (
      first.kind === 'number' &&
      second?.kind === 'measure' &&
      third?.kind === 'times' &&
      list[i + 3]?.kind === 'number'
    ) {
      put({ number: first.number * list[i + 3].number, measure: second.measure }, 4)
    } else if (first.kind === 'number') {
      const unit = list[i + 1 + skipped]
      if (unit?.kind === 'measure')
        put(
          { number: first.number, measure: unit.measure, exact: unit.exact, said: first.said },
          2 + skipped,
        )
      else put({ ...pick(first), entire: first.entire }, second?.kind === 'times' ? 2 : 1)
    } else if (first.kind === 'measure') {
      const turned =
        second?.kind === 'number' && third?.kind !== 'measure' && /^(?:g|ml|piece)$/.test(first.measure)
      if (turned) put({ number: second.number, measure: first.measure }, 2)
      else put({ number: 1, measure: first.measure, exact: first.exact, alone: true }, 1)
    } else {
      out.push(first)
      i++
    }
  }
  return out
}

const isWeight = ({ measure }) => ['g', 'kg', 'ml', 'l'].includes(measure)

// Splits at commas, "и", "және". A food with what is said about it is a mention.
function mentionsOf(list) {
  const mentions = []
  const rest = []
  let chunk = []
  const chunks = [chunk]
  for (const thing of list)
    if (thing.kind === 'next') chunks.push((chunk = []))
    else chunk.push(thing)
  let scope = null
  for (const things of chunks) {
    const known = things.some(({ kind }) => kind === 'food')
    // "Яйца, 2 штуки": the amount belongs to the food before the comma.
    if (
      !known &&
      things.length &&
      things.every(({ kind }) => ['amount', 'skip', 'state', 'size', 'shared'].includes(kind))
    ) {
      const last = mentions.at(-1)
      const amount = things.find(({ kind }) => kind === 'amount')
      if (last && amount && !last.amount) last.amount = amount
      // «5 варёных»: nobody knows of what, so the words are left for the person.
      else if (amount && things.some(({ kind }) => kind === 'state'))
        rest.push(things.map((thing) => (thing.kind === 'state' ? { ...thing, kind: 'name' } : thing)))
      continue
    }
    scope = readChunk(things, mentions, rest, scope)
  }
  return { mentions, rest }
}

function readChunk(things, mentions, rest, before) {
  const heads = things.filter(({ kind, other }) => kind === 'food' || other)
  const measures = things.filter(({ kind }) => kind === 'amount')
  const firstFood = things.findIndex(({ kind, other }) => kind === 'food' || other)
  const firstAmount = things.findIndex(({ kind }) => kind === 'amount')
  // "Творог 200 г сметана 20 г" against "200 г творога 20 г сметаны".
  const after =
    firstFood >= 0 &&
    firstFood < firstAmount &&
    heads.length === measures.length &&
    // «Омлет из двух яиц 200 г»: the two are eggs.
    things[firstAmount - 1].kind !== 'from' &&
    things.at(-1).kind === 'amount'
  let waiting = null
  let role = null
  let last = null
  // «С молоком и сахаром»: the sugar is added too.
  if (before && isInstrumental(heads[0]?.words.at(-1)) && !things.some(({ kind }) => kind === 'with'))
    role = before
  // «Из огурцов и помидоров»: the second vegetable is in the salad too.
  else if (before === 'from' && (SALADS.has(heads[0]?.food) || Array.isArray(heads[0]?.food)))
    role = before
  const loose = []
  let ahead = []
  let states = []
  let size = null
  let percent = null
  let main = role ? mentions.findLast((one) => !one.added && one.role !== 'from') : null
  const begin = (thing) => {
    // «Сиыр етінен котлет», but «пиццадан 2 тілім» is pizza.
    const isOf = !!thing.of && things.some(({ kind, from }) => kind === 'food' && from > thing.from)
    last = {
      ...thing,
      names: ahead,
      states,
      size,
      percent,
      amount: waiting,
      added: role === 'with' || role === 'on' || !!thing.beside || isOf,
      main: role ? main : null,
      role: isOf ? 'from' : role,
    }
    ahead = []
    states = []
    size = null
    percent = null
    waiting = null
    if (role === 'without') return
    if (!last.added && role !== 'from') main = last
    mentions.push(last)
  }
  things.forEach((one, at) => {
    const next = things[at + 1]
    const isEach = things[at - 1]?.kind === 'per'
    // «2 по 100» are grams, «2 по 3» are pieces.
    const bare = isEach && one.kind === 'amount' && !one.measure && one.digits && one.number > 15
    const thing = { ...one, ...(bare && { measure: 'g' }), ...(isEach && { each: true }) }
    if (thing.kind === 'food') {
      // «Плов с бараниной салат»: only the first word is added to the pilaf.
      if (role === 'with' && last?.role === 'with' && !isInstrumental(thing.words.at(-1))) role = null
      // «Омлет 3 яйца»: the eggs are what the omelette is made of.
      if (!role && thing.food === 173424 && ['omlet', 'glazunya'].includes(last?.food)) role = 'from'
      begin(thing)
      if (role === 'on') role = null
    } else if (thing.kind === 'name' && thing.other) begin({ ...thing, food: null })
    else if (thing.kind === 'name' && thing.ahead) ahead.push(thing)
    else if (thing.kind === 'name') {
      if (role === 'without') return
      // «Молочный коктейль»: nobody knows the noun, so both words are left.
      if (ahead.length) {
        loose.push(...ahead, thing)
        ahead = []
        return
      }
      // «Курица 200 г абвгд 150 г»: two weights are two foods, the second one is not known.
      if (last?.amount?.from > last?.from && !role && next?.kind === 'amount' && isWeight(next))
        return begin({ ...thing, food: null, other: true })
      // «С подливой» is something else on the plate, «добрый день» after a food is its name.
      if (last && !(role && last.role !== role)) last.names.push(thing)
      else loose.push(thing)
    } else if (thing.kind === 'state') (last && !next?.food ? last.states : states).push(thing)
    else if (thing.kind === 'size') {
      // «Большая тарелка» is a plate: the size belongs to a food only where its place sells three of them.
      if (last && last.size == null && !next?.food) last.size = thing.size
      else size = thing.size
    } else if (thing.kind === 'percent') {
      if (last && last.percent == null) last.percent = thing.percent
      else percent = thing.percent
    } else if (thing.kind === 'amount') {
      const each = isEach && last?.amount
      // «Пиво 2 банки по 0,5» are two halves of a litre.
      const litres = !thing.measure && thing.digits && LIQUIDS.has(last?.food) && thing.number < 3
      if (each && (isWeight(thing) || litres)) {
        const measure = thing.measure ?? 'l'
        last.amount = { ...thing, measure, number: (each.number || 1) * thing.number, to: thing.to }
        return
      }
      // «Пачка творога 200 г», «2 банки тунца по 185 г»: the weight says it better than the pack.
      const { amount: said } = last ?? {}
      const ends = !next || !['food', 'name', 'state', 'skip'].includes(next.kind)
      if (said && !isWeight(said) && isWeight(thing) && ends && !waiting) {
        const packs = /^(?:can|pack|bottle|bar)$/.test(said.measure) ? said.number : 1
        last.amount = { ...thing, number: packs * thing.number }
        return
      }
      const free = last && !last.amount
      const toNext =
        !after &&
        next &&
        // «Протеин 1 скуп сүтпен»: the milk is only added, the scoop is of the protein.
        !next.beside &&
        (next.kind === 'food' ||
          next.kind === 'name' ||
          next.kind === 'state' ||
          next.kind === 'skip') &&
        things.slice(at + 1).some(({ kind, other }) => kind === 'food' || other) &&
        !isWeight(thing)
      if (free && !toNext) last.amount = thing
      // «2 по 100 г творога» and «2 большие тарелки», but not «2 100 г».
      else if (waiting && !waiting.measure && thing.measure && (isEach || thing.alone))
        waiting = { ...thing, number: waiting.number * thing.number }
      else waiting = thing
    } else if (thing.kind === 'shared') {
      if (last) last.shared = thing.by
    } else if (thing.kind === 'with') role = 'with'
    else if (thing.kind === 'without') role = 'without'
    else if (thing.kind === 'from') role = 'from'
    else if (thing.kind === 'on') role = 'on'
    else if (thing.kind === 'added') {
      if (last) last.added = true
    } else if (thing.kind === 'not' && last) mentions.splice(mentions.indexOf(last), 1)
  })
  loose.push(...ahead)
  if (waiting && last && !last.amount) last.amount = waiting
  else if (waiting && role === 'from' && main && !main.amount) main.amount = waiting
  else if (waiting && loose.length) loose.push(waiting)
  // In Kazakh what is added stands first: "сүт қосылған шай".
  const own = mentions.filter((mention) => things.some(({ from }) => from === mention.from))
  const whole = own.find(({ added }) => !added)
  for (const mention of own) if (mention.added && !mention.main && whole) mention.main = whole
  if (loose.length) {
    // "Милка шоколад", «жареная рыба с рисом»: the name may stand before the food.
    const owner = own[0]
    const before = loose.filter(({ kind, from }) => kind === 'name' && from < owner?.from)
    const named = owner && !owner.role && before.length <= 3 ? before : []
    if (named.length) owner.names.unshift(...named)
    const others = loose.filter((thing) => !named.includes(thing))
    if (others.some(({ kind }) => kind === 'name')) rest.push(others)
  }
  return role === 'with' || (role === 'from' && /^(?:Салат|Каша)$/.test(main?.as)) ? role : null
}

// The grams of one measure of a food, null when nobody weighed it.
function weigh(id, measure, mention) {
  const own = { ...portions[id], ...WEIGHTS[id] }
  const piece = pieceOf(id)
  const [first] = piece ?? []
  const kind =
    { ломтик: 'slice', кусок: 'slice', 'ст. ложка': 'tbsp', стакан: 'cup' }[piece?.[1][0]] ??
    (piece && 'piece')
  if (kind) own[kind] = first
  const { cup } = own
  // Never a plate: a spoon of a food that nobody weighed is a heaped spoon of 30 g.
  const tbsp =
    SPOONS.get(id) ?? own.tbsp ?? (own.tsp ? own.tsp * 3 : cup && !own.piece ? cup / 16 : SPOON)
  const size = SIZES[id]?.[mention?.size]
  switch (measure) {
    case 'cup':
    case 'mug':
      return own[measure] ?? cup ?? (LIQUIDS.has(id) ? 245 : null)
    case 'tbsp':
      return tbsp
    case 'tsp':
      return own.tsp ?? tbsp / 3
    case 'whole':
      return size ?? own.whole ?? null
    case 'plate':
      if (size && !own.whole) return size
      return typeof id === 'number' && cup && !LIQUIDS.has(id)
        ? Math.max(cup, firstGrams(id))
        : firstGrams(id)
    case 'slice':
      // A lump of sugar and a piece of meat, but not a whole apple.
      if (size && own.whole) return (own.slice * size) / own.whole
      return own.slice ?? (own.piece && own.piece < 50 ? own.piece : null)
    case 'piece':
      if (mention?.piece) return mention.piece
      if (size && !own.whole) return size
      return own.piece ?? own.slice ?? null
    case 'pack':
      return own.pack ?? own.can ?? null
    case 'can':
      return own.can ?? own.pack ?? null
    default:
      return own[measure] ?? null
  }
}

const isPlural = (word = '') => /[ыи]$/.test(word)

// Cream is a part of a soup and a food of its own beside dumplings.
const isFilling = ({ added, main, id }) =>
  added &&
  ((FILLED.has(main?.id) && FILLINGS.has(id) && !(id === 170440 && NOT_INSIDE.has(main.id))) ||
    (BY_RECIPE.has(main?.id) && dishPart(main.id, id) > 0) ||
    (id === 170857 && SOUPS.has(main?.id)))
const SANDWICH = /^(?:бутер|сэндвич)/

// «Стейк из лосося» is salmon and «салат из огурцов и помидоров» is cucumbers and tomatoes. Any other dish
// stays what it is.
const isMadeOf = (main, { id, food }) =>
  main.as === 'Салат' ||
  (main.as === 'Каша' && Array.isArray(food)) ||
  (CUTS.test(main.words[0]) && MEATS.has(id))

// "200 г салата из огурцов и помидоров": the weight of the dish is the weight of what it is made of.
function splitAmount(mention, _, all) {
  const parts = all.filter(({ main, role }) => main === mention && role === 'from')
  // "Салат из огурцов и помидоров 300 г", "котлеты из индейки 2": the amount at the end is of all of it.
  const last = parts.at(-1)
  const madeOf = last && isMadeOf(mention, last)
  const free = !mention.amount && parts.slice(0, -1).every(({ amount }) => !amount)
  if (free && last?.amount && last.amount.from > last.from && !(madeOf && parts.length < 2)) {
    mention.amount = last.amount
    last.amount = null
  }
  if (!mention.amount) return
  if (!parts.length || parts.some((part) => part.amount || part.id == null || !isMadeOf(mention, part)))
    return
  const { grams: whole } = gramsOf(mention.id, mention)
  const usual = parts.map((part) => gramsOf(part.id, part).grams)
  const sum = usual.reduce((all, grams) => all + grams, 0)
  parts.forEach((part, i) => {
    const number = (whole * usual[i]) / sum
    part.amount = { ...mention.amount, measure: 'g', number, ...(parts.length > 1 && { whole }) }
  })
}

const isCups = (amount) => amount?.number > 1 && /^(?:cup|mug)$/.test(amount.measure)

// An amount at the end may belong to everything before it: "самса с мясом 2 шт", «кофе с молоком 250 мл»,
// «гречка с курицей 300 г».
function shareAmount(mention) {
  const { main, amount, added, id } = mention
  if (!added || !main) return
  if (amount && !main.amount && amount.from > mention.from) {
    // «Окрошка на кефире 400 г» weighs 400 g with its kefir. «Чай с сахаром 2 ложки» are spoons of sugar.
    const ofAll = isWeight(amount) || !/^(?:tbsp|tsp|piece|slice|scoop|handful)$/.test(amount.measure)
    // «Блины со сгущёнкой 3 шт»: only the pancakes are counted in pieces.
    const pieces = !amount.measure ? amount.number <= 15 : amount.measure === 'piece'
    if (
      isFilling(mention) ||
      (pieces && weigh(main.id, 'piece') && !weigh(id, 'piece') && !weigh(id, 'slice')) ||
      (DRINKS.has(main.id) && ofAll) ||
      (mention.role === 'on' && (typeof main.id === 'string' || id === 0))
    ) {
      main.amount = amount
      mention.amount = null
    } else if (isWeight(amount) && main.id && id && !BREADS.has(main.id)) {
      const total = gramsOf(id, mention).grams
      const [most, less] = [main, mention].map((one) => gramsOf(one.id, { ...one, amount: null }).grams)
      const part = (grams) => ({
        ...amount,
        measure: 'g',
        number: (total * grams) / (most + less),
        whole: total,
      })
      main.amount = part(most)
      mention.amount = part(less)
    }
  } else if (!amount && SANDWICH.test(main.words[0]) && main.amount && !main.amount.measure)
    // Two sandwiches with cheese have cheese twice.
    mention.times = main.amount.number
  // Three cups of tea with milk have milk three times, and so has «по 2 ложки» of sugar.
  else if (DRINKS.has(main.id) && isCups(main.amount)) {
    if (!amount) mention.times = main.amount.number
    else if (amount.each) mention.amount = { ...amount, number: amount.number * main.amount.number }
  }
}

// How much it was is only known when the person says it: half a boat of khachapuri or all of it, and nobody wrote
// down what a sheet of lavash weighs. Such a food is asked about.
const isUnsure = ({ id, as, amount }) =>
  (!amount && NO_USUAL.has(id)) ||
  (as === LAVASH &&
    amount?.number <= 15 &&
    !(amount.measure && !/^(?:piece|loaf|whole|pack)$/.test(amount.measure)))

// «Сәбіз салаты» is a salad and not one carrot. A salad of cabbage is as big as the others.
const SALAD = 169975

// { grams, note } of a food. The note says which weight was taken when the person gave none.
function gramsOf(id, mention) {
  const { amount, added, main } = mention
  const size = SIZES[id]?.[mention.size]
  const usual = size ?? (mention.salad ? firstGrams(SALAD) : firstGrams(id))
  if (!amount) {
    if (added && id === 172217) {
      // A splash in tea, half a glass for porridge, a glass for protein powder and beside biscuits.
      const cup = weigh(id, 'cup')
      const milk =
        !main || DRINKS.has(main.id) ? portions[id].splash : GLASS.has(main.id) ? cup : cup / 2
      return { grams: round(milk * (mention.times ?? 1)), note: { usual: true } }
    }
    if (added && id === 167746) return { grams: portions[id].slice, note: { usual: true } }
    // One sausage lies on a slice of bread, not a plate of them.
    const onBread =
      added &&
      (BREADS.has(main?.id) || mention.toast) &&
      (WEIGHTS[id]?.bread ?? (portions[id]?.piece < usual && portions[id].piece))
    const piece =
      onBread || (mention.one && !isPlural(mention.words.at(-1)) && weigh(id, 'piece', mention))
    return { grams: round((piece || usual) * (mention.times ?? 1)), note: { usual: true } }
  }
  const { number, said, digits } = amount
  let { measure } = amount
  if (measure === 'g' || measure === 'ml')
    return { grams: round(number), ...(amount.whole && { note: { whole: amount.whole } }) }
  if (measure === 'kg' || measure === 'l') return { grams: round(number * 1000) }
  // A spoon of sugar, salt or honey in a cup is a small one.
  if (measure === 'tbsp' && !amount.exact && (id === 169655 || id === 173468)) measure = 'tsp'
  // «Полбатона» is half a loaf, «2 батона» too.
  if (!measure && BREADS.has(id) && (number === 0.5 || mention.loaf)) measure = 'loaf'
  // «Кола 0,5» and «кофе 0.45» are litres, «3 яйца жареных» are eggs, «половина пиццы» is half of the whole one.
  if (!measure && digits && !amount.range && LIQUIDS.has(id) && number < 3 && !Number.isInteger(number))
    return { grams: round(number * 1000) }
  if ((!measure || measure === 'piece') && number <= 15 && WEIGHTS[id]?.egg) measure = 'egg'
  if (!measure && number <= 5 && WEIGHTS[id]?.whole) measure = 'whole'
  if (!measure && amount.entire && weigh(id, 'bar')) measure = 'bar'
  if (!measure) {
    // "Плов 300" is grams, "12 пельменей" are pieces.
    const small = weigh(id, 'piece') ?? weigh(id, 'slice')
    const most = small && small < 30 && !BREADS.has(id) ? 60 : 15
    if (number > most && !said) return { grams: round(number) }
    if (number > most && number >= 100) return { grams: round(number) }
    measure = weigh(id, 'piece') ? 'piece' : BREADS.has(id) || weigh(id, 'slice') ? 'slice' : 'plate'
  }
  if (measure === 'egg') {
    const each = WEIGHTS[id].egg
    return { grams: round((number * 50) / 0.93), note: { count: number, measure, each } }
  }
  const each = weigh(id, measure, mention)
  // Ten shrimps are not ten portions. Nobody weighed one, so the usual portion stands there and says so.
  if (UNWEIGHED.has(id) && (measure === 'piece' || !amount.measure))
    return { grams: usual, note: { unknown: true } }
  // Nobody weighed the segment of an apple: the usual portion stands there and the note asks to check it.
  if (each == null && measure === 'slice' && weigh(id, 'piece'))
    return { grams: round(usual), note: { usual: true } }
  const weight = each ?? usual
  return { grams: round(number * weight), note: { count: number, measure, each: round(weight) } }
}

const formsOf = (id) => FORMS.find((pair) => pair.includes(id))
// The same food dry or cooked, for one tap.
export const otherForm = (id) => formsOf(id)?.find((other) => other !== id) ?? null

// Small amounts are weighed dry, a full plate is cooked. The words of the person decide first.
const DRY_UNDER = 100
function formOf([dry, cooked], { states, amount, role, main }) {
  if (states.some((state) => state.dry)) return dry
  if (states.some((state) => state.raw)) return dry
  if (states.length) return cooked
  if (!amount) return cooked
  if (isWeight(amount))
    return amount.number * (/^(?:kg|l)$/.test(amount.measure) ? 1000 : 1) < DRY_UNDER ? dry : cooked
  if (!amount.measure) return amount.number > 15 && amount.number < DRY_UNDER ? dry : cooked
  if (amount.measure === 'cup') return dry
  if (amount.measure === 'tbsp' && dry === 173904) return dry
  return cooked
}

const RAW_FORM = { 173424: 171287, 171477: 171077, 171797: 174030 }

function idOf(mention) {
  const { food, states } = mention
  // «Бір кесе көже» is the drink of Nauryz, a plate of «көже» is a soup.
  if (
    food === 'chicksoup' &&
    /^к[өо]же/.test(mention.words[0]) &&
    /^(?:cup|mug)$/.test(mention.amount?.measure)
  )
    return 'kozhe'
  if (Array.isArray(food)) return formOf(food, mention)
  if (food === 'oil') {
    const main = mention.main
    // «Хлеб с маслом», «каша с маслом» against a spoon of oil.
    const butter = main && (BREADS.has(main.id) || Array.isArray(main.food) || BUTTERED.has(main.food))
    return butter || mention.amount?.measure === 'slice' ? 173410 : 171025
  }
  if (states.some((state) => state.raw) && RAW_FORM[food]) return RAW_FORM[food]
  return food
}

const cap = (text) => text && text[0].toUpperCase() + text.slice(1)
const ADJECTIVE = /(?:^по-.+ски|[ыио]й|ая|яя|ое|ее|[ыи]е|[ое]го|[ую]ю|[ыи]х|[ыи]м|[ое]му)$/

// What the person wrote besides the food: «Добрый день», «жареная».
function nameOf(text, names) {
  if (!names.length) return null
  const sorted = [...names].sort((a, b) => a.from - b.from)
  const words = sorted.map(({ from, to }) => text.slice(from, to))
  const line = words.join(' ')
  return sorted.every(({ words: [word] }) => ADJECTIVE.test(word ?? ''))
    ? line.toLowerCase()
    : `«${cap(line)}»`
}

const plainName = (id) =>
  shortName(id)
    .replace(/ (?:сух|варён)[а-я]*$/, '')
    .trim()

// --- the person's own products and meals ---

const SMALL_WORDS = /^(?:с|со|и|в|на|из|без|для|мен|пен|бен|және|г|гр|кг|мл|л|шт)$/
const stemOf = (word) => {
  for (let end = Math.max(3, word.length - 4); end < word.length; end++)
    if (ENDING.test(word.slice(end))) return word.slice(0, end)
  return word
}
const isOwnWord = ({ word, measure, number, percent }) =>
  word && !measure && number == null && percent == null && !SMALL_WORDS.test(word)
const wordsIn = (text) =>
  tokensOf(text)
    .tokens.filter(isOwnWord)
    .map(({ word }) => word)
const sameWord = (a, b) => {
  if (a === b || stemOf(a) === stemOf(b)) return true
  const least = Math.min(a.length, b.length)
  let same = 0
  while (same < least && a[same] === b[same]) same++
  return same >= 4 && same >= Math.max(a.length, b.length) - 3
}
const within = (words, others) => words.every((word) => others.some((other) => sameWord(word, other)))
const percentIn = (text) => {
  const found = /(\d+(?:[.,]\d+)?)\s?%/.exec(text)
  return found && Number(found[1].replace(',', '.'))
}

// { packs, foods, meals } as one list. The numbers are for 100 g.
function ownList({ packs = [], foods = [], meals = [] }) {
  const per =
    (row, grams = 100) =>
    (key) =>
      (row[key] * 100) / grams
  const values = (get) => ({
    kcal: get('kcal'),
    protein: get('protein'),
    fat: get('fat'),
    carbs: get('carbs'),
  })
  return [
    ...packs.map((pack) => ({
      kind: 'pack',
      label: pack,
      name: pack.name,
      calls: [pack.said, pack.name],
      portion: pack.grams,
      food: { name: pack.name, ...values(per(pack)) },
    })),
    ...foods.map((food) => ({
      kind: 'food',
      name: food.name,
      calls: [food.name],
      piece: food.piece,
      food: {
        name: food.name,
        ...values(per({ ...food, kcal: energy(food.protein, food.fat, food.carbs) })),
      },
    })),
    ...meals
      .filter((meal) => meal.grams > 0)
      .map((meal) => ({
        kind: 'meal',
        name: meal.name,
        calls: [meal.name],
        portion: meal.grams,
        parts: meal.asPlate ? meal.parts : null,
        food: { name: meal.name, ...values(per(meal, meal.grams)) },
      })),
  ].map((own) => ({
    ...own,
    percent: percentIn(own.name),
    calls: own.calls
      .filter(Boolean)
      .map(wordsIn)
      .filter((words) => words.length),
  }))
}

// The food of the table behind an own product, for the vitamins. Its calories have to be near too: a bar with
// oats is no porridge.
function closest({ name, food }) {
  const said = readFood(name).rows
  if (said.length !== 1 || said[0].id == null) return null
  const { id } = said[0]
  const near = (one) => Math.abs(onPlate(one).kcal - food.kcal) <= 0.25 * food.kcal
  return (formsOf(id) ?? [id]).find(near) ?? null
}

// Every word of a name, one after another. Amounts and small words between them do not matter: "кашу 40г
// добрый день" is «Каша «Добрый день»».
function findOwn(tokens, own) {
  const said = tokens.flatMap((token, at) =>
    token.sign ? [{ at, end: true }] : isOwnWord(token) ? [{ at, word: token.word }] : [],
  )
  const found = []
  const taken = new Set()
  const calls = own
    .flatMap((item) => item.calls.map((words) => ({ item, words })))
    .sort((a, b) => b.words.length - a.words.length)
  for (const { item, words } of calls)
    for (let from = 0; from + words.length <= said.length; from++) {
      const run = said.slice(from, from + words.length)
      if (run.some(({ end, at }) => end || taken.has(at))) continue
      const runWords = run.map(({ word }) => word)
      if (!within(runWords, words) || !within(words, runWords)) continue
      const percent = tokens
        .slice(run[0].at, run.at(-1).at + 3)
        .find((token) => token.percent != null)?.percent
      if (percent != null && item.percent != null && percent !== item.percent) continue
      for (const { at } of run) taken.add(at)
      found.push({ item, at: run.map(({ at }) => at) })
    }
  return found
}

function ownGrams(item, { amount }) {
  const portion = item.portion ?? item.piece ?? 100
  if (!amount) return { grams: round(portion), note: { last: true } }
  const { number, measure } = amount
  if (measure === 'g' || measure === 'ml') return { grams: round(number) }
  if (measure === 'kg' || measure === 'l') return { grams: round(number * 1000) }
  if (!measure && number > 15) return { grams: round(number) }
  const each = (measure === 'plate' ? item.portion : item.piece) ?? portion
  return {
    grams: round(number * each),
    note: { count: number, measure: measure ?? 'piece', each: round(each) },
  }
}

// "Творог 200 г" is the person's «Творог Домик 5%» when they have one: every word that was said is in its
// name, and its name begins with the same food.
function ownFor(mention, own) {
  const words = [...mention.words, ...mention.names.flatMap(({ words: names }) => names)].filter(
    (word) => !SMALL_WORDS.test(word),
  )
  if (!words.length) return null
  return own.find(({ kind, calls, percent }) => {
    if (kind === 'meal') return false
    if (mention.percent != null && percent != null && mention.percent !== percent) return false
    return calls.some((name) => {
      if (!within(words, name)) return false
      const head = name.findIndex((_, at) => russianAt(name, at) || kazakhFoodAt(name, at))
      return head < 0 ? true : words.some((word) => sameWord(word, name[head]))
    })
  })
}

// --- eaten or asked about ---

// «Съела бургер, можно ещё фри?»: the places of the text that ask. A sentence ends with a dot or a question mark,
// a comma and «а» part it. A part asks when it has a word like «можно», and so do the parts after it. A part
// before it asks too when nobody says that it was eaten and the word stands at the end: «колу, чипсы можно?». A
// question without such a word asks about what is not said to be eaten: «фри?», but not «я съел бургер?».
function askedIn(tokens) {
  const sentences = [[]]
  const plain = tokens.map(plainOf)
  for (const [i, token] of tokens.entries()) {
    // «Не хочу суп» is no wish.
    if (isRefused(plain, i)) continue
    sentences.at(-1).push(token)
    if (/^[.?!;\n]$/.test(token.sign ?? '')) sentences.push([])
  }
  const asked = []
  for (const sentence of sentences) {
    if (!sentence.length) continue
    const parts = [[]]
    const has = (part, words) => part.some((token) => words.test(plainOf(token)))
    for (const [at, token] of sentence.entries()) {
      const part = parts.at(-1)
      const joint = part.findLastIndex((one) => /^(?:и|еще|потом|теперь|жане)$/.test(plainOf(one)))
      const last = !sentence.slice(at + 1).some(({ sign }) => !sign)
      if (token.sign === ',' || /^(?:а|но|бирак)$/.test(plainOf(token))) parts.push([])
      else if (ASK.test(plainOf(token)) && has(part, ATE) && last && joint > 0)
        // «Съел бургер и фри можно?»: only the last food is asked about.
        parts.push([...part.splice(joint), token])
      else if (ASK.test(plainOf(token)) && (has(part, ATE) || joint === part.length - 1))
        parts.push([token])
      else part.push(token)
    }
    const cue = parts.findIndex((part) => has(part, ASK))
    const question = sentence.at(-1).sign === '?'
    if (cue < 0 && !question) continue
    const first = parts[cue]?.filter(({ sign }) => !sign) ?? []
    const atEnd = cue > 0 && !ASK.test(plainOf(first[0] ?? {})) && ASK.test(plainOf(first.at(-1) ?? {}))
    let on = false
    parts.forEach((part, at) => {
      if (!part.length) return
      const eaten = has(part, ATE)
      if (at === cue || (cue < 0 && !eaten && !on)) on = true
      if (eaten && at !== cue) on = false
      const before = atEnd && at < cue && !eaten && !parts.slice(0, at).some((one) => has(one, ATE))
      if (on || before) asked.push([part[0].from, part.at(-1).to])
    })
  }
  return asked
}
const plainOf = ({ word }) => inPlainLetters(word ?? '')

// --- the answer ---

// { rows, rest, eaten, asked }. A row is { id, grams, note, said, vague, food, own, label, asked }: `said` are the words of the person
// when the row is counted as another food, `food` the numbers of an own product and `label` its pack. `rest`
// is what nobody knows: { text, name, grams, asked }. `eaten` and `asked` are the same rows and the same rest in
// two halves: what was eaten and what the person asks about. `ask` is there only when the app has to ask before
// it writes: { why: 'amount', text, row } is a food whose weight nobody eats, its row comes without grams.
export function readFood(text, mine = {}) {
  const line = String(text ?? '')
  // The places of the letters stay, so what is left can be shown as it was written.
  const blank = (part) => ' '.repeat(part.length)
  // «Кофе 3 в 1» is no time of the day.
  const clock = []
  const time = (part, at, all) => {
    if (/\d$/.test(all.slice(0, at))) return part
    clock.push({ at, hour: hourIn(part) })
    return blank(part)
  }
  const { tokens: raw, kazakh } = tokensOf(
    line.replace(GREETING, blank).replace(EVEN, blank).replace(TIME, time),
  )
  const own = ownList(mine)
  const marked = [...raw]
  for (const { item, at } of findOwn(raw, own)) {
    const [first, ...others] = at
    marked[first] = { from: raw[first].from, to: raw[at.at(-1)].to, own: item, word: raw[first].word }
    for (const place of others) marked[place] = null
  }
  const tokens = joinNumbers(twoNumbers(marked.filter(Boolean)))
  const pieces = []
  let run = []
  const flush = () => {
    pieces.push(...things(run, kazakh))
    run = []
  }
  for (const token of tokens)
    if (token.own) {
      flush()
      pieces.push({
        kind: 'food',
        from: token.from,
        to: token.to,
        words: [token.word],
        food: null,
        own: token.own,
      })
    } else run.push(token)
  flush()
  const questions = askedIn(raw)
  const isAsked = ({ from }) => questions.some(([start, end]) => start <= from && from < end)
  const read = mentionsOf(amounts(pieces))
  // Whether it was eaten, when and at which meal.
  const placeOf = (loose) => Math.min(...loose.map((thing) => thing.from))
  const places = [...read.mentions.map((mention) => mention.from), ...read.rest.map(placeOf)]
  const story = storyOf(raw, places, clock)
  const isDenied = ({ from, main }) => story.denied.has(from) || (!!main && story.denied.has(main.from))
  const mentions = read.mentions.filter((mention) => !isDenied(mention))
  const rest = read.rest.filter((loose) => !isDenied({ from: placeOf(loose) }))
  const whenOf = (at) => {
    const [meal, day] = [story.mealAt(at), story.dayAt(at)]
    return { ...(meal && { meal }), ...(day && { day }) }
  }
  for (const mention of mentions) {
    const { food, amount, percent } = mention
    const { number, measure, digits } = amount ?? {}
    const whole = FATTY.get(food)
    if (whole && digits && !measure && percent == null && number < 30)
      if ((number > 1 && !Number.isInteger(number)) || whole.includes(number))
        Object.assign(mention, { percent: number, amount: null })
  }

  const rows = []
  const left = rest.map((loose) => span(loose))
  function span(list) {
    const from = Math.min(...list.map((thing) => thing.from))
    const to = Math.max(...list.map((thing) => thing.to))
    const amount = list.find(({ kind }) => kind === 'amount') ?? null
    const names = list.filter(({ kind }) => kind !== 'amount')
    const first = Math.min(...names.map((thing) => thing.from))
    const last = Math.max(...names.map((thing) => thing.to))
    return {
      from,
      text: line.slice(from, to).trim(),
      name:
        amount && amount.from > first && amount.from < last ? '' : cap(line.slice(first, last).trim()),
      grams: amount && isWeight(amount) ? gramsOf(0, { amount }).grams : null,
    }
  }
  const spanOf = (mention) =>
    span([mention, ...mention.names, ...(mention.amount ? [mention.amount] : [])])
  const wordsOf = new Map()
  const put = (row, mention) => {
    rows.push(row)
    wordsOf.set(row, mention)
  }

  // The food comes before what is added to it: "сүт қосылған шай" says the milk first.
  for (const added of [false, true])
    for (const mention of mentions.filter((one) => one.added === added)) {
      mention.item = mention.own ?? ownFor(mention, own)
      mention.id = mention.item || mention.food == null ? null : idOf(mention)
    }
  for (const mention of mentions) {
    // «Пачка чипсов на двоих» is half of it, «пицца на двоих» half of the whole one, «плов на двоих» says nothing.
    const { shared, amount, id } = mention
    const all = amount ?? (WEIGHTS[id]?.whole && { number: 1, said: true })
    if (shared && all) mention.amount = { ...all, number: Math.round((all.number / shared) * 100) / 100 }
  }
  mentions.forEach(shareAmount)
  mentions.forEach(splitAmount)
  // What a dish is made of is counted after the dish and may take its place.
  const madeOf = (dish) => mentions.filter(({ role, main }) => role === 'from' && main === dish)
  const inOrder = mentions
    .filter(({ role, main }) => role !== 'from' || !main)
    .flatMap((mention) => [mention, ...madeOf(mention)])
  for (const mention of inOrder) {
    const { main, names, role, item } = mention
    if (madeOf(mention).some((part) => isMadeOf(mention, part))) continue
    const ask = {
      ...(isAsked(mention) && { asked: true }),
      ...(story.bought.has(mention.from) && { bought: true }),
      ...whenOf(mention.from),
    }
    if (item) {
      const { grams, note } = ownGrams(item, mention)
      // An own meal put together from foods comes back as these foods.
      if (item.parts)
        for (const part of item.parts)
          put({
            id: part.id,
            grams: round((part.grams * grams) / item.portion),
            note: { last: true },
            ...ask,
          })
      else
        put(
          {
            id: closest(item),
            grams,
            note,
            food: item.food,
            own: true,
            ...ask,
            ...(item.label && { label: item.label }),
          },
          mention,
        )
      continue
    }
    if (mention.food == null) {
      left.push(spanOf(mention))
      continue
    }
    const dish = main && typeof main.id === 'string' ? main.id : null
    if (role === 'from' && main) {
      // «Омлет из двух яиц»: the eggs tell how big the omelette is.
      const part = dish && dishPart(dish, mention.id)
      if (part && mention.amount && !main.amount && main.row) {
        main.row.grams = round(gramsOf(mention.id, mention).grams / part)
        main.row.note = null
      }
      if (!isMadeOf(main, mention)) continue
    } else if (isFilling(mention)) continue
    // The recipe of a dish has its kefir and its oil already, and water weighs nothing here.
    if (role === 'on' && main && (dish || mention.id === 0)) continue
    if (mention.added && main?.food === 0) continue
    // «Яйцо на тосте с авокадо»: the avocado lies on the toast.
    mention.toast = mentions.some((one) => one.role === 'on' && one.main === main && BREADS.has(one.id))
    const { grams, note } = isUnsure(mention) ? { grams: null } : gramsOf(mention.id, mention)
    const said = nameOf(line, names)
    const { percent } = mention
    const fat = percent != null && Math.abs(onPlate(mention.id).fat - percent) > 1 ? percent + '%' : null
    const words = [said, fat].filter(Boolean).join(' ')
    const row = {
      id: mention.id,
      grams,
      note: note ?? null,
      ...ask,
      ...((words || mention.as) && {
        said: { head: mention.as ?? plainName(mention.id), words: words.replace('.', ',') || null },
        // The label of the pack knows better, unless the words only say how it was cooked.
        vague: names.some(({ changed }) => !changed) || !!fat,
      }),
    }
    mention.row = row
    put(row, mention)
  }
  const textOf = (row) => (wordsOf.has(row) ? spanOf(wordsOf.get(row)).text : titleOf(row))
  const all = together(rows)
  const { kept: plate, unsure } = believable(all.filter((row) => !row.bought))
  const ask = [
    ...unsure.map((row) => ({
      ...{ why: 'amount', text: textOf(row), row: { ...row, grams: null, note: null } },
    })),
    ...all
      .filter((row) => row.bought)
      .map((one) => {
        const { bought, ...row } = one
        return { why: 'bought', text: textOf(one), row }
      }),
    ...story.usual.map(({ meal, from, to }) => ({
      ...{ why: 'usual', text: line.slice(from, to).trim(), ...(meal && { meal }) },
    })),
  ]
  const day = [...all, ...left.map(({ from }) => whenOf(from))].find((one) => one.day)?.day
  const skipped = [
    ...read.mentions.filter(isDenied).map(spanOf),
    ...read.rest.filter((loose) => isDenied({ from: placeOf(loose) })).map(span),
  ]
    .sort((a, b) => a.from - b.from)
    .map(({ text }) => ({ text }))
    .filter(
      ({ text }) => !text.split(' ').every((word) => isOrdinary(inPlainLetters(word.toLowerCase()))),
    )
  const answer = {
    rows: plate.slice(0, MOST),
    rest: [
      ...left
        .sort((a, b) => a.from - b.from)
        .map(({ from, ...words }) => ({
          ...{ ...words, ...whenOf(from) },
          ...(isAsked({ from }) && { asked: true }),
        })),
      ...plate.slice(MOST).map((row) => {
        const name = titleOf(row)
        return { text: name, name, grams: row.grams, ...(row.asked && { asked: true }) }
      }),
    ],
  }
  const half = (asked) => ({
    rows: answer.rows.filter((row) => !!row.asked === asked),
    rest: answer.rest.filter((row) => !!row.asked === asked),
  })
  return {
    ...{ ...answer, eaten: half(false), asked: half(true) },
    ...(ask.length && { ask }),
    ...(skipped.length && { skipped }),
    ...(day && { day }),
  }
}

const dishPart = (dish, id) => {
  const same = { 173424: [171287, 173424], 171477: [171477], 174031: [174031, 171797] }[id] ?? [id]
  return dishShares(dish)
    .filter((part) => same.includes(part.id))
    .reduce((sum, { share }) => sum + share, 0)
}

// The same food twice is one row.
function together(rows) {
  const out = []
  for (const row of rows) {
    const same = out.find(
      (other) =>
        !row.food &&
        !row.said &&
        row.grams != null &&
        other.grams != null &&
        !other.food &&
        !other.said &&
        other.id === row.id &&
        ['asked', 'bought', 'meal', 'day'].every((key) => other[key] === row[key]),
    )
    if (same) Object.assign(same, { grams: round(same.grams + row.grams), note: null })
    else out.push(row)
  }
  return out
}
