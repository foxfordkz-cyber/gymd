// A question in any order of words. The patterns of askedAbout.js want the usual order, people do not keep it:
// «на сегодня белка сколько у меня ещё?» Here a question belongs to a subject when every word of it is either a
// small word or a word of this subject. One word more («без мяса», «почему») and it stays silent.

const SMALL =
  /^(?:я|мне|меня|мой|моя|мое|мою|моего|моей|моих|мои|у|это|этот|эту|этой|этого|то|же|ли|бы|а|и|да|ну|вот|так|там|уже|еще|ище|исчо|сегодня|сейчас|теперь|щас|вообще|просто|примерно|всего|в|во|на|за|до|с|со|по|к|из|есть|быть|будет|было|был|была|были|как|какой|какая|какое|какие|сколько|скока|что|че|чо|шо|скажи|подскажи|покажи|напомни|глянь|посмотри|посчитай|пожалуйста|плиз|пж|интересно|знать|узнать|хочу|вышло|получилось|получается|идет|дела|тагы|мен|маган|менин|менде|ма|ме|ба|бе|па|пе|не|канша|неше|кандай|калай|бар|бугин|казир|енди|гана|екен|еди|болады|болды|болар|бола|айтшы|корсет|корсетши|осы|бул|сол|де|та|те|ушин)$/
// «Не» is a small word in Kazakh («what») and turns a Russian sentence round.
const FOOD =
  /^(?:калори\S*|ккал|белк\S*|бжу|норм\S*|лимит\S*|акуыз\S*|ед[аеуы]|дн[яюе]|день|конца|кун\S*)$/
const EAT = /^(?:(?:по|с[ъь]?)?есть|(?:по|с)?кушать|жеуге|жеуиме|жей\S*|жесем|можно|влезет|влезает)$/
const ATE =
  /^(?:(?:с[ъь]?|по)?ела?|(?:с|по)?кушала?|набрала?|наела?|с[ъь]?едено|жедим|жеппин|жегеним|много|коп)$/
const TOTAL = /^(?:итог\S*|корытынды\S*)$/
const LEFT = /^(?:остал\S*|остат\S*|калды|калган\S*|калып)$/
const WEEK = /^(?:недел\S*|апта\S*|последн\S*|средн\S*|орташа)$/
const PAST = /^(?:вчера\S*|позавчера|кеше\S*)$/
const TOO_MUCH =
  /^(?:перебор\S*|переела?|обожрал\S*|об[ъь]ел\S*|сорвал\S*|много|лишн\S*|переедаю|коп|артык|тым|слишком|очень)$/
const CALM =
  /^(?:делать|страшно|ничего|плохо|съела?|сьела?|ела?|стыдно|наела\S*|жеп|жедим|койдым|алдым|истеймин|едой|ед[ыу]|калори\S*)$/
const MEALTIME =
  /^(?:завтрак\S*|обед\S*|ужин\S*|перекус\S*|полдник\S*|вечер\S*|утр\S*|ночь|танертен\S*|тангы|туск\S*|кешк\S*|ас\S{0,3})$/
const IDEA =
  /^(?:ид[ее][яюий]+|посоветуй|предложи|накидай|придумай|хочется|после|перед|тренировк\S*|взять|поесть|с[ъь]?есть|покушать|приготовить|перекусить|закинуть|такого|такое|нибудь|вкусн\S*|легк\S*|быстр\S*|сытн\S*|полезн\S*|голодн\S*|жесем|жеуге|жейин|жеймин|усын\S*|дайындай\S*|даярлай\S*|женил\S*)$/
const WANTED = /^(?:ид[ее][яюий]+|посоветуй|предложи|накидай|придумай|что|че|чо|шо|чем|не|усын\S*)$/
const TRAIN = /^(?:трен(?:а|у|е|ы|ировк\S*|ить|ировать\S*|ирую\S*|ю)|жатты\S*|занят\S*|зал\S*)$/
const WHEN = /^(?:когда|следующ\S*|ближайш\S*|кашан|келеси|план\S*|жоспар\S*)$/
const REST =
  /^(?:не|можно|пропустить|пропущу|отдохнуть|отдохну|отдых\S*|устала?|сил|нет|лень|демал\S*|шарша\S*|турмын|жаттыкпа\S*|бармай\S*)$/
const SKIP = /^(?:не|пропустить|пропущу|отдохнуть|отдохну|отдых\S*|демал\S*|жаттыкпа\S*|бармай\S*)$/
const WEIGHT = /^(?:вес\S*|вешу|кг|кило\S*|салма[кг]\S*)$/
const AIM = /^(?:цел\S*|максат\S*|похудеть|сбросить|скинуть|арыктау\S*)$/
const REACH = /^(?:когда|дойду|достигну|приду|успею|кашан|жет\S*)$/
const LOST =
  /^(?:похудела?|сбросила?|скинула?|прибавила?|набрала?|поправил\S*|ушло|изменил\S*|арыкта\S*|тастадым|костым)$/
const MONTH = /^(?:месяц\S*|ай\S{0,3}|последн\S*|время)$/
const SLEEP = /^(?:сон|сна|сну|сном|сплю|спала?|поспала?|спать|высыпа\S*|уйк\S*|уйыкта\S*)$/
const WATER =
  /^(?:вод\S*|су(?:ды|дан|ды)?|выпила?|пила?|пить|выпить|попить|пью|иш\S*|литр\S*|стакан\S*)$/
const STEPS = /^(?:шаг\S*|кадам\S*|прошла?|ходила?|пройти|хожу|нашагала?|жур\S*)$/
const MONEY =
  /^(?:денег|деньг\S*|тенге|бюджет\S*|потрат\S*|потрач\S*|трат\S*|трачу|расход\S*|продукт\S*|акша\S*|жумса\S*)$/
const ENOUGH =
  /^(?:хвата\S*|достаточно|норм\S*|мало|много|надо|нужно|осталось|цел\S*|можно|жет\S*|керек|аз|коп|день|кун\S*)$/

// [needs, words, answer]: one word for every `needs`, and no word outside of `words`.
const SUBJECTS = [
  [[PAST, TOO_MUCH], [PAST, TOO_MUCH, CALM], () => ({ kind: 'calories', ask: 'calm' })],
  [
    [/^(?:обожрал\S*|переела?|об[ъь]ел\S*|сорвал\S*)$/],
    [TOO_MUCH, CALM],
    () => ({ kind: 'calories', ask: 'calm' }),
  ],
  [[WEEK, FOOD], [WEEK, FOOD, ATE, LEFT, EAT], () => ({ kind: 'calories', ask: 'week' })],
  [[WEEK, ATE], [WEEK, ATE], () => ({ kind: 'calories', ask: 'week' })],
  [[WEEK, TOO_MUCH], [WEEK, TOO_MUCH], () => ({ kind: 'calories', ask: 'week' })],
  [
    [PAST, ATE],
    [PAST, ATE, FOOD],
    (words) => ({ kind: 'day', ago: /^поза/.test(words.find((word) => PAST.test(word))) ? 2 : 1 }),
  ],
  [
    [PAST, TOTAL],
    [PAST, TOTAL, FOOD],
    (words) => ({ kind: 'day', ago: /^поза/.test(words.find((word) => PAST.test(word))) ? 2 : 1 }),
  ],
  [
    [/^(?:белк\S*|калори\S*|ккал|акуыз\S*)$/, ENOUGH],
    [FOOD, ENOUGH, ATE],
    () => ({ kind: 'day', ago: 0 }),
  ],
  [[LEFT, FOOD], [LEFT, FOOD, EAT, /^вечер\S*$/], () => ({ kind: 'day', ago: 0 })],
  [[LEFT, EAT], [LEFT, FOOD, EAT], () => ({ kind: 'day', ago: 0 })],
  [[/^(?:сколько|скока|канша)$/, EAT], [EAT, FOOD, /^вечер\S*$/], () => ({ kind: 'day', ago: 0 })],
  [[ATE], [ATE, FOOD], () => ({ kind: 'day', ago: 0, eaten: true })],
  [[MEALTIME, WANTED], [MEALTIME, IDEA, WANTED, /^(?:можно|нужно|надо|лучше)$/], 'idea'],
  [[IDEA, WANTED], [IDEA, WANTED, /^(?:можно|нужно|надо)$/], 'idea'],
  [[SKIP, TRAIN], [REST, TRAIN], () => ({ kind: 'rest' })],
  [[/^(?:жаттыкпа\S*|отдохну\S*|демал\S*)$/], [REST, TRAIN], () => ({ kind: 'rest' })],
  [[TRAIN], [TRAIN, WHEN], () => ({ kind: 'training', ahead: 0 })],
  [[LEFT, AIM], [LEFT, AIM, WEIGHT], () => ({ kind: 'weight', ask: 'now' })],
  [[REACH, AIM], [REACH, AIM, WEIGHT], () => ({ kind: 'weight', ask: 'goal', by: null, kg: null })],
  [[LOST, MONTH], [LOST, MONTH, WEIGHT], () => ({ kind: 'weight', ask: 'month' })],
  [[LOST], [LOST, WEIGHT], () => ({ kind: 'weight', ask: 'month' })],
  [[WEIGHT], [WEIGHT], () => ({ kind: 'weight', ask: 'now' })],
  [[SLEEP], [SLEEP, ENOUGH, WEEK, /^час\S*$|^сагат$/], () => ({ kind: 'sleep' })],
  [[/^(?:вод\S*|су(?:ды|дан)?)$/], [WATER, ENOUGH, WEEK, LEFT], () => ({ kind: 'water' })],
  [[/^(?:шаг\S*|кадам\S*|хожу)$/], [STEPS, ENOUGH, WEEK, LEFT], () => ({ kind: 'steps' })],
  [
    [MONEY],
    [MONEY, WEEK, LEFT, ENOUGH, /^(?:еду|еды|тамак\S*)$/],
    () => ({ kind: 'money', ask: 'spent' }),
  ],
]
export function looseWords(said, mealNamed) {
  // A number changes the question, and a long one says more than its subject.
  if (/\d/.test(said)) return null
  const words = said.match(/\p{L}+/gu) ?? []
  if (!words.length || words.length > 12) return null
  for (const [needs, own, make] of SUBJECTS) {
    if (!needs.every((need) => words.some((word) => need.test(word)))) continue
    if (!words.every((word) => SMALL.test(word) || own.some((list) => list.test(word)))) continue
    return make === 'idea' ? { kind: 'idea', meal: mealNamed(said) } : make(words)
  }
  return null
}
