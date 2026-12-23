// Food words in Kazakh, read as the Russian words that the table, the drawings and the search know:
// "тауық қосылған қарақұмық" is read as "курица гречка". Only for looking a food up, the diary keeps the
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
  ['яичница', 'қуырылған жұмыртқа'],
  ['сырники', 'сүзбе құймақ'],
  ['блины', 'құймақ'],
  ['суп', 'көже'],
  ['лапша', 'кеспе'],

  ['индейка', 'күркетауық төс|сан? ет|фарш?, күрке тауық төс|сан? ет|фарш?'],
  ['куриная печень', 'тауық бауыр'],
  ['бедро', 'тауық сан|сирақ|бұт|балтыр ет?'],
  ['куриное филе', 'тауық төс ет?'],
  ['курица', 'тауық ет|фарш?'],
  ['грудка', 'төс ет?'],
  ['говядина', 'сиыр төс|сан|қабырға|жауырын? ет|фарш, сиыр төс|қабырға|жауырын|стейк|котлет'],
  ['говяжья печень', 'сиыр бауыр'],
  ['баранина', 'қой|қозы төс|сан|қабырға|жауырын? ет|фарш, қой|қозы төс|қабырға|жауырын'],
  ['баранина сорпа', 'қой|қозы сорпа'],
  ['конина', 'жылқы ет?'],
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

  ['яйцо', 'тауық|бөдене? жұмыртқа'],
  ['творог', 'сүзбе'],
  ['сыр', 'ірімшік'],
  ['сметана', 'қаймақ'],
  ['молоко', 'сиыр? сүт'],
  ['катык', 'қатық'],
  ['сливочное масло', 'сары май, сарымай, сиыр май*'],

  ['гречка', 'қарақұмық жарма? ботқа?, қара құмық жарма? ботқа?'],
  ['овсянка', 'сұлы жарма|үлпек? ботқа?'],
  ['рис', 'күріш жарма? ботқа?'],
  // "Без тары" is Russian and means the package, so millet needs its second word.
  ['пшено', 'тары жарма|ботқа, тары жарма ботқа'],
  ['перловка', 'арпа жарма? ботқа?'],
  ['булгур', 'бұлғыр'],
  ['каша', 'ботқа'],
  ['ржаной хлеб', 'қара бидай? нан, қарабидай нан'],
  ['цельнозерновой хлеб', 'тұтас|бүтін дәнді нан'],
  ['хлеб', 'бидай? нан, таба нан'],
  ['булочка', 'тоқаш'],
  ['пирог', 'бәліш'],
  ['мука', 'ұн'],
  ['тесто', 'қамыр'],
  ['фасоль', 'үрме бұршақ, үрмебұршақ'],
  ['горошек', 'көк|жасыл бұршақ'],
  ['горох', 'асбұршақ, ас? бұршақ'],
  ['нут', 'ноқат'],
  ['чечевица', 'жасымық'],

  ['картофель', 'картоп'],
  ['морковь', 'сәбіз'],
  ['огурец', 'қияр'],
  ['помидор', 'қызанақ паста*?'],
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

  ['арахис', 'жержаңғақ паста*?, жер жаңғақ паста*?'],
  ['фундук', 'орман жаңғақ'],
  ['грецкий орех', 'грек? жаңғақ'],
  ['миндаль', 'бадам'],
  ['семечки тыквы', 'асқабақ дән|тұқым|шемішке'],
  ['семечки', 'күнбағыс дән|тұқым?, шемішке'],
  ['кунжут', 'күнжіт'],
  ['оливковое масло', 'зәйтүн май'],
  ['подсолнечное масло', 'күнбағыс|өсімдік май'],
  ['масло', 'май'],

  ['мед', 'бал'],
  ['сахар', 'қант'],
  ['соль', 'тұз'],
  ['варенье', 'тосап'],
  ['конфеты', 'кәмпит'],
  ['чай', 'шай'],
  ['вода', 'су'],
  ['сок', 'сок, апельсин? шырын'],

  // The table has no numbers for these. The word stays, foodPictures.js knows how to draw it.
  [OWN, 'қымыз, шұбат, құрт, қарта, шелпек, балқаймақ'],
  ['қымыз', 'бие сүт'],
  ['шұбат', 'түйе сүт'],
  ['шырын', 'алма|алмұрт|анар|жүзім|қызанақ|сәбіз|шие|өрік|шабдалы|қарбыз|құлпынай|банан шырын*'],

  // Other food than its words say, or no food at all.
  ['', 'үйрек|қаз|қоян|түйе|ешкі|бұзау|бұғы|марал|киік|құс|бөдене ет|төс|бауыр|фарш|май*|сүт*'],
  ['', 'қой|жылқы|ана|соя|кокос|бадам|сұлы|күріш|жаңғақ сүт*'],
  ['', 'қой|қозы|жылқы|шошқа|мал|құйрық|іш|балық|жүгері|зығыр|кокос|какао|жаңғақ май*'],
  ['', 'балық уылдырық*, мускат|кокос жаңғақ, қара|ащы|қызыл бұрыш, қызыл ірімшік'],
  ['', 'сірне, сырне, сырдария, майлы, майда, майдан, тұзды, балдар'],
]

const LETTERS = 'а-яәғқңөұүһі'
const KAZAKH = /[әғқңөұүһі]/
const WORD = new RegExp(`[${LETTERS}]+|[^${LETTERS}]+`, 'g')
const LETTER = new RegExp(`[${LETTERS}]`)
// "Алма-Ата" is no apple and "су-вид" is no water.
const NAMES = /^(?:алма-ат|су-вид)/
// "Қантсыз" is without sugar, "қант қосылмаған" says the same in two words.
const WITHOUT = /с[ыі]з$/
const NOT = /^(?:жоқ|емес|(?:қосылма|қоспа|салынба|салма)(?:й|ған))$/
const AND = /^(?:мен|пен|бен|және)$/

// The endings of a noun: with something, of something with its cases, the cases, and all of them after
// the plural. They follow the last letter: алма-ны, май-ды, бал-ды, ет-ті.
const OF = '(?:н|н[ыі]ң|н[ае]|нд[ае]|н[ае]н|мен(?:ен)?)?'
const BY = '[мбп]ен(?:ен)?'
const voiced = `[дн][ыі]ң|д[ыі]|[ғг][ае]|д[ае]|[дн][ае]н|${BY}`
const kinds = [
  { after: /[аәеоөыіэ]/, plural: 'л[ае]р', own: 'с[ыі]', cases: `н[ыі]ң?|[ғг][ае]|д[ае]н?|${BY}|л[ыі]` },
  { after: /[рйуию]/, plural: 'л[ае]р', own: '[ыі]', cases: `${voiced}|л[ыі]` },
  { after: /[бвгджзлмнң]/, plural: 'д[ае]р', own: '[ыі]', cases: voiced },
  { after: /./, plural: 'т[ае]р', own: '[ыі]', cases: `т[ыі]ң?|[қк][ае]|т[ае]н?|${BY}` },
].map(({ after, plural, own, cases }) => ({
  after,
  own: new RegExp(`^${own}${OF}$`),
  any: new RegExp(`^(?:${own}${OF}|${cases}|${plural}(?:[ыі]${OF}|${voiced})?)?$`),
}))
const endingsOf = (stem) => kinds.find(({ after }) => after.test(stem.at(-1)))
const GENITIVE = /^[ндт][ыі]ң$/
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
export function inRussian(name) {
  // The Latin i looks the same and is often typed instead.
  const plain = name
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/([а-яәғқңөұүһі])i|i(?=[а-яәғқңөұүһі])/g, '$1і')
  const pieces = plain.match(WORD) ?? []
  const isText = (i) => i < pieces.length && LETTER.test(pieces[i])
  const out = []
  let changed = false,
    raw = false
  const put = (text) => {
    out.push(text)
    changed = true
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
    if (!isText(i) || NAMES.test(word + (pieces[i + 1] ?? '') + (pieces[i + 2] ?? ''))) {
      out.push(word)
      i++
      continue
    }
    if (NOT.test(word)) {
      // Takes back the food before it, and what is joined to that: "сүт пен қант қосылмаған".
      let at = out.length - 2
      if (at >= 0) out[at] = ''
      while (at >= 4 && AND.test(out[at - 2])) {
        out[at - 4] = ''
        at -= 4
      }
      put('')
      i++
      continue
    }
    // Beer is spelled like "of cheese" in Russian.
    const beer = /^сыра(?:сы|ны|мен|ның)?$/.test(word) && (i === 0 || KAZAKH.test(pieces[i - 2] ?? ''))
    const phrase = !WITHOUT.test(word) && !beer && phrases.find(fits)
    if (phrase) {
      put(phrase.russian)
      i += phrase.words.length * 2 - 1
      continue
    }
    if (word === 'шикі') raw = true
    if (word === 'құрғақ') put('сухой')
    else if (beer || WITHOUT.test(word)) put('')
    else if (KAZAKH.test(word)) put(borrowed(word))
    else out.push(word)
    i++
  }
  if (!changed) return plain
  return (out.join('') + (raw ? ' сырое' : '')).replace(/\s+/g, ' ').trim()
}

// What a half-typed Kazakh word may become: "сүз" is on its way to "сүзбе". The shortest word first.
export function begunInKazakh(start) {
  if (start.length < (KAZAKH.test(start) ? 2 : 3)) return []
  const found = phrases.filter(({ text, russian }) => text.startsWith(start) && russian)
  return [...new Set(found.reverse().map(({ russian }) => russian))]
}
