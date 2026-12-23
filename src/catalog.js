import videos from './videos.js'
import { exercise } from './lifting.js'

// Muscle names follow the shapes in src/body.js.
export const groups = {
  chest: ['Грудь', ['chest']],
  back: ['Спина', ['upper-back', 'trapezius', 'lower-back']],
  shoulders: ['Плечи', ['deltoids']],
  biceps: ['Бицепс', ['biceps', 'forearm']],
  triceps: ['Трицепс', ['triceps']],
  legs: ['Ноги', ['quadriceps', 'hamstring', 'calves', 'adductors']],
  glutes: ['Ягодицы', ['gluteal']],
  abs: ['Пресс', ['abs', 'obliques']],
}
export const muscleNames = {
  chest: 'грудь',
  'upper-back': 'широчайшие и середина спины',
  trapezius: 'трапеция',
  'lower-back': 'поясница',
  deltoids: 'плечи',
  biceps: 'бицепс',
  forearm: 'предплечья',
  triceps: 'трицепс',
  quadriceps: 'передняя часть бедра',
  hamstring: 'задняя часть бедра',
  calves: 'икры',
  adductors: 'внутренняя часть бедра',
  gluteal: 'ягодицы',
  abs: 'пресс',
  obliques: 'бока',
}
export const groupOf = (muscle) =>
  Object.keys(groups).find((id) => groups[id][1].includes(muscle)) ?? null

// `load` says what the weight field means: the whole barbell, one dumbbell, a stack or added weight.
// `match` runs on a lower-case name where ё is already е. The order matters: narrow names go first.
export const catalog = [
  {
    id: 'pushup',
    name: 'Отжимания',
    match: /отжим(?!.*брус)|push.?up/,
    main: ['chest', 'triceps'],
    help: ['deltoids', 'abs'],
    load: 'body',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Тело прямое от головы до пяток',
      'Локти идут назад под углом, а не строго в стороны',
      'Опускайся, пока грудь почти не коснётся пола',
    ],
  },
  {
    id: 'dips',
    name: 'Отжимания на брусьях',
    match: /брус|dips/,
    main: ['triceps', 'chest'],
    help: ['deltoids'],
    load: 'body',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Плечи опущены, шея длинная',
      'Опускайся, пока плечо не станет параллельно полу',
      'Вверху выпрямляй локти без рывка',
    ],
  },
  {
    id: 'legpress',
    name: 'Жим ногами',
    match: /жим.*ног|leg press/,
    main: ['quadriceps', 'gluteal'],
    help: ['hamstring', 'adductors'],
    load: 'machine',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Поясница всё время прижата к спинке',
      'Колени идут туда же, куда носки',
      'Вверху оставляй колени чуть согнутыми',
    ],
  },
  {
    id: 'incline',
    name: 'Жим гантелей на наклонной',
    match: /жим.*наклон|incline/,
    main: ['chest', 'deltoids'],
    help: ['triceps'],
    load: 'dumbbell',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Наклон скамьи около 30 градусов',
      'Лопатки сведены и прижаты к скамье',
      'Внизу предплечья стоят вертикально',
    ],
  },
  {
    id: 'dbpress',
    name: 'Жим гантелей сидя',
    match: /жим.*гантел.*(сидя|плеч)|жим сидя|shoulder press/,
    main: ['deltoids'],
    help: ['triceps'],
    load: 'dumbbell',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Спина прижата к спинке, поясница без большого прогиба',
      'Внизу гантели на уровне ушей',
      'Вверху не бей гантели друг о друга',
    ],
  },
  {
    id: 'ohp',
    name: 'Жим стоя',
    match: /жим.*(стоя|над голов)|армейск|overhead/,
    main: ['deltoids'],
    help: ['triceps', 'abs'],
    load: 'barbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Живот и ягодицы напряжены, корпус не отклоняется назад',
      'Гриф идёт рядом с лицом, прямо вверх',
      'Вверху гриф стоит над серединой стопы',
    ],
  },
  {
    id: 'bench',
    name: 'Жим лёжа',
    match: /жим.*(леж|горизонт)|^жим( штанги)?$|bench/,
    main: ['chest'],
    help: ['triceps', 'deltoids'],
    load: 'barbell',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Лопатки сведены и прижаты к скамье',
      'Гриф опускается к низу груди',
      'Стопы стоят на полу весь подход',
    ],
  },
  {
    id: 'lateral',
    name: 'Махи в стороны',
    match: /(мах|развед|подъем).*(сторон|плеч)|lateral/,
    main: ['deltoids'],
    help: ['trapezius'],
    load: 'dumbbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Локти чуть согнуты, угол не меняется',
      'Поднимай руки до уровня плеч',
      'Корпус стоит на месте, без раскачки',
    ],
  },
  {
    id: 'pushdown',
    name: 'Разгибания на блоке',
    match: /разгиб.*(блок|рук|трицеп)|трицепс|pushdown/,
    main: ['triceps'],
    help: ['forearm'],
    load: 'machine',
    tempo: 'Вниз 1 секунда, вверх 2',
    cues: [
      'Локти прижаты к бокам и не двигаются',
      'Внизу выпрями руки полностью',
      'Возвращай вес медленно, не бросай',
    ],
  },
  {
    id: 'legcurl',
    name: 'Сгибания ног',
    match: /сгиб.*ног|leg curl/,
    main: ['hamstring'],
    help: ['calves'],
    load: 'machine',
    tempo: 'Согнуть за 1 секунду, вернуть за 2',
    cues: [
      'Колено стоит напротив оси тренажёра',
      'Таз не отрывается от сиденья',
      'Возвращай ноги медленно',
    ],
  },
  {
    id: 'curl',
    name: 'Сгибания на бицепс',
    match: /бицепс|сгиб.*(рук|гантел|штанг)|молот|curl/,
    main: ['biceps'],
    help: ['forearm'],
    load: 'dumbbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Локти стоят у боков и не уходят вперёд',
      'Корпус не раскачивается',
      'Внизу выпрями руки почти полностью',
    ],
  },
  {
    id: 'pullup',
    name: 'Подтягивания',
    match: /подтяг|pull.?up|chin.?up/,
    main: ['upper-back'],
    help: ['biceps', 'forearm'],
    load: 'body',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Сначала опусти плечи, потом тяни',
      'Веди грудь к перекладине',
      'Внизу выпрями руки, но не расслабляй плечи',
    ],
  },
  {
    id: 'pulldown',
    name: 'Тяга верхнего блока',
    match: /(верхн.*блок|блок.*(груд|верх))|pulldown/,
    main: ['upper-back'],
    help: ['biceps', 'forearm'],
    load: 'machine',
    tempo: 'Вниз 1 секунда, вверх 2',
    cues: [
      'Тяни рукоять к верху груди, а не за голову',
      'Локти идут вниз, к карманам',
      'Корпус почти не качается',
    ],
  },
  {
    id: 'cablerow',
    name: 'Тяга нижнего блока',
    match: /(нижн|горизонт|гориз).*блок|блок.*пояс|cable row/,
    main: ['upper-back'],
    help: ['biceps', 'trapezius'],
    load: 'machine',
    tempo: 'К себе 1 секунда, назад 2',
    cues: [
      'Спина прямая, колени чуть согнуты',
      'Тяни рукоять к животу и сведи лопатки',
      'Не откидывайся назад, чтобы помочь себе',
    ],
  },
  {
    id: 'rdl',
    name: 'Румынская тяга',
    match: /румын|мертв|rdl|romanian/,
    main: ['hamstring', 'gluteal'],
    help: ['lower-back'],
    load: 'barbell',
    tempo: 'Вниз 3 секунды, вверх 1',
    cues: [
      'Колени чуть согнуты и дальше не сгибаются',
      'Отводи таз назад, спина прямая',
      'Гриф скользит вдоль ног до середины голени',
    ],
  },
  {
    id: 'deadlift',
    name: 'Становая тяга',
    match: /станов|deadlift/,
    main: ['gluteal', 'hamstring', 'lower-back'],
    help: ['quadriceps', 'trapezius', 'forearm'],
    load: 'barbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Гриф стоит над серединой стопы и касается голеней',
      'Спина прямая с первого сантиметра',
      'Вверху встань ровно, не отклоняйся назад',
    ],
  },
  {
    id: 'row',
    name: 'Тяга штанги в наклоне',
    match: /тяга.*(наклон|штанг|гантел|пояс)|barbell row/,
    main: ['upper-back'],
    help: ['biceps', 'lower-back', 'trapezius'],
    load: 'barbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Держи наклон, корпус не поднимается с каждым повтором',
      'Тяни гриф к низу живота',
      'Локти идут вдоль тела',
    ],
  },
  {
    id: 'thrust',
    name: 'Ягодичный мост',
    match: /ягодич|мост|hip thrust|bridge/,
    main: ['gluteal'],
    help: ['hamstring'],
    load: 'barbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Лопатки лежат на краю скамьи',
      'Вверху голени стоят вертикально',
      'Поднимай таз ягодицами, не прогибай поясницу',
    ],
  },
  {
    id: 'lunge',
    name: 'Выпады',
    match: /выпад|болгар|lunge/,
    main: ['quadriceps', 'gluteal'],
    help: ['hamstring'],
    load: 'dumbbell',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Корпус прямой, взгляд вперёд',
      'Заднее колено опускается почти до пола',
      'Толкайся пяткой передней ноги',
    ],
  },
  {
    id: 'squat',
    name: 'Приседания',
    match: /присед|squat/,
    main: ['quadriceps', 'gluteal'],
    help: ['hamstring', 'lower-back', 'adductors'],
    load: 'barbell',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Гриф лежит на трапеции, не на шее',
      'Колени идут туда же, куда носки',
      'Пятки не отрываются от пола',
    ],
  },
  {
    id: 'legext',
    name: 'Разгибания ног',
    match: /разгиб.*ног|leg extension/,
    main: ['quadriceps'],
    help: [],
    load: 'machine',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: ['Колено стоит напротив оси тренажёра', 'Вверху задержись на секунду', 'Опускай вес медленно'],
  },
  {
    id: 'calf',
    name: 'Подъёмы на носки',
    match: /носк|икр|calf/,
    main: ['calves'],
    help: [],
    load: 'machine',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: ['Поднимайся как можно выше', 'Внизу опускай пятку ниже ступеньки', 'Колени почти прямые'],
  },
  {
    id: 'crunch',
    name: 'Скручивания',
    match: /скруч|пресс|crunch|sit.?up/,
    main: ['abs'],
    help: ['obliques'],
    load: 'body',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Поясница прижата к полу',
      'Тянись грудью к тазу, не тяни голову руками',
      'Выдыхай на подъёме',
    ],
  },
  {
    id: 'plank',
    name: 'Планка',
    match: /планк|plank/,
    main: ['abs'],
    help: ['obliques', 'deltoids'],
    load: 'body',
    tempo: 'Держи и дыши ровно',
    cues: [
      'Локти стоят прямо под плечами',
      'Тело прямое, таз не провисает',
      'Вместо повторов записывай секунды',
    ],
  },
].map((item) => ({ ...item, video: videos[item.id] ?? null }))

// Finds the technique and muscles for a name the person typed. Unknown names simply have none.
const found = new Map()
export function findExercise(name) {
  const key = exercise(name)
  if (!key) return null
  if (!found.has(key)) {
    if (found.size > 2000) found.clear()
    const item =
      catalog.find((item) => exercise(item.name) === key) ?? catalog.find((item) => item.match.test(key))
    found.set(key, item ?? null)
  }
  return found.get(key)
}

export const byId = (id) => catalog.find((item) => item.id === id)

export const programs = [
  {
    name: 'Всё тело',
    note: 'Если ходишь 2–3 раза в неделю',
    list: ['squat', 'bench', 'cablerow', 'dbpress', 'plank'],
  },
  {
    name: 'Верх',
    note: 'Грудь, спина, плечи, руки',
    list: ['bench', 'pulldown', 'dbpress', 'row', 'curl', 'pushdown'],
  },
  {
    name: 'Низ',
    note: 'Ноги, ягодицы, пресс',
    list: ['squat', 'rdl', 'legpress', 'legcurl', 'calf', 'crunch'],
  },
].map((p) => ({ ...p, names: p.list.map((id) => byId(id).name) }))
