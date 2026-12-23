// Four buttons of the menu. Some of them hold several pages, which are switched at the top. The
// first six ids are the tabs of earlier versions, so every old link still finds its page.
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
  {
    id: 'food',
    name: 'Еда',
    // The meals of the day are what people come for, so this section always opens with them.
    fresh: true,
    pages: [
      ['food', 'За день'],
      ['aim', 'Цель'],
      ['money', 'Деньги'],
    ],
  },
  {
    id: 'results',
    name: 'Прогресс',
    // Opens with the advice of the week, which stands on its first page only.
    fresh: true,
    pages: [
      ['body', 'Тело'],
      ['progress', 'Графики'],
      ['calendar', 'Календарь'],
    ],
  },
]

// These never open to others, whatever is shared.
const secret = ['plan', 'aim', 'money']
// What a shared diary has to open before a page is of any use.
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
    !secret.includes(id) && (!types || !needs[id] || needs[id].some((t) => types.includes(t)))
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
