import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  CalendarDays,
  Camera,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  KeyRound,
  LockKeyhole,
  LogOut,
  MessageCircle,
  Moon,
  Pencil,
  Play,
  Plus,
  Scale,
  Sparkles,
  Target,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react'
import '@fontsource-variable/onest/index.css'
import '@fontsource-variable/sofia-sans-extra-condensed/index.css'
import './style.css'
import './gym.css'

import Auth, { Logo } from './Auth'
import { Metal, WeekBar } from './Barbell'
import ClaudeKey from './ClaudeKey'
import Editor from './Editor'
import ExportData from './Export'
import Finish from './Finish'
import { Meals, Summary } from './Food'
import { Again, Library, LiftPicker, Muscles, Programs, Session } from './Training'
import Install from './Install'
import { Lift } from './Lift'
import Progress from './Progress'
import { RestBar, useRest } from './Rest'
import { Money, Product, Protein } from './Shelf'
import Tasks from './Tasks'
import Technique from './Technique'
import { Assistant, Calendar, ErrorMsg, Goals, Modal, Password, Privacy } from './Tools'
import { request } from './api'
import { groups } from './catalog'
import { days, fmt, iso, labels, local, monday, month, num, recall, remember, shift, total } from './day'
import {
  joinNames,
  mostRested,
  nextWorkout,
  plural,
  streak,
  trainedGroups,
  trainingDays,
  weekTraining,
} from './gym'
import { sameExercise, strengthSummary } from './lifting'

const names = {
  workouts: 'Тренировка',
  meals: 'Приём пищи',
  weight: 'Вес',
  sleep: 'Сон',
  tasks: 'Пункт плана',
}
const tabs = [
  ['day', 'День', CalendarDays],
  ['gym', 'Зал', Dumbbell],
  ['food', 'Еда', Utensils],
  ['progress', 'Прогресс', ChartNoAxesColumn],
]
const isLift = (kind) => kind === 'lift'

function Week({ date, items, pick }) {
  const trained = trainingDays(items)
  return (
    <section className="week">
      <button aria-label="Предыдущая неделя" onClick={() => pick(shift(date, -7))}>
        <ChevronLeft />
      </button>
      {days(monday(date), 7).map((d) => (
        <button
          key={d}
          aria-pressed={d === date}
          aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}
          className={[
            trained.has(d) ? 'trained' : items.some((e) => e.date === d) ? 'dot' : '',
            d === iso() ? 'today' : '',
          ].join(' ')}
          onClick={() => pick(d)}
        >
          <small>{fmt(d, { weekday: 'short' })}</small>
          <b>{local(d).getDate()}</b>
          <i />
        </button>
      ))}
      <button aria-label="Следующая неделя" onClick={() => pick(shift(date, 7))}>
        <ChevronRight />
      </button>
    </section>
  )
}

function Measures({ list, visible, own, goals, edit }) {
  return ['sleep', 'weight'].filter(visible).map((type) => {
    const Icon = type === 'sleep' ? Moon : Scale
    const e = list(type)[0]
    const minutes = Math.round((e?.hours ?? 0) * 60)
    const value = !e
      ? 'Нет записи'
      : type === 'sleep'
        ? Math.floor(minutes / 60) + ' ч ' + (minutes % 60) + ' мин'
        : num(e.kg) + ' кг'
    return (
      <button
        key={type}
        className={'card measure ' + type}
        disabled={!own}
        onClick={() => edit(type, e)}
      >
        <span>
          <Icon />
          {labels[type]}
          {own && (e ? <Pencil /> : <Plus />)}
        </span>
        <strong className={e ? '' : 'none'}>{value}</strong>
        {own && goals[type] > 0 && (
          <small>
            Цель · {num(goals[type])} {type === 'sleep' ? 'ч' : 'кг'}
          </small>
        )}
      </button>
    )
  })
}

// The line at the top of the day: what was trained, what is planned or what has rested longest.
function headline({ workouts, queue, history, date, own }) {
  const say = (rows) => joinNames(trainedGroups(rows).map((id) => groups[id][0]))
  if (workouts.length) return [say(workouts) || workouts[0].name]
  if (queue.length) return [say(queue.map((name) => ({ name }))) || queue[0], 'Тренировка на сегодня']
  if (!own || date !== iso()) return ['Без тренировки']
  const rested = mostRested(history, date)
  if (rested)
    return [
      rested.name,
      `Без нагрузки ${rested.ago} ${plural(rested.ago, 'день', 'дня', 'дней')}, дольше остальных`,
    ]
  return history.some((e) => e.type === 'workouts')
    ? ['День отдыха', 'Мышцы работали совсем недавно']
    : ['Первая тренировка', 'Выбери упражнение и отметь первый подход']
}

function Dashboard({ session, exit }) {
  const { me, api } = session,
    { user } = me
  const [date, pick] = useState(iso()),
    [tab, turn] = useState('day'),
    [owner, view] = useState(user.id),
    [goals, setGoals] = useState(me.goals || {}),
    [claude, setClaude] = useState(me.aiConfigured)
  const [directory, people] = useState({ people: [user], shares: [] }),
    [data, setData] = useState(null),
    [year, setYear] = useState(null),
    [modal, show] = useState(null)
  const [error, err] = useState(''),
    [toast, say] = useState(''),
    [busy, lock] = useState(false),
    [rev, refresh] = useState(0),
    [group, choose] = useState(null)
  const camera = useRef(null),
    guard = useRef(null)
  const rest = useRest()
  // The sign-in page may have been scrolled down to its form.
  useEffect(() => window.scrollTo(0, 0), [])
  // Exercises chosen for a day but not started yet. They stay on this device.
  const [plan, setPlan] = useState(() => (me.demo ? null : recall('plan-' + user.id, null)))
  const queue = plan?.date === date && owner === user.id ? plan.names : []
  const enqueue = (list) => {
    const next = list.length ? { date, names: list } : null
    setPlan(next)
    if (!me.demo) remember('plan-' + user.id, next)
  }
  // Reopen today's record of the same exercise instead of starting a second one.
  const begin = (name, record) => {
    const initial = record ?? list('workouts').find((e) => e.setsData && sameExercise(e.name, name))
    guard.current = null
    show({ kind: 'lift', name, initial })
  }
  const start = () => open('pickExercise')
  const finished = (name) => {
    const row = list('workouts').find((e) => sameExercise(e.name, name))
    return row && (!row.setsData || strengthSummary(row.setsData).completed > 0)
  }
  // The next planned exercise after `name`, or the first one that is still untouched.
  const following = (name) => {
    const at = queue.findIndex((n) => sameExercise(n, name))
    return [...queue.slice(at + 1), ...queue.slice(0, at + 1)].find(
      (n) => !sameExercise(n, name) && !finished(n),
    )
  }
  const own = owner === user.id,
    close = () => {
      if (isLift(modal?.kind) && guard.current) {
        if (
          guard.current === 'saving' ||
          !window.confirm('Есть несохранённые изменения. Закрыть без сохранения?')
        )
          return
        guard.current = null
      }
      show((active) => (active === modal ? null : active))
    },
    open = (kind) => show({ kind }),
    edit = (type, initial, photoFirst) => show({ kind: 'edit', type, initial, photoFirst })
  const editWorkout = (e) => (e.setsData ? begin(e.name, e) : edit('workouts', e))
  const teach = (item, name) => show({ kind: 'technique', item, name: name ?? item.name })
  const connect = user.admin && !claude ? () => open('claude') : null
  const reload = () => refresh((x) => x + 1)
  // Show a saved entry at once. A sheet opened before the refresh ends must not start from old data.
  const store = (entry, gone) => {
    const change = (d) =>
      d && {
        ...d,
        entries: [...d.entries.filter((e) => e.id !== entry.id), ...(gone ? [] : [entry])],
      }
    setData(change)
    setYear(change)
    reload()
  }
  const mark = month(date) + '/' + owner
  // Refresh the selected member's permissions on each day change.
  const fetchKey = own ? mark : date + '/' + owner
  async function loadPeople() {
    const d = await api('people')
    people(d)
    return d
  }
  useEffect(() => {
    let active = true
    err('')
    const start = month(date)
    const from = shift(start, -45),
      to = shift(month(start, 1), 13)
    Promise.all([api('people'), api('history?from=' + from + '&to=' + to + '&owner=' + owner)])
      .then(([users, h]) => {
        if (active) {
          people(users)
          setData({ ...h, from, to, mark: fetchKey })
        }
      })
      .catch((e) => {
        if (active) {
          if (!own && !e.unsure) setData(null)
          err(e.message)
        }
      })
    return () => {
      active = false
    }
  }, [fetchKey, rev])
  // Coming back the next morning opens the new day, unless a window is still open.
  const today = useRef(iso()),
    windowOpen = useRef(false)
  windowOpen.current = !!modal
  useEffect(() => {
    const fn = () => {
      if (document.hidden) return
      if (!windowOpen.current) {
        const before = today.current
        today.current = iso()
        pick((shown) => (shown === before ? today.current : shown))
      }
      reload()
    }
    document.addEventListener('visibilitychange', fn)
    return () => document.removeEventListener('visibilitychange', fn)
  }, [])
  // A year of records for streaks, personal bests and the muscle map. The recent part above is
  // read again after every change, this one only once a day.
  const yearKey = iso() + '/' + owner
  useEffect(() => {
    let active = true
    api('history?from=' + shift(iso(), -364) + '&to=' + iso() + '&owner=' + owner)
      .then((h) => active && setYear({ ...h, mark: yearKey }))
      // The recent records are enough to work with, so this failure stays quiet.
      .catch(() => {})
    return () => {
      active = false
    }
  }, [yearKey])
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => say(''), 3200)
      return () => clearTimeout(id)
    }
  }, [toast])
  const [online, connection] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => {
      connection(navigator.onLine)
      if (navigator.onLine) reload()
    }
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  const ready = data?.mark === fetchKey,
    items = ready ? data.entries : [],
    types = ready ? data.types : []
  const history = useMemo(() => {
    if (!ready) return []
    if (year?.mark !== yearKey) return data.entries
    const older = year.entries.filter(
      (e) => (e.date < data.from || e.date > data.to) && types.includes(e.type),
    )
    return [...older, ...data.entries].sort((a, b) => a.date.localeCompare(b.date))
  }, [ready, data, year, yearKey])
  const visible = (t) => types.includes(t),
    list = (t) => items.filter((e) => e.date === date && e.type === t)
  async function write(entry, prior) {
    const id = prior?.id
    if (['meals', 'tasks', 'workouts'].includes(entry.type))
      entry = { ...entry, ...(id ? { previous: prior } : { clientId: draft.current }) }
    try {
      store((await api(id ? 'entries/' + id : 'entries', entry, id ? 'PUT' : 'POST')).entry)
    } catch (e) {
      reload()
      throw e
    }
    close()
    say('Запись сохранена')
  }
  async function change(t, patch) {
    lock(true)
    err('')
    try {
      await write({ ...t, ...patch }, t)
      if (patch.date) say('В плане на ' + fmt(patch.date) + ' · ' + t.name)
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const [confirm, ask] = useState(false)
  // One id per opened form, so pressing "Добавить" again after a lost answer adds nothing twice.
  const draft = useRef(null)
  useEffect(() => {
    ask(false)
    draft.current = crypto.randomUUID()
  }, [modal])
  async function remove() {
    if (!confirm) return ask(true)
    lock(true)
    try {
      await api('entries/' + modal.initial.id, {}, 'DELETE')
      store(modal.initial, true)
      say('Запись удалена')
    } catch (e) {
      err(e.message)
      reload()
    } finally {
      close()
      lock(false)
    }
  }
  // Targets, the weekly budget and the products are saved together.
  async function saveGoals(patch) {
    setGoals((await api('goals', { ...goals, ...patch }, 'PUT')).goals)
    close()
  }
  // Without a number the product is new, without a product the numbered one goes away.
  const saveFood = (index, food) => {
    const foods = (goals.foods ?? []).filter((_, i) => i !== index)
    if (food) foods.splice(index ?? foods.length, 0, food)
    return saveGoals({ foods })
  }
  async function logout() {
    try {
      await api('logout', {})
      remember('plan-' + user.id, null)
      exit()
    } catch (e) {
      err(e.message)
      close()
    }
  }
  const filtered = directory.people.filter((p) => p.id === user.id || p.types?.length)
  const titles = {
    pickExercise: 'Выбери упражнение',
    lift: modal?.name,
    technique: modal?.name,
    finish: 'Итог тренировки',
    plan: 'План на неделю',
    coach: 'Помощник',
    calendar: 'Календарь',
    goals: 'Мои цели',
    access: 'Участники и доступ',
    account: user.name,
    password: 'Сменить пароль',
    claude: 'Ключ Claude',
    product: modal?.food ? 'Продукт' : 'Новый продукт',
    edit: names[modal?.type],
  }
  const dayTitle =
    date === iso()
      ? 'Сегодня'
      : date === shift(iso(), -1)
        ? 'Вчера'
        : date === shift(iso(), 1)
          ? 'Завтра'
          : fmt(date, { weekday: 'long' })
  const shownTabs = tabs.filter(
    ([id]) =>
      !ready || own || ((id !== 'gym' || visible('workouts')) && (id !== 'food' || visible('meals'))),
  )
  const page = shownTabs.some(([id]) => id === tab) ? tab : 'day'
  const go = (id) => {
    turn(id)
    window.scrollTo(0, 0)
  }
  const workouts = list('workouts')
  const goal = (own && goals.perWeek) || 3
  const doneWeek = weekTraining(history, date).length
  const inRow = streak(history, iso())
  const [title, under] = ready ? headline({ workouts, queue, history, date, own }) : []
  const kcal = total(list('meals'), 'kcal')
  const queued = queue.findIndex((n) => sameExercise(n, modal?.name))
  const sessionProps = {
    entries: workouts,
    own,
    queue,
    start: begin,
    add: start,
    edit: editWorkout,
    finish: () => open('finish'),
    drop: (name) => enqueue(queue.filter((n) => n !== name)),
  }
  const chooseSet = (list) => {
    enqueue(list)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const addMeal = () => (claude ? camera.current?.click() : edit('meals', null, true))
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Logo />
          <nav aria-label="Разделы">
            {shownTabs.map(([id, name, Icon]) => (
              <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <button className="date" onClick={() => open('calendar')}>
            <strong>{dayTitle}</strong>
            <span>{fmt(date)}</span>
            <ChevronDown />
          </button>
          <div className="actions">
            {own && (
              <button className="icon" aria-label="Помощник" onClick={() => open('coach')}>
                <MessageCircle />
              </button>
            )}
            <button className="avatar" aria-label="Профиль и доступ" onClick={() => open('account')}>
              {user.name[0].toUpperCase()}
            </button>
          </div>
        </div>
      </header>
      <main className={'wrap page-' + page}>
        {me.demo && (
          <div className="note-line">
            Демо, изменения временные
            <button className="text-btn" onClick={logout}>
              Выйти <LogOut />
            </button>
          </div>
        )}
        {(filtered.length > 1 || !own) && (
          <label className="switch">
            <Users />
            <select aria-label="Чей дневник" value={owner} onChange={(e) => view(e.target.value)}>
              {filtered.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id === user.id ? 'Мой дневник' : p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!online && !me.demo && (
          <div role="status" className="note-line">
            Нет интернета. Новые записи сохранятся только после подключения.
          </div>
        )}
        <ErrorMsg value={error} />
        {error && (
          <button className="secondary" onClick={reload}>
            Обновить
          </button>
        )}
        {!own && !ready && error && (
          <button className="secondary" onClick={() => view(user.id)}>
            Вернуться в мой дневник
          </button>
        )}
        {!own && ready && (
          <div className="note-line">
            <span>
              <LockKeyhole /> Только просмотр · {types.map((t) => labels[t]).join(', ')}
            </span>
          </div>
        )}
        {(page === 'day' || page === 'food') && <Week date={date} items={items} pick={pick} />}
        {!ready && !error && <p className="wait">Загружаю дневник…</p>}
        <input
          type="file"
          ref={camera}
          hidden
          accept="image/*"
          capture="environment"
          onChange={(e) => {
            const photoFile = e.target.files?.[0]
            e.target.value = ''
            if (photoFile) show({ kind: 'edit', type: 'meals', photoFirst: true, photoFile })
          }}
        />
        {ready && page === 'day' && (
          <div className="columns">
            <div className="col">
              {visible('workouts') && (
                <>
                  <section className="hero">
                    <h1>{title}</h1>
                    {under && <p>{under}</p>}
                    <WeekBar key={monday(date) + owner} done={doneWeek} goal={goal} />
                    <p className="week-count">
                      <b>
                        {doneWeek} {own ? 'из ' + goal + ' ' : ''}
                        {own
                          ? plural(goal, 'тренировки', 'тренировок', 'тренировок')
                          : plural(doneWeek, 'тренировка', 'тренировки', 'тренировок')}{' '}
                        за неделю
                      </b>
                      {inRow > 0 && (
                        <span>
                          {inRow} {plural(inRow, 'неделя', 'недели', 'недель')} подряд
                        </span>
                      )}
                    </p>
                  </section>
                  <Session
                    {...sessionProps}
                    offer={date === iso() ? nextWorkout(history, date) : null}
                    repeat={(list) => {
                      enqueue(list)
                      begin(list[0])
                    }}
                  />
                </>
              )}
            </div>
            <div className="col">
              <div className="glance">
                {visible('meals') && (
                  <section className="card eaten">
                    <button className="eaten-open" onClick={() => go('food')}>
                      <span>
                        <Utensils />
                        Еда
                      </span>
                      <strong>
                        {num(Math.round(kcal))}
                        <small>{own && goals.kcal ? 'из ' + num(goals.kcal) + ' ' : ''}ккал</small>
                      </strong>
                      {own && goals.kcal > 0 && (
                        <span className="meter">
                          <i style={{ transform: `scaleX(${Math.min(1, kcal / goals.kcal)})` }} />
                        </span>
                      )}
                    </button>
                    {own && (
                      <button className="icon" aria-label="Фото еды" onClick={addMeal}>
                        <Camera />
                      </button>
                    )}
                  </section>
                )}
                <Measures list={list} visible={visible} own={own} goals={goals} edit={edit} />
              </div>
              {own && (
                <Tasks
                  overdue={items.filter(
                    (e) => e.type === 'tasks' && !e.done && e.date === shift(date, -1),
                  )}
                  tasks={list('tasks')}
                  date={date}
                  edit={edit}
                  open={open}
                  save={change}
                  busy={busy}
                />
              )}
            </div>
          </div>
        )}
        {ready && page === 'gym' && (
          <>
            <h1>{date === iso() ? 'Зал' : 'Зал, ' + fmt(date)}</h1>
            <div className="columns">
              <div className="col">
                <Session {...sessionProps} />
                {own && (
                  <Again
                    items={history}
                    date={date}
                    start={begin}
                    repeat={queue.length ? null : chooseSet}
                  />
                )}
              </div>
              <div className="col">
                <Muscles items={history} date={date} chosen={group} choose={choose} />
              </div>
            </div>
            {own && <Programs choose={chooseSet} />}
            {own && (
              <Library
                items={history}
                date={date}
                start={begin}
                teach={teach}
                group={group}
                choose={choose}
              />
            )}
          </>
        )}
        {ready && page === 'food' && (
          <>
            <h1>Еда</h1>
            <div className="columns">
              <div className="col">
                <Summary
                  meals={list('meals')}
                  goals={own ? goals : {}}
                  edit={own ? () => open('goals') : null}
                />
                {own && (
                  <div className="food-keys">
                    <button className="primary" onClick={addMeal}>
                      <Camera />
                      Фото еды
                    </button>
                    <button className="secondary" onClick={() => edit('meals')}>
                      <Plus />
                      Вручную
                    </button>
                  </div>
                )}
                {own && date === iso() && (
                  <Protein
                    meals={list('meals')}
                    goals={goals}
                    aim={() => open('goals')}
                    edit={(food) => show({ kind: 'product', food })}
                    eat={(meal) => edit('meals', meal)}
                  />
                )}
              </div>
              <div className="col">
                <Meals entries={list('meals')} own={own} edit={edit} />
                {own && <Money items={items} date={date} budget={goals.budget} />}
              </div>
            </div>
          </>
        )}
        {ready && page === 'progress' && (
          <>
            <h1>Прогресс</h1>
            <Progress key={owner} items={history} date={date} today={iso()} types={types} />
          </>
        )}
      </main>
      {rest.active && !modal && (
        <div className="rest-dock">
          <RestBar
            rest={rest}
            open={() => {
              const row = workouts.find((e) => e.setsData?.some((s) => !s.done)) ?? workouts.at(-1)
              if (row) {
                rest.resize(true)
                editWorkout(row)
              } else rest.stop()
            }}
          />
        </div>
      )}
      <div role="status">{toast && <div className="toast">{toast}</div>}</div>
      {modal && (
        <Modal
          key={modal.kind + (modal.name ?? '')}
          title={titles[modal.kind]}
          close={close}
          full={['lift', 'technique', 'finish', 'pickExercise'].includes(modal.kind)}
          above={
            isLift(modal.kind) && queued >= 0 && queue.length > 1
              ? `Упражнение ${queued + 1} из ${queue.length}`
              : ''
          }
        >
          {modal.kind === 'pickExercise' && own && (
            <LiftPicker
              items={history}
              date={date}
              start={begin}
              teach={teach}
              other={() => edit('workouts')}
            />
          )}
          {isLift(modal.kind) && own && (
            <Lift
              items={history}
              date={date}
              name={modal.name}
              initial={modal.initial}
              api={api}
              store={store}
              reload={reload}
              guard={guard}
              close={close}
              rest={rest}
              following={following(modal.name)}
              next={(name) => {
                const planned = following(name)
                if (planned) begin(planned)
                else start()
              }}
            />
          )}
          {modal.kind === 'technique' && (
            <Technique item={modal.item}>
              {own && (
                <button className="primary sticky" onClick={() => begin(modal.name)}>
                  <Play />
                  Начать упражнение
                </button>
              )}
            </Technique>
          )}
          {modal.kind === 'finish' && <Finish items={history} date={date} close={close} />}
          {modal.kind === 'account' && (
            <div className="stack">
              <p>
                @{user.username} · {user.admin ? 'Администратор' : me.demo ? 'Демо' : 'Участник'}
              </p>
              <button className="secondary" onClick={() => open('goals')}>
                <Target />
                Мои цели
              </button>
              {!me.demo && (
                <>
                  <button className="secondary" onClick={() => open('access')}>
                    <Users />
                    Участники и доступ
                  </button>
                  {user.admin && (
                    <button className="secondary" onClick={() => open('claude')}>
                      <Sparkles />
                      {claude ? 'Ключ Claude' : 'Подключить Claude'}
                    </button>
                  )}
                  <button className="secondary" onClick={() => open('password')}>
                    <KeyRound />
                    Сменить пароль
                  </button>
                  <ExportData api={api} />
                </>
              )}
              <button className="secondary" onClick={logout}>
                <LogOut />
                Выйти
              </button>
              <Install />
            </div>
          )}
          {modal.kind === 'password' && (
            <Password
              save={async (body) => {
                await api('password', body, 'PUT')
                close()
                say('Пароль обновлён. На других устройствах нужно войти заново.')
              }}
            />
          )}
          {modal.kind === 'claude' && <ClaudeKey api={api} changed={setClaude} />}
          {modal.kind === 'access' && (
            <Privacy
              api={api}
              directory={directory}
              me={me}
              reload={async () => {
                await loadPeople()
                reload()
              }}
            />
          )}
          {modal.kind === 'calendar' && (
            <Calendar
              date={date}
              items={history}
              pick={(d) => {
                pick(d)
                close()
              }}
            />
          )}
          {modal.kind === 'goals' && (
            <Goals
              goals={goals}
              kg={history.findLast((e) => e.type === 'weight')?.kg}
              save={saveGoals}
            />
          )}
          {modal.kind === 'product' && own && (
            <Product
              food={modal.food}
              goal={goals.protein}
              save={(food) => saveFood(modal.food?.index, food)}
              remove={modal.food?.index == null ? null : () => saveFood(modal.food.index)}
            />
          )}
          {['coach', 'plan'].includes(modal.kind) && own && (
            <Assistant
              api={api}
              date={date}
              configured={claude}
              connect={connect}
              plan={modal.kind === 'plan'}
              onAdded={reload}
              close={close}
            />
          )}
          {modal.kind === 'edit' && own && (
            <>
              <Editor
                {...modal}
                date={date}
                api={api}
                configured={claude}
                connect={connect}
                recent={items
                  .filter((e) => e.type === modal.type && e.date <= date)
                  .sort((a, b) => b.date.localeCompare(a.date))}
                onCancel={close}
                onSave={(v) => write(v, modal.initial)}
              />
              {modal.initial?.id && (
                <button className="danger" disabled={busy} onClick={remove}>
                  <Trash2 />
                  {confirm ? 'Подтвердить удаление' : 'Удалить запись'}
                </button>
              )}
            </>
          )}
        </Modal>
      )}
    </>
  )
}
function App() {
  const [session, set] = useState(undefined),
    [warning, warn] = useState(''),
    [offline, lost] = useState('')
  function connect() {
    lost('')
    request('me')
      .then((me) => set(me.user ? { me, api: request } : null))
      .catch((e) => {
        if (e.offline) return lost(e.message)
        warn(e.message)
        set(null)
      })
  }
  useEffect(() => {
    const expired = () => {
      set(null)
      warn('Сессия истекла. Войди ещё раз.')
    }
    window.addEventListener('expired', expired)
    connect()
    return () => window.removeEventListener('expired', expired)
  }, [])
  if (session === undefined)
    return (
      <div className="loading">
        <Logo />
        {offline && (
          <>
            <p role="alert">{offline}</p>
            <button className="primary" onClick={connect}>
              Повторить
            </button>
          </>
        )}
      </div>
    )
  return (
    <>
      <Metal />
      {session ? (
        <Dashboard
          session={session}
          exit={() => {
            set(null)
            warn('')
          }}
        />
      ) : (
        <Auth warning={warning} enter={set} />
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js')
