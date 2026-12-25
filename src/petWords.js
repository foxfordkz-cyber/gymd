// What the pet says. It speaks of itself and always in the present, so neither its sex nor the sex of a
// person can be heard, and it never needs a name in another case. It says what it would like, never what
// somebody has done wrong. The kitten is quick and a little cheeky, the capybara has all the time.
export const LINES = {
  cat: {
    walk: [
      'За дверью что-то шуршит. Пройдёмся?',
      'Лапы просят прогулку. Хотя бы до угла и обратно.',
      'Лежу и смотрю на дверь. Может, пройдёмся?',
    ],
    eat: [
      'Миска блестит, в ней пусто. Поедим?',
      'Кажется, холодильник зовёт нас обоих.',
      'Поедим как следует? Я составлю компанию.',
    ],
    lighter: [
      'Лапы тяжёлые. Хочется чего-нибудь лёгкого.',
      'Давай сегодня что-нибудь лёгкое, чтобы хрустело.',
    ],
    train: [
      'Сегодня день тренировки. Я уже потягиваюсь.',
      'Гантель катится, если её толкнуть. Покажешь, как надо?',
    ],
    protein: ['Рыба, яйца, творог. Мне нравится любой ответ.', 'Лапам нужны силы. Как насчёт белка?'],
    sleep: ['Ляжем сегодня пораньше? Подушку я уже грею.', 'Зеваю третий раз подряд. Пора под одеяло.'],
    water: ['Стакан воды, и я снова прыгаю.', 'Выпьем воды? Я свою пью с лапы.'],
    food: ['Что сегодня в тарелке? Запиши, мне интересно.', 'Нос чует еду, а записи нет. Что это было?'],
    power: ['Тренировка была? Запиши, я повторю.'],
    energy: ['Как спалось? Запиши, а я пока зеваю.', 'Сколько было сна? Я сплю шестнадцать часов.'],
    glad: ['Всё отлично. Где мой клубок?', 'Сегодня всё по вкусу. Почеши за ушком.'],
    calm: ['Сижу, смотрю в окно. Погладишь?', 'Тихо. Клубок я всё-таки погоняю.'],
    enough: ['На сегодня всё сделано. Остальное завтра.', 'Хороший день. Дальше играем.'],
    // On its back for the first minute, then it sits with a cup of tea.
    full: ['Плотно поели. Полежу кверху лапами.'],
    heavy: ['Плотно поели. Теперь чай и никаких прыжков.'],
    ill: ['Сегодня я под пледом. Посиди рядом, и ляжем пораньше.'],
    night: ['Сплю. Клубок не трогать.', 'Тс-с. Мне снится рыба.'],
    peek: ['Один глаз не спит.'],
    tap: ['Мяу?', 'Я тут.', 'Поймать этот палец?'],
    stroke: ['Мур. Ещё за ушком.', 'Мур. Не останавливайся.'],
    fed: ['Ням. Вкусно.', 'Ням. Усы тоже довольны.'],
    train2: ['Раз, два. Я тоже тренируюсь.'],
    play: ['Клубок мой. Теперь снова твой.', 'Сейчас поймаю.'],
    both: ['Тренировка есть у вас обоих. Дай пять.'],
    five: ['Есть пять.'],
    find: ['Смотри, что я несу с прогулки.'],
    road: ['Идём рядом, лапы в такт.'],
    flip: ['Вот так. Могу ещё раз.'],
    back: ['Я снова дома. Смотри, что у меня есть.'],
    rest: ['Отдыхаем. Всё подождёт.'],
    hello: ['Мяу. Я теперь живу здесь.'],
  },
  capy: {
    walk: [
      'Пройдёмся немного? Спешить некуда.',
      'Хочу посмотреть, что за поворотом. Идём?',
      'Короткая прогулка, потом тёплая вода. Хороший план.',
    ],
    eat: ['Поедим как следует? Я подожду рядом.', 'Самое время для тарелки чего-нибудь тёплого.'],
    lighter: [
      'Мне сегодня по душе что-нибудь лёгкое. Травка, например.',
      'Лёгкий ужин, и я снова плаваю ровно.',
    ],
    train: [
      'Сегодня тренировка. Я считаю подходы, медленно.',
      'Тренируемся спокойно, подход за подходом. Начнём?',
    ],
    protein: ['Немного белка, и сил хватит на завтра.', 'Творог или яйца? Мне нравятся оба ответа.'],
    sleep: ['Ляжем сегодня пораньше? Дела подождут до утра.', 'Подушка на месте. Дело за нами.'],
    water: [
      'Вода хороша и внутри, и снаружи. Выпьешь стакан?',
      'Стакан воды, потом ещё немного посидим.',
    ],
    food: ['Что сегодня в тарелке? Расскажи, я никуда не спешу.'],
    power: ['Если тренировка была, запиши. Я повторю, не торопясь.'],
    energy: ['Как спалось? Запиши, и пойдём греться.'],
    glad: ['Вода тёплая, мандарин на месте. Всё хорошо.', 'Сижу и радуюсь. Присядь рядом.'],
    calm: ['Тихий день. Мне нравится.', 'Никуда не спешу. Посиди со мной.'],
    enough: ['На сегодня достаточно. Дальше греемся.', 'Всё сделано. Можно просто посидеть.'],
    full: ['Сытно. Полежу немного, потом ещё немного.'],
    heavy: ['Сытно. Сижу с чаем и никуда не спешу.'],
    ill: ['Сегодня плед и чай. Давай ляжем пораньше.'],
    night: ['Сплю. Мандарин на посту.', 'Тише. Вода тоже спит.'],
    peek: ['Вижу. Сплю дальше.'],
    tap: ['М?', 'Я тут.', 'Угу.'],
    stroke: ['Хорошо. Можно помедленнее.', 'Да, вот здесь.'],
    fed: ['Жую. Спешить некуда.', 'Вкусно. Очень.'],
    train2: ['Раз. Отдых. Два.'],
    play: ['Мандарин вверх. Мандарин вниз.', 'Держу равновесие. Не торопи.'],
    both: ['Тренировка есть у вас обоих. Дай пять.'],
    five: ['Есть пять. Неспешно.'],
    find: ['Смотри, что я несу с прогулки.'],
    road: ['Идём. Я не быстро, зато далеко.'],
    flip: ['Встаю на две лапы. Редкий случай.'],
    back: ['Я снова дома. Смотри, что у меня есть.'],
    rest: ['Отдыхаем. Это я умею.'],
    hello: ['Добрый день. Вода тут тёплая?'],
  },
}

// The same line stays for a day, the next day brings the next one.
const dayOf = (date) => Math.round(Date.parse(date) / 86400000)
export function lineOf(kind, about, turn = 0) {
  const lines = (LINES[kind] ?? LINES.cat)[about] ?? LINES.cat.calm
  return lines[turn % lines.length]
}

// What it says when nobody touches it: one thing that can be done now, or how it feels.
export function aboutOf(pet, night) {
  if (pet.rest) return 'rest'
  if (pet.visit === 'back') return 'back'
  if (night) return 'night'
  const { kind, mine, need } = pet.wish
  if (pet.mood === 'ill') return 'ill'
  if (pet.mood === 'heavy') return 'heavy'
  if (kind === 'write') return need === 'light' ? 'food' : (need ?? 'food')
  if (kind !== 'none') return kind
  return mine ? 'enough' : pet.mood === 'glad' ? 'glad' : 'calm'
}
export const says = (pet, date, night) => lineOf(pet.kind, aboutOf(pet, night), dayOf(date))

export const NEEDS = {
  food: {
    name: 'Сытость',
    text: 'Миска полная, когда съедено около твоей нормы: не намного меньше и не намного больше.',
  },
  light: { name: 'Лёгкость', text: 'Зависит от жира за день. До твоей нормы прыгается легко.' },
  power: { name: 'Сила', text: 'Её дают тренировки по плану и белок.' },
  energy: { name: 'Бодрость', text: 'Её дают шаги, сон и вода.' },
}
export const LEVELS = ['Ждёт записи', 'Мало', 'Наполовину', 'Полно']

// Clothes and toys, and the day together on which they come (src/pet.js counts the same).
export const THINGS = [
  { id: 'wool', at: 2, name: { cat: 'Клубок', capy: 'Второй мандарин' } },
  { id: 'scarf', at: 3, name: 'Шарф' },
  { id: 'takiya', at: 7, name: 'Тюбетейка' },
  { id: 'blanket', at: 21, name: 'Накидка' },
  { id: 'bell', at: 60, name: 'Колокольчик' },
]
export const thingName = ({ name, text = name }, kind) => text[kind] ?? text

// Habits come with the days together, most of them in the weeks when the first things are not new any
// more. No chance is involved, everybody gets them on the same day.
export const HABITS = [
  {
    id: 'peek',
    at: 5,
    text: { cat: 'Ночью приоткрывает один глаз', capy: 'Ночью приоткрывает один глаз' },
  },
  {
    id: 'lift',
    at: 10,
    text: { cat: 'Поднимает крошечную гантель', capy: 'Поднимает крошечную гантель' },
  },
  { id: 'five', at: 14, text: { cat: 'Даёт пять', capy: 'Даёт пять' } },
  { id: 'sleep2', at: 28, text: { cat: 'Спит кверху лапами', capy: 'Спит кверху лапами' } },
  {
    id: 'tower',
    at: 35,
    text: { cat: 'Гоняет клубок по всей комнате', capy: 'Носит два мандарина сразу' },
  },
  { id: 'sleep3', at: 42, text: { cat: 'Засыпает сидя', capy: 'Засыпает сидя' } },
  { id: 'flip', at: 49, text: { cat: 'Делает сальто', capy: 'Встаёт на две лапы' } },
  { id: 'window', at: 56, text: { cat: 'Зажигает гирлянду', capy: 'Пускает фонарики по воде' } },
]
export const knows = (pet, id) => pet.days >= HABITS.find((habit) => habit.id === id).at

// What it carries home: from a walk, or from a visit as a present.
const FOUND = ['leaf', 'feather', 'stone', 'cone', 'shell']
export const findOf = ({ today, visit }, date) =>
  today.find ?? (visit === 'back' ? FOUND[dayOf(date) % FOUND.length] : null)

export const NAMES = { cat: ['Тучка', 'Айран', 'Носочек'], capy: ['Булка', 'Бауырсак', 'Мандарин'] }

// The pose of tonight. Every night another one of those it knows.
export function sleepOf(pet, date) {
  const poses = ['sleep', 'sleep1', ...['sleep2', 'sleep3'].filter((id) => knows(pet, id))]
  return poses[dayOf(date) % poses.length]
}
