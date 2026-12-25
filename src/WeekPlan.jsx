import React, { useState } from 'react'
import {
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Dumbbell,
  Minus,
  Pencil,
  Play,
  Plus,
  Repeat,
  X,
} from 'lucide-react'
import NameField from './NameField'
import Body from './Body'
import CourseCard from './CourseCard'
import { CourseLines } from './CourseSetup'
import Figure from './Figure'
import Thumb from './Thumb'
import { ErrorMsg } from './Tools'
import { Library } from './Training'
import { findExercise, isTimed, plannedInSeconds } from './catalog'
import { kindOn, linesIn, overDay } from './course'
import { without } from './coursePlan'
import { LONGEST, clock, days, fmt, local, monday, num, shift, stretch } from './day'
import { trainingOn } from './dayState'
import { groupNames, plural, trainingDays } from './gym'
import { sameExercise } from './lifting'
import { MinuteStepper, PartKeys, PartThumb } from './Part'
import { useOutfit } from './outfit'
import { addExercise, addPart, exercises, partNamed, partsLine } from './parts'
import {
  MAX_LIFTS,
  assign,
  balance,
  dayList,
  dayNames,
  isPutOff,
  plannedDays,
  routines,
  shortDays,
  suggest,
  trainingsOn,
} from './schedule'

// The picture of a week with three trainings, for somebody without a plan.
const example = [null, 'Приседания', null, 'Жим лёжа', null, 'Подтягивания', null]

const countLifts = (n) => n + ' ' + plural(n, 'упражнение', 'упражнения', 'упражнений')

// Seven weekday switches in one row.
export function DayKeys({ chosen, change, label }) {
  return (
    <div className="day-keys" role="group" aria-label={label}>
      {shortDays.map((name, i) => {
        const on = chosen.includes(i)
        return (
          <button
            key={name}
            type="button"
            aria-pressed={on}
            aria-label={dayNames[i]}
            onClick={() => change(on ? chosen.filter((d) => d !== i) : [...chosen, i].sort())}
          >
            {name}
          </button>
        )
      })}
    </div>
  )
}

// Days, place and program. The parent keeps the choice, `weekOf` turns it into a week.
export const firstChoice = (goals) => ({
  days: plannedDays(goals).length ? plannedDays(goals) : [1, 3, 5],
  place: 'gym',
  id: null,
})
const routineOf = ({ days, place, id }) =>
  routines.find((r) => r.id === id && (r.id === 'home') === (place === 'home')) ??
  suggest(place, days.length)
export const weekOf = (choice) => assign(routineOf(choice), choice.days)

export function WeekChoice({ choice, change }) {
  const chosen = routineOf(choice)
  const best = suggest(choice.place, choice.days.length)
  return (
    <>
      <div>
        <h3>В какие дни тренируешься</h3>
        <DayKeys
          label="Дни тренировок"
          chosen={choice.days}
          change={(next) => change({ ...choice, days: next, id: null })}
        />
      </div>
      <div className="tabs" role="group" aria-label="Где тренируешься">
        {[
          ['gym', 'В зале'],
          ['home', 'Дома'],
        ].map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={choice.place === id}
            onClick={() => change({ ...choice, place: id, id: null })}
          >
            {name}
          </button>
        ))}
      </div>
      {choice.days.length > 0 && (
        <div className="routines" role="group" aria-label="Программа">
          {routines
            .filter((r) => (r.id === 'home') === (choice.place === 'home'))
            .map((r) => (
              <button
                key={r.id}
                type="button"
                className="routine"
                aria-pressed={r === chosen}
                onClick={() => change({ ...choice, id: r.id })}
              >
                <b>{r.name}</b>
                {r === best && choice.place === 'gym' && <em>подходит под твои дни</em>}
                <small>{r.note}</small>
                {r === chosen && (
                  <span className="routine-days">
                    {assign(r, choice.days).map(
                      (day, i) =>
                        day && (
                          <span key={i}>
                            <i>{shortDays[i]}</i>
                            {day.name}
                          </span>
                        ),
                    )}
                  </span>
                )}
              </button>
            ))}
        </div>
      )}
    </>
  )
}

export function WeekMaker({ goals, save }) {
  const [choice, change] = useState(() => firstChoice(goals)),
    [error, err] = useState(''),
    [busy, lock] = useState(false)
  async function submit() {
    lock(true)
    err('')
    try {
      await save(weekOf(choice))
    } catch (e) {
      err(e.message)
      lock(false)
    }
  }
  return (
    <div className="stack">
      <WeekChoice choice={choice} change={change} />
      {goals.week && <p>Нынешний план недели заменится. Записи в дневнике останутся.</p>}
      <ErrorMsg value={error} />
      <button className="primary" disabled={busy || !choice.days.length} onClick={submit}>
        {choice.days.length ? 'Составить план' : 'Выбери хотя бы один день'}
      </button>
    </div>
  )
}

// `done` is a training on a day without a plan.
function DayRow({ index, day, done, date, today, trained, off, since, open }) {
  // A day before the plan was made has nothing to answer for.
  const early = day && date < today && date < since
  const missed = day && !trained && !off && date < today && !early
  const { name, lifts: all = [] } = day ?? done ?? {}
  const lifts = exercises(all)
  // Football is its own name and not "1 упражнение".
  const alone = done && lifts.length === 1 && lifts[0].name === name
  const muscles = day && groupNames(lifts)
  const count = !alone ? countLifts(lifts.length) : lifts[0].minutes && num(lifts[0].minutes) + ' мин'
  const look = useOutfit()
  return (
    <button
      className={'plan-day ' + (day ? 'busy' : done ? 'extra' : 'free')}
      onClick={() => open(index)}
    >
      <span className={'plan-date' + (date === today ? ' now' : '')}>
        <small>{shortDays[index]}</small>
        <b>{local(date).getDate()}</b>
      </span>
      <span className="plan-text">
        {name ? <b>{name}</b> : <span>Отдых</span>}
        {lifts.length > 0 && (
          <small>
            {muscles && muscles + ' · '}
            <span className="whole">{count}</span>
          </small>
        )}
        {day && !day.lifts.length && <small>Без упражнений</small>}
        {partsLine(all) && <small>{partsLine(all)}</small>}
        {missed && <small>Не отмечено</small>}
        {off && !trained && <small>Отложено</small>}
        {early && <small>Первый раз {fmt(shift(date, 7), { day: 'numeric', month: 'long' })}</small>}
      </span>
      {trained ? (
        <Check className="all-done" aria-label="Тренировка была" />
      ) : day ? (
        <ChevronRight />
      ) : (
        <Plus />
      )}
      {lifts.length > 0 && (
        <span className="strip" aria-hidden="true">
          {lifts
            .map((lift) => look(lift.name))
            .filter(Boolean)
            .slice(0, 6)
            .map((item) => (
              <Figure key={item.id} item={item} still />
            ))}
        </span>
      )}
    </button>
  )
}

// How the sets of the week fall on the muscles.
function WeekLoad({ week }) {
  const { muscles, rows } = balance(week)
  const most = Math.max(10, ...rows.map((r) => r.sets))
  return (
    <section className="card week-load">
      <div className="card-head">
        <h2>Что нагружает неделя</h2>
      </div>
      <Body label="Карта мышц: красным показано, что тренирует план недели" tone={(m) => muscles[m]} />
      <ul>
        {rows.map((r) => (
          <li key={r.id}>
            <span>{r.name}</span>
            <i>
              <b style={{ transform: `scaleX(${r.sets / most})` }} />
            </i>
            <strong>{r.sets || (r.help ? 'помогают' : 'нет')}</strong>
          </li>
        ))}
      </ul>
      <p className="hint">
        Прямые подходы за неделю. Для роста мышц обычно советуют от 10 на группу, новичку хватает и
        меньше.
      </p>
    </section>
  )
}

export function WeekPage({ goals, items, today, openDay, make, bring, editHabit, putCourse }) {
  const trained = trainingDays(items)
  const dates = days(monday(today), 7)
  const habits = goals.habits ?? []
  const { course } = goals
  return (
    <div className="columns">
      <div className="col">
        {course && (
          <CourseCard goals={goals} items={items} today={today} change={putCourse} bring={bring} />
        )}
        {goals.week ? (
          <section className="card plan-week">
            {dates.map((date, i) => (
              <DayRow
                key={date}
                index={i}
                day={course ? overDay(course, date, goals.week[i]) : goals.week[i]}
                done={goals.week[i] ? null : trainingOn(items, date)}
                since={goals.weekSince ?? ''}
                date={date}
                today={today}
                trained={trained.has(date)}
                off={!!goals.week[i] && isPutOff(goals, date)}
                open={openDay}
              />
            ))}
            <button className="secondary full" onClick={make}>
              <Repeat />
              Другая программа или дни
            </button>
            <button className="secondary full" onClick={bring}>
              <ClipboardPaste />
              Вставить план от ИИ
            </button>
          </section>
        ) : (
          <section className="card plan-start">
            <ul className="week-picture" aria-hidden="true">
              {shortDays.map((name, i) => (
                <li key={name} className={example[i] && 'on'}>
                  {name}
                  <span>{example[i] && <Figure item={findExercise(example[i])} still />}</span>
                </li>
              ))}
            </ul>
            <h2>Одна неделя, которая повторяется</h2>
            <p>
              Выбери дни, например вторник, четверг и субботу. Тренировки встанут на них сами, а в нужный
              день упражнения уже будут на экране.
            </p>
            <button className="primary full" onClick={make}>
              <Dumbbell />
              Составить план недели
            </button>
            <button className="secondary full" onClick={bring}>
              <ClipboardPaste />
              Вставить план от ИИ
            </button>
            <button className="secondary full" onClick={() => openDay(1)}>
              <Pencil />
              Собрать вручную по дням
            </button>
          </section>
        )}
        <section className="card habits">
          <div className="card-head">
            <h2>Дела каждую неделю</h2>
            <button className="icon" aria-label="Новое дело" onClick={() => editHabit()}>
              <Plus />
            </button>
          </div>
          {!habits.length && (
            <p className="empty">
              Растяжка, витамины, закупка продуктов. Дело появится в списке в свои дни недели.
            </p>
          )}
          {habits.map((h) => (
            <button key={h.id} className="line" onClick={() => editHabit(h)}>
              <span>
                <b>{h.name}</b>
                <small>{dayList(h.days)}</small>
              </span>
              <Pencil />
            </button>
          ))}
        </section>
      </div>
      <div className="col">{goals.week && <WeekLoad week={goals.week} />}</div>
    </div>
  )
}

const byOne = (value, way) => value + way
function Stepper({ value, change, max, label, unit, step = byOne, show = String }) {
  return (
    <span className="stepper">
      <button
        type="button"
        aria-label={'Меньше · ' + label}
        disabled={value <= 1}
        onClick={() => change(step(value, -1))}
      >
        <Minus />
      </button>
      <span>
        <b>{show(value)}</b>
        <small>{unit}</small>
      </span>
      <button
        type="button"
        aria-label={'Больше · ' + label}
        disabled={value >= max}
        onClick={() => change(step(value, 1))}
      >
        <Plus />
      </button>
    </span>
  )
}

const listed = routines.flatMap((r) => r.days.map((day) => ({ ...day, routine: r.name })))

// One weekday of the plan. `use` starts this training today, whatever weekday it is.
export function DayPlan({ index, day, week, items, date, save, use, guard, course, putCourse }) {
  const [name, rename] = useState(day?.name ?? ''),
    [lifts, setLifts] = useState(day?.lifts ?? []),
    // Other weekdays that get the same training.
    [more, copy] = useState([]),
    [picking, pick] = useState(false),
    [group, choose] = useState(null),
    [dirty, touch] = useState(false),
    [error, err] = useState(''),
    [busy, lock] = useState(false)
  const update = (next) => {
    setLifts(next)
    touch(true)
    guard.current = 'dirty'
    err('')
  }
  // New numbers replace the words that the plan had for them.
  const patch = (i, values) =>
    update(lifts.map((l, j) => (i === j ? { ...l, ...values, volume: undefined } : l)))
  const add = (title) => {
    const [sets, reps] = findExercise(title)?.aim ?? [3, 10]
    const part = partNamed(title)
    if (!lifts.some((l) => sameExercise(l.name, title)))
      update(
        part
          ? addPart(lifts, part)
          : addExercise(lifts, { name: title, sets, reps, ...(isTimed(title) && { sec: true }) }),
      )
    pick(false)
  }
  const muscles = groupNames(exercises(lifts))
  const own = plannedDays({ week }).filter((d) => d !== index)
  async function submit(next) {
    lock(true)
    err('')
    try {
      await save(index, next, next ? more : [])
    } catch (e) {
      err(e.message)
      lock(false)
    }
  }
  const store = () => {
    // Without a name the day is called after its muscles.
    const title = name.trim() || muscles.slice(0, 40) || lifts.find((l) => l.part)?.name
    if (!title) return err('Введи название или добавь упражнение.')
    submit({ name: title, lifts })
  }
  if (picking)
    return (
      <>
        <button className="back" onClick={() => pick(false)}>
          <ChevronLeft />
          Назад к плану дня
        </button>
        <Library
          items={items}
          date={date}
          start={add}
          group={group}
          choose={choose}
          skip={lifts.map((l) => l.name)}
        />
      </>
    )
  return (
    <div className="stack day-plan">
      <label>
        Название
        <NameField
          value={name}
          maxLength={40}
          placeholder={muscles || 'Ноги, верх или футбол'}
          change={(next) => {
            rename(next)
            touch(true)
            guard.current = 'dirty'
            err('')
          }}
        />
      </label>
      {lifts.length > 0 && (
        <ol className="card plan-lifts">
          {lifts.map((lift, i) => {
            const item = findExercise(lift.name)
            const timed = plannedInSeconds(lift)
            return (
              <li key={lift.name}>
                {lift.part ? (
                  <PartThumb kind={lift.part} name={lift.name} />
                ) : (
                  <Thumb item={item} name={lift.name} />
                )}
                <b>
                  {lift.name}
                  {lift.volume && <small>{lift.volume}</small>}
                  {lift.part && lift.note && <small>{lift.note}</small>}
                </b>
                <span className="lift-keys">
                  {i > 0 && (
                    <button
                      className="icon"
                      aria-label={'Выше · ' + lift.name}
                      onClick={() => {
                        const next = [...lifts]
                        next.splice(i - 1, 0, ...next.splice(i, 1))
                        update(next)
                      }}
                    >
                      <ArrowUp />
                    </button>
                  )}
                  <button
                    className="icon"
                    aria-label={'Убрать · ' + lift.name}
                    onClick={() => update(lifts.filter((_, j) => j !== i))}
                  >
                    <X />
                  </button>
                </span>
                {!lift.part && lift.note && <p className="lift-advice">{lift.note}</p>}
                {lift.part ? (
                  <MinuteStepper
                    part={lift}
                    change={(part) => update(lifts.map((l) => (l === lift ? part : l)))}
                  />
                ) : (
                  <span className="steppers">
                    <Stepper
                      value={lift.sets}
                      max={20}
                      label={'подходы · ' + lift.name}
                      unit={plural(lift.sets, 'подход', 'подхода', 'подходов')}
                      change={(sets) => patch(i, { sets })}
                    />
                    <Stepper
                      value={lift.reps}
                      max={timed ? LONGEST : 1000}
                      label={(timed ? 'время · ' : 'повторы · ') + lift.name}
                      unit={
                        !timed
                          ? plural(lift.reps, 'повтор', 'повтора', 'повторов')
                          : lift.reps < 60
                            ? 'сек'
                            : 'мин'
                      }
                      step={timed ? stretch : undefined}
                      show={timed && lift.reps >= 60 ? clock : undefined}
                      change={(reps) => patch(i, { reps })}
                    />
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {!lifts.length && (
        <p>
          Можно оставить только название, если это футбол, бассейн или другое занятие без упражнений.
        </p>
      )}
      <button
        className="secondary"
        disabled={exercises(lifts).length >= MAX_LIFTS}
        onClick={() => pick(true)}
      >
        <Plus />
        Добавить упражнение
      </button>
      <PartKeys lifts={lifts} change={update} />
      {day && course && kindOn(course, index) && (
        <section className="card course-kind">
          <h3>На этой неделе</h3>
          <CourseLines lifts={linesIn(kindOn(course, index), course.log.at(-1).week)}>
            {(lift) => (
              <button
                className="icon"
                aria-label={'Убрать · ' + lift.name}
                onClick={() => putCourse(without(course, lift.name, index))}
              >
                <X />
              </button>
            )}
          </CourseLines>
        </section>
      )}
      <div className="other-days">
        <h3>Поставить и на другие дни</h3>
        <DayKeys
          label="Поставить и на другие дни"
          chosen={[index, ...more].sort()}
          change={(days) => {
            copy(days.filter((d) => d !== index))
            update(lifts)
          }}
        />
        {trainingsOn(week, more) && <p>Встанет вместо старой: {trainingsOn(week, more)}.</p>}
      </div>
      <label>
        Взять готовую тренировку
        <select
          value=""
          onChange={(e) => {
            const [from, i] = e.target.value.split('-')
            const ready = from === 'week' ? week[i] : listed[i]
            rename(ready.name)
            update(ready.lifts)
          }}
        >
          <option value="" disabled>
            {own.length ? 'Из своих или из программ' : 'Выбрать из программ'}
          </option>
          {own.length > 0 && (
            <optgroup label="Мои тренировки">
              {own.map((d) => (
                <option key={d} value={'week-' + d}>
                  {shortDays[d]}, {week[d].name}, {countLifts(exercises(week[d].lifts).length)}
                </option>
              ))}
            </optgroup>
          )}
          {routines.map((r) => (
            <optgroup key={r.id} label={r.name}>
              {listed.map(
                (ready, i) =>
                  ready.routine === r.name && (
                    <option key={i} value={'ready-' + i}>
                      {ready.name}, {countLifts(ready.lifts.length)}
                    </option>
                  ),
              )}
            </optgroup>
          ))}
        </select>
      </label>
      <ErrorMsg value={error} />
      {dirty || !day ? (
        <button className="primary" disabled={busy} onClick={store}>
          <Check />
          {more.length
            ? `Сохранить на ${more.length + 1} ${plural(more.length + 1, 'день', 'дня', 'дней')}`
            : 'Сохранить день'}
        </button>
      ) : (
        <button className="primary" onClick={() => use(day)}>
          <Play />
          Тренироваться по нему сегодня
        </button>
      )}
      {day && (
        <button className="danger" disabled={busy} onClick={() => submit(null)}>
          Сделать днём отдыха
        </button>
      )}
    </div>
  )
}

export const dayHeading = (index, today) =>
  dayNames[index] + ', ' + fmt(days(monday(today), 7)[index], { day: 'numeric', month: 'long' })
