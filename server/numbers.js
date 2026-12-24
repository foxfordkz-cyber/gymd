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
// «пять тренировок» is a number of the diary as well.
const WORDS = {
  три: 3,
  трёх: 3,
  четыре: 4,
  четырёх: 4,
  пять: 5,
  шесть: 6,
  семь: 7,
  восемь: 8,
  девять: 9,
  десять: 10,
  үш: 3,
  төрт: 4,
  алты: 6,
  жеті: 7,
  сегіз: 8,
  тоғыз: 9,
}
const WORD = new RegExp(`(?<!\\p{L})(?:${Object.keys(WORDS).join('|')})(?!\\p{L})`, 'giu')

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
  const text = said.replace(NAMES, (name) => ' '.repeat(name.length))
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
    if (!LISTED.test(after)) found.push({ value: WORDS[match[0].toLowerCase()], unit: unitAt(after) })
  }
  return found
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
    // The number for help is nobody's record.
    if (!unit && value === 112) return true
    if (unit === 'г' && value === 100) return true
    const units = this.#seen.get(value)
    if (!units) return false
    // «Осталось 1080» leaves out the unit, «5 раз» must not come from «Творог 5%».
    return units.has(unit) || units.has('?') || (!unit && value >= 20)
  }

  // The numbers of a text that nobody counted.
  strange(text) {
    return numbersIn(text).filter((number) => !this.has(number))
  }
}
