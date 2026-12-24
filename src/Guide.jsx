import React, { useState } from 'react'
import { Check, ChevronDown, Pause, Play, SkipBack, SkipForward, Timer, Trash2 } from 'lucide-react'
import Moves from './Moves'
import { prepareSound, useAwake } from './Rest'
import Stretch, { drawingOf, howOf } from './Stretch'
import { ErrorMsg } from './Tools'
import { clock, goesOn } from './day'
import { lengthLine, lengthOf, longest, moveLine, paceLine, span, stepsOf, walker } from './guideSteps'
import { makeEntry } from './nutrition'
import { partAmount } from './parts'
import { useGuide } from './useGuide'
import './guide.css'

const sides = { left: 'Левая сторона', right: 'Правая сторона' }
const steepness = ({ up }) => (up ? up.reduce((a, b) => a + b, 0) / up.length : 0)

// The way on the treadmill as a hill: as long as its minutes and as steep as it really is.
export function Slope({ stages, at = -1, share = 1 }) {
  const all = stages.reduce((sum, s) => sum + s.sec, 0)
  const run = stages.some((s) => s.up) ? null : Math.max(...stages.map((s) => s.kmh?.at(-1) ?? 1))
  const top = Math.max(4, ...stages.map(steepness))
  let x = 0
  return (
    <svg className="slope" viewBox="0 0 350 64" preserveAspectRatio="none" aria-hidden="true">
      {stages.map((stage, i) => {
        // A short start stays visible beside twenty minutes.
        const width = 350 * (0.7 * (stage.sec / all) + 0.3 / stages.length)
        const high = run
          ? 12 + 44 * ((stage.kmh?.at(-1) ?? (stage.way === 'run' ? 1 : 0.4)) / run)
          : 10 + 46 * (steepness(stage) / top)
        const from = x
        x += width
        return (
          <g key={i}>
            <rect x={from + 1} y={64 - high} width={width - 2} height={high} className="slope-way" />
            {i <= at && (
              <rect
                x={from + 1}
                y={64 - high}
                width={(width - 2) * (i < at ? 1 : 1 - share)}
                height={high}
                className="slope-done"
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}

// The two numbers to set on the treadmill, as plates. Both have one size, the largest that fits: `wide`
// counts the signs, a comma is half as wide as a digit.
const wide = (text) => [...text].reduce((sum, sign) => sum + (sign === ',' ? 0.5 : 1), 0)
function Pace({ stage }) {
  const speed = stage.kmh ? span(stage.kmh) : stage.way && (stage.way === 'run' ? 'Бег' : 'Шаг')
  const plates = [
    speed && [speed, stage.kmh ? 'км/ч' : 'темп'],
    stage.up && [span(stage.up), '% наклон'],
  ].filter(Boolean)
  const sizes = plates.map(([value]) => Math.max(1.5, wide(value)))
  return (
    <div className="pace">
      <dl
        style={{
          gridTemplateColumns: sizes.map((n) => `minmax(0, ${n}fr)`).join(' '),
          '--signs': sizes.reduce((sum, n) => sum + n, 0),
        }}
      >
        {plates.map(([value, unit]) => (
          <div key={unit}>
            <dd>{value}</dd>
            <dt>{unit}</dt>
          </div>
        ))}
      </dl>
    </div>
  )
}

// The other side of the same stretch is named by its side.
const titleOf = (step, now) =>
  !step.name ? paceLine(step) : step.name === now.name && step.side ? sides[step.side] : step.name

// One thing at a time over the whole screen, to be read from two metres.
function GuideScreen({ part, steps, guide, fold, finish, busy, error }) {
  const { over, step, next, paused, waits, ready, left, share, minutes, at } = guide
  const stages = !!part.stages
  const drawing = step?.name && drawingOf(step)
  const soon = stages && !over && left <= 10 && next
  const how = step?.name && howOf(step)
  return (
    <section
      className={'rest-screen part-screen guide-screen' + (over ? ' over' : '')}
      aria-label={'Таймер · ' + part.name}
    >
      <i className="level" style={{ transform: `scaleY(${over || ready ? 0 : waits ? 1 : share})` }} />
      <div className="guide-top">
        <button type="button" className="rest-fold" onClick={fold}>
          <ChevronDown />
          Свернуть
        </button>
        {!over && (
          <button type="button" className="guide-stop" disabled={busy} onClick={() => finish(minutes)}>
            Закончить
          </button>
        )}
      </div>
      {stages ? (
        <Slope stages={steps} at={over ? steps.length : at} share={share} />
      ) : (
        <i className="guide-steps" aria-hidden="true">
          {steps.map((_, i) => (
            <b key={i} className={over || i < at ? 'behind' : i === at ? 'on' : ''} />
          ))}
        </i>
      )}
      <ErrorMsg value={error} />
      {over ? (
        <>
          <div className="rest-clock guide-end">
            <span>Готово</span>
            <strong>{minutes}</strong>
            <span>мин</span>
          </div>
          <button type="button" className="part-done" disabled={busy} onClick={() => finish(minutes)}>
            <Check />
            {`Записать ${minutes} мин`}
          </button>
        </>
      ) : (
        <>
          {(stages || drawing) && (
            <div className="part-stage">
              {stages ? (
                <Moves id={walker(step)} treadmill tilt={steepness(step)} still={paused} bare />
              ) : (
                <Stretch key={drawing + step.side} id={drawing} side={step.side} still={paused} />
              )}
            </div>
          )}
          <div className="guide-now">
            {stages ? (
              <Pace stage={step} />
            ) : (
              <div className="guide-move">
                <h2>{step.name}</h2>
                {how && <p>{how}</p>}
              </div>
            )}
            <div className="rest-clock" role="timer">
              <span>
                {paused ? 'Пауза' : ready ? 'Приготовься' : (sides[step.side] ?? (stages && 'Осталось'))}
              </span>
              {(!waits || step.reps) && (
                <p>
                  <strong>{waits ? step.reps : stages ? clock(left) : left}</strong>
                  {!stages && <b>{waits ? 'раз' : 'сек'}</b>}
                </p>
              )}
            </div>
          </div>
          <p className={'guide-next' + (soon ? ' soon' : '')} aria-live="polite">
            {next ? (
              <>
                <small>{soon ? 'Сейчас меняй' : 'Дальше'}</small>
                <b>{titleOf(next, step)}</b>
              </>
            ) : (
              <b>Это последнее</b>
            )}
          </p>
          <div className="rest-keys">
            <button type="button" aria-label="Назад" disabled={at === 0} onClick={guide.back}>
              <SkipBack />
            </button>
            {waits ? (
              <button type="button" className="guide-check" aria-label="Сделано" onClick={guide.skip}>
                <Check />
              </button>
            ) : (
              <button
                type="button"
                aria-label={paused ? 'Продолжить' : 'Пауза'}
                onClick={paused ? guide.resume : guide.pause}
              >
                {paused ? <Play /> : <Pause />}
              </button>
            )}
            <button type="button" aria-label="Пропустить" onClick={guide.skip}>
              <SkipForward />
            </button>
          </div>
        </>
      )}
    </section>
  )
}

// What is ahead: the hill of the treadmill or the drawn stretches, and one button that starts them.
export default function Guide({ part, date, save, drop }) {
  const steps = stepsOf(part)
  const guide = useGuide(part.name, date, steps)
  const [big, grow] = useState(guide.on),
    [error, err] = useState(''),
    [busy, lock] = useState(false)
  useAwake(guide.on && !guide.paused && !guide.over)
  async function write(minutes) {
    err('')
    lock(true)
    try {
      const pace = part.stages && paceLine(longest(part.stages))
      await save(
        makeEntry('workouts', date, { name: part.name, minutes: String(minutes), note: pace || '' }),
      )
      guide.stop()
    } catch (ex) {
      err(ex.message)
      lock(false)
    }
  }
  function begin() {
    prepareSound()
    if (!guide.on) guide.begin()
    grow(true)
  }
  const today = goesOn(date)
  const planned =
    part.minutes ?? Math.max(1, Math.round(steps.reduce((n, s) => n + lengthOf(s), 0) / 6e4))
  return (
    <>
      <div className="stack guide-sheet">
        {part.stages ? (
          <>
            <div className="part-scene">
              <Moves id={walker(longest(steps))} treadmill tilt={steepness(longest(steps))} />
              <Slope stages={steps} />
            </div>
            <ol className="stage-list">
              {steps.map((stage, i) => (
                <li key={i}>
                  <b>{lengthLine(stage.sec)}</b>
                  <span>{paceLine(stage)}</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <ol className="move-list">
            {part.moves.map((move, i) => {
              const id = drawingOf(move)
              return (
                <li key={i} className={id ? '' : 'plain'}>
                  {id && <Stretch id={id} still />}
                  <b>{move.name}</b>
                  <small>{moveLine(move)}</small>
                </li>
              )
            })}
          </ol>
        )}
        {part.note && <p className="tip">{part.note.split('. ').join(' · ')}</p>}
        {!big && <ErrorMsg value={error} />}
        {today && (
          <button type="button" className="primary" onClick={begin}>
            {guide.on ? <Timer /> : <Play />}
            {guide.on ? 'Продолжить' : 'Начать'}
            <small>{partAmount(part) || planned + ' мин'}</small>
          </button>
        )}
        <button
          type="button"
          className={today ? 'secondary' : 'primary'}
          disabled={busy}
          onClick={() => write(planned)}
        >
          <Check />
          Сделано
        </button>
        {drop && (
          <button type="button" className="danger" disabled={busy} onClick={drop}>
            <Trash2 />
            Убрать из тренировки
          </button>
        )}
      </div>
      {guide.on && big && (
        <GuideScreen
          part={part}
          steps={steps}
          guide={guide}
          fold={() => grow(false)}
          finish={write}
          busy={busy}
          error={error}
        />
      )}
    </>
  )
}
