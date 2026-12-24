import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog, findExercise, groupOf, programs } from '../src/catalog.js'
import { back, front } from '../src/outline.js'
import { box, motions, shapes } from '../src/motions.js'
import videos from '../src/videos.js'
import {
  daySummary,
  groupNames,
  inWords,
  joinNames,
  nextWorkout,
  mostRested,
  newRecord,
  plates,
  plural,
  records,
  recovery,
  streak,
  trainedGroups,
  warmup,
  weekTraining,
} from '../src/gym.js'

const lift = (date, name, ...sets) => ({
  type: 'workouts',
  date,
  name,
  setsData: sets.map(([kg, reps, done = true]) => ({ kg, reps, done })),
})

test('plates for one side add up to the weight on the bar', () => {
  assert.deepEqual(plates(82.5), { list: [25, 5, 1.25], rest: 0 })
  assert.deepEqual(plates(180), { list: [25, 25, 25, 5], rest: 0 })
  assert.deepEqual(plates(20), { list: [], rest: 0 })
  assert.deepEqual(plates(60, 15), { list: [20, 2.5], rest: 0 })
  assert.equal(plates(81).rest, 1)
  assert.equal(plates(15).rest, -5)
  assert.ok(plates(5000).list.length <= 20)
  for (let kg = 20; kg <= 300; kg += 2.5) {
    const { list, rest } = plates(kg)
    assert.equal(rest, 0, String(kg))
    assert.equal(20 + 2 * list.reduce((a, b) => a + b, 0), kg)
    assert.deepEqual(
      list,
      [...list].sort((a, b) => b - a),
    )
  }
})

test('warm-up climbs to the working weight and never reaches it', () => {
  assert.deepEqual(warmup(100), [
    { kg: 20, reps: 10 },
    { kg: 50, reps: 5 },
    { kg: 70, reps: 3 },
    { kg: 85, reps: 2 },
  ])
  assert.deepEqual(warmup(25), [])
  assert.deepEqual(warmup(0), [])
  assert.deepEqual(warmup(NaN), [])
  for (let kg = 30; kg <= 300; kg += 2.5) {
    const sets = warmup(kg)
    sets.forEach((set, i) => {
      assert.ok(set.kg < kg)
      assert.equal(plates(set.kg).rest, 0)
      if (i) assert.ok(set.kg > sets[i - 1].kg)
    })
  }
})

test('every exercise can be found by its own name and has a complete description', () => {
  for (const item of catalog) {
    assert.equal(findExercise(item.name)?.id, item.id)
    assert.ok(item.match.test(item.name.toLowerCase().replaceAll('ё', 'е')), item.name)
    assert.equal(item.cues.length, 3)
    assert.ok(item.main.length)
    for (const muscle of [...item.main, ...item.help]) assert.ok(groupOf(muscle), muscle)
  }
  for (const program of programs) assert.ok(program.names.every(findExercise))
})

test('typed names lead to the right exercise', () => {
  const cases = {
    'Жим штанги лежа': 'bench',
    'Жим гантелей лёжа': 'bench',
    'жим гантелей на наклонной скамье': 'incline',
    'Жим гантелей сидя': 'dbpress',
    'Армейский жим': 'ohp',
    'Жим ногами': 'legpress',
    Присед: 'squat',
    'Становая тяга': 'deadlift',
    'Румынская тяга с гантелями': 'rdl',
    'Тяга горизонтального блока': 'cablerow',
    'Тяга гантели в наклоне': 'row',
    'Тяга верхнего блока': 'pulldown',
    'Отжимания на брусьях': 'dips',
    'Сгибания ног лёжа': 'legcurl',
    'Подъём гантелей на бицепс': 'curl',
    'Разгибания рук на трицепс': 'pushdown',
    'Разгибания ног в тренажёре': 'legext',
    'Подъём на носки стоя': 'calf',
    'Махи гантелями в стороны': 'lateral',
  }
  for (const [name, id] of Object.entries(cases)) assert.equal(findExercise(name)?.id, id, name)
  for (const name of ['Велосипед', 'Плавание', '', null]) assert.equal(findExercise(name), null)
})

// How people and their assistants really write it. A new narrow pattern must not take a name of an old one.
test('real spellings of a plan lead to the right exercise', () => {
  const spellings = {
    burpee: ['Бёрпи', 'Берпи с отжиманием', 'Бурпи', 'Burpees'],
    pushup: [
      'Отжимания от пола',
      'Отжимания с узкой постановкой рук',
      'Push-ups',
      'Close-grip push-up',
      'Сгибание и разгибание рук в упоре лёжа',
      'Отжимания с касанием плеча',
      'Отжимания с руками на возвышении',
      'Отжимания на одной руке',
    ],
    legraise: [
      'Подъём ног в висе',
      'Подъёмы прямых ног в висе на турнике',
      'Подъём коленей в упоре на брусьях',
      'Пресс: подъём ног в висе или лёжа',
      'Подтягивание коленей к груди (в висе)',
      'Hanging leg raise',
      'Hanging knee raises',
    ],
    dips: ['Брусья', 'Отжимания на брусьях с весом', 'Dips', 'Обратный хват на брусьях'],
    legpress: ['Жим ногами в тренажёре', 'Жим ногами, узкая постановка', 'Leg press'],
    french: [
      'Французский жим лёжа',
      'Французский жим с гантелью сидя',
      'Разгибание гантели из-за головы',
      'Разгибания рук со штангой лёжа',
      'Skull crushers',
      'Overhead triceps extension',
    ],
    hammer: [
      'Молотки',
      'Молотковые сгибания с гантелями',
      'Сгибания рук с гантелями хватом «молот»',
      'Подъём гантелей молотком',
      'Hammer curls',
      'Incline hammer curl',
    ],
    rearfly: [
      'Разведение гантелей в наклоне',
      'Махи гантелями в стороны в наклоне',
      'Махи на заднюю дельту',
      'Обратная бабочка',
      'Задняя дельта в тренажёре',
      'Reverse fly',
      'Rear delt fly',
      'Bent-over lateral raise',
    ],
    pecdeck: [
      'Сведение рук в тренажёре «Бабочка»',
      'Бабочка',
      'Сведения рук в кроссовере',
      'Сведение рук на верхних блоках',
      'Pec deck',
      'Pec fly',
      'Cable crossover',
      'Cable fly',
      'Chest fly machine',
      'Кроссовер на верхних блоках',
    ],
    fly: [
      'Разведение гантелей лёжа',
      'Разводка гантелей',
      'Разведение гантелей в стороны лёжа',
      'Разводка на наклонной скамье',
      'Dumbbell fly',
      'Chest flies',
      'Incline dumbbell flyes',
    ],
    stepup: [
      'Зашагивания на тумбу с гантелями',
      'Зашагивание на скамью',
      'Подъём на платформу',
      'Step-ups',
      'Bench step-up',
    ],
    shrug: ['Шраги со штангой', 'Шраги с гантелями стоя', 'Barbell shrugs'],
    incline: ['Жим штанги на наклонной скамье', 'Incline dumbbell press'],
    dbpress: ['Жим гантелей на плечи', 'Seated dumbbell shoulder press'],
    ohp: ['Жим штанги над головой', 'Жим гантелей стоя', 'Overhead press'],
    closegrip: [
      'Жим лёжа узким хватом',
      'Жим штанги узким хватом на горизонтальной скамье',
      'Узкий жим',
      'Close-grip bench press',
    ],
    bench: [
      'Жим',
      'Жим штанги',
      'Жим лёжа широким хватом',
      'Жим гантелей с разведением лёжа',
      'Bench press',
      'Dumbbell bench press',
    ],
    swing: ['Махи гири двумя руками', 'Русские махи гирей', 'Свинг с гирей', 'Kettlebell swings'],
    abduction: [
      'Разведение ног в тренажёре сидя',
      'Разведения бёдер',
      'Отведение ноги в сторону с резинкой',
      'Hip abduction',
    ],
    lateral: [
      'Разведение гантелей в стороны стоя',
      'Подъём гантелей в стороны',
      'Махи гирями в стороны',
      'Lateral raise',
    ],
    pushdown: [
      'Разгибания рук на верхнем блоке с канатом',
      'Разгибания рук с поворотом кисти',
      'Трицепс на блоке',
      'Triceps pushdown',
    ],
    legcurl: ['Сгибание ног сидя', 'Lying leg curl'],
    curl: [
      'Подъём штанги на бицепс',
      'Сгибание рук с гантелями',
      'Сгибание рук с поворотом кисти',
      'Сгибания рук с гантелями с супинацией',
      'Biceps curl',
      'Barbell curl',
    ],
    pullup: [
      'Подтягивания широким хватом',
      'Подтягивания до подбородка',
      'Подтягивания, подбородок выше перекладины',
      'Подтягивания узким хватом',
      'Подтягивания молотковым хватом',
      'Подтягивания обратным хватом на бицепс',
      'Pull-ups',
      'Chin-ups',
      'Hammer grip pull-ups',
    ],
    facepull: [
      'Тяга каната к лицу',
      'Тяга верхнего блока к лицу',
      'Лицевая тяга',
      'Фейспул',
      'Face pull',
    ],
    pulldown: [
      'Тяга верхнего блока узким хватом',
      'Тяга верхнего блока молотковым хватом',
      'Lat pulldown',
    ],
    cablerow: ['Тяга нижнего блока к поясу', 'Тяга нижнего блока одной рукой', 'Seated cable row'],
    rdl: ['Мёртвая тяга', 'Румынская тяга с гантелями', 'Romanian deadlift'],
    deadlift: ['Становая тяга сумо', 'Deadlift'],
    dbrow: [
      'Тяга гантели одной рукой в наклоне',
      'Тяга одной гантели к поясу',
      'Тяга гантели с упором в скамью',
      'One-arm dumbbell row',
      'Single arm DB row',
      'DB row',
    ],
    row: [
      'Тяга гантелей в наклоне',
      'Тяга штанги к поясу',
      'Barbell row',
      'Тяга гантелей в наклоне, колени согнуты',
      'Тяга гантелей в упоре лёжа',
    ],
    hyper: [
      'Гиперэкстензия с блином',
      'Экстензия спины',
      'Разгибания спины в тренажёре',
      'Back extension',
      'Hyperextensions',
    ],
    thrust: [
      'Ягодичный мостик на одной ноге',
      'Hip thrust',
      'Разведение коленей в ягодичном мосте',
      'Glute bridge',
    ],
    bulgarian: [
      'Болгарские сплит-приседания',
      'Болгарские выпады с гантелями',
      'Выпады с задней ногой на скамье',
      'Bulgarian split squat',
    ],
    lunge: ['Обратные выпады', 'Выпады в ходьбе с гантелями', 'Walking lunges'],
    goblet: [
      'Гоблет-присед',
      'Кубковые приседания с гирей',
      'Приседания с гантелью',
      'Присед с одной гирей',
      'Приседания с гантелью у груди',
      'Goblet squat',
    ],
    hack: ['Гакк-присед', 'Приседания в гакк-машине', 'Гак-приседания', 'Hack squat'],
    squat: ['Приседания со штангой', 'Фронтальные приседания', 'Приседания с гантелями', 'Back squat'],
    legext: ['Разгибание ног сидя', 'Leg extension'],
    calf: [
      'Подъёмы на носки в гакк-машине',
      'Подъём на носки на платформе',
      'Икры сидя',
      'Standing calf raise',
    ],
    twist: ['Русские скручивания с блином', 'Русский твист', 'Russian twists'],
    climber: [
      'Скалолаз',
      'Скалолаз с поворотом колена',
      'Альпинист',
      'Бег в упоре лёжа',
      'Mountain climbers',
    ],
    crunch: ['Скручивания на полу', 'Обратные скручивания', 'Crunches', 'Bicycle crunches', 'Sit-ups'],
    sideplank: [
      'Боковая планка',
      'Боковая планка с подъёмом ноги',
      'Планка на боку',
      'Планка боком',
      'Side plank',
      'Side plank left',
    ],
    wallsit: [
      'Стульчик у стены',
      'Упражнение «стульчик»',
      'Приседания у стены, статика',
      'Wall sit',
      'Wall sits',
    ],
    hang: [
      'Вис на турнике',
      'Вис на перекладине',
      'Мёртвый вис',
      'Активный вис',
      'Dead hang',
      'Bar hang',
    ],
    farmer: [
      'Прогулка фермера',
      'Фермерская прогулка с гирями',
      'Проходка фермера',
      'Farmer’s walk',
      "Farmer's carry",
      'Farmer walks',
    ],
    rope: ['Скакалка', 'Прыжки на скакалке', 'Прыжки со скакалкой', 'Jump rope', 'Rope skipping'],
    treadmill: [
      'Беговая дорожка',
      'Бег на дорожке',
      'Ходьба в горку на беговой дорожке',
      'Treadmill',
      'Incline treadmill walk',
    ],
    bike: [
      'Велотренажёр',
      'Вело тренажер',
      'Сайкл',
      'Stationary bike',
      'Exercise bike',
      'Assault bike',
      'Bike',
      'Indoor cycling',
    ],
    rower: ['Гребной тренажёр', 'Гребля', 'Гребля на тренажёре', 'Rowing machine', 'Rower'],
    elliptical: [
      'Эллиптический тренажёр',
      'Эллипс',
      'Эллипсоид',
      'Орбитрек',
      'Elliptical',
      'Elliptical trainer',
      'Cross trainer',
    ],
    plank: [
      'Планка',
      'Планка на локтях',
      'Планка с поворотом корпуса',
      'Планка на предплечьях с поворотом',
      'Plank',
      'Forearm plank',
      'Планка с отведением ноги',
      'Отведение ноги в сторону в планке',
    ],
    crow: [
      'Поза ворона',
      'Поза ворона (Crow Pose)',
      'Ворона, удержание',
      'Бакасана',
      'Crow pose',
      'Crow stand',
      'Bakasana',
    ],
    handstand: [
      'Стойка на руках у стены',
      'Стойка на руках лицом к стене',
      'Стойка на руках',
      'Wall handstand',
      'Handstand hold',
      'Chest-to-wall handstand',
    ],
    balance: [
      'Баланс на одной ноге',
      'Баланс стоя на одной ноге',
      'Стойка на одной ноге с закрытыми глазами',
      'Равновесие на одной ноге',
      'Single-leg balance',
      'One leg stand',
    ],
    pike: [
      'Отжимания уголком',
      'Отжимания «уголок»',
      'Пайк-отжимания',
      'Отжимания домиком',
      'Отжимания щучкой',
      'Pike push-ups',
      'Elevated pike push-up',
    ],
    uneven: [
      'Неравномерные отжимания',
      'Неравные отжимания',
      'Асимметричные отжимания',
      'Отжимания с неравномерной постановкой рук',
      'Разновысокие отжимания',
      'Отжимания, одна рука на мяче',
      'Отжимания с одной рукой на возвышении',
      'Uneven push-ups',
    ],
    shouldertap: [
      'Касания плеч в планке',
      'Медленные касания плеч в планке',
      'Планка с касанием плеч',
      'Касание противоположного плеча в планке',
      'Shoulder taps',
      'Plank shoulder taps',
    ],
    hollow: [
      'Лодочка на спине',
      'Лодочка лёжа на спине',
      'Удержание «лодочка» на спине',
      'Холлоу-боди',
      'Удержание Hollow Body',
      'Hollow body hold',
    ],
    cossack: [
      'Казачьи приседания',
      'Казачий присед',
      'Казацкие приседания',
      'Казачьи приседания с гирей у груди',
      'Приседания казака',
      'Cossack squats',
    ],
    slrdl: [
      'Румынская тяга на одной ноге',
      'Румынская тяга на одной ноге без веса',
      'Румынская тяга с гантелью на одной ноге',
      'Мёртвая тяга на одной ноге',
      'Становая тяга на одной ноге',
      'Single-leg Romanian deadlift',
      'Single leg deadlift',
      'SL RDL',
    ],
    gripper: [
      'Сжатия эспандера',
      'Сжатия эспандера (передняя сторона)',
      'Сжимание кистевого эспандера',
      'Кистевой эспандер',
      'Эспандер для кисти',
      'Hand gripper',
      'Grippers',
    ],
    wristcurl: [
      'Сгибания запястий',
      'Сгибание кистей',
      'Сгибание рук в запястьях',
      'Сгибания кистей с гантелью',
      'Сгибание и разгибание кистей',
      'Wrist curls',
      'Dumbbell wrist curl',
    ],
    wristext: [
      'Разгибания запястий',
      'Разгибание кистей с гантелью',
      'Обратные сгибания запястий',
      'Обратные сгибания кистей',
      'Сгибания кистей обратным хватом',
      'Reverse wrist curls',
      'Wrist extensions',
    ],
    forearmturn: [
      'Вращения предплечья',
      'Вращение предплечий с палкой',
      'Ротация предплечья',
      'Пронация и супинация предплечья',
      'Повороты кисти с гантелью',
      'Forearm rotation',
      'Forearm pronation and supination',
    ],
    chintuck: [
      'Втягивание подбородка',
      'Подтягивание подбородка назад',
      'Подтягивание подбородка',
      'Ретракция шеи',
      'Chin tuck',
      'Chin tucks',
      'Neck retraction',
    ],
    neckhold: [
      'Изометрия шеи',
      'Изометрия для шеи в 4 стороны',
      'Изометрические упражнения для шеи',
      'Шея: изометрия ладонью',
      'Статическое удержание шеи',
      'Neck isometrics',
      'Isometric neck hold',
    ],
    neckraise: [
      'Подъём головы лёжа',
      'Подъёмы головы лёжа на спине',
      'Сгибание шеи лёжа',
      'Lying neck raise',
      'Neck curl',
      'Lying neck flexion',
      'Подъёмы шеи лёжа',
    ],
    airsquat: [
      'Приседания без веса',
      'Воздушные приседания',
      'Приседания с собственным весом',
      'Приседания с весом тела',
      'Приседания без штанги',
      'Приседания у стены без веса',
      'Air squats',
      'Bodyweight squat',
    ],
    airlunge: [
      'Выпады без веса',
      'Обратные выпады без отягощения',
      'Сплит-приседания без веса',
      'Bodyweight lunges',
    ],
    floorbridge: [
      'Ягодичный мост без веса',
      'Ягодичный мостик на полу',
      'Подъём таза лёжа на полу',
      'Floor glute bridge',
    ],
    stepcalf: [
      'Подъёмы на носки без веса',
      'Подъёмы на носки стоя на ступеньке',
      'Подъёмы на носки на одной ноге на ступеньке',
      'Bodyweight calf raises',
    ],
    superman: ['Супермен', 'Лодочка', 'Удержание «лодочки»', 'Лодочка на животе', 'Superman hold'],
    bottlecurl: [
      'Обратные сгибания с бутылкой',
      'Сгибания рук с бутылкой обратным хватом',
      'Reverse curl with a bottle',
    ],
    neckturn: [
      'Подъёмы шеи лёжа с поворотами',
      'Подъём головы лёжа с поворотом',
      'Supine neck flexion with rotation',
    ],
    aussie: [
      'Австралийские подтягивания',
      'Подтягивания на низкой перекладине',
      'Горизонтальные подтягивания',
      'Подтягивания в висе лёжа',
      'Australian pull-ups',
      'Inverted row',
    ],
    benchdip: [
      'Обратные отжимания',
      'Обратные отжимания от скамьи',
      'Обратные отжимания от стула',
      'Отжимания от скамьи спиной',
      'Bench dips',
    ],
    vup: ['Складка', 'Складка на пресс', 'Складной нож', 'V-ups', 'Jackknife'],
    lsit: ['Уголок', 'Удержание уголка', 'Уголок на брусьях', 'Уголок на полу', 'L-sit'],
  }
  assert.deepEqual(Object.keys(spellings).sort(), catalog.map((item) => item.id).sort())
  for (const [id, names] of Object.entries(spellings))
    for (const name of names) assert.equal(findExercise(name)?.id, id, name)
  // A wrong technique is worse than none.
  const unknown = [
    'Скалолазание',
    'Растяжка задней дельты',
    'Баттерфляй (плавание)',
    'Степпер',
    'Сведение ног в тренажёре',
    'Отведение ноги назад',
    'Обратная гиперэкстензия',
    'Подъём ног лёжа',
    'Прыжки на тумбу',
    'Stair climber',
    'Мёртвый жук',
    'Dead bug',
    'Велосипед',
    'Двойные прыжки на скакалке',
    'Гребная тяга',
    'Battle rope',
    'Hang clean',
    'Растяжка на дорожке',
    // Close to an exercise of the catalogue, but done in another way.
    'Отжимания в стойке на руках',
    'Handstand push-up',
    'Ходьба на руках',
    'Hollow rocks',
    'Планка с касанием стоп',
    'Тяга эспандера узким хватом',
    'Разведение рук с эспандером',
    'Вращения кистями',
    'Подъём головы лёжа на животе',
    'Растяжка шеи',
    'Воронка',
    'Показательное выступление',
    'Складка сидя',
    'Наклон к ногам (складка)',
    'Уголок в висе',
    'Лодочка: перекаты',
    'Повороты головы',
    'Передний вис',
  ]
  for (const name of unknown) assert.equal(findExercise(name), null, name)
})

test('every exercise has muscles on the map, a whole figure and a video that can be asked for', () => {
  const drawn = new Set([...front, ...back].map(([muscle]) => muscle))
  const ids = catalog.map((item) => item.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const item of catalog) {
    for (const muscle of [...item.main, ...item.help])
      assert.ok(drawn.has(muscle), item.id + ' ' + muscle)
    assert.ok(
      item.main.every((muscle) => !item.help.includes(muscle)),
      item.id,
    )
    assert.ok(['body', 'machine', 'dumbbell', 'barbell'].includes(item.load), item.id)
    // The number of outlines stays the same: the moving figure only rewrites them.
    const count = shapes(item.id, 0, item.main, item.help).length
    for (const at of [0, 0.25, 0.5, 0.75, 1]) {
      const parts = shapes(item.id, at, item.main, item.help)
      assert.equal(parts.length, count, item.id)
      for (const [, d] of parts) assert.doesNotMatch(d, /NaN|Infinity|undefined/, item.id)
    }
    assert.ok(Object.values(box(item.id)).every(Number.isFinite), item.id)
  }
  for (const [id, video] of Object.entries(videos)) {
    assert.ok(ids.includes(id), id)
    assert.match(video.id, /^[\w-]{11}$/)
    assert.ok(video.author)
  }
})

test('the climber moves one knee at a time', () => {
  for (const { foot, far } of motions.climber.loop) assert.ok(Math.min(foot[0], far[0]) < -0.5)
  assert.ok(motions.climber.loop.some(({ foot }) => foot[0] > 0))
  assert.ok(motions.climber.loop.some(({ far }) => far[0] > 0))
})

test('a week counts days, not records, and ignores a plan without finished sets', () => {
  const items = [
    lift('2026-12-21', 'Жим лёжа', [60, 8]),
    lift('2026-12-21', 'Приседания', [80, 8]),
    lift('2026-12-22', 'Жим лёжа', [60, 8, false]),
    { type: 'workouts', date: '2026-12-23', name: 'Бег', minutes: 30 },
    { type: 'meals', date: '2026-12-24', name: 'Обед' },
    lift('2026-12-28', 'Жим лёжа', [60, 8]),
  ]
  assert.deepEqual(weekTraining(items, '2026-12-27'), ['2026-12-21', '2026-12-23'])
})

test('the row of weeks survives an empty start of the current week', () => {
  const items = ['2026-12-02', '2026-12-09', '2026-12-20'].map((d) => lift(d, 'Жим лёжа', [60, 8]))
  assert.equal(streak(items, '2026-12-20'), 3)
  assert.equal(streak(items, '2026-12-23'), 3)
  assert.equal(streak([...items, lift('2026-12-23', 'Жим лёжа', [60, 8])], '2026-12-23'), 4)
  assert.equal(streak(items, '2026-12-30'), 0)
  assert.equal(streak([], '2026-12-30'), 0)
  assert.equal(streak([lift('2027-01-05', 'Жим лёжа', [60, 8])], '2026-12-30'), 0)
})

test('muscles recover by days, helping muscles one step faster', () => {
  const items = [
    lift('2026-12-22', 'Жим лёжа', [60, 8]),
    lift('2026-12-20', 'Приседания', [80, 8]),
    lift('2026-12-10', 'Тяга верхнего блока', [40, 10]),
    lift('2026-12-24', 'Подтягивания', [0, 10]),
  ]
  const map = recovery(items, '2026-12-23')
  assert.deepEqual(map.chest, { ago: 1, level: 2 })
  assert.deepEqual(map.triceps, { ago: null, level: 1 })
  assert.deepEqual(map.quadriceps, { ago: 3, level: 1 })
  assert.equal(map.hamstring.level, 0)
  assert.deepEqual(map['upper-back'], { ago: 13, level: 0 })
  assert.deepEqual(mostRested(items, '2026-12-23'), { id: 'back', name: 'Спина', ago: 13 })
  assert.equal(mostRested(items.slice(0, 1), '2026-12-23'), null)
  assert.equal(mostRested([], '2026-12-23'), null)
})

test('names of the trained groups read as a phrase', () => {
  const rows = [lift('2026-12-22', 'Жим лёжа'), lift('2026-12-22', 'Разгибания на блоке')]
  assert.deepEqual(trainedGroups(rows), ['chest', 'triceps'])
  assert.equal(joinNames(['Грудь', 'Трицепс']), 'Грудь и трицепс')
  assert.equal(joinNames(['Ноги', 'Ягодицы', 'Пресс']), 'Ноги, ягодицы и пресс')
  assert.equal(joinNames([]), '')
  const weeks = (n) => n + ' ' + plural(n, 'неделя', 'недели', 'недель')
  assert.deepEqual([1, 3, 5, 11, 21, 52].map(weeks), [
    '1 неделя',
    '3 недели',
    '5 недель',
    '11 недель',
    '21 неделя',
    '52 недели',
  ])
})

test('a record needs something to beat and is announced once', () => {
  const items = [
    lift('2026-12-10', 'Жим лёжа', [80, 8]),
    lift('2026-12-15', 'Жим лёжа', [82.5, 5]),
    lift('2026-12-23', 'Жим лёжа', [82.5, 8]),
  ]
  const now = (sets, i) =>
    newRecord(
      items,
      '2026-12-23',
      'жим лежа',
      sets.map(([kg, reps, done = true]) => ({ kg, reps, done })),
      i,
    )
  assert.deepEqual(now([[82.5, 8]], 0), {
    was: { kg: 80, reps: 8 },
    date: '2026-12-10',
    now: { kg: 82.5, reps: 8 },
  })
  assert.equal(now([[80, 8]], 0), null)
  assert.equal(
    now(
      [
        [82.5, 8],
        [82.5, 8],
      ],
      1,
    ),
    null,
  )
  assert.ok(
    now(
      [
        [82.5, 8],
        [85, 8],
      ],
      1,
    ),
  )
  assert.equal(newRecord([], '2026-12-23', 'Жим лёжа', [{ kg: 100, reps: 1, done: true }], 0), null)
})

test('the day offers the training of the muscles that rested longest', () => {
  const items = [
    lift('2026-12-14', 'Приседания', [80, 8]),
    lift('2026-12-19', 'Приседания', [82.5, 8]),
    lift('2026-12-19', 'Скручивания', [0, 20]),
    lift('2026-12-21', 'Жим лёжа', [80, 8]),
  ]
  assert.deepEqual(nextWorkout(items, '2026-12-23'), {
    date: '2026-12-19',
    names: ['Приседания', 'Скручивания'],
  })
  // Nothing has rested for two days yet, or the exercise is unknown: the latest training it is.
  assert.equal(nextWorkout(items.slice(3), '2026-12-22').date, '2026-12-21')
  assert.deepEqual(nextWorkout([lift('2026-12-01', 'Моё упражнение', [10, 8])], '2026-12-23').names, [
    'Моё упражнение',
  ])
  assert.equal(nextWorkout([], '2026-12-23'), null)
})

test('cardio is a training of its own and leaves the muscles rested', () => {
  const run = lift('2026-12-22', 'Беговая дорожка', [0, 1200])
  assert.equal(groupNames([run]), 'Кардио')
  assert.equal(groupNames([run, { name: 'Жим лёжа' }]), 'Грудь')
  assert.equal(groupNames([]), '')
  assert.deepEqual(trainedGroups([run]), [])
  assert.deepEqual(weekTraining([run], '2026-12-23'), ['2026-12-22'])
  const mixed = daySummary(
    [run, lift('2026-12-22', 'Приседания', [60, 10]), lift('2026-12-22', 'Прогулка фермера', [24, 40])],
    '2026-12-22',
  )
  // Kilograms times seconds are not a lifted weight.
  assert.equal(mixed.volume, 600)
})

test('one set reads as weight and repetitions or as a time', () => {
  assert.equal(inWords({ kg: 62.5, reps: 8 }), '62,5 кг × 8')
  assert.equal(inWords({ kg: 0, reps: 8 }), '8 повт.')
  assert.equal(inWords({ kg: 0, reps: 90 }, true), '1:30 мин')
  assert.equal(inWords({ kg: 24, reps: 40 }, true), '24 кг × 40 сек')
})

test('the wall of records keeps the best day of each exercise', () => {
  const wall = records([
    lift('2026-12-01', 'Жим лёжа', [80, 8]),
    lift('2026-12-08', 'Жим лёжа', [85, 8]),
    lift('2026-12-15', 'Жим лёжа', [70, 8]),
    lift('2026-12-10', 'Подтягивания', [0, 10]),
  ])
  assert.deepEqual(
    wall.map((r) => [r.name, r.date, r.best.kg, r.best.reps, r.beaten]),
    [
      ['Подтягивания', '2026-12-10', 0, 10, false],
      ['Жим лёжа', '2026-12-08', 85, 8, true],
    ],
  )
})

test('the summary of a day adds up finished sets only', () => {
  const items = [
    lift('2026-12-10', 'Жим лёжа', [80, 8]),
    lift('2026-12-23', 'Жим лёжа', [82.5, 8], [82.5, 8], [82.5, 8, false]),
    lift('2026-12-23', 'Разгибания на блоке', [35, 12]),
    { type: 'workouts', date: '2026-12-23', name: 'Велотренажёр', minutes: 20 },
  ]
  const day = daySummary(items, '2026-12-23')
  assert.equal(day.sets, 3)
  assert.equal(day.volume, 82.5 * 16 + 35 * 12)
  assert.deepEqual(day.groups, ['chest', 'triceps'])
  assert.deepEqual(day.records, [{ name: 'Жим лёжа', kg: 82.5, reps: 8 }])
})
