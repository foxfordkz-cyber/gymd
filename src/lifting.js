const exercise = (name) =>
  typeof name === 'string'
    ? name.normalize('NFC').toLowerCase().replaceAll('ё', 'е').trim().replace(/\s+/g, ' ')
    : ''

function completed(set) {
  return (
    set?.done === true &&
    Number.isFinite(set.kg) &&
    set.kg >= 0 &&
    Number.isInteger(set.reps) &&
    set.reps > 0
  )
}

export function strengthSummary(setsData) {
  const totals = { volume: 0, reps: 0, completed: 0 }
  if (!Array.isArray(setsData)) return totals
  for (const set of setsData) {
    if (!completed(set)) continue
    totals.volume += set.kg * set.reps
    totals.reps += set.reps
    totals.completed++
  }
  return totals
}

// Preserve original set positions, including unfinished ones. A legacy record
// describes identical sets without an explicit completion flag.
function session(row) {
  if (Array.isArray(row.setsData)) {
    return { date: row.date, count: row.setsData.length, at: (i) => row.setsData[i] }
  }
  const count = Number.isInteger(row.sets) && row.sets > 0 && row.sets <= 10000 ? row.sets : 0
  const set = { kg: row.kg, reps: row.reps, done: true }
  return { date: row.date, count, at: (i) => (i < count ? set : undefined) }
}

function sameCompleteSessions(a, b) {
  if (!b || !a.count || a.count !== b.count || a.date === b.date) return false
  for (let i = 0; i < a.count; i++) {
    const x = a.at(i)
    const y = b.at(i)
    if (!completed(x) || !completed(y) || x.kg !== y.kg || x.reps !== y.reps) return false
  }
  return true
}

export function targets(items, date, name, count = 3) {
  const key = exercise(name)
  const history = items
    .filter((row) => row.type === 'workouts' && row.date < date && key && exercise(row.name) === key)
    .map(session)
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
  const canProgress = sameCompleteSessions(history[0], history[1])

  return Array.from({ length: count }, (_, i) => {
    const last = history.find((row) => completed(row.at(i)))
    if (!last) return { prior: null, suggestion: null, reason: 'Нет выполненного подхода' }
    const { kg, reps } = last.at(i)
    const addRep = canProgress && last === history[0] && reps < 10000
    return {
      prior: { kg, reps, date: last.date },
      suggestion: { kg, reps: addRep ? reps + 1 : reps },
      reason: addRep ? 'Если было легко' : 'Повторить прошлый подход',
    }
  })
}
