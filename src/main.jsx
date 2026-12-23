import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
  Plus,
  Dumbbell,
  Utensils,
  Users,
  Target,
  Sparkles,
  LogOut,
  Moon,
  Scale,
  Check,
  Trash2,
  ClipboardList,
  ArrowRightCircle,
  ChartNoAxesCombined,
  Pencil,
  LockKeyhole,
  ChevronDown,
  BookOpen,
  KeyRound,
} from 'lucide-react'
import '@fontsource-variable/manrope/index.css'

import './style.css'
import Editor from './Editor'
import { Goals, Modal, Calendar, Assistant, Password, Privacy, ErrorMsg } from './Tools'
import { days, fmt, iso, shift, monday, local, labels, macros, total, num, month } from './day'
import { request, sandbox } from './api'
import Artwork from './Artwork'
import ExportData from './Export'
import { Lift, LiftPicker, WorkoutList } from './Lift'
import Trends from './Trends'
import { sameExercise } from './lifting'
import Install from './Install'
import ClaudeKey from './ClaudeKey'
import './mobile.css'

function Logo() {
  return (
    <div className="logo">
      <img src="/icon.svg" width="36" height="36" alt="" />
      gymd
    </div>
  )
}
// A link like /#invite=code opens registration with the code filled in.
// Browsers do not send the part after # to any server.
const invited = /^#invite=([\w-]{16,256})$/.exec(location.hash)?.[1]
if (invited) history.replaceState(null, '', location.pathname + location.search)

function Auth({ enter, warning }) {
  const [mode, setMode] = useState(invited ? 'register' : 'login'),
    [error, err] = useState(warning),
    [notice, tell] = useState(''),
    [busy, set] = useState(false)
  const register = mode === 'register',
    reset = mode === 'reset'
  function change(next) {
    setMode(next)
    err('')
    tell('')
  }
  async function submit(e) {
    e.preventDefault()
    set(true)
    err('')
    tell('')
    try {
      const me = await request(mode, Object.fromEntries(new FormData(e.target)))
      if (reset) {
        change('login')
        tell('Пароль обновлён. Войди с новым паролем.')
        set(false)
        return
      }
      enter({ me, api: request })
    } catch (e) {
      err(e.message)
      set(false)
    }
  }
  return (
    <main className="auth">
      <section className="poster">
        <Artwork />
        <div className="headline">
          <Logo />
          <h1>
            Дневник
            <br />
            тренировок
          </h1>
        </div>
      </section>
      <section className="auth-side">
        <div className="sign">
          <Logo />
          <h2>{register ? 'Новый дневник' : reset ? 'Новый пароль' : 'С возвращением'}</h2>
          <p>
            {register
              ? 'Введи личный код, чтобы создать профиль.'
              : reset
                ? 'Код для сброса создаёт администратор. Он действует одни сутки.'
                : 'Записывай подходы, питание, сон и вес.'}
          </p>
          <div className="tabs">
            {[
              ['login', 'Войти'],
              ['register', 'По приглашению'],
            ].map(([m, name]) => (
              <button key={m} aria-pressed={mode === m} disabled={busy} onClick={() => change(m)}>
                {name}
              </button>
            ))}
          </div>
          <form className="stack" onSubmit={submit} key={mode}>
            {(register || reset) && (
              <label>
                {reset ? 'Код для сброса' : 'Код приглашения'}
                <input
                  name={reset ? 'code' : 'invite'}
                  defaultValue={register ? invited : undefined}
                  required
                  autoComplete="off"
                  maxLength="256"
                  placeholder="Вставь одноразовый код"
                />
              </label>
            )}
            {register && (
              <label>
                Имя
                <input name="name" maxLength="48" placeholder="Как тебя называть?" />
              </label>
            )}
            <label>
              Логин
              <input
                name="username"
                required
                autoComplete="username"
                placeholder={register ? 'Латинские буквы, цифры, . _ -' : 'Твой логин'}
                autoCapitalize="none"
                minLength="3"
                maxLength="32"
              />
            </label>
            <label>
              {reset ? 'Новый пароль' : 'Пароль'}
              <input
                type="password"
                name="password"
                required
                minLength="10"
                maxLength="128"
                placeholder={register || reset ? 'Не меньше 10 символов' : 'Введи пароль'}
                autoComplete={register || reset ? 'new-password' : 'current-password'}
              />
            </label>
            {register && (
              <p className="small">
                Администратор может открыть участникам доступ к питанию, тренировкам, весу и сну. План и
                цели остаются личными. Если забудешь пароль, администратор создаст код для сброса.
              </p>
            )}
            <ErrorMsg value={error} />
            {notice && <p role="status">{notice}</p>}
            <button className="primary" disabled={busy}>
              {busy ? 'Подождите…' : register ? 'Создать дневник' : reset ? 'Сохранить пароль' : 'Войти'}
              <ArrowRight />
            </button>
          </form>
          {mode === 'login' && (
            <button className="demo" disabled={busy} onClick={() => change('reset')}>
              <KeyRound />
              Есть код для сброса пароля
            </button>
          )}
          <button className="demo" disabled={busy} onClick={() => enter(sandbox())}>
            <BookOpen />
            Попробовать демо без входа
          </button>
        </div>
      </section>
    </main>
  )
}

const icons = { workouts: Dumbbell, meals: Utensils, weight: Scale, sleep: Moon, tasks: ClipboardList }
const names = {
  workouts: 'Тренировка',
  meals: 'Приём пищи',
  weight: 'Вес',
  sleep: 'Сон',
  tasks: 'Пункт плана',
}
const goalPct = (n, target) => (target ? Math.min(100, (100 * n) / target) : 0)
function Summary({ meals, goals, edit }) {
  const kcal = total(meals, 'kcal')
  return (
    <section className="summary">
      <div className="row">
        <h2>Питание за день</h2>
        {edit && (
          <button onClick={edit}>
            <Target />
            Цели
          </button>
        )}
      </div>
      <div className="energy">
        <b>{num(Math.round(kcal))}</b>
        <span>{goals.kcal ? 'из ' + num(goals.kcal) + ' ' : ''}ккал</span>
      </div>
      {goals.kcal > 0 && (
        <>
          <div className="stripes">
            <i style={{ width: goalPct(kcal, goals.kcal) + '%' }} />
          </div>
          <small>
            {Math.round(goals.kcal - kcal) < 0
              ? 'Сверх цели ' + num(Math.round(kcal - goals.kcal))
              : 'Осталось ' + num(Math.round(goals.kcal - kcal))}{' '}
            ккал
          </small>
        </>
      )}
      <div className="macro-line">
        {Object.entries(macros).map(([k, name]) => {
          const v = total(meals, k)
          return (
            <div key={k}>
              <span>{name}</span>
              <strong>
                {num(v)}
                <small>{goals[k] ? ' / ' + num(goals[k]) : ''} г</small>
              </strong>
              {goals[k] > 0 && (
                <div className="meter">
                  <i style={{ width: goalPct(v, goals[k]) + '%' }} />
                </div>
              )}
            </div>
          )
        })}
      </div>
      {edit && !goals.kcal && (
        <button onClick={edit} className="target-note">
          Задать дневную цель <ArrowRight />
        </button>
      )}
    </section>
  )
}

function EntryList({ type, entries, own, edit, photo }) {
  const Icon = icons[type]
  return (
    <section className="paper">
      <div className="row">
        <h2>
          <Icon />
          {labels[type]}
        </h2>
        {own && (
          <div className="actions">
            {photo && (
              <button
                title="Камера и галерея"
                aria-label="Камера и галерея"
                onClick={photo}
                className="icon"
              >
                <Camera />
              </button>
            )}
            <button
              aria-label={'Добавить · ' + labels[type]}
              className="round"
              onClick={() => edit(type)}
            >
              <Plus />
            </button>
          </div>
        )}
      </div>
      {!entries.length && (
        <p className="empty">
          {own
            ? type === 'meals'
              ? 'Добавь блюдо и укажи размер порции.'
              : 'Запиши упражнение, подходы или время.'
            : 'Нет записей за этот день.'}
        </p>
      )}
      {entries.map((e) => (
        <div key={e.id} className="record">
          <div>
            <b>{e.name}</b>
            <small>
              {type === 'meals'
                ? [
                    e.meal,
                    e.grams && num(e.grams) + ' г',
                    'Б ' + num(e.protein) + ' · Ж ' + num(e.fat) + ' · У ' + num(e.carbs),
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : [
                    e.sets && e.sets + ' подх.',
                    e.reps && e.reps + ' повт.',
                    e.kg && num(e.kg) + ' кг',
                    e.note,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
            </small>
          </div>
          <span>
            {type === 'meals' ? num(Math.round(e.kcal)) + ' ккал' : e.minutes ? e.minutes + ' мин' : ''}
          </span>
          {own && (
            <button className="icon" aria-label={'Изменить ' + e.name} onClick={() => edit(type, e)}>
              <Pencil />
            </button>
          )}
        </div>
      ))}
    </section>
  )
}
function Tasks({ tasks, overdue, date, edit, save, open, busy }) {
  const done = tasks.filter((t) => t.done).length
  return (
    <section className="paper tasks">
      <div className="row">
        <h2>
          <ClipboardList />
          План на день{' '}
          <small>
            {done}/{tasks.length}
          </small>
        </h2>
        <button className="round" aria-label="Новый пункт" onClick={() => edit('tasks')}>
          <Plus />
        </button>
      </div>
      {!tasks.length && (
        <p className="empty">Добавь пункт или вставь готовый план. Выполненное можно отмечать здесь.</p>
      )}
      {tasks.map((t) => (
        <div className="record" key={t.id}>
          <button
            className={'task ' + (t.done ? 'done' : '')}
            role="checkbox"
            aria-checked={t.done}
            disabled={busy}
            onClick={() => save(t, { done: !t.done })}
          >
            <span>{t.done && <Check />}</span>
            {t.name}
          </button>
          {!t.done && (
            <button
              disabled={busy}
              className="icon"
              title="На следующий день"
              aria-label={'На следующий день · ' + t.name}
              onClick={() => save(t, { date: shift(date, 1) })}
            >
              <ArrowRightCircle />
            </button>
          )}
          <button className="icon" aria-label={'Изменить ' + t.name} onClick={() => edit('tasks', t)}>
            <Pencil />
          </button>
        </div>
      ))}
      {overdue.length > 0 && (
        <details className="missed">
          <summary>Осталось со вчера · {overdue.length}</summary>
          <p>Перенеси на сегодня то, что ещё актуально.</p>
          {overdue.map((t) => (
            <div key={t.id} className="record">
              <div>{t.name}</div>
              <button className="text-btn" disabled={busy} onClick={() => save(t, { date })}>
                Перенести <ArrowRight />
              </button>
            </div>
          ))}
        </details>
      )}
      <button className="plan" onClick={() => open('plan')}>
        <Sparkles />
        Разобрать готовый план
      </button>
    </section>
  )
}
function Dashboard({ session, exit }) {
  const { me, api } = session,
    { user } = me
  const [date, pick] = useState(iso()),
    [owner, view] = useState(user.id),
    [goals, setGoals] = useState(me.goals || {}),
    [claude, setClaude] = useState(me.aiConfigured)
  const [directory, people] = useState({ people: [user], shares: [] }),
    [data, setData] = useState(null),
    [modal, show] = useState(null)
  const [error, err] = useState(''),
    [toast, say] = useState(''),
    [busy, lock] = useState(false),
    [rev, refresh] = useState(0)
  const camera = useRef(null),
    guard = useRef(null)
  // Reopen today's record of the same exercise instead of starting a second one.
  const begin = (name, record) => {
    const initial = record ?? list('workouts').find((e) => e.setsData && sameExercise(e.name, name))
    guard.current = null
    show({ kind: 'lift', name, initial })
  }
  const start = () => open('pickExercise')
  const own = owner === user.id,
    close = () => {
      if (modal?.kind === 'lift' && guard.current) {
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
  const connect = user.admin && !claude ? () => open('claude') : null
  const reload = () => refresh((x) => x + 1)
  // Show a saved entry at once. A sheet opened before the refresh ends must not start from old data.
  const store = (entry, gone) => {
    setData(
      (d) =>
        d && {
          ...d,
          entries: [...d.entries.filter((e) => e.id !== entry.id), ...(gone ? [] : [entry])],
        },
    )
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
    Promise.all([
      api('people'),
      api('history?from=' + shift(start, -45) + '&to=' + shift(month(start, 1), 13) + '&owner=' + owner),
    ])
      .then(([users, h]) => {
        if (active) {
          people(users)
          setData({ ...h, mark: fetchKey })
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
  async function logout() {
    try {
      await api('logout', {})
      exit()
    } catch (e) {
      err(e.message)
      close()
    }
  }
  const filtered = directory.people.filter((p) => p.id === user.id || p.types?.length)
  const ongoing = own && list('workouts').find((e) => e.setsData?.some((s) => !s.done))
  const titles = {
    pickExercise: 'Выбери упражнение',
    lift: modal?.name,
    plan: 'План на неделю',
    coach: 'Помощник',
    calendar: 'Календарь',
    goals: 'Мои цели',
    access: 'Участники и доступ',
    stats: 'Динамика',
    account: user.name,
    password: 'Сменить пароль',
    claude: 'Ключ Claude',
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
  return (
    <>
      <header>
        <div className="wrap row">
          <Logo />
          <nav>
            <button
              className="navActive"
              onClick={() => {
                pick(iso())
                view(user.id)
              }}
            >
              <BookOpen />
              Дневник
            </button>
            <button onClick={() => open('calendar')}>
              <CalendarDays />
              Календарь
            </button>
            {own && ready && (
              <button
                className="phoneLift"
                onClick={ongoing ? () => begin(ongoing.name, ongoing) : start}
              >
                <Dumbbell />
                Зал
              </button>
            )}
            <button disabled={!ready} onClick={() => open('stats')}>
              <ChartNoAxesCombined />
              Динамика
            </button>
          </nav>
          <div className="actions">
            {own && (
              <button className="ai" onClick={() => open('coach')}>
                <Sparkles />
                Помощник
              </button>
            )}
            <button className="avatar" aria-label="Профиль и доступ" onClick={() => open('account')}>
              {user.name[0].toUpperCase()}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap desk">
        {me.demo && (
          <div className="demoNote row">
            Демо · изменения временные
            <button onClick={logout}>
              Выйти <LogOut />
            </button>
          </div>
        )}
        <div className="row datebar">
          <button className="date" onClick={() => open('calendar')}>
            <strong>{dayTitle}</strong>
            <span>
              {fmt(date, { day: 'numeric', month: 'long', year: 'numeric' })}
              <ChevronDown />
            </span>
          </button>
          {filtered.length > 1 || !own ? (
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
          ) : (
            !me.demo && (
              <button className="secondary" onClick={() => open('access')}>
                <Users />
                Доступ
              </button>
            )
          )}
        </div>
        <section className="week">
          <button aria-label="Предыдущая неделя" onClick={() => pick(shift(date, -7))}>
            <ChevronLeft />
          </button>
          {days(monday(date), 7).map((d) => (
            <button
              key={d}
              aria-pressed={d === date}
              className={(items.some((e) => e.date === d) ? 'dot ' : '') + (d === iso() ? 'today' : '')}
              onClick={() => pick(d)}
            >
              <small>{fmt(d, { weekday: 'short' })}</small>
              <b>{local(d).getDate()}</b>
            </button>
          ))}
          <button aria-label="Следующая неделя" onClick={() => pick(shift(date, 7))}>
            <ChevronRight />
          </button>
        </section>
        {!online && !me.demo && (
          <div role="status" className="tip">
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
          <div className="tip readonly">
            <LockKeyhole /> Только просмотр · {types.map((t) => labels[t]).join(', ')}
          </div>
        )}
        {!ready && !error && <p>Загружаю дневник…</p>}
        {ready && (
          <>
            {own && (
              <div className="shortcuts">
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
                <button
                  className="shot"
                  onClick={() => (claude ? camera.current?.click() : edit('meals', null, true))}
                >
                  <Camera />
                  Фото еды
                </button>
                <button className="train" onClick={ongoing ? () => begin(ongoing.name, ongoing) : start}>
                  <Dumbbell /> {ongoing ? 'Продолжить' : 'Тренировка'}
                </button>
              </div>
            )}
            <div className="layout">
              <div className="col">
                {visible('meals') && (
                  <Summary
                    meals={list('meals')}
                    goals={own ? goals : {}}
                    edit={own ? () => open('goals') : null}
                  />
                )}
                {visible('meals') && (
                  <EntryList
                    type="meals"
                    entries={list('meals')}
                    own={own}
                    edit={edit}
                    photo={() => edit('meals', null, true)}
                  />
                )}
              </div>
              <div className="col">
                {visible('workouts') && (
                  <WorkoutList
                    entries={list('workouts')}
                    own={own}
                    start={start}
                    edit={(e) => (e.setsData ? begin(e.name, e) : edit('workouts', e))}
                  />
                )}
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
                {(visible('weight') || visible('sleep')) && (
                  <div className="two measures">
                    {['sleep', 'weight'].filter(visible).map((type) => {
                      const Icon = icons[type],
                        e = list(type)[0],
                        value = e
                          ? type === 'sleep'
                            ? Math.floor(Math.round(e.hours * 60) / 60) +
                              ' ч ' +
                              (Math.round(e.hours * 60) % 60) +
                              ' мин'
                            : num(e.kg) + ' кг'
                          : 'Нет записи'
                      return (
                        <button
                          key={type}
                          className={'measure ' + type}
                          disabled={!own}
                          onClick={() => edit(type, e)}
                        >
                          <span className="row">
                            <span>
                              <Icon />
                              {labels[type]}
                            </span>
                            {own && (e ? <Pencil /> : <Plus />)}
                          </span>
                          <strong>{value}</strong>
                          {own && goals[type] > 0 && (
                            <small>
                              Цель · {num(goals[type])} {type === 'sleep' ? 'ч' : 'кг'}
                            </small>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </main>
      <div role="status">{toast && <div className="toast">{toast}</div>}</div>
      {modal && (
        <Modal key={modal.kind} title={titles[modal.kind]} close={close}>
          {modal.kind === 'pickExercise' && own && (
            <LiftPicker items={items} date={date} start={begin} other={() => edit('workouts')} />
          )}
          {modal.kind === 'lift' && own && (
            <Lift
              items={items}
              date={date}
              name={modal.name}
              initial={modal.initial}
              api={api}
              store={store}
              reload={reload}
              guard={guard}
              close={close}
              next={start}
            />
          )}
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
                </>
              )}
              {!me.demo && <ExportData api={api} />}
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
              items={items}
              pick={(d) => {
                pick(d)
                close()
              }}
            />
          )}
          {modal.kind === 'goals' && (
            <Goals
              goals={goals}
              save={async (g) => {
                setGoals((await api('goals', g, 'PUT')).goals)
                close()
              }}
            />
          )}
          {modal.kind === 'stats' && ready && (
            <Trends items={items} date={date} types={types} api={api} owner={owner} />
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
              {modal.initial && (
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
  return session ? (
    <Dashboard
      session={session}
      exit={() => {
        set(null)
        warn('')
      }}
    />
  ) : (
    <Auth warning={warning} enter={set} />
  )
}
createRoot(document.getElementById('root')).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js')
