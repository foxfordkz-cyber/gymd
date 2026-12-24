import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, Pause, Play, RotateCcw, Share2, X } from 'lucide-react'
import Body from './Body'
import { CoachPage } from './Coach.jsx'
import { dayTone } from './Finish'
import KiloDial from './KiloDial'
import Moves, { moveOf, onTreadmill } from './Moves'
import { PartThumb } from './Part'
import { SmallPlate } from './Plate'
import { Dial, Medal, NightCity, Peaks, Road, Stars } from './Scenes'
import { hours } from './Shape'
import { Coins, Receipt } from './Shelf'
import { stepGoal } from './Steps'
import Thumb from './Thumb'
import { ErrorMsg } from './Tools'
import { needConnection } from './api'
import { findExercise } from './catalog'
import { fmt, money, num, recall, remember, shift } from './day'
import { dayName } from './deadline'
import { Food } from './foodArt'
import { picturesOf } from './foodPictures'
import { inWords, plural } from './gym'
import { completedSets } from './lifting'
import { partOfEntry } from './parts'
import { onDay } from './schedule'
import { drawDay, sharePicture } from './share'
import { CAR, inShort, shortSpan, span, toldOn, toldWeeks, weekStory } from './weekStory'
import './story.css'

const dayOf = (date, weekday = 'short') => fmt(date, { weekday })
const times = (n, ...forms) => `${num(n)}\u00a0${plural(n, ...forms)}`
const weightOf = (kg) => (kg >= 1000 ? num(kg / 1000) + ' т' : num(kg) + ' кг')
const result = (record) => inWords(record, record.seconds)

const Car = () => (
  <svg viewBox="0 0 64 30" aria-hidden="true">
    <path
      d="M4 22v-7c0-2 1-3 3-3l7-1 7-7c1-1 3-2 5-2h13c2 0 4 1 5 2l7 7 7 2c2 1 3 2 3 4v5z"
      fill="#e4434f"
    />
    <path d="M18 11l5-5c1-1 2-1 3-1h5v6zM34 5h5c1 0 2 0 3 1l5 5H34z" fill="#dbe6f5" />
    {[17, 48].map((x) => (
      <g key={x}>
        <circle cx={x} cy="22" r="6.5" fill="#0b0c0e" />
        <circle cx={x} cy="22" r="2.6" fill="#aeb4bd" />
      </g>
    ))}
  </svg>
)

// The big number of a page and what it counts.
const Big = ({ children, of }) => (
  <p className="story-big">
    <strong>{children}</strong>
    <span>{of}</span>
  </p>
)

// The names of the days under seven houses or mountains.
const Days = ({ of }) => (
  <div className="story-week" aria-hidden="true">
    {of.map((date) => (
      <small key={date}>{dayOf(date)}</small>
    ))}
  </div>
)

// What stands for a training: the exercise with the most sets. Without exercises it is the longest part.
const Face = ({ rows }) => {
  const weight = (row) => completedSets(row).length * 1000 + (row.minutes ?? 0)
  const row = rows.reduce((a, b) => (weight(b) > weight(a) ? b : a))
  const kind = partOfEntry(row)
  return kind ? (
    <PartThumb kind={kind} name={row.name} />
  ) : (
    <Thumb item={findExercise(row.name)} name={row.name} />
  )
}

function Cover({ story }) {
  const plate = (date) => story.food?.days.find((day) => day.date === date)
  return (
    <>
      <h2>{story.live ? 'Неделя ещё идёт' : 'Твоя неделя'}</h2>
      <ul className="story-days">
        {story.dates.map((date) => {
          const rows = story.training?.rows.filter((row) => row.date === date) ?? []
          const eaten = plate(date)
          return (
            <li key={date} className={date > story.today ? 'ahead' : undefined}>
              <small>{dayOf(date)}</small>
              {rows.length ? <Face rows={rows} /> : <i />}
              {eaten ? <SmallPlate meals={eaten.meals} part={1} /> : <i />}
              <span className="sr">
                {[rows.length > 0 && 'тренировка', eaten && 'еда записана'].filter(Boolean).join(', ') ||
                  'нет записей'}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="story-line">{inShort(story)}.</p>
    </>
  )
}

function Training({ story: { training: gym } }) {
  const done = gym.days.length
  const cars = gym.volume >= CAR ? Math.round(gym.volume / CAR) : 0
  const main = gym.cardio.find((row) => partOfEntry(row) === 'cardio') ?? gym.cardio[0]
  const facts = [
    gym.sets > 0 && times(gym.sets, 'подход', 'подхода', 'подходов'),
    gym.volume > 0
      ? 'поднято ' + weightOf(gym.volume)
      : gym.reps > 0 && times(gym.reps, 'повторение', 'повторения', 'повторений'),
    gym.minutes > 0 &&
      times(Math.round(gym.minutes), 'минута', 'минуты', 'минут') + ' разминки и кардио',
  ].filter(Boolean)
  return (
    <>
      <Big of={`${plural(done, 'тренировка', 'тренировки', 'тренировок')} за неделю, цель ${gym.goal}`}>
        {done}
      </Big>
      {gym.groups.length ? (
        <Body tone={dayTone(gym.rows)} label="Мышцы, которые работали на этой неделе" />
      ) : (
        main && (
          <div className="story-move">
            <Moves id={moveOf(main.name, partOfEntry(main))} treadmill={onTreadmill(main.name)} />
          </div>
        )
      )}
      <div className="story-foot">
        {facts.length > 0 && <p>{facts.join(', ').replace(/^./, (x) => x.toUpperCase())}.</p>}
        {cars > 0 && (
          <>
            <div className="story-cars" aria-hidden="true">
              {Array.from({ length: Math.min(cars, 12) }, (_, i) => (
                <Car key={i} />
              ))}
            </div>
            <p>
              Примерно как{' '}
              {times(cars, 'легковой автомобиль', 'легковых автомобиля', 'легковых автомобилей')}.
            </p>
          </>
        )}
      </div>
    </>
  )
}

function Records({ story }) {
  const list = story.training.records
  return (
    <>
      <Big of={plural(list.length, 'новый рекорд', 'новых рекорда', 'новых рекордов')}>
        {list.length}
      </Big>
      <ul className="story-records">
        {list.slice(-4).map((record, i) => (
          <li key={record.name} style={{ '--order': i }}>
            <span className="won">
              <Thumb item={findExercise(record.name)} name={record.name} />
              <Medal />
            </span>
            <span>{record.name}</span>
            <b>{result(record)}</b>
          </li>
        ))}
      </ul>
      {list.length > 4 && <p className="story-line">И ещё {list.length - 4}.</p>}
    </>
  )
}

function Eaten({ story, goals }) {
  const { days, kcal, enough, counted, often } = story.food
  const inDays = (n) => `${n} ${plural(n, 'дне', 'днях', 'днях')}`
  return (
    <>
      <Big of="ккал в среднем за день">{num(kcal)}</Big>
      <ul className="story-plates">
        {story.dates.map((date) => {
          const day = days.find((d) => d.date === date)
          return (
            <li key={date}>
              {day ? (
                <SmallPlate meals={day.meals} part={goals.kcal > 0 ? day.kcal / goals.kcal : 1} />
              ) : (
                <i />
              )}
              <small>{dayOf(date)}</small>
            </li>
          )
        })}
      </ul>
      <div className="story-foot">
        {enough != null && (
          <p>
            Белка хватило в {inDays(enough)} из {counted}.
          </p>
        )}
        {often && (
          <p className="story-often">
            <Food of={picturesOf(often.name)[0]} />
            <span>
              Чаще всего на столе
              <b>
                {often.name}, {times(often.count, 'раз', 'раза', 'раз')}
              </b>
            </span>
          </p>
        )}
      </div>
    </>
  )
}

function Weight({ story: { weight, today } }) {
  const { kg, was, change, goal, left, until } = weight
  return (
    <>
      <Big of="кг в среднем за неделю">{num(kg)}</Big>
      {goal ? (
        <KiloDial from={was ?? kg} kg={kg} goal={goal} />
      ) : (
        <div className="story-scales">
          <Dial kg={kg} />
        </div>
      )}
      <div className="story-foot">
        {change != null && (
          <p>
            {change === 0
              ? 'Столько же, сколько неделей раньше.'
              : `${change > 0 ? '+' : '−'}${num(Math.abs(change))} кг к прошлой неделе.`}
          </p>
        )}
        {left != null && (
          <p>
            {left === 0
              ? 'Вес на цели.'
              : until
                ? `До цели ${num(left)} кг: ${num(goal)} кг к ${dayName(until, today)}.`
                : `До цели ${num(left)} кг.`}
          </p>
        )}
      </div>
    </>
  )
}

const SKY = [
  [22, 14],
  [58, 96],
  [81, 41],
  [97, 148],
  [128, 72],
  [150, 19],
  [176, 121],
  [199, 53],
  [221, 160],
  [240, 90],
  [263, 28],
  [287, 131],
  [301, 66],
  [331, 104],
]

function Sleep({ story: { sleep }, goals }) {
  const top = Math.max(...sleep.week.map(({ value }) => value ?? 0), goals.sleep || 0)
  return (
    <>
      <Big of="в среднем за ночь">{hours(sleep.hours)}</Big>
      <p className="story-line">
        Самая длинная ночь: {dayOf(sleep.best.date, 'long')}, {hours(sleep.best.value).trim()}.
      </p>
      <svg className="story-sky" viewBox="0 0 350 170" aria-hidden="true">
        <Stars list={SKY} />
      </svg>
      <div className="story-city">
        <NightCity nights={sleep.week} goal={goals.sleep} top={top} />
        <Days of={sleep.week.map(({ date }) => date)} />
      </div>
    </>
  )
}

const Clouds = () => (
  <svg className="story-sky" viewBox="0 0 350 120" aria-hidden="true">
    {[
      [30, 58, 1],
      [208, 22, 0.8],
    ].map(([x, y, size]) => (
      <g key={x} transform={`translate(${x} ${y}) scale(${size})`} fill="#fff">
        <circle cx="26" cy="30" r="18" />
        <circle cx="52" cy="22" r="22" />
        <circle cx="80" cy="30" r="17" />
        <rect x="10" y="28" width="86" height="20" rx="10" />
      </g>
    ))}
  </svg>
)

function Steps({ story: { steps }, goals }) {
  const goal = stepGoal(goals)
  return (
    <>
      <Big of={`км пешком, это ${times(steps.all, 'шаг', 'шага', 'шагов')}`}>{num(steps.km)}</Big>
      <p className="story-line">
        Больше всего {onDay(steps.best.day)}: {times(steps.best.count, 'шаг', 'шага', 'шагов')}.
      </p>
      <Clouds />
      <div className="story-peaks">
        <Peaks
          week={steps.week}
          goal={goal}
          top={Math.max(goal, steps.best.count)}
          chosen={steps.best.day}
        />
        <Days of={steps.week.map(({ day }) => day)} />
      </div>
    </>
  )
}

function Spent({ story: { money: bill }, goals }) {
  return (
    <>
      <Big of="₸ на еду за неделю">{num(bill.sum)}</Big>
      {goals.budget > 0 && <Coins gone={bill.coins} />}
      <Receipt {...bill} budget={goals.budget} />
      <div className="story-foot">
        <p>Эту страницу видишь только ты.</p>
      </div>
    </>
  )
}

function End({ story, again, close }) {
  const { training: gym, steps, sleep } = story
  const [busy, lock] = useState(false),
    [error, err] = useState(''),
    [message, tell] = useState('')
  const facts = [
    gym && [gym.days.length, plural(gym.days.length, 'тренировка', 'тренировки', 'тренировок')],
    gym &&
      !gym.sets &&
      gym.minutes > 0 && [
        num(Math.round(gym.minutes)),
        plural(Math.round(gym.minutes), 'минута', 'минуты', 'минут'),
      ],
    gym?.sets > 0 && [gym.sets, plural(gym.sets, 'подход', 'подхода', 'подходов')],
    gym?.records.length > 0 && [
      gym.records.length,
      plural(gym.records.length, 'рекорд', 'рекорда', 'рекордов'),
    ],
    steps?.km > 0 && [steps.km, 'км пешком'],
    sleep && [num(sleep.hours), 'ч сна за ночь'],
  ].filter(Boolean)
  if (!facts.length && story.food) {
    const { length } = story.food.days
    facts.push([length, plural(length, 'день в дневнике', 'дня в дневнике', 'дней в дневнике')])
  }
  async function share() {
    if (!navigator.onLine) return err(needConnection)
    lock(true)
    err('')
    try {
      const picture = await drawDay({
        title: 'Моя неделя',
        date: span(story.start),
        // Food, money and body weight never get into the picture.
        facts,
        day: { records: gym?.records ?? [] },
        tone: dayTone(gym?.rows ?? []),
      })
      tell(await sharePicture(picture, 'gymd-week-' + story.start + '.png'))
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  return (
    <>
      <h2>{story.live ? 'Продолжение в воскресенье' : 'Вот такая неделя'}</h2>
      <div className={'story-post' + (gym?.groups.length ? '' : ' outside')}>
        <dl>
          {facts.slice(0, 4).map(([value, name]) => (
            <div key={name}>
              <dd>{value}</dd>
              <dt>{name}</dt>
            </div>
          ))}
        </dl>
        {gym?.groups.length ? (
          <Body tone={dayTone(gym.rows)} label="Мышцы, которые работали на этой неделе" />
        ) : (
          <Road part={gym ? gym.days.length / gym.goal : 1} />
        )}
      </div>
      <div className="story-keys">
        <ErrorMsg value={error} />
        {message && <p role="status">{message}</p>}
        <button className="primary" onClick={share} disabled={busy}>
          <Share2 />
          {busy ? 'Рисую…' : 'Поделиться картинкой'}
        </button>
        <div className="two">
          <button className="secondary" onClick={again}>
            <RotateCcw />
            Ещё раз
          </button>
          <button className="secondary" onClick={close}>
            Готово
          </button>
        </div>
      </div>
    </>
  )
}

const PAGES = {
  cover: ['Начало', Cover],
  training: ['Тренировки', Training],
  records: ['Рекорды', Records],
  food: ['Еда', Eaten],
  weight: ['Вес', Weight],
  sleep: ['Сон', Sleep],
  steps: ['Шаги', Steps],
  money: ['Деньги', Spent],
  coach: ['Что дальше', CoachPage],
  end: ['Итог', End],
}

// `seen` names the list of opened weeks on this device.
export default function Story({ items, goals, start, today, seen, coach, close }) {
  const told = useMemo(() => weekStory(items, goals, start, today), [items, goals, start, today])
  // The coach speaks about one week only, there his page stands before the last one.
  const story =
    told && coach?.answer.start === start
      ? { ...told, pages: [...told.pages.slice(0, -1), 'coach', 'end'] }
      : told
  const box = useRef(null),
    pressed = useRef(0)
  const [at, turn] = useState(0),
    [paused, pause] = useState(false),
    [held, hold] = useState(false)
  useLayoutEffect(() => {
    const dialog = box.current
    dialog?.showModal()
    // Otherwise the browser puts a focus ring around the first button.
    dialog?.focus()
    return () => dialog?.close()
  }, [])
  useEffect(() => {
    const before = recall(seen, [])
    if (!before.includes(start)) remember(seen, [start, ...before].slice(0, 12))
  }, [seen, start])
  if (!story) return null
  const last = story.pages.length - 1
  const go = (by) => {
    hold(false)
    turn((n) => Math.min(last, Math.max(0, n + by)))
  }
  const id = story.pages[at]
  const [name, Page] = PAGES[id]
  // A long press holds the page, a tap turns it.
  const tap = (by) => ({
    onPointerDown: (e) => {
      pressed.current = e.timeStamp
      hold(true)
    },
    onPointerUp: () => hold(false),
    onPointerLeave: () => hold(false),
    onPointerCancel: () => hold(false),
    onContextMenu: (e) => e.preventDefault(),
    onClick: (e) => {
      if (!e.detail || e.timeStamp - pressed.current < 400) go(by)
    },
  })
  return (
    <dialog
      ref={box}
      tabIndex={-1}
      className={'story story-' + id}
      aria-label={'Итоги недели ' + span(start)}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1)
        if (e.key === 'ArrowLeft') go(-1)
      }}
    >
      <div className={'story-bars' + (paused || held ? ' still' : '')} aria-hidden="true">
        {story.pages.map((page, i) => (
          <i key={page} className={i < at ? 'past' : i === at ? 'now' : undefined}>
            {i === at && <b key={at} onAnimationEnd={() => at < last && go(1)} />}
          </i>
        ))}
      </div>
      <header>
        <span>
          <b>{id === 'cover' ? 'Итоги недели' : name}</b>
          <small>{span(start)}</small>
        </span>
        {at < last && (
          <button
            className="icon story-pause"
            aria-label={paused ? 'Продолжить' : 'Пауза'}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
        )}
        <button className="icon" aria-label="Закрыть" onClick={close}>
          <X />
        </button>
      </header>
      <section key={id} aria-live="polite">
        <Page story={story} goals={goals} coach={coach} close={close} again={() => turn(0)} />
      </section>
      <button className="story-tap back" aria-label="Назад" disabled={!at} {...tap(-1)} />
      {at < last && <button className="story-tap" aria-label="Дальше" {...tap(1)} />}
    </dialog>
  )
}

// A week as a circle: an arc for every training of the goal, the best thing of the week inside.
const Circle = ({ story }) => {
  const done = story.training?.days.length ?? 0
  const all = Math.max(story.training?.goal ?? 3, done)
  const step = 360 / all
  const best = story.training?.records.at(-1)
  const dish = story.food?.often?.name ?? story.food?.days.at(-1)?.meals[0].name
  return (
    <span className="week-circle" aria-hidden="true">
      <svg viewBox="0 0 80 80">
        {Array.from({ length: all }, (_, i) => (
          <circle
            key={i}
            className={i < done ? 'done' : undefined}
            cx="40"
            cy="40"
            r="37"
            pathLength="360"
            strokeDasharray={`${Math.max(4, step - 12)} 360`}
            transform={`rotate(${i * step - 84} 40 40)`}
          />
        ))}
      </svg>
      {best ? (
        <Thumb item={findExercise(best.name)} name={best.name} />
      ) : story.training ? (
        <Face rows={story.training.rows} />
      ) : (
        <i>{dish && <Food of={picturesOf(dish)[0]} />}</i>
      )}
    </span>
  )
}

// `whole` tells that all records are here. Until then the weeks only hold their place.
export function StoryRow({ items, goals, today, whole, open }) {
  const weeks = useMemo(() => toldWeeks(items, goals, today), [items, goals, today])
  if (!weeks.length) return null
  return (
    <section className="story-row" aria-label="Итоги недель">
      <ul>
        {weeks.map((story) => (
          <li key={story.start}>
            <button
              disabled={!whole}
              onClick={() => open(story.start)}
              aria-label={'Итоги недели ' + span(story.start)}
            >
              <Circle story={story} />
              <small aria-hidden="true">{story.live ? 'Сейчас' : shortSpan(story.start)}</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

// On Sunday evening, Monday and Tuesday the page of the day offers the week until it was opened.
export function StoryCard({ items, goals, today, seen, whole, open, coach }) {
  const start = toldOn(today, new Date().getHours())
  const fresh = start && !recall(seen, []).includes(start)
  const story = useMemo(
    () => (fresh ? weekStory(items, goals, start, today) : null),
    [items, goals, start, today, fresh],
  )
  if (!story) return null
  return (
    <button className="card story-card" disabled={!whole} onClick={() => open(start)}>
      <Circle story={story} />
      <span>
        <b>Итоги недели</b>
        <small>{whole && inShort(story)}</small>
        {coach?.answer.start === start && <span className="story-next">{coach.answer.verdict}</span>}
      </span>
      <ChevronRight />
    </button>
  )
}
