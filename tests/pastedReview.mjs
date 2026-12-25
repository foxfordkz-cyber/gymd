// Answers of other chats that an independent review of the reader has written: what went into the diary wrongly.
import assert from 'node:assert/strict'
import test from 'node:test'
import { fromHtml, pastedFrom, readPasted } from '../src/pastedDay.js'

const now = { today: '2026-12-25', hour: 21 }
const read = (text) => readPasted(text, now)
const names = (text) => read(text)?.rows.map(({ name, kcal }) => `${name} ${kcal}`)

test('the goal, the sum and the training around a list are no food', () => {
  const foods = 'Завтрак: творог, 150 г — 180 ккал\nОбед: уха, 350 г — 150 ккал'
  for (const line of [
    ...['Ваша норма: 2000 ккал', 'Ваша цель: 2000 ккал', 'Съедено: 330 ккал', 'Вы съели 330 ккал'],
    ...[
      'Уже набрано: 330 ккал',
      'В сумме: 330 ккал',
      'Калорийность дня: 330 ккал',
      'Остаток: 1670 ккал',
    ],
    ...['Ещё можно съесть: 1670 ккал', 'Сожжено: 300 ккал', 'Тренировка: −300 ккал'],
    ...['Ходьба 8000 шагов: 300 ккал', 'Базовый обмен: 1600 ккал', 'Среднее за неделю: 1900 ккал'],
    ...['Сіздің нормаңыз: 2000 ккал', 'Бүгін жегеніңіз: 330 ккал', 'Тағы жеуге болады: 1670 ккал'],
  ]) {
    assert.deepEqual(names(foods + '\n\n' + line), ['Творог 180', 'Уха 150'], line)
    const [words, kcal] = line.split(/:? (?=[−\d]+ ккал)/)
    const table = `| Блюдо | Ккал |\n|---|---|\n| Творог | 180 |\n| Уха | 150 |\n| ${words} | ${kcal} |`
    assert.deepEqual(names(table), ['Творог 180', 'Уха 150'], 'table: ' + line)
  }
  // One other word and it is food again.
  const kept =
    'Остаток плова, 100 г — 180 ккал\nЦельное молоко, 200 мл — 130 ккал\nСредняя картошка — 210 ккал'
  assert.equal(read(kept).rows.length, 3)
})

test('a dish with its parts below it counts once', () => {
  const dish = (step) =>
    `Обед:\n1. **Плов (240 г)** — 485 ккал\n${step}- рис 150 г — 195 ккал\n${step}- говядина 80 г — 200 ккал\n${step}- масло 10 г — 90 ккал\n2. Чай — 5 ккал`
  for (const step of ['   ', '']) assert.deepEqual(names(dish(step)), ['Плов 485', 'Чай 5'])
  // Equal numbers in a plain list are three foods.
  const plain = '- Омлет — 300 ккал\n- Хлеб — 200 ккал\n- Кефир — 100 ккал'
  assert.equal(read(plain).rows.length, 3)
  // Sugar below a coffee is not in the calories of the coffee.
  assert.equal(read('- Кофе — 5 ккал\n   - сахар 10 г — 40 ккал\n- Сыр — 90 ккал').rows.length, 3)
})

test('foods in one line with their calories in brackets are all read', () => {
  const text = `**Второй завтрак (~180 ккал):** банан 120 г (107 ккал), йогурт 100 г (73 ккал)
**Обед (~640 ккал):** плов 300 г (540 ккал), салат 150 г (45 ккал), лепёшка 20 г (55 ккал)`
  assert.deepEqual(
    read(text).rows.map(({ meal, name, grams, kcal }) => [meal, name, grams, kcal]),
    [
      ['Перекус', 'Банан', 120, 107],
      ['Перекус', 'Йогурт', 100, 73],
      ['Обед', 'Плов', 300, 540],
      ['Обед', 'Салат', 150, 45],
      ['Обед', 'Лепёшка', 20, 55],
    ],
  )
})

test('of two days in one text only one goes onto the card, and the card says so', () => {
  const old = '- Обед: гуляш, 250 г — 380 ккал\n- Ужин: винегрет, 200 г — 190 ккал'
  const fresh = '- Завтрак: блины, 150 г — 340 ккал'
  const day = (text) => {
    const { date, many, rows } = read(text)
    return [date, !!many, rows.length]
  }
  assert.deepEqual(day(`**Вчера, 24 декабря**\n${old}\n\n**Сегодня, 25 декабря**\n${fresh}`), [
    '2026-12-25',
    true,
    1,
  ])
  assert.deepEqual(day(`Бүгін:\n${fresh}\n\nКеше:\n${old}`), ['2026-12-25', true, 1])
  assert.deepEqual(day(`${old}\n\nПлан на завтра:\n${fresh}`), ['2026-12-25', true, 2])
  assert.deepEqual(day(`23 декабря\n${old}\n24 декабря\n${fresh}`), ['2026-12-24', true, 1])
  const table = (name) => `| Блюдо | Ккал |\n|---|---|\n| ${name} | 300 |`
  assert.deepEqual(day(`Вчера\n${table('Сырне')}\n\nСегодня\n${table('Көже')}`), ['2026-12-25', true, 1])
  // One day stays one day, and a word about yesterday below the foods does not move them.
  assert.deepEqual(day(`Вчера, 24 декабря:\n${old}\n\nИтого за вчера: 570 ккал`), [
    '2026-12-24',
    false,
    2,
  ])
  assert.deepEqual(day(`${old}\n\nВчера было больше овощей.`), ['2026-12-25', false, 2])
})

test('no text holds the phone', () => {
  const many = (part, length) => part.repeat(Math.ceil(length / part.length))
  const texts = ['1', '1,', '123 ', '1 ', '[', '[](', '«', '(', '- рис\n', '1\n', 'Блюдо\nВес\nКкал\n']
  const pages = ['<', '<td>1', '<!--', '<style>', '<p ', '<table><tr><td>Рис</td><td>130 ккал</td></tr>']
  for (const [list, length, work] of [
    [texts, 200000, read],
    [pages, 200000, (html) => pastedFrom({ html }, now)],
  ])
    for (const part of list) {
      const start = performance.now()
      work('Рис 130 ккал ' + many(part, length))
      const ms = performance.now() - start
      // The old patterns needed ten seconds for 20 000 digits.
      assert.ok(ms < 1000, `${JSON.stringify(part)}: ${Math.round(ms)} ms`)
    }
  const cells =
    '<!-- a --><table><tr><td class="x">Продукт</td><td>Ккал</td></tr><tr><td><b>Уха</b></td><td>160</td></tr></table>'
  assert.equal(readPasted(fromHtml(cells), now).rows[0].name, 'Уха')
})

test('a table that begins with an empty cell is a day of food in the talk as well', () => {
  // The talk trims its text. Without the first cell this was no table any more, and it went to Claude as a question.
  for (const text of [
    '\tВес\tКалории\nПлов\t300\t540\n',
    '\n\tВес\tКалории\nПлов\t300\t540\n',
    '\n  | Блюдо | Вес | Калории |\n|---|---|---|\n| Плов | 300 | 540 |\n',
  ]) {
    const way = pastedFrom({ text }, now)
    assert.deepEqual(names(way.trim()), ['Плов 540'], JSON.stringify(text))
  }
})

test('at the end of a long copied talk the day is still found', () => {
  const talk = 'Вы сказали: расскажи про сон и воду.\nGemini: сон помогает восстановиться.\n'.repeat(400)
  assert.ok(talk.length > 25000)
  assert.deepEqual(names(talk + 'Обед:\n- Плов, 200 г — 360 ккал\n- Чай — 5 ккал'), [
    'Плов 360',
    'Чай 5',
  ])
})

test('meals and columns that other chats call by another name', () => {
  const rows = (text) => read(text).rows.map(({ meal, name, grams, kcal }) => [meal, name, grams, kcal])
  const late = [['Ужин', 'Творог', 150, 180]]
  assert.deepEqual(rows('Поздний ужин: творог, 150 г — 180 ккал\nЧай — 5 ккал')[0], late[0])
  assert.deepEqual(
    rows('Обед:\n- Уха, 300 г — 150 ккал\nПоздний ужин:\n- Творог, 150 г — 180 ккал')[1],
    late[0],
  )
  assert.deepEqual(
    rows('| Приём | Блюдо | Вес | Ккал |\n|---|---|---|---|\n| Поздний ужин | Творог | 150 г | 180 |'),
    late,
  )
  // A second breakfast stays a snack, and a dinner in the name of a food stays a name.
  assert.equal(rows('Второй завтрак:\n- Йогурт — 90 ккал\n- Груша — 80 ккал')[0][0], 'Перекус')
  const kazakh =
    'Таңғы ас:\n- Жұмыртқа, 100 г — 155 ккал\nЖеңіл тамақ:\n- Алма, 150 г — 78 ккал\nЖеңіл ас:\n- Айран, 200 г — 80 ккал'
  assert.deepEqual(
    rows(kazakh).map(([meal]) => meal),
    ['Завтрак', 'Перекус', 'Перекус'],
  )
  const table =
    '| Тағам | Салмағы | Ккал |\n|---|---|---|\n| Палау | 300 г | 540 |\n| Салат | 120 г | 60 |'
  assert.deepEqual(
    rows(table).map(([, , grams]) => grams),
    [300, 120],
  )
})

test('the other days of the text wait behind the card, a plan for tomorrow does not', () => {
  const old = '- Обед: гуляш, 250 г — 380 ккал\n- Ужин: винегрет, 200 г — 190 ккал'
  const fresh = '- Завтрак: блины, 150 г — 340 ккал'
  const rest = (text) => read(text).rest?.map(({ date, rows, many }) => [date, rows.length, !!many])
  assert.deepEqual(rest(`**Вчера, 24 декабря**\n${old}\n\n**Сегодня, 25 декабря**\n${fresh}`), [
    ['2026-12-24', 2, false],
  ])
  assert.deepEqual(rest(`22 декабря\n${old}\n23 декабря\n${fresh}\n24 декабря\n${fresh}`), [
    ['2026-12-23', 1, false],
    ['2026-12-22', 2, false],
  ])
  assert.deepEqual(rest(`${old}\n\nПлан на завтра:\n${fresh}`), [])
  assert.equal(rest(old), undefined)
})

test('a text about yesterday alone is a card of yesterday', () => {
  const table =
    '| Блюдо | Вес | Ккал |\n|---|---|---|\n| Гуляш | 250 г | 380 |\n| Винегрет | 200 г | 190 |'
  for (const words of [
    'Вот всё, что ты съел вчера (четверг, 24 декабря):',
    'Вчерашний день, итог:',
    'Кеше жеген тамағың:',
    'Четверг, 24 декабря',
  ]) {
    const { date, ahead, rest } = read(`${words}\n\n${table}`)
    assert.deepEqual([date, ahead, rest], ['2026-12-24', false, undefined], words)
  }
})
