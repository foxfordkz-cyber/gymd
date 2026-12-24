import assert from 'node:assert/strict'
import test from 'node:test'
import { calendar } from '../src/kkDates.js'
import { translator } from '../src/translate.js'

const say = translator({
  ...calendar,
  'Упражнение {} из {}': '{2} жаттығудың {1}-і',
  '{} из {}': '{1} / {2}',
  'Вопрос за {}': '{} күнгі сұрақ',
  Творог: 'Сүзбе',
  Обед: 'Түскі ас',
  Ноги: 'Аяқ',
  Пресс: 'Іш',
  Кардио: 'Кардио',
  Приседания: 'Отырып-тұру',
  'г белка': 'г ақуыз',
  г: 'г',
  '{} ч': '{} сағ',
  тренировки: 'жаттығу',
  подход: 'тәсіл',
  'за неделю': 'осы аптада',
  Повторить: 'Қайталау',
  'Отозвать ключ «{}»?': '«{}» кілтін қайтарып алу керек пе?',
  'Успеть к {}': '{}ға үлгеру',
  'Позже {}': '{}дан кейін',
  'Положи к {}': '{}ғана қос',
})
const missed = (run) => {
  globalThis.untranslated = new Set()
  run()
  const list = [...globalThis.untranslated]
  delete globalThis.untranslated
  return list
}

test('a known text is replaced, spaces and other scripts stay', () => {
  assert.equal(say('Обед'), 'Түскі ас')
  assert.equal(say('  за неделю '), '  осы аптада ')
  assert.equal(say('творог'), 'сүзбе')
  assert.equal(say('60 × 8'), '60 × 8')
  assert.equal(say('Sleep'), 'Sleep')
  assert.equal(say(''), '')
})

test('values keep their place in the Kazakh sentence', () => {
  assert.equal(say('Упражнение 2 из 5'), '5 жаттығудың 2-і')
  assert.equal(say('1\u00a0250,5 из 2\u00a0400'), '1\u00a0250,5 / 2\u00a0400')
  assert.equal(say('Вопрос за 23 декабря'), '23 желтоқсан күнгі сұрақ')
  assert.equal(say('3 тренировки'), '3 жаттығу')
  assert.equal(say('Приседания 2'), 'Отырып-тұру 2')
})

test('an ending after a value follows its last sounds', () => {
  assert.equal(say('Успеть к 1 мая'), '1 мамырға үлгеру')
  assert.equal(say('Успеть к 10 сентября'), '10 қыркүйекке үлгеру')
  assert.equal(say('Успеть к творог'), 'сүзбеге үлгеру')
  assert.equal(say('Успеть к обед'), 'түскі асқа үлгеру')
  assert.equal(say('Позже 3 июня'), '3 маусымнан кейін')
  assert.equal(say('Позже 5 июля'), '5 шілдеден кейін')
  assert.equal(say('Позже обед'), 'түскі астан кейін')
  // Only a whole ending is one, a word that begins like it stays.
  assert.equal(say('Положи к 5'), '5ғана қос')
})

test('lines made of several texts are read piece by piece', () => {
  assert.equal(say('Обед · 180 г · 30,6 г белка'), 'Түскі ас · 180\u00a0г · 30,6\u00a0г ақуыз')
  assert.equal(say('Ноги, пресс и кардио'), 'Аяқ, іш және кардио')
  assert.equal(say('декабрь 2026 г.'), 'желтоқсан 2026')
  assert.equal(say('21 дек.'), '21 жел.')
})

test('the words of the person stay whole', () => {
  for (const own of ['Ноги болят, пресс нет', 'Мамин суп и творог', 'г. Павлодар', 'Творог с мёдом']) {
    assert.deepEqual(
      missed(() => assert.equal(say(own), own)),
      [own],
    )
  }
  assert.equal(say('Обед · Мамин суп'), 'Түскі ас · Мамин суп')
  assert.equal(say('Отозвать ключ «Телефон Саши»?'), '«Телефон Саши» кілтін қайтарып алу керек пе?')
})

test('lines keep their breaks, a pattern may start with a capital letter', () => {
  assert.equal(say('Обед\n\n- Ноги\n- 3 тренировки'), 'Түскі ас\n\n- Аяқ\n- 3 жаттығу')
  assert.equal(say('вопрос за 23 декабря'), '23 желтоқсан күнгі сұрақ')
  assert.deepEqual(
    missed(() => assert.equal(say('С'), 'С')),
    [],
  )
  assert.equal(say('7 ч'), '7\u00a0сағ')
  assert.equal(say('дек'), 'жел')
})
