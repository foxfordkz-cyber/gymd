// The products, the dishes, the habits and the week of a plan are saved as whole lists. Next to a new list the page
// sends the one it started from, so an old copy never takes away what another device has added.
const lists = ['foods', 'dishes', 'habits', 'week']

export function known(goals, patch) {
  const names = lists.filter((name) => name in patch)
  return names.length ? Object.fromEntries(names.map((name) => [name, goals[name] ?? null])) : undefined
}

const same = (a, b) => JSON.stringify(a?.length ? a : null) === JSON.stringify(b?.length ? b : null)

// The same list twice is a retry after a lost answer.
export const stale = (previous, stored, next) =>
  lists.some(
    (name) => name in previous && !same(stored[name], previous[name]) && !same(stored[name], next[name]),
  )
