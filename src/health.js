// What a person may say about the health, once and only if they want: goals.health = { has, date } or
// { skip, date }. It is private like the goals and the answers about well-being: no share opens it, it is in
// the export and goes away with one tap. tests/health.mjs and tests/backend.mjs check that.

export const HEALTH = {
  pregnancy: 'Беременность',
  nursing: 'Кормлю грудью',
  illness: 'Хроническая болезнь',
  eatingDisorder: 'Расстройство питания',
}
const ONLY_WOMEN = ['pregnancy', 'nursing']
export const choicesFor = (about) =>
  Object.keys(HEALTH).filter((key) => about?.sex !== 'm' || !ONLY_WOMEN.includes(key))

const has = (goals) => goals?.health?.has ?? []
// The names that the cards know. A mother who nurses gets the careful side of a pregnancy.
const FLAG = { pregnancy: 'pregnancy', nursing: 'pregnancy' }
export const flagsOf = (goals) => [...new Set(has(goals).map((key) => FLAG[key] ?? key))]
export const onlyNurses = (goals) => has(goals).includes('nursing') && !has(goals).includes('pregnancy')
// To lose weight belongs to a doctor then, whatever the diary says.
export const weightForDoctor = (goals) => has(goals).some((key) => key !== 'illness')

// Would an answer change whether this card may come? Asked once: a skipped question is an answer too.
export const needsHealth = (card, { health, about } = {}) =>
  !health &&
  card.notFor.some((x) =>
    ['illness', 'eatingDisorder', ...(about?.sex === 'm' ? [] : ['pregnancy'])].includes(x),
  )
