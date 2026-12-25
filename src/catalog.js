import calisthenics, { IRON } from './calisthenics.js'
import videos from './videos.js'
import { kazakhLift } from './kazakhLifts.js'
import { exercise } from './names.js'

// Muscle names follow the shapes in src/body.js.
export const groups = {
  chest: ['Грудь', ['chest']],
  back: ['Спина', ['upper-back', 'trapezius', 'lower-back', 'neck']],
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
  neck: 'шея',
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
// `timed` exercises are counted in seconds, and then the repetitions of a set hold the seconds. `aim`
// is the usual number of sets and seconds. `cardio` hardly tires a muscle for the next training, and
// neither does a `light` exercise for the neck, the grip or the balance.
// `match` runs on a lower-case name where ё is already е. The order matters: narrow names go first.
// Words in a leading (?!...) mean that the name belongs to another exercise.
const gym = [
  {
    id: 'burpee',
    name: 'Бёрпи',
    match: /б[еуэ]рпи|burpee/,
    main: ['quadriceps', 'chest'],
    help: ['triceps', 'deltoids', 'abs'],
    load: 'body',
    tempo: 'Двигайся ровно, без остановок',
    cues: [
      'Ладони ставь на пол под плечами',
      'В упоре тело прямое, таз не провисает',
      'Вставай с опорой на всю стопу',
    ],
  },
  {
    id: 'pushup',
    name: 'Отжимания',
    match:
      /^(?!.*(стойк\S* на руках|hand.?stand)).*(отжим(?!.*брус)|push.?up|разгиб\S* рук в упоре леж)/,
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
    id: 'legraise',
    name: 'Подъём ног в висе',
    match:
      /(подъем|подтягив)\S* (прямых |согнутых )?(ног|колен).*( .?висе|упор(?!.*леж)|брус|перекл|турник)|висе.*подъем\S* (ног|колен)|hanging.*(leg|knee)|captain.?s chair|toes.to.bar/,
    main: ['abs'],
    help: ['obliques', 'forearm'],
    load: 'body',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Плечи опущены, корпус не раскачивается',
      'Поднимай ноги до уровня таза и подкручивай таз вверх',
      'Если тяжело, согни колени',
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
    id: 'french',
    name: 'Французский жим',
    match:
      /француз|разгиб.*(из.за|над) голов|разгиб.*(рук|трицеп).*леж|skull|french press|overhead.*extension|(lying|overhead).*tricep|tricep.*overhead/,
    main: ['triceps'],
    help: ['forearm'],
    load: 'barbell',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Локти смотрят вверх и не расходятся в стороны',
      'Опускай гриф ко лбу или чуть за голову',
      'Вверху выпрямляй руки без рывка',
    ],
  },
  {
    id: 'hammer',
    name: 'Молотковые сгибания',
    match: /^(?!.*(жим|тяг)).*молот|hammer.*curl/,
    main: ['biceps', 'forearm'],
    help: [],
    load: 'dumbbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Ладони всё время смотрят друг на друга',
      'Локти стоят у боков и не уходят вперёд',
      'Корпус не раскачивается',
    ],
  },
  {
    id: 'rearfly',
    name: 'Разведения в наклоне',
    match:
      /^(?!.*(ног|тяг|жим|назад|растяж)).*((мах|развед|развод|отвед).*(наклоне|задн|живот)|подъем.*сторон.*наклоне|обратн\S* (развед|развод|бабоч|мах)|бабоч.*(обратн|задн)|задн\S* дельт)|revers.*(\bfl(y|ies|yes?)\b|pec)|rear.?delt(?!.*row)|bent.?over.*(raise|\bfl(y|ies|yes?)\b)/,
    main: ['deltoids'],
    help: ['upper-back', 'trapezius'],
    load: 'dumbbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Держи наклон, спина прямая',
      'Веди локти в стороны, а не назад',
      'Поднимай руки до уровня плеч, без рывка',
    ],
  },
  {
    id: 'pecdeck',
    name: 'Сведения рук в тренажёре',
    match:
      /^(?!.*(ног|бед|колен|лопат|гантел|леж|растяж|плав)).*(^свед.*(рук|груд|кроссов|тренаж|блок)|развод.*(кроссов|тренаж|блок)|кроссов.*свед|тренаж\S* .?бабоч|^.?бабочка|^баттерфл|^кроссовер( на (груд|верхн|нижн).*)?$|пек.?дек)|peck?.?(deck|\bfl)|(cable|machine).*\bfl(y|ies|yes?)\b|\bfl(y|ies|yes?)\b.*machine|cable cross|^butterfly( machine)?$/,
    main: ['chest'],
    help: ['deltoids'],
    load: 'machine',
    tempo: 'Свести за 1 секунду, вернуть за 2',
    cues: [
      'Спина и лопатки прижаты к спинке',
      'Локти чуть согнуты и стоят на уровне груди',
      'Впереди задержись на секунду',
    ],
  },
  {
    id: 'fly',
    name: 'Разведения гантелей лёжа',
    match:
      /^(?!.*(ног|бед|колен|боку|сидя|стоя|жим)).*(развед|развод|свед).*(леж|скам|наклонн)|^развод\S*( гантел\S*)?$|\bfl(y|ies|yes?)\b/,
    main: ['chest'],
    help: ['deltoids'],
    load: 'dumbbell',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Локти чуть согнуты, угол не меняется',
      'Опускай гантели до уровня груди, не ниже',
      'Лопатки сведены и прижаты к скамье',
    ],
  },
  {
    id: 'stepup',
    name: 'Зашагивания на платформу',
    match:
      /^(?!.*(выпад|lunge)).*(зашаг|(подъем|заход|шаг)\S* на (платформ|тумб|скам|возвыш|ящик|ступен|степ(?!пер))|step.?up)/,
    main: ['quadriceps', 'gluteal'],
    help: ['hamstring', 'calves'],
    load: 'dumbbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Ставь на платформу всю стопу',
      'Толкайся ногой, которая стоит сверху',
      'Опускайся медленно, не падай на нижнюю ногу',
    ],
  },
  {
    id: 'shrug',
    name: 'Шраги с гантелями',
    match: /^(?!.*тяг).*(шраг|shrug)/,
    main: ['trapezius'],
    help: ['forearm'],
    load: 'dumbbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Поднимай плечи прямо вверх, не вращай ими',
      'Руки прямые, локти не сгибаются',
      'Вверху задержись на секунду',
    ],
  },
  {
    id: 'farmer',
    name: 'Прогулка фермера',
    match: /^(?!.*(тяг|deadlift|row)).*(фермер|farmer)/,
    main: ['forearm', 'trapezius'],
    help: ['abs', 'obliques', 'lower-back', 'calves'],
    load: 'dumbbell',
    timed: true,
    aim: [3, 40],
    tempo: 'Иди ровными короткими шагами',
    cues: [
      'Плечи опущены и отведены назад',
      'Корпус прямой, гантели не качаются',
      'Ставь гантели на пол с прямой спиной',
    ],
  },
  {
    id: 'incline',
    name: 'Жим гантелей на наклонной',
    match: /жим(?!.*(отрицат|вниз)).*наклон|incline(?!.*(treadmill|walk))/,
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
    id: 'closegrip',
    name: 'Жим узким хватом',
    match:
      /жим.*узк.*хват|узк.*хват.*жим|узкий жим|(close|narrow).?grip.*(bench|press)|bench.*(close|narrow).?grip/,
    main: ['triceps', 'chest'],
    help: ['deltoids'],
    load: 'barbell',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Ладони стоят на ширине плеч, не уже',
      'Локти идут вдоль корпуса',
      'Гриф опускается к низу груди',
    ],
  },
  {
    id: 'bench',
    name: 'Жим лёжа',
    match: /жим.*(леж|горизонт|отрицат|головой вниз)|^жим( штанги)?$|^жим( гантелей)? от груди$|bench/,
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
    id: 'swing',
    name: 'Махи гирей',
    match:
      /^(?!.*(сторон|ног)).*(мах.*гир|гир.*мах)|^махи (одной )?гантелью$|свинг|(kettlebell|kb|russian|american) swing/,
    main: ['gluteal', 'hamstring'],
    help: ['lower-back', 'quadriceps', 'deltoids', 'forearm'],
    load: 'dumbbell',
    tempo: 'Вверх быстро, вниз спокойно',
    cues: [
      'Толкай гирю тазом, руки только держат',
      'Внизу спина прямая, гиря проходит между ног',
      'Вверху встань ровно, гиря на уровне груди',
    ],
  },
  {
    id: 'abduction',
    name: 'Разведения ног',
    match:
      /^(?!.*(рук|гантел|назад|вперед|мост|планк)).*(^(развед|отвед).*(ног|бед|колен)|^(мах|подъем)\S* (прям\S+ |одной )?ног\S*.*(сторон|вбок))|hip.*abduct|abductor/,
    main: ['gluteal'],
    help: [],
    load: 'machine',
    tempo: 'Развести за 1 секунду, вернуть за 2',
    cues: [
      'Веди колени в стороны, а не стопы',
      'Таз стоит на месте, корпус не качается',
      'Возвращай ноги медленно, не бросай вес',
    ],
  },
  {
    id: 'lateral',
    name: 'Махи в стороны',
    match: /(мах|развед|развод|подъем).*(сторон|плеч)|(развед|развод)\S* гантел.*(стоя|сидя)|lateral/,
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
    match: /^(?!.*подтяг).*(бицепс|сгиб.*(рук|гантел|штанг))|curl/,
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
    match: /^(?!.*(планк|plank|к подбородк|тягивани\S* (ног|колен))).*(подтяг|pull.?up|chin.?up)/,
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
    id: 'hang',
    name: 'Вис на турнике',
    match:
      /^(?!.*(ног|колен|подтяг|угол)).*(^вис(ы)?(?![а-я])|(мертв|пассивн|активн)\S* вис)|(dead|bar|passive|active).?hang/,
    main: ['forearm'],
    help: ['upper-back', 'deltoids'],
    load: 'body',
    timed: true,
    aim: [3, 30],
    tempo: 'Виси спокойно и дыши ровно',
    cues: [
      'Хват чуть шире плеч, большой палец обнимает перекладину',
      'Плечи чуть опущены, не проваливайся в них',
      'Сходи на опору, а не спрыгивай',
    ],
  },
  {
    id: 'facepull',
    name: 'Тяга к лицу',
    match: /(^|[^д])тяг.*(к лиц|ко? лбу)|лицев\S* тяг|фе[ий]с.?пул|face.?pull/,
    main: ['deltoids'],
    help: ['trapezius', 'upper-back'],
    load: 'machine',
    tempo: 'К себе 1 секунда, назад 2',
    cues: [
      'Тяни канат к глазам, локти идут в стороны',
      'В конце разведи концы каната и сведи лопатки',
      'Корпус стоит на месте, без раскачки',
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
    match: /румын|мертв(?!\S* жук)|rdl|romanian/,
    main: ['hamstring', 'gluteal'],
    help: ['lower-back', 'trapezius', 'forearm'],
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
    // Not «постановка» and «остановка».
    match: /(^|[^а-я])станов|deadlift/,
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
    id: 'dbrow',
    name: 'Тяга гантели одной рукой',
    match:
      /^(?!.*(груд|леж|планк|подбород|chest|renegade|upright|barbell)).*(тяг.*(гантел|гир).*(одной рук|упор|опор)|тяг.*одной (гантел|гир)|одной рук.*тяг.*(гантел|гир)|тяг\S* одной рук\S* .*скам|тяг\S* к поясу.*(упор|опор)|(one|single).?arm.*row|(dumbbell|db) row)/,
    main: ['upper-back'],
    help: ['biceps', 'trapezius'],
    load: 'dumbbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Колено и ладонь стоят на скамье, спина прямая',
      'Тяни гантель к поясу, а не к груди',
      'Корпус не разворачивается за рукой',
    ],
  },
  {
    id: 'row',
    name: 'Тяга штанги в наклоне',
    // A pull to the chin is an exercise for the shoulders.
    match: /^(?!.*подбород).*тяга.*(наклон|штанг|гантел|пояс)|barbell row/,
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
    id: 'hyper',
    name: 'Гиперэкстензия',
    match:
      /^(?!.*(обратн|revers)).*(гипер.?кст|экстензи|разгиб\S* (спин|корпус|туловищ|поясниц)|hyper.?ext|back.?ext)/,
    main: ['lower-back', 'gluteal'],
    help: ['hamstring'],
    load: 'body',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Край подушки стоит ниже сгиба бёдер',
      'Спина прямая, наклон идёт от таза',
      'Вверху корпус и ноги на одной линии, не прогибайся назад',
    ],
  },
  {
    id: 'sideplank',
    name: 'Боковая планка',
    match: /бок\S* (планк|мост)|планк\S* (на )?бок(у|ом)(?![а-я])|side.?(plank|bridge)/,
    main: ['obliques'],
    help: ['abs', 'deltoids', 'gluteal'],
    load: 'body',
    timed: 'always',
    aim: [3, 30],
    tempo: 'Держи и дыши ровно',
    cues: [
      'Локоть стоит прямо под плечом',
      'Таз поднят, тело вытянуто в одну линию',
      'Продержись столько же на другом боку',
    ],
  },
  {
    id: 'thrust',
    name: 'Ягодичный мост',
    match: /ягодич|мост|^(?!.*(планк|вис)).*(подъем|подним|поднят)\S* (таза|бедер)|hip thrust|bridge/,
    main: ['gluteal'],
    help: ['hamstring', 'quadriceps'],
    load: 'barbell',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: [
      'Лопатки лежат на краю скамьи',
      'Вверху голени стоят вертикально',
      'Поднимай таз ягодицами, не прогибай поясницу',
    ],
  },
  {
    id: 'bulgarian',
    name: 'Болгарские выпады',
    match: /болгар(?!.*меш)|bulgarian(?!.*bag)|(выпад|сплит).*ног\S* на скам|rear.?foot.?elevated/,
    main: ['quadriceps', 'gluteal'],
    help: ['hamstring', 'adductors'],
    load: 'dumbbell',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Подъём задней стопы лежит на скамье',
      'Опускайся вниз, а не вперёд',
      'Толкайся пяткой передней ноги',
    ],
  },
  {
    id: 'lunge',
    name: 'Выпады',
    match: /выпад|болгар|сплит.?прис[ея]д|lunge|split.?squat/,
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
    id: 'wallsit',
    name: 'Стульчик у стены',
    match:
      /стульчик|стул у стен|(стат|удерж).*присед.*стен|присед.*стен.*(стат|удерж)|wall.?(sit|chair)/,
    main: ['quadriceps'],
    help: ['gluteal', 'adductors'],
    load: 'body',
    timed: true,
    aim: [3, 40],
    tempo: 'Держи и дыши ровно',
    cues: [
      'Спина и поясница прижаты к стене',
      'Бёдра параллельны полу, колени над пятками',
      'Не упирайся руками в бёдра',
    ],
  },
  {
    id: 'goblet',
    name: 'Гоблет-приседания',
    match:
      /гоблет|goblet|кубков|^(?!.*(болгар|сплит|казач|ноге)).*прис[ея]д\S* с (одной )?(гантелью|гирей)/,
    main: ['quadriceps', 'gluteal'],
    help: ['adductors', 'abs', 'lower-back'],
    load: 'dumbbell',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Держи гантель вертикально у груди',
      'Локти внизу проходят между коленями',
      'Пятки не отрываются от пола',
    ],
  },
  {
    id: 'hack',
    name: 'Гакк-приседания',
    match: /^(?!.*(носк|икр|calf|штанг|barbell)).*(гак|hack)/,
    main: ['quadriceps'],
    help: ['gluteal', 'adductors'],
    load: 'machine',
    tempo: 'Вниз 2 секунды, вверх 1',
    cues: [
      'Спина и поясница прижаты к спинке',
      'Колени идут туда же, куда носки',
      'Вверху оставляй колени чуть согнутыми',
    ],
  },
  {
    id: 'squat',
    name: 'Приседания',
    match: /^(?!.*(казач|cossack)).*(прис[ея]д|squat)/,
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
    // On all fours the leg goes back, and the buttocks work.
    match: /^(?!.*(упор|четверен|назад)).*разгиб.*ног|leg extension/,
    main: ['quadriceps'],
    help: [],
    load: 'machine',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: ['Колено стоит напротив оси тренажёра', 'Вверху задержись на секунду', 'Опускай вес медленно'],
  },
  {
    id: 'calf',
    name: 'Подъёмы на носки',
    match: /носк|носоч|мыск|икр|calf/,
    main: ['calves'],
    help: [],
    load: 'machine',
    tempo: 'Вверх 1 секунда, вниз 2',
    cues: ['Поднимайся как можно выше', 'Внизу опускай пятку ниже ступеньки', 'Колени почти прямые'],
  },
  {
    id: 'twist',
    name: 'Русские скручивания',
    match:
      /^(?!.*планк).*(русск\S* (скруч|твист|поворот)|скруч\S* русск|^твист)|поворот\S* (корпус|туловищ)\S* сидя|russian.twist/,
    main: ['obliques'],
    help: ['abs'],
    load: 'body',
    tempo: 'Поворачивайся медленно, без рывков',
    cues: [
      'Спина прямая, корпус чуть отклонён назад',
      'Поворачивай плечи, а не только руки',
      'Таз и колени стоят на месте',
    ],
  },
  {
    id: 'climber',
    name: 'Скалолаз',
    match:
      /скалолаз(?!ан)|альпинист|бег в (планк|упор)|планк.*подтягив\S* (колен|ног)|mountain.?climber/,
    main: ['abs'],
    help: ['obliques', 'deltoids', 'quadriceps'],
    load: 'body',
    timed: true,
    aim: [3, 30],
    tempo: 'Меняй ноги ровно и не задерживай дыхание',
    cues: ['Ладони стоят прямо под плечами', 'Веди колено к груди', 'Таз не поднимается выше плеч'],
  },
  {
    id: 'rope',
    name: 'Прыжки на скакалке',
    match: /^(?!.*двойн).*скакал|(jump|skipping).?rope|rope.?(jump|skip)/,
    main: ['calves'],
    help: ['quadriceps', 'deltoids', 'forearm'],
    load: 'body',
    timed: true,
    aim: [3, 60],
    cardio: true,
    tempo: 'Прыгай ровно и невысоко',
    cues: [
      'Прыгай на носках, колени мягкие',
      'Крути кистями, локти держи у боков',
      'Отрывайся от пола на пару сантиметров',
    ],
  },
  {
    id: 'crunch',
    name: 'Скручивания',
    match: /скруч|пресс|crunch|sit.?up|(^|[^а-я])сит.?ап/,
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
    match: /^(?!.*(касан|\btap)).*(планк|plank)/,
    main: ['abs'],
    help: ['obliques', 'deltoids'],
    load: 'body',
    timed: 'always',
    aim: [3, 40],
    tempo: 'Держи и дыши ровно',
    cues: [
      'Локти стоят прямо под плечами',
      'Тело прямое, таз не провисает',
      'Живот и ягодицы напряжены, шея прямая',
    ],
  },
  {
    id: 'treadmill',
    name: 'Беговая дорожка',
    match: /^(?!.*(выпад|растяж|планк)).*дорожк|treadmill/,
    main: ['quadriceps', 'calves'],
    help: ['hamstring', 'gluteal'],
    load: 'body',
    timed: true,
    aim: [1, 1200],
    cardio: true,
    tempo: 'Двигайся так, чтобы получалось говорить',
    cues: [
      'Не держись за поручни, руки идут свободно',
      'Ставь стопу под себя, шаг короткий',
      'В конце сбавляй скорость постепенно',
    ],
  },
  {
    id: 'bike',
    name: 'Велотренажёр',
    match: /вело.?(тренаж|эргом)|сайкл|\bbike\b(?!.*crunch)|(indoor|stationary) cycl|spinning/,
    main: ['quadriceps'],
    help: ['gluteal', 'hamstring', 'calves'],
    load: 'body',
    timed: true,
    aim: [1, 1200],
    cardio: true,
    tempo: 'Крути ровно, без рывков',
    cues: [
      'Внизу колено чуть согнуто, не выпрямляй его до конца',
      'Колени идут прямо, а не в стороны',
      'Плечи опущены, на руль не наваливайся',
    ],
  },
  {
    id: 'rower',
    name: 'Гребной тренажёр',
    match: /^(?!.*тяг).*(гребл|гребн\S* (трен|эрг))|rowing (machine|erg)|\brower\b/,
    main: ['quadriceps', 'upper-back'],
    help: ['hamstring', 'gluteal', 'lower-back', 'biceps'],
    load: 'body',
    timed: true,
    aim: [1, 600],
    cardio: true,
    tempo: 'Толчок 1 секунда, назад 2',
    cues: [
      'Сначала толкай ногами, потом отклони корпус, потом тяни руками',
      'Рукоять идёт к низу груди',
      'Возвращайся в обратном порядке',
    ],
  },
  {
    id: 'elliptical',
    name: 'Эллипсоид',
    match: /элл?ип(с|т)|орбитрек|ell?iptical|cross.?trainer/,
    main: ['quadriceps', 'gluteal'],
    help: ['hamstring', 'calves', 'deltoids'],
    load: 'body',
    timed: true,
    aim: [1, 1200],
    cardio: true,
    tempo: 'Двигайся ровно, без рывков',
    cues: [
      'Стопы стоят на педалях всей подошвой',
      'Корпус прямой, на ручки не наваливайся',
      'Толкай и тяни ручки вместе с ногами',
    ],
  },
]
const described = (item) => ({ ...item, video: videos[item.id] ?? null })
export const catalog = [...gym, ...calisthenics].map(described)
export const byId = (id) => catalog.find((item) => item.id === id)
const byWidth = [...calisthenics, ...gym].map(({ id }) => byId(id))

// Finds the technique and muscles for a name the person typed. Unknown names simply have none.
const found = new Map()
export function findExercise(name) {
  const key = exercise(name)
  if (!key) return null
  if (!found.has(key)) {
    if (found.size > 2000) found.clear()
    const kazakh = kazakhLift(key)
    const item =
      catalog.find((item) => exercise(item.name) === key) ??
      (kazakh ? byId(kazakh) : byWidth.find((item) => item.match.test(key)))
    // A press with dumbbells has no bar to load with plates.
    const light = item?.load === 'barbell' && /гантел|гир[яеьи]|dumbbell|kettlebell/.test(key)
    found.set(key, light ? { ...item, load: 'dumbbell' } : (item ?? null))
  }
  return found.get(key)
}

// The same exercise for somebody who trains without weights. The name with «без веса» finds it, and
// where only the drawing holds a dumbbell another one is drawn, see src/motions.js.
const EMPTY_HANDS = Object.fromEntries(
  ['bulgarian', 'stepup', 'twist'].map((id) => [id, { ...byId(id), load: 'body', figure: 'air' + id }]),
)
export function emptyHanded(name) {
  const item = findExercise(name)
  if (!item || IRON.test(exercise(name))) return item
  if (EMPTY_HANDS[item.id]) return EMPTY_HANDS[item.id]
  // The Russian words fit a Russian name only, a diary may hold a Kazakh one.
  const own = kazakhLift(name) ? item.name : name
  const other = item.load === 'body' ? item : findExercise(own + ' без веса')
  return other?.load === 'body' ? other : item
}

// Before the countdown came only planks were counted in seconds. Sets of the other timed exercises that
// were written down until then hold repetitions and are shown as such: the server marks those records
// with `inReps` when it sends them. Nothing in the diary is rewritten. New records say themselves what
// they hold (`sec`), so this date only has to lie after the day when the countdown was deployed.
const COUNTDOWN_SINCE = Date.parse('2027-01-01T00:00:00+05:00')
export const wasInReps = (name, created) =>
  findExercise(name)?.timed === true && !findExercise(name).still && created < COUNTDOWN_SINCE

// The exercises of calisthenics.js were unknown when plans began to say `sec`. A set of theirs that was
// written down without a mark followed the plan, as the sets of any unknown exercise do.
export const wasUnknown = (name) => calisthenics.some(({ id }) => id === findExercise(name)?.id)

// Does the catalogue count the exercise in seconds? It decides only where nothing else is said.
export const isTimed = (name) => !!findExercise(name)?.timed
// Seconds or repetitions? Every screen asks here about a record. Its own `sec` wins over the catalogue,
// because a plan may count any exercise in seconds. `byPlan` is explained at `underPlan`.
export const inSeconds = (row) => row.sec ?? row.byPlan ?? (isTimed(row.name) && !row.inReps)
// The same for an exercise of a plan. Plans mark seconds with `sec`. A plan without the mark is counted
// in repetitions, as it was when it was saved. Only planks always were seconds, and poses that nobody
// does in repetitions (`still`): plans lost the mark while the site did not know «Поза ворона».
export const plannedInSeconds = (lift) => inSeconds({ inReps: wasInReps(lift.name, 0), ...lift })
// Between the first plans in seconds and the countdown the sets of an exercise that only the plan holds
// for a time («Поза ворона 3 × 10 сек») were saved without `sec`. They follow the plan that they were
// made with. Like `inReps`, the mark `byPlan` lives only on the screen.
const UNMARKED = ['2026-12-23', '2026-12-31']
export function underPlan(items, week) {
  const held = new Set(
    (week ?? []).flatMap((day) => day?.lifts ?? []).flatMap((l) => (l.sec ? exercise(l.name) : [])),
  )
  if (!held.size) return items
  return items.map((row) =>
    row.type === 'workouts' &&
    row.sec === undefined &&
    row.date >= UNMARKED[0] &&
    row.date <= UNMARKED[1] &&
    held.has(exercise(row.name))
      ? { ...row, byPlan: true, inReps: undefined }
      : row,
  )
}
// A treadmill or a bike runs for minutes without sets. In a plan it is cardio, see src/parts.js.
export const isMachine = (item) => !!item?.cardio && item.aim[0] === 1
// A walk with dumbbells gets harder with their weight, a plank or a run with its length.
export const weighed = (name) => findExercise(name)?.load !== 'body'

// Do its main muscles need rest before the next training, and do its sets count for them?
export const tires = (item) => !item.cardio && !item.light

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
  // The same without iron and for a beginner: a mat, a chair, a step and a pull-up bar.
  {
    name: 'Всё тело',
    note: 'Если ходишь 2–3 раза в неделю',
    list: ['airsquat', 'pushup', 'pullup', 'floorbridge', 'plank'],
    free: true,
  },
  {
    name: 'Верх',
    note: 'Грудь, спина, плечи, руки',
    list: ['pullup', 'pushup', 'pike', 'benchdip', 'hang'],
    free: true,
  },
  {
    name: 'Низ',
    note: 'Ноги, ягодицы, пресс',
    list: ['airsquat', 'airlunge', 'floorbridge', 'stepcalf', 'crunch', 'sideplank'],
    free: true,
  },
].map((p) => ({ ...p, names: p.list.map((id) => byId(id).name) }))

// The order of a shelf: what the ready sets for this person use goes first. Without weights everything
// that needs none goes before the machines.
const inSets = (free) => new Set(programs.filter((p) => !!p.free === free).flatMap((p) => p.list))
const common = { true: inSets(true), false: inSets(false) }
export const shelfPlace = (item, free = false) =>
  common[free].has(item?.id) ? 0 : free && item?.load !== 'body' ? 2 : 1
