import React, { useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Plus, Undo2 } from 'lucide-react'
import { fmt, num, shift, total } from './day'
import { plural } from './gym'
import { lang } from './lang.js'
import { contradicts, meals, offered, recordOf } from './pastedMeals.js'
import { FoodPic } from './Plate'
import { MorePlate } from './TalkCards'
import { ErrorMsg } from './Tools'
import './pasted.css'

// A day of food that another AI has counted. The site has already sorted it, one tap writes all of it. What
// stands in the diary is left out, what may stand there waits for a word of the person.

const whole = (n) => num(Math.round(n))
const goes = ({ pick }) => pick === 'add' || pick === 'fix'
const sumOf = (foods) => foods.reduce((sum, { kcal }) => sum + kcal, 0)
const size = ({ grams, kcal }) =>
  grams ? `${whole(grams)} г · ${whole(kcal)} ккал` : `${whole(kcal)} ккал`
const dayName = (date, today) =>
  date === shift(today, -1)
    ? `Вчера, ${fmt(date)}`
    : date === shift(today, 1)
      ? `Завтра, ${fmt(date)}`
      : fmt(date)

// --- the request for the other AI ---

const REQUEST = {
  ru: `Посчитай еду за весь сегодняшний день: и то, что было раньше, и новое.
Сверху напиши дату. Ответь одной таблицей с колонками: Приём | Продукт | Граммы | Ккал | Белки | Жиры | Углеводы.
Приём: завтрак, обед, ужин или перекус. Каждый продукт отдельной строкой, в ячейке одно число, без «примерно» и диапазонов.
Названия продуктов, которые уже были в таблице, не меняй. Последняя строка: Итого.`,
  kk: `Бүгінгі күні жеген тамақтың бәрін есепте: бұрынғысын да, жаңасын да.
Үстіне күнін жаз. Бір кестемен жауап бер, бағандары: Тамақтану | Өнім | Грамм | Ккал | Ақуыз | Май | Көмірсу.
Тамақтану: таңғы ас, түскі ас, кешкі ас немесе жеңіл ас. Әр өнім бөлек жолда, ұяшықта бір ғана сан, «шамамен» және аралық жазба.
Кестеде бұрын болған өнімдердің атауын өзгертпе. Соңғы жол: Барлығы.`,
}
export function AskTable({ full }) {
  const [state, set] = useState(null)
  const copy = () =>
    navigator.clipboard.writeText(REQUEST[lang] ?? REQUEST.ru).then(
      () => set('done'),
      () => set('failed'),
    )
  return (
    <>
      <button className={full ? 'primary full' : 'text-btn'} onClick={copy}>
        {state === 'done' ? 'Скопировано, вставь в чат с ИИ' : 'Скопировать просьбу для Gemini'}
      </button>
      {state === 'failed' && (
        <p className="pasted-request" translate="no">
          {REQUEST[lang] ?? REQUEST.ru}
        </p>
      )}
    </>
  )
}

// --- one food ---

function Row({ food, at, fixed, choose, move }) {
  const { name, meal, state, like, pick, portion } = food
  const on = goes(food)
  const strange = contradicts(food)
  const place = meals.indexOf(meal)
  const about = (
    <>
      <span className="pasted-pic">
        <FoodPic name={name} />
        {on && !fixed && <Check />}
      </span>
      <span>
        <b translate="no">{name}</b>
        <small>{size(food)}</small>
        {portion && <small translate="no">{portion}</small>}
      </span>
    </>
  )
  if (fixed)
    return (
      <li>
        <div className="pasted-food">{about}</div>
      </li>
    )
  return (
    <li className={on ? undefined : 'out'}>
      <button
        className="pasted-food"
        aria-pressed={on}
        // The same food with another weight is corrected by the tap, never written beside the old one.
        onClick={() =>
          choose(on ? (state === 'new' ? 'out' : 'keep') : like && state === 'ask' ? 'fix' : 'add')
        }
      >
        {about}
      </button>
      <span className="talk-grams">
        <button
          id={at + '-up'}
          aria-label={'Приём раньше: ' + name}
          disabled={place === 0}
          onClick={() => move(meals[place - 1], '-up')}
        >
          <ArrowUp />
        </button>
        <button
          id={at + '-down'}
          aria-label={'Приём позже: ' + name}
          disabled={place === meals.length - 1}
          onClick={() => move(meals[place + 1], '-down')}
        >
          <ArrowDown />
        </button>
      </span>
      {strange !== null && <small className="pasted-more">По БЖУ выходит {whole(strange)} ккал</small>}
      {state === 'ask' && (
        <div className="pasted-more" role="group" aria-label={'Что сделать: ' + name}>
          <small>{like ? `В дневнике уже ${size(like)}` : 'Похоже, это уже в дневнике'}</small>
          {[['keep', 'Не менять'], ...(like ? [['fix', 'Исправить']] : []), ['add', 'Ещё порция']].map(
            ([key, words]) => (
              <button key={key} aria-pressed={pick === key} onClick={() => choose(key)}>
                {words}
              </button>
            ),
          )}
        </div>
      )}
    </li>
  )
}

// --- what the text says besides the foods ---

function Notes({ day, foods, goal }) {
  const read = sumOf(foods)
  const { sum, goal: said, water, lost } = day
  const [low, high] = said ?? []
  return (
    <>
      {sum !== null && Math.abs(sum - read) > Math.max(30, sum * 0.05) && (
        <small>
          В таблице итого {whole(sum)} ккал, а по строкам выходит {whole(read)}.
        </small>
      )}
      {said && goal > 0 && (goal < low * 0.97 || goal > high * 1.03) && (
        <small>
          В тексте цель {low === high ? whole(low) : `${whole(low)}–${whole(high)}`} ккал, в Gymd{' '}
          {whole(goal)}. Цель не изменилась.
        </small>
      )}
      {day.many && (
        <small>В тексте несколько дней. Здесь один, остальные скопируй и вставь отдельно.</small>
      )}
      {water > 0 && <small>Вода в таблице не записана: {whole(water)} мл.</small>}
      {lost.length > 0 && (
        <small>
          Без калорий, поэтому не записано: <span translate="no">{lost.join(', ')}</span>
        </small>
      )}
    </>
  )
}

// --- the card ---

const FIELDS = ['type', 'date', 'meal', 'name', 'grams', 'kcal']
const plain = ({ id, previous, pending, clientId, ...entry }) => entry
// The records of this tap as they stand now. After the sending they have other ids.
function standNow(list, items) {
  const left = [...items]
  return list.map(({ entry, prior }) => {
    let at = left.findIndex(({ id }) => id === entry.id)
    if (at < 0 && String(entry.id).startsWith('local:'))
      at = left.findIndex((e) => FIELDS.every((key) => (e[key] ?? null) === (entry[key] ?? null)))
    return at < 0 ? null : { now: left.splice(at, 1)[0], prior }
  })
}

export default function Pasted({ turn, talk, place, hands }) {
  const [busy, lock] = useState(false)
  const [error, err] = useState('')
  const { card, saved } = turn
  const { day, today, hour, picks, moved } = card
  const { items, goals } = place.diary
  // Nobody has eaten tomorrow yet: a date ahead is a slip of the chat, the other day is one tap away.
  const date = card.date ?? (day.ahead ? today : day.date)
  const put = (change) => talk.change(turn.id, { card: { ...card, ...change } })
  const id = 'pasted-' + turn.id
  // A food that goes to another meal takes the finger along.
  const follow = useRef(null)
  useLayoutEffect(() => {
    if (!follow.current) return
    const [at, side] = follow.current
    follow.current = null
    const key = document.getElementById(at + side)
    const next = key?.disabled ? document.getElementById(at + (side === '-up' ? '-down' : '-up')) : key
    next?.focus({ preventScroll: true })
  })

  const foods =
    card.shown ??
    offered({ ...day, date }, items, { today, hour }).map((food, i) => ({
      ...{ ...food, i, meal: moved[i] ?? food.meal },
      pick: picks[i] ?? (food.state === 'new' ? 'add' : 'keep'),
    }))
  const chosen = foods.filter(goes)
  const shown = foods.filter((food) => food.state !== 'written' || goes(food))
  const written = foods.filter((food) => food.state === 'written' && !goes(food))
  const groups = meals
    .map((meal) => [meal, shown.filter((food) => food.meal === meal)])
    .filter(([, list]) => list.length)

  // The plate of the day: what is there, and in black what this tap adds.
  const eaten = items.filter((e) => e.type === 'meals' && e.date === date)
  const before = saved ? saved.before : total(eaten, 'kcal')
  const more = chosen.reduce(
    (sum, { pick, kcal, like }) => sum + kcal - (pick === 'fix' ? like.kcal : 0),
    0,
  )
  const goal = goals.kcal || 0
  const after = before + more
  const known = date >= shift(today, -62) || place.whole

  async function run(work) {
    lock(true)
    err('')
    try {
      await work()
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const store = () =>
    run(async () => {
      const list = chosen.map((food) => {
        const entry = { ...recordOf(food, date), clientId: crypto.randomUUID() }
        if (food.pick !== 'fix') return { entry }
        const { price, meal } = food.like
        const now = { ...plain(entry), meal: moved[food.i] ?? meal, ...(price && { price }) }
        return { entry: now, prior: food.like }
      })
      const entries = await hands.several(list)
      talk.change(turn.id, {
        saved: { before, list: entries.map((entry, i) => ({ entry, prior: list[i].prior })) },
        card: {
          ...card,
          shown: chosen.map(({ name, meal, grams, kcal, portion, pick, like }) => ({
            ...{ name, meal, grams, kcal, portion, pick, state: 'new' },
            ...(pick === 'fix' && { like: { kcal: like.kcal } }),
          })),
        },
      })
    })
  const standing = saved ? standNow(saved.list, items).filter(Boolean) : []
  const undo = () =>
    run(async () => {
      await hands.several(
        standing.map(({ now, prior }) =>
          prior ? { entry: plain(prior), prior: now } : { entry: now, prior: now, gone: true },
        ),
      )
      const { shown, ...open } = card
      talk.change(turn.id, { saved: null, card: open })
    })

  const n = chosen.length
  const fresh = foods.length > n && !saved ? ['новое блюдо', 'новых блюда', 'новых блюд'] : null
  const verdict = n
    ? `${n} ${plural(n, ...(fresh ?? ['блюдо', 'блюда', 'блюд']))}, ${whole(sumOf(chosen))} ккал`
    : written.length === foods.length
      ? 'Всё это уже в дневнике'
      : 'Ничего не выбрано'
  return (
    <article className="talk-turn" id={'turn-' + turn.id}>
      <p className="talk-me">{turn.me}</p>
      <div className="helper-body talk-it tone-eat pasted" role="group" aria-label="Ответ">
        <h3 className="helper-verdict">{verdict}</h3>
        {(date !== today || day.date !== today) &&
          (saved ? (
            <p>{dayName(date, today)}</p>
          ) : (
            <div className="tabs" role="group" aria-label="На какой день">
              {[day.date, today].map((at) => (
                <button key={at} aria-pressed={date === at} onClick={() => put({ date: at })}>
                  {at === today ? 'Сегодня' : dayName(at, today)}
                </button>
              ))}
            </div>
          ))}
        <MorePlate
          is={{
            goal,
            before,
            after,
            meals: eaten.filter((e) => !standing.some(({ now }) => now === e)),
          }}
          more={chosen.map(({ name }) => name)}
        />
        <p className="pasted-day">
          <strong>{whole(after)}</strong> <small>{goal > 0 ? `из ${whole(goal)} ккал` : 'ккал'}</small>
        </p>
        {groups.map(([meal, list]) => (
          <section className="pasted-meal" key={meal} aria-label={meal}>
            <h4>
              {meal}
              {day.clocks?.[meal] && <small>{day.clocks[meal]}</small>}
              {list.some(goes) && <span>{whole(sumOf(list.filter(goes)))} ккал</span>}
            </h4>
            <ul>
              {list.map((food, i) => (
                <Row
                  key={food.i ?? i}
                  food={food}
                  at={id + '-' + food.i}
                  fixed={!!saved}
                  choose={(pick) => put({ picks: { ...picks, [food.i]: pick } })}
                  move={(to, side) => {
                    follow.current = [id + '-' + food.i, side]
                    put({ moved: { ...moved, [food.i]: to } })
                  }}
                />
              ))}
            </ul>
          </section>
        ))}
        {!saved && written.length > 0 && (
          <details className="fold pasted-written">
            <summary>Уже записано: {written.length}</summary>
            <ul>
              {written.map((food) => (
                <li key={food.i}>
                  <div className="pasted-food">
                    <FoodPic name={food.name} />
                    <span>
                      <b translate="no">{food.name}</b>
                      <small>{size(food)}</small>
                    </span>
                  </div>
                  <button
                    className="icon"
                    aria-label={'Записать ещё раз: ' + food.name}
                    onClick={() => put({ picks: { ...picks, [food.i]: 'add' } })}
                  >
                    <Plus />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
        {!saved && <Notes day={day} foods={foods} goal={goal} />}
        <ErrorMsg value={error} />
        {!known && <p>Дневник за этот день ещё загружается.</p>}
        {saved ? (
          <div className="talk-done" role="status">
            <Check />
            <span>Записано</span>
            {standing.length > 0 && (
              <button className="text-btn" disabled={busy} onClick={undo}>
                <Undo2 />
                Отменить
              </button>
            )}
          </div>
        ) : (
          n > 0 && (
            <div className="talk-keys pasted-save">
              <button className="primary" disabled={busy || !known} onClick={store}>
                {n > 1 ? 'Записать всё' : 'Записать'}
              </button>
            </div>
          )
        )}
      </div>
    </article>
  )
}
