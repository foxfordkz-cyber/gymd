// Four buttons of the menu. Some of them hold several pages, which are switched at the top. The
// ids of the pages are the six tabs of earlier versions, so every old link still finds its page.
export const sections = [
  { id: 'day', name: 'День', pages: [['day', 'День']] },
  {
    id: 'training',
    name: 'Тренировки',
    pages: [
      ['plan', 'План недели'],
      ['gym', 'Упражнения'],
    ],
  },
  { id: 'food', name: 'Еда', pages: [['food', 'Еда']] },
  {
    id: 'results',
    name: 'Прогресс',
    pages: [
      ['body', 'Тело'],
      ['progress', 'Графики'],
      ['calendar', 'Календарь'],
    ],
  },
]

// What a shared diary has to open before a page is of any use. The plan always stays private.
const needs = {
  gym: ['workouts'],
  food: ['meals'],
  body: ['weight', 'sleep', 'meals', 'steps'],
}

const holds = (page) => (section) => section.pages.some(([id]) => id === page)
export const sectionOf = (menu, page) => menu.find(holds(page))

// `types` are the shared categories, null while they are still loading.
export function openSections(own, types) {
  if (own) return sections
  const seen = ([id]) =>
    id !== 'plan' && (!types || !needs[id] || needs[id].some((t) => types.includes(t)))
  return sections
    .map((section) => ({ ...section, pages: section.pages.filter(seen) }))
    .filter((section) => section.pages.length)
}

// The page itself or, when this diary does not have it, its neighbour in the same section.
export function pageIn(menu, page) {
  if (sectionOf(menu, page)) return page
  const id = sectionOf(sections, page)?.id
  return menu.find((section) => section.id === id)?.pages[0][0] ?? 'day'
}
