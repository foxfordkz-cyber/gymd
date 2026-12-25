// What a plan says next to its numbers about warm-up sets and about the strength that should be left. The
// words stay in the note of the exercise, so a plan keeps them however it came into the diary.

// "RIR 2", "RPE 8", "запас 1-2 повтора", "2 повтора в запасе", "қорда 2 рет": [2, 2] or null.
// RPE counts the effort from 10 downwards: 8 means that two more were possible (Zourdos 2016).
const LEFT = [
  /RIR\s*[:=]?\s*(\d)(?:\s*[-–—]\s*(\d))?/i,
  /(\d)(?:\s*[-–—]\s*(\d))?\s*RIR/i,
  /(?:в\s+)?запас\p{L}*\s*[:–—-]?\s*(\d)(?:\s*[-–—]\s*(\d))?(?!\s*(?:кг|мин|сек))/iu,
  /(\d)(?:\s*[-–—]\s*(\d))?\s*(?:повт\p{L}*\.?|раза?)?\s*(?:оставля\p{L}*\s*)?(?:в|про)\s+запас/iu,
  /қор(?:да|ға|ы)?\s*[:–—-]?\s*(\d)(?:\s*[-–—]\s*(\d))?/iu,
  /(\d)(?:\s*[-–—]\s*(\d))?\s*(?:рет|қайталау)\s*қор/iu,
  /(\d)(?:\s*[-–—]\s*(\d))?\s*(?:reps?\s*)?in reserve/i,
]
const EFFORT = /RPE\s*[:=]?\s*(\d{1,2})(?:[.,]5)?(?:\s*[-–—]\s*(\d{1,2})(?:[.,]5)?)?/i
const words = (lift) => [lift?.volume, lift?.note].filter(Boolean).join('. ')
export function askedLeft(lift) {
  const text = words(lift)
  const effort = EFFORT.exec(text)
  const found = effort ?? LEFT.map((way) => way.exec(text)).find(Boolean)
  if (!found) return null
  const two = [found[1], found[2] ?? found[1]].map((n) => (effort ? 10 - n : Number(n)))
  const [from, to] = two.sort((a, b) => a - b)
  return from >= 0 && to <= 6 ? [from, to] : null
}

// The note without the parts that the set screen says in its own words. «2 подхода по 10 с пустым грифом» tells
// more than a number and stays.
export function otherWords(note, ...said) {
  const own = said.flatMap((what) => (what === 'left' ? [EFFORT, ...LEFT] : [WARM_SETS]))
  const extra = (part) =>
    own.some((way) => {
      const rest = part.replace(way, '')
      return rest !== part && (rest.match(/\p{L}/gu) ?? []).length <= 9
    })
  return (note ?? '')
    .replace(/([.,;])\s+/g, '$1\n')
    .split('\n')
    .filter((part) => !extra(part))
    .join(' ')
    .replace(/[,;]$/, '')
}

// "2 разминочных подхода", "разминочные подходы: 2", "2 warm-up sets", "2 қыздыру жиыны". No number is one.
export const WARM_SETS =
  /разминочн\p{L}*(?:\s+(?:подход|сет)\p{L}*)?|разминк\p{L}*(?=[\s:]*\d{1,2}\s*[xх×*])|warm[\s-]?up\s+sets?|(?:дене\s+)?қыздыр\p{L}*\s+(?:жиын|тәсіл|подход)\p{L}*/iu
export function askedWarm(lift) {
  const text = words(lift)
  const found = WARM_SETS.exec(text)
  if (!found) return 0
  const before = /(\d)(?:\s*[-–—]\s*\d)?\s*$/.exec(text.slice(0, found.index))
  const after = /^\s*[:–—-]?\s*(\d)(?!\d)/.exec(text.slice(found.index + found[0].length))
  return Math.min(5, Number(before?.[1] ?? after?.[1] ?? 1))
}
