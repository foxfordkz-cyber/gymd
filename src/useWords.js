import { useEffect, useMemo, useRef, useState } from 'react'
import { validPack } from './barcode.js'
import { isTooMuch } from './foodLimits.js'
import { readFood } from './foodText.js'
import { estimateDraft, mealRequest, mealTotals, number, usualMeals } from './nutrition.js'
import { MOST, firstGrams, fromPlate, keyOf, pieceOf, titleOf } from './plateFoods.js'
import { MEASURES } from './foodWords.js'
import { num } from './day.js'
import { plural } from './gym.js'

// The meal and the day that the sentence named go with the food.
const whenOf = ({ meal, day }) => ({ ...(meal && { meal }), ...(day && { day }) })
const stepFrom = (grams) => (grams <= 50 ? 5 : 50)
const per100 = (row, grams) =>
  Object.fromEntries(['kcal', 'protein', 'fat', 'carbs'].map((key) => [key, (row[key] * 100) / grams]))

// The label that was typed or scanned, checked like every other label.
export function labelOf(values, { said, code } = {}) {
  const pack = {
    ...(code && { code }),
    name: String(values.name ?? '').trim(),
    ...(said && { said }),
    kcal: number(values.kcal, 'Калории', 0, 950),
    protein: number(values.protein, 'Белки', 0, 100),
    fat: number(values.fat, 'Жиры', 0, 100),
    carbs: number(values.carbs, 'Углеводы', 0, 100),
    grams: number(values.grams, 'Вес порции', 0.001, 10000),
  }
  if (!validPack(pack))
    throw new Error(
      'Проверь название и данные на 100 г. До 950 ккал, каждого нутриента до 100 г, вместе до 105 г.',
    )
  return pack
}

// "2 ломтика, считаю по 29 г": which weight was taken when the person gave none.
export function noteOf({ id, note, grams, food }) {
  if (!note) return ''
  if (note.whole) return 'Вместе ' + num(note.whole) + '\u00a0г'
  if (note.last) return 'Как в прошлый раз, ' + num(grams) + '\u00a0г'
  if (note.unknown) return 'Сколько весит одна штука, не знаю. Беру ' + num(grams) + '\u00a0г'
  if (note.usual) return 'Вес не указан, беру ' + num(grams) + '\u00a0г'
  const { count, measure, each } = note
  const names = (measure === 'piece' && !food && pieceOf(id)?.[1]) || MEASURES[measure].slice(1)
  const whole = Number.isInteger(count)
  const many = num(count) + '\u00a0' + (whole ? plural(count, ...names) : names[1])
  if (count === 1) return many + ', считаю ' + num(each) + '\u00a0г'
  if (count < 1) return many + ', считаю целиком ' + num(each) + '\u00a0г'
  return many + ', считаю по ' + num(each) + '\u00a0г'
}

// The new labels of a plate go to the diary with the meal, also without a connection.
export function newPacks(items) {
  const packs = items
    .filter(({ pack, grams }) => pack && Number(grams) > 0)
    .map(({ pack, grams }) => ({ ...pack, grams: Number(grams) }))
  return packs.length > 1 ? packs : packs[0]
}

// The usual meals of the person, so that their names are read as they were eaten.
export const knownMeals = (entries, date, meal) =>
  usualMeals(entries, date, meal, 60).map(({ meal: row }) => ({ ...row, asPlate: fromPlate(row) }))

// A sentence becomes rows of the plate, and what was not understood waits below them.
export function useWords({ items, change, recent, date, meal, day, api, setBusy, setError, said }) {
  const [text, type] = useState(said ?? '')
  const [last, remember] = useState(null)
  const [left, leave] = useState([])
  // The row or the words that get numbers from a pack, and the words that get a food from the shelf.
  const [packing, pack] = useState(null)
  const [choosing, choose] = useState(null)
  const count = useRef(0)
  const next = () => 'said-' + ++count.current
  const packs = day?.packs
  const foods = day?.goals?.foods
  const mine = useMemo(
    () => ({
      packs: packs ?? [],
      foods: foods ?? [],
      meals: knownMeals(recent, date, meal),
    }),
    [packs, foods, recent, date, meal],
  )
  const without = (list, gone) => list.filter((row) => row !== gone)
  // What waits below the plate and why: words that nobody knows have no `why`, a weight is a slip, food was only
  // bought or asked about, and «как обычно» may be one of the usual meals.
  const waiting = (...whys) => left.filter(({ why }) => whys.includes(why))
  const unknown = waiting(undefined)

  function read() {
    const { eaten, asked, rest, ask = [], skipped = [] } = readFood(text, mine)
    const { rows } = eaten
    // «Можно ещё фри?» is not on the plate until the person says so.
    const wishes = asked.rows.map(({ asked: _, ...row }) => ({ why: 'asked', text: titleOf(row), row }))
    const open = [...rest, ...ask, ...wishes]
    if (!rows.length && !open.length && !skipped.length)
      return setError('Не вижу еды. Напиши, например: 2 яйца и кофе с молоком.')
    const room = MOST - items.length
    const added = rows
      .slice(0, room)
      .map((row) => ({ ...row, key: next(), ...(row.food && { step: stepFrom(row.grams) }) }))
    const over = rows
      .slice(room)
      .map((row) => ({ text: titleOf(row), name: titleOf(row), grams: row.grams }))
    const words = [...open, ...over].map((row) => ({ ...row, key: next() }))
    change([...items, ...added])
    leave([...left, ...words])
    remember({
      ...{ text: text.trim(), skipped: skipped.map((row) => row.text) },
      keys: [...added, ...words].map(({ key }) => key),
    })
    type('')
    pack(null)
    choose(null)
    setError('')
  }

  // The sentence that was written on the page is read at once.
  const started = useRef(!said)
  useEffect(() => {
    if (started.current) return
    started.current = true
    read()
  })

  // Puts the sentence back into the field and takes its rows away.
  function again() {
    const own = ({ key }) => last.keys.includes(key)
    change(items.filter((item) => !own(item)))
    leave(left.filter((words) => !own(words)))
    type(last.text)
    remember(null)
    pack(null)
    choose(null)
  }

  // A food of the shelf for words that were not understood, with their weight.
  function picked(id) {
    const { grams } = choosing
    const usual = !grams || isTooMuch({ id, grams })
    const row = { id, key: next(), grams: usual ? firstGrams(id) : grams }
    change([...items, { ...row, ...whenOf(choosing) }])
    leave(without(left, choosing))
    choose(null)
  }

  // The grams of a food whose weight was a slip.
  function weighed(words, typed) {
    const grams = number(typed, 'Вес порции', 1, 10000)
    if (items.length >= MOST) throw new Error('В одном блюде может быть до 12 продуктов.')
    change([...items, { ...words.row, key: next(), grams }])
    leave(without(left, words))
  }

  // Food that was only bought or asked about was eaten after all.
  function agree(words) {
    if (items.length >= MOST) return setError('В одном блюде может быть до 12 продуктов.')
    change([...items, { ...words.row, key: next() }])
    leave(without(left, words))
  }

  // The usual meals for «завтрак как обычно», and the one that was chosen: its foods, or the meal as one row.
  const usual = (words) =>
    usualMeals(recent, date, words.meal ?? meal, 3)
      .map((one) => one.meal)
      .filter((row) => row.grams > 0)
  function always(words, row) {
    const { parts, grams, name } = row
    const own = whenOf(words)
    const rows = fromPlate(row)
      ? parts.map((part) => ({ ...part, key: next(), ...own }))
      : [
          {
            id: null,
            key: next(),
            grams,
            step: stepFrom(grams),
            food: { name, ...per100(row, grams) },
            ...own,
          },
        ]
    if (items.length + rows.length > MOST) return setError('В одном блюде может быть до 12 продуктов.')
    change([...items, ...rows])
    leave(without(left, words))
  }

  const open = (target, values, more) => {
    const own = items.find((item) => keyOf(item) === target)
    const words = left.find(({ key }) => key === target)
    const { label } = own ?? {}
    pack({
      target,
      at: ++count.current,
      said: label?.said ?? label?.name ?? (own ? titleOf(own) : words.name || words.text),
      ownGrams: !own,
      code: label?.code,
      ...more,
      values: {
        ...(label ?? { name: own ? titleOf(own) : words.name || words.text }),
        ...Object.fromEntries(
          Object.entries(values ?? {}).filter(([, value]) => value != null && value !== ''),
        ),
        grams: own?.grams ?? words?.grams ?? '',
      },
    })
  }

  // The numbers of the pack take the place of the guess and are kept as an own product.
  function keep(values) {
    const { target, said, code } = packing
    const own = items.find((item) => keyOf(item) === target)
    const made = labelOf({ ...values, grams: own ? own.grams || 100 : values.grams }, { said, code })
    const { name } = made
    const food = { name, ...per100(made, 100) }
    if (own)
      change(
        items.map((item) =>
          item === own
            ? { id: own.id, key: own.key, grams: own.grams, food, pack: made, own: true }
            : item,
        ),
      )
    else {
      const words = left.find(({ key }) => key === target)
      if (items.length >= MOST) throw new Error('В одном блюде может быть до 12 продуктов.')
      const { grams } = made
      change([
        ...items,
        {
          ...{ id: null, key: next(), grams, food, pack: made, own: true, step: stepFrom(grams) },
          ...whenOf(words),
        },
      ])
      leave(without(left, words))
    }
    pack(null)
  }

  // Only the words that nobody understood go to Claude.
  async function ask() {
    setError('')
    try {
      const { payload } = mealRequest({
        configured: true,
        date,
        text: unknown.map((row) => row.text).join(', '),
      })
      setBusy('ai')
      const result = await api('ai', payload)
      const draft = estimateDraft(result.meal, null)
      const made = mealTotals(draft, draft.originalGrams)
      if (items.length >= MOST) throw new Error('В одном блюде может быть до 12 продуктов.')
      const { grams } = made
      change([
        ...items,
        {
          ...{ id: null, key: next(), grams, step: stepFrom(grams), ...whenOf(unknown[0]) },
          food: { name: draft.name, ...per100(made, grams) },
          claude: result.note || 'Проверьте размер порции и состав.',
        },
      ])
      leave(left.filter(({ why }) => why))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  return {
    ...{ text, type, read, last, again },
    ...{ left: unknown, unsure: waiting('amount'), weighed },
    ...{ wishes: waiting('bought', 'asked'), agree },
    ...{ always: waiting('usual'), usual, takeUsual: always },
    ...{ drop: (words) => leave(without(left, words)), ask },
    ...{ choosing, choose, picked },
    ...{ packing, open, keep, cancel: () => pack(null) },
  }
}
