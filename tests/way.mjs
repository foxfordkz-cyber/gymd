// What the helper says and offers about the date of the goal and about the marks of the sets. The limits are
// those of the goal page: deadline.js, norms.js and goalChanges.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import { run } from '../server/chatTools.js'
import { alone } from '../src/alone.js'
import { shift } from '../src/day.js'
import { LAST, between, plan } from '../src/deadline.js'
import { changeGoals } from '../src/goalChanges.js'
import { goalAnswer, wish } from '../src/goalTalk.js'
import { bodyOf, minimumWeight, norm } from '../src/norms.js'
import { calendar } from '../src/kkDates.js'
import words from '../src/kk.js'
import { translator } from '../src/translate.js'
import { latestWeight } from '../src/weight.js'
import fifth from './asked/fifth.mjs'
import { hour, people, today } from './asked/talkers.mjs'

const { dated, she, marks } = people
const ask = (text, { goals, items }, more, last) =>
  alone(text, { goals: { ...goals, ...more }, items, today, hour }, last)
const said = ({ head, text }) => [head, ...text].filter(Boolean).join(' ')

test('whatever weight and day somebody wishes, only what the goal page takes is offered', () => {
  let offered = 0
  for (const { goals, items } of [she, dated, people.he]) {
    const { kg } = latestWeight(items, today)
    for (let weight = 35; weight <= 110; weight += 2.5)
      for (const days of [1, 6, 7, 20, 45, 90, 180, 400, LAST, LAST + 1, null]) {
        const until = days && shift(today, days)
        const is = wish(goals, items, today, { weight, until })
        const name = `${weight} kg by ${until}: ${JSON.stringify(is.patch ?? is.why)}`
        if (!is.patch) continue
        offered++
        const next = { ...goals, ...is.patch }
        assert.ok((next.weight ?? weight) >= minimumWeight(goals.about.height), name)
        assert.doesNotThrow(() => changeGoals(goals, next, is.patch, items, today), name)
        const body = bodyOf(goals, kg, today)
        if (is.patch.kcal) assert.ok(is.patch.kcal >= norm(body).least, name)
        if (!next.until) continue
        assert.ok(between(today, next.until) >= 7 && between(today, next.until) <= LAST, name)
        assert.ok(plan(body, weight, today, next.until).ok, name)
        // The day of the person stays when it can stand, otherwise the first one that can takes its place.
        if (is.ok) assert.equal(next.until, until, name)
        else assert.ok(next.until > until, name)
      }
  }
  assert.ok(offered > 200, String(offered))
})

test('too early, too low, too young and without a height: what is said instead', () => {
  const early = ask('похудеть до 65 к весне', she)
  assert.equal(early.head, 'К 1 марта вышло бы слишком быстро.')
  assert.ok(early.card.patch.until > '2027-03-01')
  assert.match(early.next[0], /^Поставь цель \d+(?:,5)? кг к 1 марта$/)
  assert.match(ask(early.next[0], she).card.patch.until, /^2027-03-01$/)

  const low = ask('45 кг к маю', she)
  assert.equal(low.card, null)
  assert.match(said(low), /мало для твоего роста/)
  assert.equal(ask('хочу 63 через 5 лет', she).card, null)
  assert.equal(ask('к 25 декабря 69', she).card, null)

  const child = { about: { ...she.goals.about, born: 2012 } }
  for (const text of ['успею до мая?', 'поставь цель 63 кг к 1 мая', 'сдвинь дату на июнь']) {
    const answer = ask(text, dated, child)
    assert.notEqual(answer?.card?.kind, 'goal', text)
    assert.doesNotMatch(said(answer), /\d ?кг|ккал/, text)
  }
  const unknown = ask('поставь цель 63 кг к 1 мая', she, { about: { aim: 'lose' } })
  assert.equal(unknown.card, null)
  assert.equal(unknown.act, 'aim')
})

test('only the date moves: the weight stays, and so does a norm that was corrected', () => {
  const { patch } = ask('сдвинь дату на июнь', dated).card
  assert.equal(patch.until, '2027-06-01')
  assert.ok(!('weight' in patch))
  assert.ok(patch.pace < dated.goals.pace)
  const own = ask('сдвинь дату на июнь', dated, { review: { accepted: true, decided: '2026-11-30' } })
  assert.deepEqual(Object.keys(own.card.patch).sort(), ['pace', 'until'])
  // «На месяц позже» counts from the date of the goal, not from today.
  assert.equal(ask('дату цели на месяц позже', dated).card.patch.until, '2027-06-01')
  assert.equal(ask('мақсат күнін бір айға кейін қой', dated).card.patch.until, '2027-06-01')
  assert.equal(ask('убери дату у цели', dated).card.patch.until, null)
  assert.equal(ask('убери дату у цели', she).card.kind, 'weight')
})

test('«успею?» follows the scales of several days', () => {
  const on = (change, last = today) => {
    const items = dated.items.map((e) =>
      e.type === 'weight' && e.date > shift(last, -25) ? { ...e, kg: e.kg + change(e.date) } : e,
    )
    return goalAnswer({ ask: 'reach', when: null }, { goals: dated.goals, items, today: last }, () =>
      assert.fail('the goal has a date'),
    )
  }
  assert.match(said(on(() => 0)), /^Да, 63 кг будет к 1 мая\./)
  // One salty dinner changes nothing.
  assert.match(said(on((date) => (date === '2026-12-20' ? 1.5 : 0))), /^Да, 63 кг/)
  // The day itself and the day after it.
  assert.match(said(on(() => 0, '2027-05-02')), /1 мая уже позади|Сегодня день цели/)
  for (const change of [0.6, 1.2, 2, -0.6, -1.2, -9]) {
    const answer = on(() => change)
    assert.doesNotMatch(said(answer), /плохо|провал|сорвал|ленишься|!/i)
    if (answer.card?.kind === 'goal') assert.ok(answer.card.patch.pace <= dated.goals.pace + 0.001)
  }
})

test('why a lift is hard: the numbers of the diary, pain first, no blame', () => {
  const bench = ask('почему мне тяжело жим?', marks)
  assert.equal(bench.head, 'В прошлый раз вышло 5 из 8.')
  assert.match(bench.text[0], /^Вес вырос с 35 до 40 кг/)
  assert.deepEqual(bench.card, { kind: 'sets', of: [{ date: '2026-12-20', name: 'Жим лёжа' }] })
  const pain = { id: 'pain', type: 'feeling', date: '2026-12-20', pain: 'shoulder' }
  const hurt = ask('почему мне тяжело жим?', { ...marks, items: [...marks.items, pain] })
  assert.match(hurt.text[0], /боль.*плечо/)
  assert.match(hurt.text[0], /Через боль тренироваться не нужно/)
  assert.equal(ask('что вчера не вышло?', marks).card.of.length, 2)
  assert.match(ask('что сегодня не вышло?', marks).head, /^Сегодня тренировка не записана/)
  assert.match(ask('почему тяжело жим ногами?', she).head, /Отметок|пока не записано/)
  for (const [who, , text, right] of fifth)
    if (right === 'sets')
      assert.doesNotMatch(said(ask(text, people[who])), /слаб|лен|плохо|должн/i, text)
})

test('every one of these answers is short, has its Kazakh words, and its next questions are understood', () => {
  const say = translator({ ...calendar, ...words })
  globalThis.untranslated = new Set()
  const more = [
    [she, 'похудеть до 65 к весне'],
    [she, '45 кг к маю'],
    [she, 'к 25 декабря 69'],
    [she, 'хочу 63 через 5 лет'],
    [she, 'убери дату'],
    [she, 'какие упражнения даются тяжело'],
    [dated, 'цель 63 кг'],
    [dated, 'к марту успею?'],
    [marks, 'что сегодня не вышло'],
    [marks, 'почему тяжело становая'],
  ]
  for (const [one, text] of [...fifth.map(([who, , text]) => [people[who], text]), ...more]) {
    const answer = ask(text, one)
    if (!answer) continue
    const { head, text: lines, next, card, about } = answer
    assert.ok(head || card, text)
    assert.ok((head ?? '').length <= 70, head)
    assert.ok(lines.join(' ').length <= 190, lines.join(' '))
    assert.doesNotMatch(said(answer), /undefined|NaN|null|\.\.|!/, text)
    for (const line of [head, ...lines, ...next]) if (line) say(line)
    for (const offered of next) assert.ok(ask(offered, one, {}, about), `${text} -> ${offered}`)
  }
  const left = [...globalThis.untranslated]
  delete globalThis.untranslated
  assert.deepEqual(left, [])
})

const diaryOf = ({ goals, items }) => ({
  ...{ goals, today, hour },
  items: async (back, types) =>
    items
      .filter((e) => e.date >= shift(today, -back) && e.date <= today && types.includes(e.type))
      .map((e) => ({ created: Date.parse(e.date + 'T04:00:00Z'), ...e }))
      .sort((a, b) => a.date.localeCompare(b.date)),
})
test('Claude gets the date and the marks from the tools, and offers a goal within the same limits', async () => {
  const use = (name, input, one) => run(name, input, diaryOf(one))
  const weight = await use('weight', {}, dated)
  assert.match(weight.text, /дата цели: 2027-05-01/)
  assert.match(weight.text, /место на пути: /)
  assert.match((await use('weight', {}, she)).text, /даты у цели нет/)
  assert.match(
    (await use('plan', { exercise: 'Жим лёжа' }, marks)).text,
    /2026-12-20: 40 кг × 8 \(тяжело\), 40 кг × 6 из 8 \(не вышло\), 40 кг × 5 из 8 \(не вышло\)/,
  )
  const good = await use('offer_goal', { weight: 63, until: '2027-05-01' }, she)
  assert.equal(good.card.patch.until, '2027-05-01')
  const early = await use('offer_goal', { weight: 60, until: '2027-02-01', steps: 9000 }, she)
  assert.match(early.text, /к 2027-02-01 нельзя: слишком быстро/)
  assert.match(early.text, /другие цели на этой карточке не меняются/)
  assert.ok(early.card.patch.until > '2027-02-01')
  assert.ok(!('steps' in early.card.patch))
  const low = await use('offer_goal', { weight: 45, until: '2027-12-01' }, she)
  assert.ok(!low.card)
  assert.match(low.text, /нельзя поставить/)
  assert.equal((await use('offer_goal', { until: '' }, dated)).card.patch.until, null)
  for (const until of ['завтра', '2027-13-45', '1999-01-01', '2027-05-01; DROP'])
    assert.ok(!(await use('offer_goal', { weight: 63, until }, she)).card, until)
})
