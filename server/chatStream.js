// The answer on its way from Claude to the phone. The text is let through sentence by sentence: the first one is
// the answer in large letters, lines with «> » are buttons, and a sentence with a number that nobody counted or
// with advice that may hurt is left out.
import { claims, unkind } from './chatRules.js'

const LONGEST = 420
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
  head = false
  dropped = 0

  constructor({ known, send, headless = () => false, offered = () => false, careful = false }) {
    Object.assign(this, { known, send, headless, offered, careful })
  }

  push(delta) {
    this.#rest += delta
    for (let cut = END.exec(this.#rest); cut; cut = END.exec(this.#rest)) {
      const sentence = this.#rest.slice(0, cut.index)
      this.#rest = this.#rest.slice(cut.index + cut[0].length)
      this.#take(sentence)
    }
  }

  // What was said before a tool is no part of the answer.
  forget() {
    this.#rest = ''
    if (this.#length || this.head) this.send({ clear: true })
    this.#length = 0
    this.head = false
  }

  end() {
    this.#take(this.#rest)
    this.#rest = ''
    if (this.#next.length) this.send({ next: this.#next })
    return this.head || this.#length > 0
  }

  #take(line) {
    const button = /^\s*(?:>|→|&gt;)\s*(.+)$/u.exec(line)
    if (button) {
      const text = tidy(button[1]).replace(/[.]$/, '')
      if (text && text.length <= 48 && this.#next.length < 3) this.#next.push(text)
      return
    }
    const text = tidy(line)
    if (!/[\p{L}\d]/u.test(text)) return
    // Somebody who is afraid of eating gets no number at all, only the one for help.
    const counted = this.careful && /\d/.test(text.replace(/(?<!\d)112(?!\d)/, ''))
    if (counted || this.known.strange(text).length || unkind(text) || claims(text, this.offered())) {
      this.dropped++
      return
    }
    if (!this.head && !this.headless() && text.length <= 110) {
      this.head = true
      return this.send({ head: text })
    }
    if (this.#length + text.length > LONGEST) return
    this.#length += text.length
    this.send({ text })
  }
}
