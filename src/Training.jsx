import React, { useState } from 'react'
import { Activity, ArrowRight, Check, ChevronRight, CircleHelp, Flag, Plus, X } from 'lucide-react'
import { Body } from './later'
import Figure from './Figure'
import { came, display, label } from './Lift'
import { FeelMark } from './SetFeel'
import Thumb from './Thumb'
import { Pending } from './OutboxView'
import {
  byId,
  catalog,
  findExercise,
  groupOf,
  groups,
  inSeconds,
  programs,
  shelfPlace,
  tires,
} from './catalog'
import { fmt, lasting, num } from './day'
import { passed } from './feel.js'
import { groupNames, openWork, plural, recovery } from './gym'
import { PartLine, PartThumb } from './Part'
import { among } from './putOff.js'
import {
  lastWorkout,
  nextInSeconds,
  sameExercise,
  strengthNames,
  strengthSummary,
  targets,
} from './lifting'
import { useOutfit } from './outfit'
import { amount } from './schedule'
import { t } from './lang'
import './poses.css'

const days = (n) => n + ' ' + plural(n, 'день', 'дня', 'дней')

// Two ways on for an exercise that stands there: behind the others, or not on this day. Nothing can wait
// behind nothing, so the last one has no `later`.
export const AsideKeys = ({ later, off }) => (
  <div className="aside-keys">
    {later && (
      <button type="button" className="secondary" onClick={later}>
        Позже
      </button>
    )}
    <button type="button" className="secondary" onClick={off}>
      Не сегодня
    </button>
  </div>
)

// Exercises of one day: what is written down and what is still planned.
// `offer` is a training to start with one tap, `aim` tells the planned sets of an exercise. On a
// day that has not come yet the plan can only be read, `replan` opens it for changes.
export function Session({
  entries,
  own,
  edit,
  queue = [],
  aim,
  start,
  add,
  finish,
  // What was put off on this day (putOff.js), and `aside(name, where)` that changes it.
  put,
  aside,
  offer,
  restore,
  resting,
  replan,
  // Warm-up, cardio and cool-down: which of them a record is and how to mark a planned one.
  partOf,
  mark,
  busy,
}) {
  const { left, todo, open, next, started } = openWork(entries, queue, put)
  const fixed = replan && left.length > 0
  const look = useOutfit()
  if (own && offer && !entries.length && !left.length)
    return (
      <section className="card offer">
        <small>{offer.note}</small>
        <h2>{offer.title ?? offer.names.join(', ')}</h2>
        {offer.names.some(findExercise) && (
          <span className="strip">
            {offer.names
              .map((name) => look(name))
              .filter(Boolean)
              .slice(0, 5)
              .map((item) => (
                <Figure key={item.id} item={item} still />
              ))}
          </span>
        )}
        <div className="session-keys">
          <button className="primary" onClick={offer.start}>
            {offer.action}
            <ArrowRight />
          </button>
          <button className="secondary" onClick={add}>
            Выбрать другое
          </button>
          {offer.skip && (
            <button className="secondary" onClick={offer.skip}>
              Не сегодня
            </button>
          )}
        </div>
      </section>
    )
  return (
    <section className="card session">
      {!entries.length && !left.length && (
        <p className="empty">
          {!own
            ? 'Записей за этот день нет.'
            : put.all
              ? 'Сегодня без тренировки, план недели не изменился.'
              : resting
                ? 'По плану недели сегодня без тренировки.'
                : 'Выбери упражнение и отмечай каждый подход.'}
        </p>
      )}
      {/* Above the list: under three exercises it would hide behind the menu of a phone. */}
      {own && !fixed && next && (
        <button className="primary full" onClick={() => (open ? edit(open) : start(next))}>
          {started ? 'Продолжить' : 'Начать'}
          <small>{next}</small>
          <ArrowRight />
        </button>
      )}
      {own && !fixed && next && (
        <AsideKeys later={todo[1] && (() => aside(next, 'later'))} off={() => aside(next, 'off')} />
      )}
      {entries.map((e) => {
        const summary = strengthSummary(e.setsData)
        const text = e.setsData
          ? []
          : [
              e.sets && e.sets + ' подх.',
              e.reps && (inSeconds(e) ? lasting(e.reps) : e.reps + ' повт.'),
              e.kg != null && display(e.kg) + ' кг',
            ]
        const part = partOf(e)
        const all = part || (summary.completed > 0 && e.setsData.every(passed))
        const Wrapper = own ? 'button' : 'div'
        return (
          <Wrapper key={e.id} className="session-line" onClick={own ? () => edit(e) : undefined}>
            {part ? (
              <PartThumb kind={part} name={e.name} />
            ) : (
              <Thumb item={findExercise(e.name)} name={e.name} />
            )}
            <span>
              <b>{e.name}</b>
              <Pending entry={e} />
              <small>
                {[...text, e.minutes && num(e.minutes) + ' мин', e.note].filter(Boolean).join(' · ')}
              </small>
              {e.setsData && (
                <span className="set-tags">
                  {e.setsData.map((s, i) => (
                    <span className={passed(s) ? 'finished' : ''} key={i}>
                      {passed(s) ? came(s, inSeconds(e)) : 'подход ' + (i + 1)}
                      <FeelMark set={s} />
                    </span>
                  ))}
                </span>
              )}
            </span>
            {all ? <Check className="all-done" /> : own && <ChevronRight />}
          </Wrapper>
        )
      })}
      {own &&
        left.map((name) =>
          aim?.(name)?.part ? (
            <PartLine
              key={name}
              part={aim(name)}
              busy={busy}
              open={() => start(name)}
              mark={replan ? null : () => mark(aim(name))}
            />
          ) : (
            <div key={name} className="session-line planned">
              <button className="go" disabled={!!replan} onClick={() => start(name)}>
                <Thumb item={findExercise(name)} name={name} />
                <span>
                  <b>{name}</b>
                  <small>
                    {[aim?.(name) && amount(aim(name)), among(put.later, name) && 'позже']
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </span>
              </button>
              {!replan && (
                <button
                  className="icon"
                  aria-label={'Убрать из тренировки · ' + name}
                  onClick={() => aside(name, 'off')}
                >
                  <X />
                </button>
              )}
            </div>
          ),
        )}
      {own &&
        !put.all &&
        put.off?.map((name) => (
          <div key={name} className="session-line aside-line">
            <span>
              {name}
              <small>Не сегодня</small>
            </span>
            <button className="secondary" onClick={() => aside(name, null)}>
              Вернуть
            </button>
          </div>
        ))}
      {own && fixed && (
        <div className="session-keys">
          <button className="secondary" onClick={replan}>
            Изменить этот день
          </button>
        </div>
      )}
      {own && !fixed && (
        <div className="session-keys">
          {restore && !next && (put.all || !entries.length) && (
            <button className={entries.length ? 'secondary' : 'primary'} onClick={restore}>
              Вернуть тренировку
            </button>
          )}
          <button className={next || resting || restore ? 'secondary' : 'primary'} onClick={add}>
            <Plus />
            {entries.length || left.length ? 'Упражнение' : 'Начать тренировку'}
          </button>
          {started && (
            <button className="secondary" onClick={finish}>
              <Flag />
              Итог
            </button>
          )}
          {todo[1] && (
            <button className="text-btn" onClick={() => aside(null, 'off')}>
              Отложить всю тренировку
            </button>
          )}
        </div>
      )}
    </section>
  )
}

const state = (ago, level) =>
  level === 2
    ? 'работали недавно'
    : level === 1
      ? 'ещё восстанавливаются'
      : ago == null
        ? ''
        : 'отдохнули'

// How rested every muscle is on this day.
export function RestMap({ items, date, chosen, pick }) {
  const map = recovery(items, date)
  return (
    <>
      <Body
        label="Карта мышц: красным показано, что ещё отдыхает"
        chosen={chosen}
        pick={pick}
        tone={(m) => ['', 'help', 'main'][map[m]?.level ?? 0]}
      />
      <div className="legend">
        <span>
          <i className="main" />
          сегодня или вчера
        </span>
        <span>
          <i className="help" />
          2–3 дня назад
        </span>
        <span>
          <i />
          отдохнули
        </span>
      </div>
    </>
  )
}

export function Muscles({ items, date, chosen, choose }) {
  const map = recovery(items, date)
  const about = (id) => {
    const parts = groups[id][1].map((m) => map[m]).filter(Boolean)
    const known = parts.filter((p) => p.ago !== null)
    return {
      ago: known.length ? Math.min(...known.map((p) => p.ago)) : null,
      level: Math.max(0, ...parts.map((p) => p.level)),
    }
  }
  const picked = chosen && about(chosen)
  return (
    <section className="card muscles">
      <RestMap {...{ items, date, chosen }} pick={(id) => choose(id === chosen ? null : id)} />
      <p className="muscle-note" aria-live="polite">
        {picked ? (
          <>
            <b>{groups[chosen][0]}</b>
            {picked.ago === null
              ? 'Прямых упражнений ещё не было'
              : (picked.ago === 0
                  ? 'Тренировка сегодня'
                  : picked.ago === 1
                    ? 'Тренировка вчера'
                    : days(picked.ago) + ' назад') +
                ', ' +
                state(picked.ago, picked.level)}
          </>
        ) : (
          'Нажми на мышцу, чтобы увидеть упражнения для неё.'
        )}
      </p>
    </section>
  )
}

export function Again({ items, date, repeat, start }) {
  const last = lastWorkout(items, date)
  if (!last) return null
  return (
    <section className="card again">
      <div className="card-head">
        <h2>Как в прошлый раз</h2>
        <small>{fmt(last.date)}</small>
      </div>
      {last.names.map((name) => {
        const done = strengthSummary(
          items.find((e) => e.type === 'workouts' && e.date === date && sameExercise(e.name, name))
            ?.setsData,
        ).completed
        const seconds = nextInSeconds(items, date, name)
        const { prior } = targets(items, date, name, 1, !seconds)[0]
        return (
          <button key={name} className="line" onClick={() => start(name)}>
            <Thumb item={findExercise(name)} name={name} />
            <span>
              <b>{name}</b>
              <small>
                {done ? `Сегодня · ${done} подх.` : prior && 'Первый подход ' + label(prior, seconds)}
              </small>
            </span>
            {done ? <Check className="all-done" /> : <ChevronRight />}
          </button>
        )
      })}
      {repeat && (
        <button className="secondary full" onClick={() => repeat(last.names)}>
          Повторить всю тренировку
        </button>
      )}
    </section>
  )
}

// The sets that fit the person stand first, the others are one tap away.
export function Programs({ choose, iron }) {
  const [free, set] = useState(!iron)
  return (
    <section className="programs">
      <h2>Готовые наборы</h2>
      <div className="tabs" role="group" aria-label="Чем заниматься">
        {[
          [false, 'С весом'],
          [true, 'Без веса'],
        ].map(([id, label]) => (
          <button key={label} aria-pressed={free === id} onClick={() => set(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="program-list">
        {programs
          .filter((p) => !!p.free === free)
          .map((p) => (
            <button key={p.name} className="card program" onClick={() => choose(p.names)}>
              <b>{p.name}</b>
              <small>{p.note}</small>
              <span className="strip">
                {p.list.map((id) => (
                  <Figure key={id} item={byId(id)} still />
                ))}
              </span>
              <small>
                {p.list.length} {plural(p.list.length, 'упражнение', 'упражнения', 'упражнений')}
              </small>
            </button>
          ))}
      </div>
    </section>
  )
}

const plain = (s) => s.trim().toLowerCase().replaceAll('ё', 'е')

// Every exercise with its technique. Own names from the diary come first.
export function Library({ items, date, start, teach, group, choose, free, skip = [] }) {
  const [text, change] = useState('')
  const look = useOutfit()
  const known = strengthNames(items.filter((e) => e.date <= date))
  const names = [
    ...known,
    ...catalog.map((x) => x.name).filter((n) => !known.some((k) => sameExercise(k, n))),
  ].filter((n) => text || !skip.some((x) => sameExercise(x, n)))
  // "жим" finds the presses first and the push-ups after them.
  const place = (n) => ![n, t(n)].some((name) => (' ' + plain(name)).includes(' ' + plain(text)))
  const shown = text
    ? names
        .filter((n) => [n, t(n)].some((name) => plain(name).includes(plain(text))))
        .sort((a, b) => place(a) - place(b))
    : names.filter((n) => {
        const item = findExercise(n)
        return !group || (!item?.light && item?.main.some((m) => groupOf(m) === group))
      })
  // Without a search every group has its own row, an exercise stands in the row of its first muscle.
  // Light exercises have a row of their own: a wrist curl is no exercise for the biceps.
  const own = shown.filter((n) => known.includes(n))
  const rest = shown
    .filter((n) => !known.includes(n))
    .sort((a, b) => (text ? 0 : shelfPlace(findExercise(a), free) - shelfPlace(findExercise(b), free)))
  const rows = [
    ['Из дневника', own],
    ...Object.entries(groups).map(([id, [title]]) => [
      title,
      rest.filter((n) => {
        const item = findExercise(n)
        return item && tires(item) && groupOf(item.main[0]) === id
      }),
    ]),
    ['Кисти, шея и баланс', rest.filter((n) => findExercise(n)?.light)],
    ['Кардио', rest.filter((n) => findExercise(n)?.cardio)],
  ].filter(([, list]) => list.length)
  const tile = (name) => {
    const item = look(name)
    const seconds = nextInSeconds(items, date, name)
    const prior = targets(items, date, name, 1, !seconds)[0].prior
    return (
      <div key={name} className="pose">
        <button className="pose-go" onClick={() => start(name)}>
          <span className="pose-stage">
            {item ? (
              <Figure item={item} still />
            ) : (
              <i aria-hidden="true">{/\p{L}/u.exec(t(name))?.[0]}</i>
            )}
          </span>
          <b>{name}</b>
          <small>
            {prior
              ? fmt(prior.date, { day: 'numeric', month: 'short' }) + ' · ' + label(prior, seconds)
              : item && groupNames([{ name }])}
          </small>
        </button>
        {item && teach && (
          <button
            className="pose-help"
            aria-label={'Техника · ' + name}
            onClick={() => teach(item, name)}
          >
            <CircleHelp />
          </button>
        )}
      </div>
    )
  }
  return (
    <section className="library">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) start(text.trim())
        }}
      >
        <label>
          Упражнения
          <input
            maxLength={120}
            placeholder="Найти или ввести своё"
            enterKeyHint="go"
            autoComplete="off"
            value={text}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        {text.trim() && !names.some((n) => sameExercise(n, text)) && (
          <button className="primary full">
            <Plus />
            Добавить «{text.trim()}»
          </button>
        )}
      </form>
      {!text && (
        <div className="chips" role="group" aria-label="Группа мышц">
          {Object.entries(groups).map(([id, [name]]) => (
            <button
              key={id}
              aria-pressed={group === id}
              onClick={() => choose(group === id ? null : id)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {!shown.length && (
        <p className="card empty">Такого упражнения нет в списке. Можно добавить своё.</p>
      )}
      {text || group ? (
        <div className="poses">{(text ? shown : [...own, ...rest]).map(tile)}</div>
      ) : (
        rows.map(([title, list]) => (
          <section key={title} className="pose-row" aria-label={title}>
            <h3>
              {title}
              <small>{list.length}</small>
            </h3>
            <div>{list.map(tile)}</div>
          </section>
        ))
      )}
    </section>
  )
}

export function LiftPicker({ items, date, start, other, teach, free }) {
  const [group, choose] = useState(null)
  return (
    <div className="lift-picker">
      <Again items={items} date={date} start={start} />
      <button className="card line other" onClick={other}>
        <span className="thumb">
          <Activity />
        </span>
        <span>
          <b>Кардио или запись по времени</b>
        </span>
        <ChevronRight />
      </button>
      <Library
        items={items}
        date={date}
        start={start}
        teach={teach}
        group={group}
        choose={choose}
        free={free}
        skip={lastWorkout(items, date)?.names}
      />
    </div>
  )
}
