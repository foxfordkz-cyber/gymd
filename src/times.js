// The ways people write a time in a plan: "1:30 мин", "3x1:30", "1 мин 30 сек", "1,5 мин". A lone "18:30"
// is an hour of the day, and "5:30 мин/км" is a pace.
const WORD = '\\s*(?:мин|min)[а-яa-z]*'
const PACE = '(?![а-яa-z]|\\s*\\/)'
const PLAIN = new RegExp(`(\\d{1,6})${WORD}\\.?\\s*(\\d{1,6})\\s*(?:сек|sec)[а-яa-z]*`, 'gi')
const EACH = new RegExp(
  `(^|[xх×*]\\s*|по\\s+|of\\s+)(\\d{1,6}):([0-5]\\d)(?!\\d)(?:${WORD}${PACE})?`,
  'gi',
)
// Safari before 16.4 has no look-behind, so the sign before the time is matched and put back.
const CLOCK = new RegExp(
  `(^|[^\\d:])(\\d{1,6}):([0-5]\\d)(?:${WORD}${PACE}|(?=\\s*[xх×*]\\s*\\d))`,
  'gi',
)

// `write` gets the seconds and returns the words that replace them.
export const evenClock = (line, write) =>
  line
    .replace(PLAIN, (_, a, b) => write(a * 60 + +b))
    .replace(EACH, (all, before, a, b, at) =>
      // Only a cell of a table is nothing but a time.
      before || at + all.length === line.length ? before + write(a * 60 + +b) : all,
    )
    .replace(CLOCK, (_, before, a, b) => before + write(a * 60 + +b))

const inSec = (n) => n + ' сек'
// Seconds for the sets of an exercise. The smaller number of a range counts.
export const evenTimes = (line) =>
  evenClock(
    line
      .replace(/(\d{1,6}[.,]\d{1,6})\s*[-–—]\s*\d{1,6}(?:[.,]\d{1,6})?(?=\s*(?:мин|min))/gi, '$1')
      .replace(/(\d{1,6})\s*[-–—]\s*\d{1,6}[.,]\d{1,6}(?=\s*(?:мин|min))/gi, '$1')
      .replace(/(\d{1,6})[.,](\d)\s*(?:мин|min)[а-яa-z]*/gi, (_, a, b) => inSec(a * 60 + b * 6)),
    inSec,
  )
