// Food words in Kazakh, read as the Russian words that the table, the drawings and the search know:
// "тауық қосылған қарақұмық" is read as "гречка курица". Only for looking a food up, the diary keeps the
// name that the person wrote.

// What a word is read as, then the Kazakh words. `a|b` is one of them, `?` may be missing, `*` has to be
// "of something": "балық майы" is fish oil, "балық маймен" is fish with oil.
const OWN = 'own'
const WORDS = [
  ['плов', 'палау'],
  ['бешбармак', 'бешбармақ, беспармақ, бесбармақ, ет асу, қазақша ет'],
  ['куырдак', 'қуырдақ'],
  ['лагман', 'лағман'],
  ['манты', 'мәнті'],
  ['пельмени', 'тұшпара'],
  ['баурсак', 'бауырсақ'],
  ['наурыз коже', 'наурыз көже'],
  ['курт', 'құрт'],
  ['шубат', 'шұбат, түйе сүт'],
  ['кумыс', 'қымыз, бие сүт'],
  ['шашлык', 'кәуап'],
  ['пирожок', 'бәліш'],
  ['лепешка', 'таба|тандыр нан'],
  ['пюре', 'езбе'],
  ['куриный суп', 'тауық сорпа|көже'],
  ['картофель фри', 'фри картоп'],
  ['лапша быстрого приготовления', 'тез дайындалатын|пісетін кеспе'],
  ['яичница', 'қуырылған жұмыртқа'],
  ['сырники', 'сүзбе құймақ'],
  ['блины', 'құймақ'],
  ['суп', 'көже'],
  ['суп лапша', 'үй|тауық? кеспе көже|сорпа, үй|тауық кеспе'],
  ['лапша', 'кеспе'],

  ['индейка', 'күркетауық төс|сан? ет|фарш?, күрке тауық төс|сан? ет|фарш?'],
  ['печень куриная', 'тауық бауыр'],
  ['бедро', 'тауық сан|бұт ет?'],
  ['куриная ножка', 'тауық сирақ|балтыр ет?'],
  ['твистер', 'орама|ролл цезарь, цезарь орама|ролл, нанға оралған тауық'],
  ['растворимый кофе с сахаром', 'қантты еритін кофе'],
  ['куриное филе', 'тауық төс ет?'],
  ['курица', 'тауық ет|фарш?, балапан ет'],
  ['грудка', 'төс ет?'],
  ['говядина', 'сиыр төс|сан|қабырға|жауырын? ет|фарш, сиыр төс|қабырға|жауырын|стейк|котлет'],
  ['говяжья печень', 'сиыр бауыр'],
  ['баранина', 'қой|қозы|тоқты төс|сан|қабырға|жауырын? ет|фарш, қой|қозы төс|қабырға|жауырын'],
  ['баранина сорпа', 'қой|қозы сорпа'],
  ['конина', 'жылқы ет?, тай|құлын ет'],
  ['казы', 'қазы'],
  ['свинина', 'шошқа ет?'],
  ['печень', 'қой|қозы|жылқы? бауыр'],
  ['фарш', 'тартылған ет, фаршталған'],
  ['колбаса', 'жылқы|сиыр|тауық? шұжық'],
  ['мясо', 'ет'],
  ['красная рыба', 'қызыл балық'],
  ['лосось', 'албырт балық? ет?'],
  ['сельдь', 'майшабақ'],
  ['рыба', 'балық ет?'],
  ['креветки', 'асшаян'],

  ['яйцо', 'тауық? жұмыртқа'],
  ['творог', 'сүзбе'],
  ['греческий йогурт', 'грек йогурт'],
  ['сыр моцарелла', 'моцарелла ірімшік'],
  ['сыр фета', 'фета ірімшік'],
  ['брынза', 'брынза ірімшік'],
  ['сыр', 'ірімшік'],
  ['сметана', 'қаймақ'],
  ['молоко', 'сиыр? сүт'],
  ['катык', 'қатық'],
  ['сливочное масло', 'сары май, сарымай, сиыр май*'],

  ['гречка', 'қарақұмық жарма? ботқа?, қара құмық жарма? ботқа?'],
  ['овсянка', 'сұлы жарма|үлпек? ботқа?'],
  ['рис', 'күріш жарма? ботқа?'],
  ['пшено', 'тары жарма? ботқа?'],
  ['перловка', 'арпа жарма? ботқа?'],
  ['булгур', 'бұлғыр'],
  ['каша', 'ботқа'],
  ['ржаной хлеб', 'қара бидай? нан, қарабидай нан'],
  ['цельнозерновой хлеб', 'тұтас|бүтін дәнді нан'],
  ['хлеб', 'бидай? нан'],
  ['булочка', 'тоқаш'],
  ['мука', 'ұн'],
  ['тесто', 'қамыр'],
  ['фасоль', 'үрме бұршақ, үрмебұршақ'],
  ['горошек', 'көк|жасыл бұршақ'],
  ['горох', 'асбұршақ, ас? бұршақ'],
  ['нут', 'ноқат'],
  ['чечевица', 'жасымық'],

  ['картофель', 'картоп'],
  ['морковь', 'сәбіз'],
  ['соленый огурец', 'тұздалған|маринадталған қияр'],
  ['огурец', 'қияр'],
  ['помидор', 'қызанақ'],
  ['квашеная капуста', 'ашытылған|тұздалған қырыққабат|орамжапырақ'],
  ['капуста', 'қырыққабат, орамжапырақ'],
  ['свекла', 'қызылша'],
  ['лук', 'пияз'],
  ['чеснок', 'сарымсақ'],
  ['перец', 'бұрыш'],
  ['тыква', 'асқабақ ботқа?'],
  ['кабачок', 'кәді'],
  ['баклажан', 'баялды'],
  ['грибы', 'саңырауқұлақ, қозықұйрық'],
  ['салат листовой', 'жапырақты салат, салат жапырақ*'],
  ['кукуруза', 'жүгері'],
  ['редис', 'шалғам'],
  ['укроп', 'аскөк'],
  ['петрушка', 'ақжелкен'],

  ['яблоко', 'алма'],
  ['груша', 'алмұрт'],
  ['виноград', 'жүзім'],
  ['изюм', 'мейіз'],
  ['абрикос', 'өрік'],
  ['курага', 'кептірілген өрік'],
  ['чернослив', 'қара өрік'],
  ['слива', 'алхоры'],
  ['персик', 'шабдалы'],
  ['финики', 'құрма'],
  ['гранат', 'анар'],
  ['дыня', 'қауын'],
  ['арбуз', 'қарбыз'],
  ['клубника', 'құлпынай, бүлдірген'],
  ['малина', 'таңқурай'],
  ['вишня', 'шие'],
  ['смородина', 'қарақат'],
  ['ягоды', 'жидек'],
  ['фрукты', 'жеміс'],

  ['арахис', 'жержаңғақ, жер жаңғақ'],
  ['фундук', 'орман жаңғақ'],
  ['грецкий орех', 'грек? жаңғақ'],
  ['миндаль', 'бадам'],
  ['семечки тыквы', 'асқабақ дән|тұқым|шемішке'],
  ['семечки', 'күнбағыс дән|тұқым?, шемішке'],
  ['кунжут', 'күнжіт'],
  ['масло оливковое', 'зәйтүн май'],
  ['масло подсолнечное', 'күнбағыс|өсімдік май'],
  ['масло', 'май'],

  ['мед', 'бал'],
  ['сахар', 'қант'],
  ['соль', 'тұз'],
  ['варенье', 'тосап'],
  ['конфеты', 'кәмпит'],
  ['молочный шоколад', 'сүтті шоколад'],
  ['мороженое', 'балмұздақ'],
  ['чай', 'шай, шәй'],
  ['вода', 'су'],
  ['сок', 'сок, апельсин? шырын'],

  // What people buy between the meals and order in a café.
  ['щи', 'қырыққабат|орамжапырақ көже|сорпа'],
  ['уха', 'балық сорпа|көже'],
  ['гороховый суп', 'асбұршақ|бұршақ көже|сорпа'],
  ['суп из чечевицы', 'жасымық көже|сорпа'],
  ['грибной суп', 'саңырауқұлақ көже|сорпа'],
  ['молочный суп', 'сүт|сүтті көже|кеспе'],
  ['фруктовый салат', 'жеміс салат'],
  ['мисо суп', 'мисо көже|сорпа'],
  ['салат мимоза', 'мимоза салат'],
  ['сельдь под шубой', 'тон астындағы майшабақ'],
  ['греческий салат', 'грек салат'],
  ['крабовый салат', 'краб салат'],
  ['талкан', 'талқан'],
  ['перепелиные яйца', 'бөдене жұмыртқа'],
  ['тушеная капуста', 'бұқтырылған қырыққабат|орамжапырақ'],
  ['овощное рагу', 'көкөніс рагу'],
  ['рыбная котлета', 'балық котлет'],
  ['чак-чак', 'шақ шақ, шақшақ'],
  ['глазированный сырок', 'глазурьлі сырок|ірімшік'],
  ['холодный чай', 'салқын|суық|мұздай шай'],
  ['вино', 'шарап'],
  ['водка', 'арақ'],
  ['яблочный сок', 'алма шырын*|сок*'],
  ['томатный сок', 'қызанақ шырын*|сок*'],
  ['молочный коктейль', 'сүт|сүтті коктейль|коктейл'],
  ['энергетик', 'қуат сусын*'],
  ['сгущенное молоко', 'қоюлатылған|қойылтылған сүт'],
  ['протеиновый батончик', 'протеин батончик'],
  ['овсяное печенье', 'сұлы печенье'],
  ['булочка с корицей', 'даршын|дәмшін тоқаш'],
  ['яблочный пирог', 'алма бәліш|пирог'],
  ['жареная картошка', 'майға? қуырылған картоп'],
  ['кедровые орехи', 'самырсын|балқарағай жаңғақ'],
  ['утка', 'үйрек ет?'],
  ['кролик', 'қоян ет?'],
  ['говяжий язык', 'сиыр тіл*'],
  ['куриные сердечки', 'тауық жүрек'],
  ['куриные желудки', 'тауық асқазан|бөтеге'],
  ['куриные крылышки', 'тауық қанат'],
  ['копченая колбаса', 'ысталған|сүрленген шұжық'],
  ['сало', 'шошқа май*'],
  ['щука', 'шортан ет?'],
  ['крабовые палочки', 'краб таяқша'],
  ['рыбные палочки', 'балық таяқша'],
  ['икра', 'балық? уылдырық'],
  ['сливки', 'кілегей'],
  ['плавленый сыр', 'балқытылған|ерітілген ірімшік'],
  ['манная каша', 'манка|манна ботқа, ұнтақ жарма ботқа?'],
  ['кукурузные хлопья', 'жүгері үлпек'],
  ['цветная капуста', 'гүлді|гүл|түрлі-түсті қырыққабат|орамжапырақ'],
  ['морская капуста', 'теңіз қырыққабат|орамжапырақ'],
  ['маслины', 'қара зәйтүн'],
  ['оливки', 'зәйтүн'],
  ['сельдерей', 'балдыркөк'],
  ['имбирь', 'зімбір|занжабыл'],
  ['черника', 'қаражидек'],
  ['голубика', 'көкжидек'],
  ['инжир', 'інжір'],
  ['горчица', 'қыша'],
  ['соевый соус', 'соя соус|тұздық'],
  ['арахисовая паста', 'жержаңғақ паста, жер жаңғақ паста'],
  ['томатная паста', 'қызанақ паста'],

  // The table has no numbers for these. The word stays, foodPictures.js knows how to draw it.
  [OWN, 'қарта, балқаймақ'],
  ['шырын', 'алмұрт|анар|жүзім|сәбіз|шие|өрік|шабдалы|қарбыз|құлпынай|банан шырын*'],

  // Other food than its words say, or no food at all.
  ['', 'қаз|түйе|ешкі|бұзау|бұғы|марал|киік|құс|бөдене ет|төс|бауыр|фарш|май*|сүт*'],
  ['', 'соя|краб ет'],
  ['', 'қой|жылқы|ана|соя|кокос|бадам|сұлы|күріш|жаңғақ сүт*'],
  ['', 'қой|қозы|жылқы|мал|құйрық|іш|балық|жүгері|зығыр|кокос|какао|жаңғақ май*'],
  ['', 'мускат|кокос жаңғақ, қара|ащы|қызыл бұрыш, қызыл ірімшік'],
  ['', 'сірне, сырне, сырдария, майлы, майда, майдан, тұзды, балдар'],
  // The water that food was cooked in. "Before", "outside": their Russian halves are "дын" and "сыр".
  ['', 'суға, суда, судағы, алд, сырт'],
]

const LETTERS = 'а-яәғқңөұүһі'
const KAZAKH = /[әғқңөұүһі]/
const WORD = new RegExp(`[${LETTERS}]+|[^${LETTERS}]+`, 'g')
const LETTER = new RegExp(`[${LETTERS}]`)
// "Алма-Ата" is no apple and "су-вид" is no water.
const NAMES = /^(?:алма-ат|су-вид)/
// "Без тары" is Russian and means the package, "тары" alone is millet.
const PACKAGE = /^(?:без|вес|масс)/
// "Қантсыз" is without sugar, "қант қосылмаған" says the same in two words.
const WITHOUT = /с[ыі]з$/
const NOT = /^(?:жоқ|емес|(?:қосылма|қоспа|салынба|салма)(?:й|ған))$/
const AND = /^(?:мен|пен|бен|және)$/
// "Сүт қосылған шай" is tea with milk: what is added stands before the food.
const ADDED = /^(?:қосылған|салынған|жағылған|себілген|құйылған|қосып|салып)$/

// The endings of a noun: with something, of something with its cases, the cases, and all of them after
// the plural. They follow the last letter: алма-ны, май-ды, бал-ды, ет-ті.
const IN = '(?:ағы|егі)'
const OF = `(?:н|н[ыі]ң|н[ае]|нд[ае]|нд${IN}|н[ае]н|мен(?:ен)?)?`
const BY = '[мбп]ен(?:ен)?'
const voiced = `[дн][ыі]ң|д[ыі]|[ғг][ае]|д[ае]|д${IN}|[дн][ае]н|${BY}`
const kinds = [
  {
    after: /[аәеоөыіэ]/,
    plural: 'л[ае]р',
    own: 'с[ыі]',
    cases: `н[ыі]ң?|[ғг][ае]|д[ае]н?|д${IN}|${BY}|л[ыі]`,
  },
  { after: /[рйуию]/, plural: 'л[ае]р', own: '[ыі]', cases: `${voiced}|л[ыі]` },
  { after: /[бвгджзлмнң]/, plural: 'д[ае]р', own: '[ыі]', cases: voiced },
  { after: /./, plural: 'т[ае]р', own: '[ыі]', cases: `т[ыі]ң?|[қк][ае]|т[ае]н?|т${IN}|${BY}` },
].map(({ after, plural, own, cases }) => ({
  after,
  own: new RegExp(`^${own}${OF}$`),
  any: new RegExp(`^(?:${own}${OF}|${cases}|${plural}(?:[ыі]${OF}|${voiced})?)?$`),
}))
const endingsOf = (stem) => kinds.find(({ after }) => after.test(stem.at(-1)))
const GENITIVE = /^[ндт][ыі]ң$/
// With, in, from, to something, and "сүтті" of "сүтті ботқа": the food itself comes after it.
const BESIDE = /(?:[мбп]ен(?:ен)?|[нғгқк][ае]|[дтн][ае]н|[дт][ае]|[дт](?:ағы|егі))$|^[лдт][ыі]$/
// "Балық" becomes "балығы", "ірімшік" "ірімшігі" and "картоп" "картобы".
const SOFT = { қ: 'ғ', к: 'г', п: 'б' }

// Is it this word, with an ending or without? The first words of a pair stand alone or say whose it is:
// "тауық еті", "тауықтың еті".
function isWord(word, { stem, ends, soft, of }, last) {
  if (word === stem) return !of
  if (word.startsWith(stem)) {
    const rest = word.slice(stem.length)
    return (of ? ends.own : last ? ends.any : GENITIVE).test(rest)
  }
  return last && soft != null && word.startsWith(soft) && ends.own.test(word.slice(soft.length))
}

const wordOf = (text) => {
  const stem = text.replace('*', '')
  const soft = SOFT[stem.at(-1)]
  return { stem, ends: endingsOf(stem), soft: soft && stem.slice(0, -1) + soft, of: text.endsWith('*') }
}

// "Сиыр? сүт" is "сиыр сүт" and "сүт".
const spread = (phrase) =>
  phrase.split(' ').reduce(
    (lists, place) => {
      const words = place.replace('?', '').split('|')
      const longer = lists.flatMap((list) => words.map((word) => [...list, word]))
      return place.endsWith('?') ? [...longer, ...lists] : longer
    },
    [[]],
  )

// The longest one first: "балқаймақ" before "бал", "сары май" before "май".
const phrases = WORDS.flatMap(([russian, list]) =>
  list.split(', ').flatMap((phrase) =>
    spread(phrase).map((words) => {
      const text = words.join(' ').replaceAll('*', '')
      return { text, words: words.map(wordOf), russian: russian === OWN ? text : russian }
    }),
  ),
).sort((a, b) => b.words.length - a.words.length || b.text.length - a.text.length)

// A borrowed word with a Kazakh ending: "котлеті", "лимонның". Any other word with a Kazakh letter is not
// food that we know, and its Russian half must not become one: "тостаған" is a bowl, not a toast.
function borrowed(word) {
  for (let end = word.length - 1; end >= 3; end--) {
    const stem = word.slice(0, end)
    if (!KAZAKH.test(stem) && endingsOf(stem).any.test(word.slice(end))) return stem
  }
  return ''
}

// The name in small letters with every Kazakh food word replaced. A Russian name comes back as it was.
// Every key in the search asks for all the drawings of the shelf, so names are read once.
const readNames = new Map()
export function inRussian(name) {
  if (!readNames.has(name)) {
    if (readNames.size > 2000) readNames.clear()
    readNames.set(name, read(name))
  }
  return readNames.get(name)
}

function read(name) {
  // The Latin i looks the same and is often typed instead.
  const plain = name
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/([а-яәғқңөұүһі])i|i(?=[а-яәғқңөұүһі])/g, '$1і')
  const pieces = plain.match(WORD) ?? []
  const isText = (i) => i < pieces.length && LETTER.test(pieces[i])
  const out = []
  // Places in `out` of what goes with a food, it is said after it.
  const beside = new Set()
  let changed = false,
    raw = false
  const put = (text) => {
    out.push(text)
    changed = true
  }
  // The food before this word and what is joined to it: "сүт пен қант қосылмаған".
  const before = () => {
    const places = [out.length - 2]
    while (AND.test(out[places[0] - 2] ?? '')) places.unshift(places[0] - 4)
    return places.filter((at) => at >= 0)
  }
  for (let i = 0; i < pieces.length;) {
    const word = pieces[i]
    // Words of one phrase stand side by side, a comma parts them.
    const fits = ({ words }) =>
      words.every(
        (own, n) =>
          isText(i + 2 * n) &&
          (!n || /^(?:\s+|-)$/.test(pieces[i + 2 * n - 1])) &&
          isWord(pieces[i + 2 * n], own, n === words.length - 1),
      )
    if (
      !isText(i) ||
      AND.test(word) ||
      NAMES.test(word + (pieces[i + 1] ?? '') + (pieces[i + 2] ?? '')) ||
      (word === 'тары' && PACKAGE.test(pieces[i - 2] ?? ''))
    ) {
      out.push(word)
      i++
      continue
    }
    if (NOT.test(word) || ADDED.test(word)) {
      for (const at of before())
        if (NOT.test(word)) out[at] = ''
        else beside.add(at)
      put('')
      i++
      continue
    }
    // Beer is spelled like "of cheese" in Russian.
    const beer = /^сыра(?:сы|ны|мен|ның)?$/.test(word) && (i === 0 || KAZAKH.test(pieces[i - 2] ?? ''))
    const phrase = !WITHOUT.test(word) && !beer && phrases.find(fits)
    if (phrase) {
      i += phrase.words.length * 2 - 2
      if (BESIDE.test(pieces[i].slice(phrase.words.at(-1).stem.length))) beside.add(out.length)
      put(phrase.russian)
      i++
      continue
    }
    if (word === 'шикі') raw = true
    if (word === 'құрғақ') put('сухой')
    else if (beer) put('пиво')
    else if (WITHOUT.test(word)) put('')
    else if (KAZAKH.test(word)) put(borrowed(word))
    else out.push(word)
    i++
  }
  if (!changed) return plain
  const first = out.filter((_, at) => !beside.has(at)).join('')
  const then = [...beside].map((at) => ' ' + out[at]).join('')
  return (first + then + (raw ? ' сырое' : '')).replace(/\s+/g, ' ').trim()
}

// What a half-typed Kazakh word may become: "сүз" is on its way to "сүзбе". The shortest word first.
export function begunInKazakh(start) {
  if (start.length < (KAZAKH.test(start) ? 2 : 3)) return []
  const found = phrases.filter(({ text, russian }) => text.startsWith(start) && russian)
  return [...new Set(found.reverse().map(({ russian }) => russian))]
}

// The same words one by one, for a whole sentence: the food that begins at a word, in Russian, how many words
// it takes and whether it only comes with another food ("сүтпен", "қаймақ қосылған"). `none` is a word that
// says that something is not there ("қантсыз"). An empty `russian` is a food without numbers in the table.
const NO_FOOD = /^(?:сирне|сырне|сырдария|майлы|майда|майдан|тузды|балдар|суга|суда|судагы|алд|сырт)/
const PLAIN = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и' }
export const inPlainLetters = (text) => text.replace(/[әғқңөұүһі]/g, (letter) => PLAIN[letter])
// Many people type without the Kazakh letters: "жумыртка", "сут". The endings are read loosely there.
const LOOSE =
  /^(?:[ыи]?(?:н[ыи]?н?|м?д[ыиае]н?|т[ыиае]н?|[гк][ае]|[мбп]ен(?:ен)?|[лдт][ае]р[ыи]?)?|с[ыи]н?)$/
const plainPhrases = phrases.map(({ russian, words }) => ({
  russian,
  words: words.map(({ stem, of }) => ({ stem: inPlainLetters(stem), of })),
}))
// A long word with one letter wrong or missing: «қарақмық» is «қарақұмық». `apart` counts the letters.
const long = plainPhrases.filter(({ words: [{ stem }], russian }) => russian && stem.length > 6)
export function mistypedInKazakh(word, apart) {
  const plain = inPlainLetters(word)
  if (plain.length < 6) return null
  for (const { words } of long) {
    if (words.length > 1 || words[0].stem[0] !== plain[0]) continue
    const { stem } = words[0]
    for (let size = stem.length - 1; size <= Math.min(plain.length, stem.length + 1); size++)
      if (LOOSE.test(plain.slice(size)) && apart(plain.slice(0, size), stem, 1) <= 1)
        return stem + plain.slice(size)
  }
  return null
}
const isPlainWord = (word, { stem, of }) =>
  word.startsWith(stem) &&
  LOOSE.test(word.slice(stem.length)) &&
  !(of && word === stem) &&
  // "Суп" is no water and "майонез" no butter.
  (stem.length > 2 || word.length - stem.length !== 1)

export function kazakhFoodAt(words, at, plain = false) {
  const word = words[at]
  if (AND.test(word)) return null
  if (WITHOUT.test(word) && phrases.some(({ words: [own] }) => word.startsWith(own.stem)))
    return { many: 1, none: true }
  const fits = (of, same) =>
    of.words.every(
      (own, n) => at + n < words.length && same(words[at + n], own, n === of.words.length - 1),
    )
  const phrase =
    phrases.find((of) => fits(of, isWord)) ??
    (plain && plainPhrases.find((of) => of.words[0].stem !== 'ет' && fits(of, isPlainWord)))
  if (!phrase) return null
  const many = phrase.words.length
  const ending = words[at + many - 1].slice(phrase.words.at(-1).stem.length)
  return {
    many,
    russian: phrase.russian,
    beside: BESIDE.test(ending),
    of: /[дтн][ае]н$/.test(ending),
    ...(phrase.russian === '' && NO_FOOD.test(inPlainLetters(word)) && { empty: true }),
  }
}
export const isAdded = (word) => ADDED.test(word)
export const isNot = (word) => NOT.test(word)
