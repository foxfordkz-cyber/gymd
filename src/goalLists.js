// The products, the habits and the week of a plan are saved as whole lists. Next to a new list the page
// sends the one it started from, so an old copy never takes away what another device has added.
const lists = ['foods', 'habits', 'week']

export function known(goals, patch) {
  const names = lists.filter((name) => name in patch)
  return names.length ? Object.fromEntries(names.map((name) => [name, goals[name] ?? null])) : undefined
}

// An empty list and a list that was never saved are the same. So are an empty text and none.
const plain = (value) => JSON.stringify(value?.length === 0 ? null : (value ?? null))
const same = (a, b) => plain(a) === plain(b)

// Every field that was sent along is compared. The same value twice is a retry after a lost answer.
export const stale = (previous, stored, next) =>
  Object.keys(previous).some(
    (name) => !same(stored[name], previous[name]) && !same(stored[name], next[name]),
  )
