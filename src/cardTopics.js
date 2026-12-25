// Which questions the coaching cards may answer. This list is small and comes with the page, the cards behind
// it are large and come with the first such question: src/cardAnswer.js.
import { needsCare, plain } from './askedAbout.js'

const STANDS =
  /не (?:раст|увелич|прибав|поднима|двига|ид[её]т|прогресс)|стоит|встал|застр|застой|плато|на месте|оспе|турып кал|турып алд|токтап кал/
const LOAD =
  /жим|присед|тяг[аиуе]|станов|подтяг|отжим|брус|бицепс|махи|выпад|планк|упражн|рабоч|сила(?![а-я])|силов|результат|повтор|штанг|гантел|жатты|(?:^| )куш|итер|тартыл|отыр/
const BODY = /(?:^| )(?:вес(?:а|у|ом)?(?![а-я])|салма[кг]|кило)/
const DOWN = /не (?:уход|пада|сниж|худе|уменьш|сбрас)|кетпе|туспе|арыкта[а-я]*(?:й|май)/
const HOW = /техник|правильно|дурыс|ошибк|кате/
const TRAIN = /трен|заним|зал(?![а-я])|спорт|упражн|жатты/
const LOAD_OR_TRAIN = new RegExp(`${LOAD.source}|${TRAIN.source}`)

// [the subject, what its question must hold]. Letters of Kazakh are written like on a Russian keyboard.
const TOPICS = {
  pullup: [/подтяг|подтян|турник|тартыл/],
  dip: [/брус/],
  pushup: [/отжим|отжат|отжаться|итерил/],
  handstand: [/сто(?:йк|ять)[а-я]* на рук|кол(?:мен|да|га) тур/],
  pistol: [/пистолет|присе[а-я]* на одной ног|бир аяк[а-я]* отырып/],
  lsit: [/(?:^| )угол(?:ок|ка)(?![а-я])|бурыш жаса/],
  lever: [/передн[а-я]* вис|горизонт/],
  planche: [/планш(?!ет)/],
  muscleup: [/выход[а-я]* (?:на )?сил/],
  form: [HOW, LOAD],
  stall: [LOAD, STANDS],
  loses: [BODY, /стоит|встал|застр|плато|на месте|турып|не (?:уход|пада|сниж|уменьш)|кетпе|туспе/],
  gains: [BODY, /не (?:раст|набир|прибав|идет)|оспе|косылма|стоит|турып/],
  thin: [/не (?:худе|могу похуде|получается похуде)|арыктай алма|арыктамай/],
  bulk: [/набрать (?:вес|масс|кило)|набор масс|поправиться|нет аппетит|салма[а-я]* кос|тойып кал/],
  strong: [
    /(?:стать|быть|стану|станов[а-я]*) сильн|(?:увелич|подня|разви|прибав|нарасти)[а-я]* сил[уы](?![а-я])|кушти (?:бол|калай арт)|куш[а-я]* (?:арттыр|кобейт)/,
  ],
  fast: [
    /(?:слишком|очень|чересчур|тым|оте) (?:быстро|резко|тез)/,
    /(?:^| )вес(?![а-я])|худе|салма[кг]|арыкта/,
  ],
  time: [
    /\d+ ?мин|минут|полчаса|(?:мало|нет|не хватает) времени|некогда|уакыт[а-я]* (?:аз|жок)/,
    /трен|есть|всего|только|врем|успе|некогда|жатты|уакыт|гана|бар/,
  ],
  pause: [/отдых[а-я]*|пауз|демал/, /между|подход|арасы|тасил/],
  protein: [
    /белк|белок|протеин|акуыз/,
    /добрать|добира|набрать|набира|мало|не хвата|больше|где взять|недобор|(?:^| )аз|жетпе|толтыр|кобей/,
  ],
  noMeat: [/без мяс|не ем мяс|вегетар|етсиз/],
  hungry: [/голод(?:ен|на|но|ный)|хочется есть|хочу есть|не наеда|сытн|сытост|карн[а-я]* аш|аш бол/],
  evening: [/вечер|ноч|кешк|тунде/, /переку|жор|тянет|хочется|ем(?![а-я])|жеги/],
  sweets: [/сладк|сладост|шоколад|конфет|татти/],
  sleep: [/(?:^| )(?:(?:сон|сна)(?![а-я])|спать|сплю|спится|высып|недосып|засып|заснуть)|уйкы|уйыкта/],
  coffee: [/кофе|кофеин|предтрен/],
  steps: [/шаг(?:и|ов|ам)|(?:больше|мало) хо(?:д|ж)|кадам|жаяу/],
  run: [/(?:^| )(?:бег(?:а|у|о|е)?(?:ть|ю|м)?(?![а-я])|бегать|бегаю|побежать)|пробеж|жугир/],
  cardio: [/кардио|интервал/],
  creatine: [/креатин|добавк|спортпит|спортивн[а-я]* питан/],
  around: [
    /(?:перед|до|после) трен|жаттыгу[а-я]* (?:алдында|дейин|кейин)/,
    /есть|поесть|съесть|ед[аыу]|кушать|же(?:у|й)|тамак/,
  ],
  sore: [/мышц|крепатур|забит|булшык/, /болят|крепатур|забит|сырка/],
  exams: [/сесси|экзамен|емтихан/],
  feast: [/(?:^| )то(?:й|е|я|ю|йда|йга)(?![а-я])|свадьб|праздник|застоль|мереке/],
  ramadan: [/рамадан|рамазан|(?:^| )ораз/],
  stiff: [/гибк|растяж|растяг|шпагат|скован|созылу|икемди/],
  chest: [/(?:^| )груд[ьинея]|кеуде/],
  back: [/(?:^| )спин|(?:^| )арка(?:м|ны|га)?(?![а-я])/],
  shoulders: [/(?:^| )плеч|иык/],
  arms: [/(?:^| )рук(?:и|у|ам)?(?![а-я])|бицепс|трицепс/],
  legs: [/(?:^| )ног(?:и|у|ам)?(?![а-я])|квадрицепс|бедр|(?:^| )аяк/],
  glutes: [/ягодиц|(?:^| )поп(?:а|у)(?![а-я])|боксе/],
  abs: [/(?:^| )пресс|живот|кубик|(?:^| )ишти? булшык/],
  plan: [/план|сколько (?:раз|дней)|неше рет|жоспар/, /раз|дн(?:я|ей)|рет|кун/, TRAIN],
  warmup: [/разми|разогр|кыздыр/],
  back2: [/после (?:перерыв|отпуск|болезн|каникул)|давно не|перерыв|вернуться|узилис|кайта баста/],
  start: [/лень|мотивац|заставить|не хочется трен|не могу начать|с чего начать|неден баста|ерин/],
  water: [/мало пью|забываю пить|больше пить|су ишу[а-я]* умыт/],
  fibre: [/клетчатк|овощ|кокенис/],
  iron: [/желез[оа]|темир/],
  calcium: [/кальци/],
  salt: [/(?:^| )сол(?:ь|и|еного|ёного)(?![а-я])|(?:^| )туз/],
  vitamin: [/витамин[а-я]* [dд](?![а-я])/],
  cafe: [/столов|кафе|ресторан|асхана/],
  together: [
    /вдвоем|вместе с|с (?:мужем|женой|другом|подругой|парнем|девушкой)|екеумиз|бирге/,
    /трен|заним|спорт|(?:^| )зал|ужин|(?:^| )ед[аыу]|готов|жатты|тамак|кешк/,
  ],
  period: [/месячн|менстр|етеккир/, /обильн|слабост|устал|коп/],
  before: [/(?:перед|до) месячн|етеккир[а-я]* алдында/, BODY],
  firstDays: [/месячн|менстр|етеккир/, /тяжел|ауыр(?![а-я]*(?:ады|са))|первы[а-я]* д/, LOAD_OR_TRAIN],
  test: [
    /проверить|узнать|тест|проходка|максимум|тексер/,
    /максимум|рекорд|проходка|(?:^| )пм(?![а-я])/,
  ],
  light: [
    /гантел|гир[яиь]|штанг|блин/,
    /(?:стал|слишком|очень)[а-я]* легк|легк[а-я]* (?:стал|гантел)|тяжелее нет|нет (?:тяжелее|больше)|жениль? (?:бол|кал)|ауырыра[кг][а-я]* жок/,
  ],
}

// Questions that sound like a subject and want something else than a task.
const OTHER = [
  // «What for» wants an explanation.
  /зачем|что такое|неге керек|не деген/,
  // A card knows nothing about an allergy.
  /аллерг|непереносим|не перевар/,
  // Out of breath, an aching joint, a pounding heart: questions about health.
  /задых|дышать|одышк|тыныс|ентиг|(?:^| )но(?:ет|ют)(?![а-я])|щелка|хруст|сердц|журе[кг]/,
  // «Move the legs to Sunday», «write down», «how much did I sleep»: the diary itself.
  /^(?:добав|запиш|перенес|поменя|замени|удали|убери|поставь|отметь|напомни|покажи|сделай|составь|создай|напиши)/,
  /(?:^| )(?:кос|жаз|ауыстыр|ошир|кой|корсет)(?:шы|ыншы|инши)?[.!]?$/,
  /сколько (?:раз )?(?:я|у меня)(?![а-я])/,
]

const AMOUNTS = ['protein', 'iron', 'calcium', 'salt', 'vitamin', 'fibre', 'water']

// { said, topics } or null. Pain, illness, pregnancy and an eating disorder have words of their own.
export function cardTopics(question) {
  const said = plain(question ?? '')
  if (!said.trim() || needsCare(said) || OTHER.some((words) => words.test(said))) return null
  let topics = Object.keys(TOPICS).filter((key) => TOPICS[key].every((words) => words.test(said)))
  // A bar that does not go up is no body weight, and a skill is more exact than its muscle.
  if (topics.includes('stall')) topics = topics.filter((key) => key !== 'loses' && key !== 'gains')
  // Sore after the bench press: about the soreness, not about more work for the chest.
  if (topics.includes('sore')) topics = ['sore']
  // «How much iron does a woman need» asks for a number.
  if (/сколько|канша/.test(said)) topics = topics.filter((key) => !AMOUNTS.includes(key))
  if (DOWN.test(said)) topics = topics.filter((key) => key !== 'gains')
  return topics.length ? { said, topics } : null
}
// A few words about the health have a checked card of their own. It stands under the words of care, which
// come first, and it never says to train through it: src/cardTalk.js.
const CAREFUL = {
  fever: [/температур(?!а нормальн)|(?:^| )кызу[а-я]* (?:бар|котер)/],
  cold: [/простуд|насморк|тумау/],
  periodPain: [/месячн|менстр|етеккир/, /бол(?:ит|ят|ь|ьно)|ауыр/],
  // «Три месяца» is what the card is about, a few days late are not.
  noPeriod: [
    /месячн|менстр|етеккир/,
    /(?:3|трет[а-я]*|три|4|четыре|5|пять|6|шесть|полгода|уш|торт|жарты жыл)(?: [а-я]+)? ?(?:месяц|ай(?![а-я]*т)|$)|полгода|жарты жыл/,
    /нет|пропал|не приход|не идут|исчез|келме|жок|токта/,
  ],
}
export function careTopic(question) {
  const said = plain(question ?? '')
  return (
    Object.keys(CAREFUL)
      .reverse()
      .find((key) => CAREFUL[key].every((words) => words.test(said))) ?? null
  )
}
// These two get their picture and their numbers from the diary itself, the cards stand below them.
export const addsTask = (asked, about) =>
  !!asked &&
  ['weight', 'exercise'].includes(about?.kind) &&
  asked.topics.some((key) => ['stall', 'loses', 'gains', 'thin'].includes(key))
// «How do I learn it», «it does not grow», «I have 15 minutes»: the task is the answer. For everything else
// Claude decides by itself whether it needs the cards.
const SKILL = ['pullup', 'dip', 'pushup', 'handstand', 'pistol', 'lsit', 'lever', 'planche', 'muscleup']
const LEARN = /науч|освоить|не могу|не получа|не выход|уйрен|алмай|шыкпай/
export const wantsTask = (asked) =>
  !!asked &&
  asked.topics.some(
    (key) =>
      ['stall', 'strong', 'fast', 'loses', 'gains', 'thin', 'time'].includes(key) ||
      (SKILL.includes(key) && LEARN.test(asked.said)),
  )
