// What the pet says and brings: one place for its days, no shouting, no blame, no names of a family.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { THINGS as RULES } from '../src/pet.js'
import { HABITS, THINGS, aboutOf, findOf, lineOf, says, sleepOf } from '../src/petWords.js'
import { newborn, pet } from './made-up/pets.mjs'

const read = (file) => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
const FILES = ['Pet.jsx', 'PetCard.jsx', 'PetCare.jsx', 'PetNeeds.jsx', 'PetStart.jsx', 'PetWorld.jsx']

test('things come on the days of the rules', () => {
  const days = (list) => list.map(({ id, at }) => id + ' ' + at)
  assert.deepEqual(days(THINGS), days(RULES))
})

test('no line shouts, blames or makes a family of the two', () => {
  const texts = read('petWords.js') + FILES.map(read).join('')
  const lines = [...texts.matchAll(/['"`>]([^'"`<>{}]*[а-яё][^'"`<>{}]*)/gi)].map((m) => m[1])
  assert.ok(lines.length > 150)
  for (const line of lines) {
    assert.doesNotMatch(line, /\p{Extended_Pictographic}/u, line)
    assert.doesNotMatch(line, /[а-яё]!/i, line)
    assert.doesNotMatch(line, /реб[её]н|мам|папа|папе|сын|доч|виноват|забыл|опять не|должен/i, line)
  }
})

test('every wish, mood and moment has a line of its own', () => {
  const wishes = ['walk', 'eat', 'lighter', 'train', 'protein', 'sleep', 'water']
  const moments = [
    'tap',
    'stroke',
    'fed',
    'train2',
    'play',
    'both',
    'five',
    'find',
    'road',
    'flip',
    'peek',
    'full',
  ]
  for (const kind of ['cat', 'capy']) {
    const quiet = lineOf(kind, 'calm')
    for (const about of [
      ...wishes,
      ...moments,
      'glad',
      'enough',
      'heavy',
      'ill',
      'night',
      'back',
      'rest',
    ])
      assert.notEqual(lineOf(kind, about), quiet, kind + ' ' + about)
  }
  assert.equal(aboutOf(newborn()), 'food')
  assert.equal(aboutOf(pet({ mood: 'bored' })), 'walk')
  assert.equal(aboutOf(pet({ mood: 'bored', rest: { until: '2026-12-25' } })), 'rest')
  // The same sentence all day long, another one on the next day.
  const hungry = pet({ mood: 'hungry' })
  assert.equal(says(hungry, '2026-12-23'), says(hungry, '2026-12-23'))
  assert.notEqual(says(hungry, '2026-12-23'), says(hungry, '2026-12-24'))
})

test('habits come one after another, a visit always ends with a present', () => {
  const days = HABITS.map(({ at }) => at)
  assert.deepEqual(
    days,
    [...new Set(days)].sort((a, b) => a - b),
  )
  // Something new every week from the fourth to the eighth.
  for (let week = 4; week < 8; week++)
    assert.ok(
      days.some((at) => at >= week * 7 && at < week * 7 + 7),
      'week ' + (week + 1),
    )
  assert.ok(findOf(pet({ visit: 'back' }), '2026-12-23'))
  assert.equal(findOf(pet(), '2026-12-23'), null)
  const poses = new Set([1, 2, 3, 4].map((n) => sleepOf(pet({ days: 50 }), '2026-12-0' + n)))
  assert.equal(poses.size, 4)
})
