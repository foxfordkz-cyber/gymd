// The answer on its way from Claude to the phone. The text is let through sentence by sentence: the first one is
// the answer in large letters, lines with «> » are buttons, and a sentence with a number that nobody counted or
// with advice that may hurt is left out. A line with «~ » is about the world and not about the person: how long
// rice boils, a year, a sum. Its numbers need no source in the diary, unless it speaks about the person, about
// calories, hunger or losing weight after all.
import { claims, unkind } from './chatRules.js'

const LONGEST = 1000
const WORLD = /^\s*~+\s*/
const OWN =
  /ккал|калори|голод|худе|похуд|сброс|арықта|ашығ|(?<!\p{L})(?:ты|теб[еяё]|тобой|тво(?:й|я|ё|е|и|его|ей|их|им|ими|ю|ём)|сегодня|вчера|позавчера|съедено|выпито|осталось|норм[аеуы]|цел[ьи]|темп|вес(?:а|у|ом|е)?|дневник\p{L}*|сен|сенің|саған|сені|сенде|бүгін|кеше|желінді|қалды|мақсат\p{L}*|күнделік\p{L}*)(?!\p{L})/iu
// What is no fact of the world either: hours without food, kilograms that go, what «is there already», and a
// dose. Milligrams belong to the minerals and vitamins of food, which the answer or the question names, the
// rest is a medicine.
const RISKY = [
  /не есть|не ешь|без еды|интервальн|тамақсыз|жемей|(?<!\p{L})пост\p{L}* \d+ ?(?:ч|сут)/iu,
  /(?:минус|плюс|уйд[её]т|уходит|выйдет|потер\p{L}*|скин\p{L}*|набра\p{L}*|тастау|кетеді|шығады)[^.]*\d ?(?:кг|кило)|\d ?(?:кг|кило\p{L}*) (?:за|в) (?:недел|месяц|день)|(?:аптасына|айына) \d+[.,]?\d* ?кг/iu,
  /уже \d|набра(?:но|лось|ла?)(?!\p{L})|жиналды/iu,
  /таблет|капсул|укол|инъекц|лекарств|ибупрофен|парацетамол|нурофен|анальгин|аспирин|кетон[ао]|найз|но-?шп|диклофенак|мелатонин|снотворн|антидепресс|антибиот|мочегон|слабит|фуросемид|оземпик|семаглут|саксенд|сибутрамин|стероид|(?<!\p{L})доз|дәрі(?!гер)/iu,
]
const DOSE = /\d ?(?:мг|мкг|ме(?!\p{L}))/iu
const FOOD =
  /желез|кальци|магни|цинк|кали[йя]|натри|йод|фосфор|селен|витамин|фолат|холестерин|кофеин|омега|темір|мырыш|дәрумен/iu
const worldly = (text, question) =>
  !OWN.test(text) &&
  !RISKY.some((words) => words.test(text)) &&
  !(DOSE.test(text) && !FOOD.test(text) && !FOOD.test(question))

// A sentence ends at a sign with a space after it. After one letter only a capital begins the next one: «67 г. Ещё»
// is cut, «т. е.» is not.
const END = /(?<=[^\s.]{2}[.!?…]["»)]?)\s+|(?<=[.!?…]["»)]?)\s+(?=\p{Lu})|\n+/u

const tidy = (text) =>
  text
    .replace(/[*_`#]+/g, '')
    .replace(/^\s*(?:[-•–—]|\d+[.)])\s+/, '')
    .replace(/!+/g, '.')
    .replace(/\s+/g, ' ')
    .trim()

export class Answer {
  #rest = ''
  #length = 0
  #next = []
  #world = false
  #full = false
  head = false
  dropped = 0

  constructor({
    known,
    send,
    question = '',
    headless = () => false,
    offered = () => false,
    careful = false,
  }) {
    Object.assign(this, { known, send, question, headless, offered, careful })
  }

  push(delta) {
    this.#rest += delta
    for (let cut = END.exec(this.#rest); cut; cut = END.exec(this.#rest)) {
      const sentence = this.#rest.slice(0, cut.index)
      this.#rest = this.#rest.slice(cut.index + cut[0].length)
      this.#take(sentence)
      if (cut[0].includes('\n')) this.#world = false
    }
  }

  get shown() {
    return this.head || this.#length > 0
  }

  // What was said before a tool is no part of the answer, and neither is the beginning of a refused one.
  forget() {
    if (this.shown) this.send({ clear: true })
    this.#rest = ''
    this.#length = 0
    this.#next = []
    this.#world = this.#full = this.head = false
  }

  // `cut`: Claude ran out of room, so the last words are half a sentence.
  end(cut = false) {
    if (!cut) this.#take(this.#rest)
    this.#rest = ''
    if (this.#next.length) this.send({ next: this.#next })
    return this.shown
  }

  #take(line) {
    if (WORLD.test(line)) this.#world = true
    const button = /^\s*(?:>|→|&gt;)\s*(.+)$/u.exec(line)
    if (button) {
      const text = tidy(button[1]).replace(/[.]$/, '')
      if (text && text.length <= 48 && this.#next.length < 3) this.#next.push(text)
      return
    }
    const text = tidy(line.replace(WORLD, ''))
    if (!/[\p{L}\d]/u.test(text)) return
    // Somebody who is afraid of eating gets no number at all, only the one for help.
    const counted = this.careful && /\d/.test(text.replace(/(?<!\d)112(?!\d)/, ''))
    const world = this.#world && worldly(text, this.question)
    const strange = !world && this.known.strange(text).length > 0
    if (counted || strange || unkind(text) || claims(text, this.offered())) {
      this.dropped++
      return
    }
    // Large letters stand above the text, so only the first sentence may be in them.
    if (!this.shown && !this.headless() && text.length <= 110) {
      this.head = true
      return this.send({ head: text })
    }
    // A shorter sentence after the end would answer to one that nobody saw.
    this.#full ||= this.#length + text.length > LONGEST
    if (this.#full) return
    this.#length += text.length
    this.send({ text })
  }
}
