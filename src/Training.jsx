import React, { useState } from 'react'
import { Activity, ArrowRight, Check, ChevronRight, Flag, Plus, X } from 'lucide-react'
import Body from './Body'
import Figure from './Figure'
import { display, label } from './Lift'
import Thumb from './Thumb'
import { Pending } from './OutboxView'
import { byId, catalog, findExercise, groupOf, groups, programs } from './catalog'
import { fmt, num } from './day'
import { joinNames, plural, recovery, trainedGroups } from './gym'
import { PartLine, PartThumb } from './Part'
import { lastWorkout, sameExercise, strengthNames, strengthSummary, targets } from './lifting'
import { amount, inSeconds } from './schedule'

const days = (n) => n + ' ' + plural(n, 'день', 'дня', 'дней')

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
  drop,
  offer,
  restore,
  resting,
  replan,
  // Warm-up, cardio and cool-down: which of them a record is and how to mark a planned one.
  partOf,
  mark,
  busy,
}) {
  const left = queue.filter((name) => !entries.some((e) => sameExercise(e.name, name)))
  const open = entries.find((e) => e.setsData?.some((s) => !s.done))
  const next = open?.name ?? left[0]
  const started = entries.some((e) => strengthSummary(e.setsData).completed || !e.setsData)
  if (own && offer && !entries.length && !left.length)
    return (
      <section className="card offer">
        <small>{offer.note}</small>
        <h2>{offer.title ?? offer.names.join(', ')}</h2>
        {offer.names.some(findExercise) && (
          <span className="strip">
            {offer.names
              .map(findExercise)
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
            : resting
              ? 'По плану недели сегодня без тренировки.'
              : 'Выбери упражнение и отмечай каждый подход.'}
        </p>
      )}
      {entries.map((e) => {
        const summary = strengthSummary(e.setsData)
        const text = e.setsData
          ? []
          : [
              e.sets && e.sets + ' подх.',
              e.reps && e.reps + ' повт.',
              e.kg != null && display(e.kg) + ' кг',
            ]
        const part = partOf(e)
        const all = part || (e.setsData && summary.completed === e.setsData.length)
        const Wrapper = own ? 'button' : 'div'
        return (
          <Wrapper key={e.id} className="session-line" onClick={own ? () => edit(e) : undefined}>
            {part ? <PartThumb kind={part} /> : <Thumb item={findExercise(e.name)} name={e.name} />}
            <span>
              <b>{e.name}</b>
              <Pending entry={e} />
              <small>
                {[...text, e.minutes && num(e.minutes) + ' мин', e.note].filter(Boolean).join(' · ')}
              </small>
              {e.setsData && (
                <span className="set-tags">
                  {e.setsData.map((s, i) => (
                    <span className={s.done ? 'finished' : ''} key={i}>
                      {s.done
                        ? label(s, inSeconds(aim?.(e.name), findExercise(e.name)))
                        : 'подход ' + (i + 1)}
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
                  {aim?.(name) && <small>{amount(aim(name), findExercise(name))}</small>}
                </span>
              </button>
              {!replan && (
                <button
                  className="icon"
                  aria-label={'Убрать из тренировки · ' + name}
                  onClick={() => drop(name)}
                >
                  <X />
                </button>
              )}
            </div>
          ),
        )}
      {own && replan && left.length > 0 && (
        <div className="session-keys">
          <button className="secondary" onClick={replan}>
            Изменить этот день
          </button>
        </div>
      )}
      {own && !(replan && left.length > 0) && (
        <div className="session-keys">
          {next && (
            <button className="primary" onClick={() => (open ? edit(open) : start(next))}>
              {started ? 'Продолжить' : 'Начать'}
              <small>{next}</small>
              <ArrowRight />
            </button>
          )}
          {restore && !entries.length && !left.length && (
            <button className="primary" onClick={restore}>
              Вернуть план дня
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
      <Body
        label="Карта мышц: красным показано, что ещё отдыхает"
        chosen={chosen}
        pick={(id) => choose(id === chosen ? null : id)}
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
        const { prior } = targets(items, date, name, 1)[0]
        return (
          <button key={name} className="line" onClick={() => start(name)}>
            <Thumb item={findExercise(name)} name={name} />
            <span>
              <b>{name}</b>
              <small>
                {done
                  ? `Сегодня · ${done} подх.`
                  : prior && 'Первый подход ' + label(prior, inSeconds(null, findExercise(name)))}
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

export function Programs({ choose }) {
  return (
    <section className="programs">
      <h2>Готовые наборы</h2>
      <div>
        {programs.map((p) => (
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
export function Library({ items, date, start, teach, group, choose, skip = [] }) {
  const [text, change] = useState('')
  const known = strengthNames(items.filter((e) => e.date <= date))
  const names = [
    ...known,
    ...catalog.map((x) => x.name).filter((n) => !known.some((k) => sameExercise(k, n))),
  ].filter((n) => text || !skip.some((x) => sameExercise(x, n)))
  const shown = names.filter((n) => {
    if (text) return plain(n).includes(plain(text))
    return !group || findExercise(n)?.main.some((m) => groupOf(m) === group)
  })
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
      <div className="card exercise-list">
        {!shown.length && <p className="empty">Такого упражнения нет в списке. Можно добавить своё.</p>}
        {shown.map((name) => {
          const item = findExercise(name)
          const prior = targets(items, date, name, 1)[0].prior
          return (
            <div key={name} className="line">
              {item && teach ? (
                <button
                  className="thumb-key"
                  aria-label={'Техника · ' + name}
                  onClick={() => teach(item, name)}
                >
                  <Thumb item={item} name={name} />
                </button>
              ) : (
                <Thumb item={item} name={name} />
              )}
              <button className="go" onClick={() => start(name)}>
                <span>
                  <b>{name}</b>
                  <small>
                    {prior
                      ? fmt(prior.date, { day: 'numeric', month: 'short' }) +
                        ' · ' +
                        label(prior, inSeconds(null, item))
                      : item && joinNames(trainedGroups([{ name }]).map((id) => groups[id][0]))}
                  </small>
                </span>
                <ChevronRight />
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function LiftPicker({ items, date, start, other, teach }) {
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
        skip={lastWorkout(items, date)?.names}
      />
    </div>
  )
}
