// Thirty plans the way ChatGPT, Gemini, Claude or a friend writes them, all made up for these tests, and
// what a person expects from each. The expectations were written by hand before the reader saw the texts.
//
//   0,2,4 = Название          weekdays, Monday is 0. "?" is a day without a weekday
//   Приседания | 4 | 8-10 | side; rest 90; kg 60
//   ~warm | 10                a warm-up of ten minutes, "-" when the plan names no time
//   ! текст                   words that must be visible somewhere, also under "not understood"
//
// The amount is "12", "8-10", "30s", "20-30s", "max", "12/10/8" or "-" when the plan gives none.
export function expected(text) {
  const days = []
  const shown = []
  for (const line of text.trim().split('\n')) {
    const row = line.trim()
    if (row.startsWith('!')) shown.push(row.slice(1).trim())
    else if (/^[\d,?]+ =/.test(row)) {
      const on = row.split('=')[0].trim()
      days.push({ on: on === '?' ? [] : on.split(',').map(Number), lifts: [], parts: [] })
    } else {
      const [name, a, b, more = ''] = row.split('|').map((s) => s.trim())
      const day = days.at(-1)
      if (name.startsWith('~')) day.parts.push({ kind: name.slice(1), minutes: a === '-' ? null : +a })
      else {
        const extra = Object.fromEntries(
          more
            .split(';')
            .filter((s) => s.trim())
            .map((s) => s.trim().split(' '))
            .map(([key, value = true]) => [key, value]),
        )
        day.lifts.push({ name, sets: +a, amount: b, ...extra })
      }
    }
  }
  return { days, shown }
}
