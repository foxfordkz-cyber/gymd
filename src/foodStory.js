import { inPlainLetters } from './kazakhFoods.js'

// What a sentence tells about its foods besides their weight: whether they were eaten, on which day and at which
// meal. It works with the places of the words and of the foods, not with the foods themselves. All words are in
// small letters without the Kazakh ones: "жеген жоқпын" is "жеген жокпын".

const EATEN =
  /^(?:ел[аи]?|съел[аи]?|поел[аи]?|пил[аи]?|выпил[аи]?|попил[аи]?|с?кушал[аи]?|покушал[аи]?|(?:по|до)?завтракал[аи]?|позавтракал[аи]?|(?:по)?обедал[аи]?|(?:по)?ужинал[аи]?|перекусил[аи]?|жед[иы][мк]|и[шч]т[иы][мк]|жеп|и[шч]ип|тамактанд[иы][мк])$/
// Before a food or behind it: «не ел хлеб», «хлеб не ел».
const NOT_DONE =
  /^(?:ел[аи]?|ем|едим|съел[аи]?|съем|поел[аи]?|пил[аи]?|пью|выпил[аи]?|выпью|стал[аи]?|буду|будем|успел[аи]?|хочу|хотел[аи]?|захотел[аи]?|смог(?:ла|ли)?|с?кушал[аи]?|взял[аи]?|брал[аи]?|заказывал[аи]?|заказал[аи]?|купил[аи]?|трогал[аи]?|тронул[аи]?|было|был[аи]?|добавлял[аи]?|добавил[аи]?|добавляю|клал[аи]?|положил[аи]?|кладу|сыпал[аи]?|лил[аи]?|налил[аи]?)$/
const ADDED = /^(?:добав|клал|полож|клад|сып|лил|налил|кос|сал)/
const KAZAKH_NOT =
  /^(?:же|и[шч]|ал|кос|сал|тати)(?:м[еа]|п[еа])(?:д[иы][мк]|йм[иы][нз]|ген(?:мин)?|ган(?:мын)?)$/
const DONE_IN_KAZAKH = /^(?:жеген|и[шч]кен|алган|коскан|салган|таткан)$/
const NONE = /^(?:жок(?:пын|пыз)?|емес(?:пин|пиз)?)$/
// Food of tomorrow, on the list of the shop or gone: «плов на завтра», «надо купить молоко», «закончился хлеб».
const NOT_YET =
  /^(?:завтра|послезавтра|ертен|бурсигуни|(?:до)?купить|за?кончил(?:ся|ась|ось|ись)|мечтаю|алу)$/
// A part of the sentence that begins with one of these stands against the part before it.
const BUT = /^(?:а|но|зато|только|лишь|кроме|тек|бирак)$/
const AND = /^(?:и|или|ни|жане|мен|пен|бен|да|плюс)$/
const JOINT = /^(?:и|еще|потом|затем|жане|сосын|кейин)$/

// Words that only tell what happened to the food are no part of its name: «не ел», «жеген жоқпын», «купил».
export const isRefused = (words, i) =>
  (words[i] === 'не' && NOT_DONE.test(words[i + 1] ?? '')) ||
  (words[i - 1] === 'не' && NOT_DONE.test(words[i]))
export const isTelling = (words, i) =>
  isRefused(words, i) ||
  (NONE.test(words[i]) && DONE_IN_KAZAKH.test(words[i - 1] ?? '')) ||
  [KAZAKH_NOT, BOUGHT, TOOK, NOT_YET, TELLING, USUAL_IN_KAZAKH, EATEN].some((some) =>
    some.test(words[i]),
  )
const TELLING =
  /^(?:нету?|не|ни|надо|нужно|керек|же|что|позавчера|алдынгуни|все|ем|едим|пью|пьем|кроме|вместо|орн(?:ына|ынан)|тек|лишь|ничего|ештене|зато|сатып|всегда|обычно)$/

const BOUGHT = /^(?:купил[аи]?|закупил[аи]?|накупил[аи]?|прикупил[аи]?|докупил[аи]?|покупал[аи]?)$/
const TOOK = /^(?:взял[аи]?|алд[ыи][мк]|алып)$/
const SHOP = /^(?:дукен|базар|магазин|супермаркет|маркет)/

const DAYS = [
  [0, /^(?:сегодня|бугин)$/],
  [1, /^(?:вчера|кеше)$/],
  [2, /^(?:позавчера|алдынгуни)$/],
]

// «Как обычно», «әдеттегідей», «кешегідей»: the person means food that the diary knows already.
const AS = /^(?:обычно|всегда|вчера|раньше|прежде)$/
const USUAL_IN_KAZAKH = /^(?:адеттегидей|адеттеги|кундегидей|бурынгыдай|кешегидей|баягыдай)$/

// The names are those of the diary. A word of the time of the day gives way to a name of the meal beside it:
// «вечером перекусил».
export const MEALS = ['Завтрак', 'Обед', 'Ужин', 'Перекус']
const NAMED = [
  ['Перекус', /^(?:перекус|полдник|бесин$|бесинде$)/],
  ['Завтрак', /^(?:по)?завтрак/],
  ['Обед', /^(?:обед|пообед|ланч|бранч)/],
  ['Ужин', /^(?:ужин|поужин)/],
]
const TIMES = [
  ['Завтрак', /^(?:утр(?:о|а|ом|ечком)$|танертен|тангы$|ертенги(?:сын|син)?$|танда$)/],
  ['Обед', /^(?:днем$|полдень$|туск[иы]$|тусте$|туске$)/],
  ['Ужин', /^(?:вечер(?:а|ом|ком)?$|кешк[иыае]|кешкилик|кешкурым$)/],
]
const hourMeal = (hour) =>
  hour >= 4 && hour < 11
    ? 'Завтрак'
    : hour >= 11 && hour < 16
      ? 'Обед'
      : hour >= 16 && hour < 18
        ? 'Перекус'
        : hour >= 18 && hour < 24
          ? 'Ужин'
          : null

const plainOf = ({ word }) => inPlainLetters(word ?? '')
const isEnd = ({ sign }) => /^[.?!;\n]$/.test(sign ?? '')

// For the places in `foods`, every one of them the place of a food: which were not eaten (`denied`) and which
// were only bought, `dayAt(place)` says how many days ago and `mealAt(place)` at which meal or null. `usual` are
// the parts of the sentence that name no food, only that it was as always.
export function storyOf(tokens, foods, clock = []) {
  const words = tokens.map(plainOf)
  const within = (from, to) => foods.filter((at) => at >= from && at < to)
  const end = (i) => (i < tokens.length ? tokens[i].from : Infinity)

  // Sentences, and their parts between commas and words like «но».
  const parts = []
  let sentence = 0
  let part = null
  tokens.forEach((token, i) => {
    if (token.sign) {
      part = null
      if (isEnd(token)) sentence++
      return
    }
    if (!part || BUT.test(words[i]))
      parts.push((part = { sentence, first: i, against: BUT.test(words[i]) }))
    part.last = i
  })
  const wordsOf = ({ first, last }) => words.slice(first, last + 1).map((word, i) => [word, first + i])

  const denied = new Set()
  parts.forEach((one, n) => {
    for (const [word, i] of wordsOf(one)) {
      const kazakh = DONE_IN_KAZAKH.test(word) && NONE.test(words[i + 1] ?? '')
      const cue =
        kazakh ||
        KAZAKH_NOT.test(word) ||
        (word === 'не' && NOT_DONE.test(words[i + 1] ?? '')) ||
        /^нету?$/.test(word)
      if (word === 'ни') for (const at of within(end(i), end(one.last + 1)).slice(0, 1)) denied.add(at)
      if (word === 'вместо') for (const at of within(end(i), Infinity).slice(0, 1)) denied.add(at)
      if (/^орн(?:ына|ынан)$/.test(word)) for (const at of within(0, end(i)).slice(-1)) denied.add(at)
      // «Ел всё кроме хлеба», but «ничего кроме кефира» was the kefir.
      const nothing = parts.slice(0, n).some((other) => other.refused || other.nothing)
      if (/^(?:ничего|ничто|никакой|ештене)$/.test(word)) one.nothing = true
      if (word === 'кроме' && !nothing)
        for (const at of within(end(i), end(one.last + 1))) denied.add(at)
      // «Съел бы бургер» is a wish.
      const wish = word === 'бы' && [words[i - 1], words[i + 1]].some((own) => EATEN.test(own ?? ''))
      const later = NOT_YET.test(word) && !wordsOf(one).some(([own]) => EATEN.test(own))
      if (wish || later) for (const at of within(end(one.first), end(one.last + 1))) denied.add(at)
      // «Не суп, а борщ».
      const instead = parts[n + 1]?.against && words[parts[n + 1].first] === 'а'
      if (word === 'не' && instead) for (const at of within(end(i), end(i + 2))) denied.add(at)
      if (!cue) continue
      one.refused = true
      const verb = word === 'не' ? words[i + 1] : word
      const done = wordsOf(one).filter(([other, at]) => EATEN.test(other) && words[at - 1] !== 'не')
      const earlier = done.findLast(([, at]) => at < i)
      let start = end(one.first)
      if (earlier) {
        // «Суп ел, хлеб не ел» against «съел суп и хлеб не ел».
        const leads = !within(start, end(earlier[1])).length
        const joint = wordsOf(one).findLast(
          ([other, at]) => JOINT.test(other) && at > earlier[1] && at < i,
        )
        start = leads && joint ? end(joint[1]) : end(earlier[1])
        if (leads && !joint) start = within(start, end(i)).at(-1) ?? start
      }
      const before = within(start, end(i))
      if (before.length) {
        for (const at of ADDED.test(verb) || word === 'нет' ? before.slice(-1) : before) denied.add(at)
        continue
      }
      // «Дома нет хлеба».
      if (/^нету?$/.test(word)) {
        for (const at of within(end(i), end(i + 2))) denied.add(at)
        continue
      }
      const eaten = done.find(([, at]) => at > i)
      for (const at of within(end(i), eaten ? end(eaten[1]) : end(one.last + 1))) denied.add(at)
      // «Не ел хлеб, молоко, только борщ»: the list goes on until «только».
      const rest = parts.slice(n + 1).filter(({ sentence: own }) => own === one.sentence)
      const turn = rest.findIndex(({ against }) => against)
      const list = rest.slice(0, Math.max(turn, 0))
      if (!eaten && !list.some((other) => wordsOf(other).some(([own]) => EATEN.test(own))))
        for (const other of list)
          for (const at of within(end(other.first), end(other.last + 1))) denied.add(at)
    }
  })

  // «Дүкеннен сүт пен нан алдым», «купил пиццу»: bought and not eaten, when nobody says so.
  const bought = new Set()
  for (let n = 0; n <= sentence; n++) {
    const own = parts.filter((one) => one.sentence === n)
    const foodsOf = ({ first, last }) => within(end(first), end(last + 1))
    let from = 0
    let list = null
    let inShop = false
    own.forEach((part, at) => {
      const said = wordsOf(part)
      inShop ||= said.some(([word]) => SHOP.test(word))
      const shop = inShop && said.some(([word]) => TOOK.test(word))
      const paid = said.some(
        ([word, i]) => BOUGHT.test(word) || (word === 'сатып' && TOOK.test(words[i + 1] ?? '')),
      )
      // «На обед купил пиццу» was the lunch.
      const named = (shop || paid) && said.some(([word]) => NAMED.some(([, name]) => name.test(word)))
      if (named || said.some(([word, i]) => EATEN.test(word) && words[i - 1] !== 'не')) {
        // «Купила салат, съела»: the second part is about the same food.
        if (list && foodsOf(part).length) for (const place of list) bought.add(place)
        list = null
        from = at + 1
      } else if (shop || paid) {
        // In Kazakh the word stands behind its foods: «нан, сүт алдым».
        list = own.slice(from, at + 1).flatMap(foodsOf)
      } else list?.push(...foodsOf(part))
    })
    for (const place of list ?? []) bought.add(place)
  }

  const usual = []
  words.forEach((word, i) => {
    const as = word === 'как' && AS.test(words[i + 1] ?? '')
    const same = word === 'то' && words[i + 1] === 'же' && /^(?:самое|что)$/.test(words[i + 2] ?? '')
    const mine = /^обычн/.test(word) && NAMED.some(([, name]) => name.test(words[i + 1] ?? ''))
    if (!as && !same && !mine && !USUAL_IN_KAZAKH.test(word)) return
    const last = i + (same ? 2 : as || mine ? 1 : 0)
    const one = parts.find(({ first, last: until }) => first <= i && i <= until)
    // «Кофе как обычно» names its food, «обед как обычно и компот» has the usual lunch and a drink more.
    const more = JOINT.test(words[last + 1] ?? '') && !within(end(one.first), end(last + 1)).length
    if (!more && within(end(one.first), end(one.last + 1)).length) return
    usual.push({
      at: end(one.first),
      from: tokens[one.first].from,
      to: tokens[more ? last : Math.max(last, one.last)].to,
      more,
    })
  })

  const days = tokens.flatMap((token, i) => {
    // «Как вчера», «то же, что и вчера» are about the food, not about the day.
    if (words[i - 1] === 'как' || words.slice(0, i).some((word) => /^же$/.test(word))) return []
    const day = DAYS.find(([, name]) => name.test(words[i]))
    return day ? [{ at: token.from, day: day[0] }] : []
  })
  const dayAt = (at) => (days.findLast((one) => one.at < at) ?? days[0])?.day ?? 0

  // The words of a meal. Two of them side by side are one: «вечером на ужин», «днём перекусил».
  const marks = []
  tokens.forEach((token, i) => {
    const before = words[i - 1]
    // «Сухой завтрак» is food, «после обеда» is later than the meal and «до ужина» earlier.
    if (/^сух/.test(before ?? '')) return
    const named = NAMED.find(([, name]) => name.test(words[i]))
    const time = !named && TIMES.find(([, name]) => name.test(words[i]))
    if (!named && !time) return
    const beside = named && /^(?:после|до|перед|между)$/.test(before ?? '')
    const between = words[i - 2] === 'между' || words[i - 3] === 'между'
    if (beside || between)
      return before === 'после' || before === 'между' || between
        ? marks.push({ at: token.from, meal: 'Перекус', i, strong: true })
        : undefined
    // «На второй завтрак» is a snack.
    const second = /^втор/.test(before ?? '')
    marks.push({ at: token.from, meal: second ? 'Перекус' : (named ?? time)[0], i, strong: !!named })
  })
  for (const { at, hour } of clock) {
    const meal = hourMeal(hour)
    if (meal) marks.push({ at, meal, i: tokens.findIndex(({ from }) => from >= at) - 0.5 })
  }
  marks.sort((a, b) => a.at - b.at)
  const joined = []
  // «Завтрак как обычно, в обед суп»: that breakfast has no foods here.
  const asUsual = ({ at }) => usual.some(({ from, to, more }) => !more && at >= from && at < to)
  for (const mark of marks.filter((one) => !asUsual(one))) {
    const last = joined.at(-1)
    const food = last && within(last.at, mark.at).length
    // Nothing was named between the two.
    if (last && !food) {
      if (last.strong && !mark.strong) continue
      joined[joined.length - 1] = { ...mark, at: last.at, until: mark.at }
    } else joined.push(mark)
  }
  const firstFood = foods.length ? Math.min(...foods) : Infinity
  const lastFood = foods.length ? Math.max(...foods) : -1
  // «Кофе на завтрак, суп на обед»: the meal stands behind its food.
  const behind =
    joined.length > 0 && firstFood < joined[0].at && lastFood < (joined.at(-1).until ?? joined.at(-1).at)
  const partAt = (at) =>
    parts.find(({ first, last }) => tokens[first].from <= at && at < tokens[last].to)
  const mealAt = (at) => {
    if (!joined.length) return null
    const ahead = joined.find((mark) => mark.at > at)
    if (behind) return (ahead ?? joined.at(-1)).meal
    const last = joined.findLast((mark) => mark.at < at)
    if (last) return last.meal
    // «Омлет утром, в обед суп»: the first meal stands behind its food, the next ones before it.
    const own = partAt(at)
    return own && ahead && ahead.at < tokens[own.last].to ? ahead.meal : null
  }
  // «Завтрак как обычно, в обед суп»: the meal stands in the same words.
  for (const one of usual)
    one.meal = marks.find(({ at }) => at >= one.from && at < one.to)?.meal ?? mealAt(one.at)
  return { denied, bought, usual, dayAt, mealAt }
}
