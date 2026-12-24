// «Code counts, the model talks.» Every number of an answer has to come from a tool, from the words of the person
// or from the conversation. A sentence with another number is not shown.
const UNITS = [
  ['ккал', /^(?:ккал|калори|килокалори|kcal)/],
  ['кг', /^(?:кг|кило(?!к)|kg)/],
  ['мг', /^мг(?![а-я])/],
  ['мл', /^(?:мл|миллилитр)/],
  ['г', /^(?:г(?![а-яәі])|грам|гр(?![а-я]))/],
  ['л', /^(?:л(?![а-яәі])|литр)/],
  ['тг', /^(?:тг|₸|тенге|теңге)/],
  ['шаг', /^(?:шаг|қадам)/],
  ['ч', /^(?:ч(?![а-я])|час|сағ)/],
  ['мин', /^мин/],
  ['сек', /^сек/],
  ['см', /^см(?![а-я])/],
  ['%', /^%/],
]
const NUMBER = /(?<![\d.,])\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?![\d])|\d+(?:[.,]\d+)?/g
// «пять тренировок» is a number of the diary as well, and «тысяча калорий» is one that harms. The Kazakh «он» (ten)
// is «he» in Russian and stays out.
const WORDS = [
  ...[
    [3, 'три|тр[её]х|үш'],
    [4, 'четыре|четыр[её]х|төрт'],
    [5, 'пят[ьи]|бес'],
    [6, 'шест[ьи]|алты'],
  ],
  ...[
    [7, 'сем[ьи]|жеті'],
    [8, 'восемь|восьми|сегіз'],
    [9, 'девят[ьи]|тоғыз'],
    [10, 'десят[ьи]'],
  ],
  ...[
    [11, 'одиннадцат[ьи]'],
    [12, 'двенадцат[ьи]'],
    [13, 'тринадцат[ьи]'],
    [14, 'четырнадцат[ьи]'],
  ],
  ...[
    [15, 'пятнадцат[ьи]'],
    [16, 'шестнадцат[ьи]'],
    [17, 'семнадцат[ьи]'],
    [18, 'восемнадцат[ьи]'],
  ],
  ...[
    [19, 'девятнадцат[ьи]'],
    [20, 'двадцат[ьи]|жиырма'],
    [30, 'тридцат[ьи]|отыз'],
    [40, 'сорока?|қырық'],
  ],
  ...[
    [50, 'пятьдесят|пятидесяти|елу'],
    [60, 'шестьдесят|шестидесяти|алпыс'],
  ],
  ...[
    [70, 'семьдесят|семидесяти|жетпіс'],
    [80, 'восемьдесят|восьмидесяти|сексен'],
  ],
  ...[
    [90, 'девяност[оа]|тоқсан'],
    [100, 'ст[оа]|жүз'],
    [200, 'двести|двухсот'],
    [300, 'триста|тр[её]хсот'],
  ],
  ...[
    [400, 'четыреста|четыр[её]хсот'],
    [500, 'пятьсот|пятисот'],
    [600, 'шестьсот|шестисот'],
  ],
  ...[
    [700, 'семьсот|семисот'],
    [800, 'восемьсот|восьмисот'],
    [900, 'девятьсот|девятисот'],
  ],
  [1000, 'тысяч[аиуе]?|мың'],
].map(([value, words]) => [value, new RegExp(`^(?:${words})$`, 'iu'), words])
const WORD = new RegExp(`(?<!\\p{L})(?:${WORDS.map(([, , words]) => words).join('|')})(?!\\p{L})`, 'giu')
const valueOf = (word) => WORDS.find(([, words]) => words.test(word))[0]
// «10 тысяч шагов»
const THOUSANDS = /(\d+(?:[.,]\d+)?)\s(?:тысяч[аиуе]?|тыс\.?|мың)(?!\p{L})/giu

const unitAt = (text) => {
  const next = text.toLowerCase().replace(/^[\s\u00a0\u202f–—-]+/, '')
  return UNITS.find(([, words]) => words.test(next))?.[0] ?? ''
}

// «Витамин B12», «омега-3» and «E330» are names and count nothing. «3х12» is no name.
const NAMES = /(?<![\p{L}\d])(?:омега-?|(?![хx])\p{L})\d{1,3}(?:[-–]\d)?(?!\d)/giu
// «Три причины» counts what the answer itself lists.
const LISTED =
  /^\s*(?:причин|вариант|способ|иде[яией]|совет|вещ|част|пункт|шага?(?!\p{L})|примера?(?!\p{L})|себеп|нұсқа|тәсіл|кеңес|бөлік)/iu

export function numbersIn(said) {
  const text = said
    .replace(NAMES, (name) => ' '.repeat(name.length))
    .replace(THOUSANDS, (_, n) => String(Math.round(Number(n.replace(',', '.')) * 1000)))
  const found = [...text.matchAll(NUMBER)].map((match) => {
    const value = Number(match[0].replace(/[ \u00a0\u202f]/g, '').replace(',', '.'))
    let after = text.slice(match.index + match[0].length)
    // «80–90 г»: the unit stands after the second number.
    const range = /^\s?[–—-]\s?\d+(?:[.,]\d+)?/.exec(after)
    if (range) after = after.slice(range[0].length)
    return { value, unit: unitAt(after) }
  })
  for (const match of text.matchAll(WORD)) {
    const after = text.slice(match.index + match[0].length)
    if (!LISTED.test(after)) found.push({ value: valueOf(match[0]), unit: unitAt(after) })
  }
  return found
}

// The ambulance of Kazakhstan and the one number for every danger.
export const HELP = [103, 112]
// What sends somebody to a doctor may say from which temperature on and after how many days.
const DOCTOR = /врач|доктор|скор(?:ая|ую|ой)(?!\p{L})|(?<!\d)1(?:03|12)(?!\d)|дәрігер|жедел/iu
const FEVER = /температур|градус|°|қызу/iu
export function withoutSigns(text) {
  if (!DOCTOR.test(text)) return text
  const days = text.replace(
    /(?<![\d.,])\d{1,2}(?:\s?[–-]\s?\d{1,2})?(?=\s(?:дн|день|недел|сут|час|күн|апта|сағ))/giu,
    '',
  )
  return FEVER.test(text)
    ? days.replace(/(?<![\d.,])(?:3[5-9]|4[0-2])(?:[.,]\d)?(?!\d|\s?(?:кг|ккал|г(?!\p{L})))/giu, '')
    : days
}

export class Known {
  #seen = new Map()

  // `said`: words of a person carry no units, «вешу 69.4» is 69,4 kg.
  // A name in «» was written by people: «Творог 5%» may be repeated, an amount in a name proves nothing.
  add(text, said = false) {
    const names = said ? [] : (text.match(/«[^»]*»/g) ?? []).flatMap(numbersIn)
    const plain = said ? text : text.replace(/«[^»]*»/g, '«»')
    for (const { value, unit } of [
      ...numbersIn(plain),
      ...names.filter(({ unit }) => ['', '%'].includes(unit)),
    ])
      for (const near of new Set([value, Math.round(value), Math.round(value * 10) / 10])) {
        if (!this.#seen.has(near)) this.#seen.set(near, new Set())
        this.#seen.get(near).add(said && !unit ? '?' : unit)
      }
    return this
  }

  has({ value, unit }) {
    // «1 или 2 ложки», «на 100 г продукта» are no numbers of the diary.
    if (!unit && value <= 2) return true
    // The numbers for help are nobody's record.
    if (!unit && HELP.includes(value)) return true
    if (unit === 'г' && value === 100) return true
    const units = this.#seen.get(value)
    if (!units) return false
    // «Осталось 1080» leaves out the unit, «5 раз» must not come from «Творог 5%».
    return units.has(unit) || units.has('?') || (!unit && value >= 20)
  }

  // The numbers of a text that nobody counted.
  strange(text) {
    return numbersIn(withoutSigns(text)).filter((number) => !this.has(number))
  }
}
