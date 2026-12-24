// The site is written in Russian and its data stay Russian. In Kazakh every text is replaced just
// before it reaches the screen. `words` maps a Russian text to a Kazakh one, `{}` stands for a value.
const russian = /[а-яё]/i
const number = /\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)?/g
// «63 кг к 20 декабря»: a month follows a number, it never takes the whole line for its day.
const dated =
  /\{\} (?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря|янв|февр|мар|апр|июн|июл|авг|сент|окт|нояб|дек)(?![а-яё])/i
const tidy = (text) => text.replace(/[\s\u00a0\u202f]+/g, ' ')
// A number holds on to its thousands and to its unit.
const glue = (text) =>
  text.replace(
    /(\d) (?=(?:\d{3}(?!\d)|(?:г|кг|мг|мкг|мл|л|ккал|см|м|км|мин|сек|сағ|дана|₸|%)(?![а-яёәғқңөұүһі])))/gi,
    '$1\u00a0',
  )
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const letters = (text) => text.match(/[а-яё]/gi)?.length ?? 0
const lower = (text) => text[0] === text[0].toLowerCase()
const alike = (text, like) =>
  (lower(like) ? text[0].toLowerCase() : text[0].toUpperCase()) + text.slice(1)
const either = (key) =>
  russian.test(key[0])
    ? `[${key[0].toLowerCase()}${key[0].toUpperCase()}]${escape(key.slice(1))}`
    : escape(key)

// «Записать {}, {}» with a comma inside the name needs both ways of reading.
const slots = (key) =>
  dated.test(key) ? ['(\\d+)'] : key.split('{}').length > 2 ? ['(.*?)', '(.*)'] : ['(.*)']

// «{2} / {1}» takes the values by number, «{}» in their order.
function fill(text, values) {
  let next = 0
  return text.replace(/\{(\d*)\}/g, (_, n) => values[n ? n - 1 : next++] ?? '')
}

export function translator(words) {
  const known = new Map(Object.entries(words).filter(([, value]) => value != null))
  // «. Норма теперь {} ккал» follows a sentence, the line is cut before it.
  for (const [key, value] of [...known])
    if (/^[.,;] /.test(key) && !known.has(key.slice(2)))
      known.set(key.slice(2), value.replace(/^[.,;] /, ''))
  const patterns = [...known]
    .filter(([key]) => key.includes('{}') && letters(key) > 1)
    .map(([key, value]) => ({
      value,
      small: russian.test(key[0]) ? lower(key) : null,
      // A pattern with a real phrase may hold a name nobody can translate.
      loose: letters(key) > 6,
      size: key.length,
      tests: slots(key).map((slot) =>
        RegExp(
          '^' +
            key
              .split('{}')
              .map((part, i) => (i || !part ? escape(part) : either(part)))
              .join(slot) +
            '$',
          's',
        ),
      ),
    }))
    .sort((a, b) => b.size - a.size)
  const done = new Map()

  function word(text) {
    if (known.has(text)) return known.get(text)
    // «творог» in the middle of a line is the «Творог» of the list.
    const other = lower(text) ? text[0].toUpperCase() : text[0].toLowerCase()
    const found = known.get(other + text.slice(1))
    return found == null ? null : alike(found, text)
  }

  // Cuts a line at its signs. All pieces must be known, or, at a strong sign, at least one.
  function cut(text, sign, between, loose) {
    const pieces = text.split(sign)
    if (pieces.length < 2) return null
    const read = pieces.map((piece, i) =>
      i % 2 ? { text: between ?? piece, whole: true } : look(piece),
    )
    if (
      !read.every((p) => p.whole) &&
      !(loose && read.some((p, i) => !(i % 2) && p.whole && russian.test(pieces[i])))
    )
      return null
    return { text: read.map((p) => p.text).join(''), whole: read.every((p) => p.whole) }
  }

  function find(text) {
    const direct = word(text)
    if (direct != null) return { text: direct, whole: true }
    const values = text.match(number)
    if (values) {
      const shape = word(text.replace(number, '{}'))
      if (shape != null) return { text: fill(shape, values), whole: true }
    }
    let partly = null
    for (const { tests, value, small, loose } of patterns)
      for (const test of tests) {
        const match = test.exec(text)
        if (!match) break
        const found = match.slice(1).map(look)
        const whole = found.every((slot) => slot.whole)
        const read = {
          text: fill(
            small == null || small === lower(text) ? value : alike(value, text),
            found.map((slot) => slot.text),
          ),
          whole,
        }
        if (whole) return read
        if (loose) partly ??= read
      }
    return (
      cut(text, /(\s*[·\n→=]\s*|: )/, null, true) ??
      partly ??
      cut(text, /(\. |, |; |\? | [–—×+] |[–+/×%] ?)/) ??
      cut(text, /(\s*[«»()]\s*)/, null, true) ??
      cut(text, /( и )/, ' және ') ??
      cut(text, /(\d+(?:[ \u00a0]\d{3})*(?:[.,]\d+)? ?)/) ??
      cut(text, /([.:]$)/) ??
      cut(text, /(^[-•] )/) ?? { text, whole: false }
    )
  }

  // Spaces around a text belong to the line it stands in.
  function look(text) {
    if (!russian.test(text)) return { text, whole: true }
    // One capital letter stands for a name nobody has a picture of.
    if (/^\s*[А-ЯЁ]\s*$/.test(text)) return { text, whole: true }
    const [, before, core, after] = /^(\s*)(.*?)(\s*)$/s.exec(text)
    const key = tidy(core)
    if (core.includes('\n') && !known.has(key))
      return cut(text, /(\s*\n\s*)/, null, true) ?? { text, whole: false }
    if (!done.has(key)) done.set(key, find(key))
    const read = done.get(key)
    return { text: before + glue(read.text) + after, whole: read.whole }
  }

  return (text) => {
    const read = look(text)
    // The browser tests collect what has no translation yet.
    if (!read.whole) globalThis.untranslated?.add(text)
    return read.text
  }
}
