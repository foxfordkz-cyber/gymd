import assert from 'node:assert/strict'
import test from 'node:test'
import {
  READY,
  beginSteps,
  done,
  guideLine,
  jump,
  lengthLine,
  moveLine,
  paceLine,
  pause,
  resume,
  settle,
  stepsOf,
  viewOf,
} from '../src/guideSteps.js'
import { poseOf } from '../src/stretchPoses.js'
import { JOINTS, MOVES } from '../src/stretches.js'

const treadmill = {
  name: 'Беговая дорожка',
  part: 'cardio',
  minutes: 15,
  volume: '15 мин',
  stages: [
    { sec: 120, kmh: [5], up: [2] },
    { sec: 660, kmh: [5.5, 6], up: [8] },
    { sec: 120, kmh: [5], up: [0] },
  ],
}
const cool = {
  name: 'Растяжка',
  part: 'cool',
  moves: [
    { name: 'Икры', sec: 30, sides: 2 },
    { name: 'Круги тазом', reps: 10 },
    { name: 'Поясница', sec: 20 },
  ],
}
const start = Date.UTC(2026, 11, 24, 10)
const at = (seconds) => start + seconds * 1000

test('the treadmill goes from stage to stage by the clock alone', () => {
  const steps = stepsOf(treadmill)
  const state = beginSteps(steps, start)
  const see = (s) => viewOf(steps, settle(steps, state, at(s)), at(s))
  assert.equal(see(0).left, 120)
  assert.equal(see(115).left, 5)
  assert.equal(see(115).next, steps[1])
  assert.equal(see(120).step, steps[1])
  assert.equal(see(120).left, 660)
  // Behind a locked screen nothing ticks, then the clock tells everything at once.
  assert.equal(see(781).step, steps[2])
  assert.equal(see(781).left, 119)
  assert.deepEqual([see(900).over, see(900).minutes], [true, 15])
  assert.deepEqual([see(9000).over, see(9000).minutes], [true, 15])
})

test('a pause waits and a skipped stage is not counted', () => {
  const steps = stepsOf(treadmill)
  const held = pause(beginSteps(steps, start), at(60))
  assert.equal(held.until, undefined)
  assert.deepEqual(
    [viewOf(steps, held, at(5000)).left, viewOf(steps, held, at(5000)).paused],
    [60, true],
  )
  const on = resume(held, at(5000))
  assert.equal(viewOf(steps, settle(steps, on, at(5059)), at(5059)).left, 1)
  const second = settle(steps, on, at(5060))
  assert.equal(second.at, 1)
  const third = jump(steps, second, 1, at(5120))
  const end = settle(steps, third, at(6000))
  // 2 minutes, one minute of the skipped stage, 2 minutes.
  assert.deepEqual([end.over, viewOf(steps, end, at(6000)).minutes], [true, 5])
  assert.equal(jump(steps, second, -1, at(5120)).at, 0)
})

test('a stretch has both sides, time to get ready, and repetitions wait for a tap', () => {
  const steps = stepsOf(cool)
  assert.deepEqual(
    steps.map((s) => [s.name, s.side]),
    [
      ['Икры', 'left'],
      ['Икры', 'right'],
      ['Круги тазом', undefined],
      ['Поясница', undefined],
    ],
  )
  const state = beginSteps(steps, start)
  const see = (s, now = state) => viewOf(steps, settle(steps, now, at(s)), at(s))
  assert.deepEqual([see(0).ready, see(0).left], [true, READY])
  assert.equal(see(0).rings, at(READY))
  assert.deepEqual([see(READY).ready, see(READY).left], [false, 30])
  assert.equal(see(READY).rings, at(READY + 30))
  assert.equal(see(36).step.side, 'right')
  // An hour later it still waits for the circles.
  const waiting = settle(steps, state, at(3600))
  assert.deepEqual([see(3600).waits, see(3600).step.reps, see(3600).left], [true, 10, 0])
  const last = jump(steps, waiting, 1, at(3600))
  assert.equal(see(3600 + READY, last).left, 20)
  // The hour in front of the phone is not a training: two minutes at the most.
  assert.ok(see(3700, last).minutes <= 4)
})

test('a double tap on «Сделано» ends one step, two taps end two', () => {
  const steps = stepsOf({
    moves: [
      { name: 'Круги тазом', reps: 10 },
      { name: 'Круги плечами', reps: 10 },
      { name: 'Наклоны', reps: 10 },
    ],
  })
  const once = done(steps, beginSteps(steps, start), at(20))
  assert.equal(once.at, 1)
  assert.equal(done(steps, once, at(20) + 180).at, 1)
  assert.equal(done(steps, done(steps, once, at(20) + 180), at(35)).at, 2)
  const last = done(steps, done(steps, once, at(35)), at(60))
  assert.deepEqual([last.over, viewOf(steps, last, at(600)).minutes], [true, 1])
})

test('a clock that was set back never makes a step longer', () => {
  const steps = stepsOf(treadmill)
  const state = beginSteps(steps, start)
  assert.equal(viewOf(steps, settle(steps, state, at(-7200)), at(-7200)).left, 120)
})

test('speed, incline and lengths in words', () => {
  assert.equal(paceLine(treadmill.stages[1]), '5,5–6 км/ч, наклон 8 %')
  assert.equal(paceLine({ way: 'run' }), 'Бег')
  assert.equal(paceLine({ way: 'walk', kmh: [5] }), '5 км/ч')
  assert.deepEqual(
    [lengthLine(30), lengthLine(90), lengthLine(120)],
    ['30 сек', '1 мин 30 сек', '2 мин'],
  )
  assert.equal(moveLine(cool.moves[0]), '30 сек на каждую сторону')
  assert.equal(moveLine(cool.moves[1]), '10 раз')
  assert.deepEqual(guideLine(treadmill), ['15 мин', '5,5–6 км/ч', 'наклон 8 %'])
})

test('every drawn position keeps its strokes and stays inside the picture', () => {
  for (const { id } of [...MOVES, ...JOINTS]) {
    const first = poseOf(id, 0)
    if (!first) continue
    for (let t = 0; t <= 1; t += 0.05) {
      const { list } = poseOf(id, t)
      assert.deepEqual(
        list.map(([kind]) => kind),
        first.list.map(([kind]) => kind),
      )
      for (const [kind, d] of list) {
        assert.ok(!d.includes('NaN'), id + ' ' + kind)
        for (const [x, y] of d
          .slice(1)
          .split('L')
          .map((p) => p.split(' ').map(Number)))
          assert.ok(x > 100 && x < 290 && y > -4 && y < 176, `${id} ${kind} ${x} ${y}`)
      }
    }
  }
})
