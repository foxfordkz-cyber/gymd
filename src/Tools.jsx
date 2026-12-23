import React, { useState, useEffect, useLayoutEffect, useRef } from 'react'
import {
  X,
  Copy,
  UserPlus,
  ArrowRight,
  ArrowLeftRight,
  CalendarPlus,
  CalendarRange,
  Footprints,
  KeyRound,
  Target,
} from 'lucide-react'
import { fmt, labels, fields, shift, num } from './day'
import { read } from './Drag'
import { Food } from './foodArt'
import { number } from './nutrition'
import { Dial, Glass, Moon, NormPlate } from './Scenes'
import { young } from './norms'
import { readWeek } from './weekText'

// `full` takes the whole phone screen, the rest rise from the bottom edge.
export function Modal({ title, above, full, close, children }) {
  const ref = useRef(null)
  // Closing before React removes the dialog lets the browser return focus to the opening button.
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={full ? 'full' : ''}
      aria-labelledby="heading"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="inner">
        <div className="modal-heading">
          <div>
            {above && <small>{above}</small>}
            <h2 id="heading">{title}</h2>
          </div>
          <button className="icon" aria-label="Закрыть" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
// What each goal is about, as a picture in its field.
const PICTURES = {
  kcal: <Food of="rice" />,
  protein: <Food of="chicken" />,
  fat: <Food of="cheese" />,
  carbs: <Food of="bread" />,
  sleep: <Moon part={1} />,
  weight: <Dial kg={1} />,
  water: <Glass id="goal" full={0.7} />,
  steps: <Footprints />,
}
const Goal = ({ of, children }) => (
  <span className="goal-field">
    {PICTURES[of]}
    {children}
  </span>
)

// The norm as a plate while it is being typed, and whether its parts add up.
function GoalPlate({ typed }) {
  const [kcal, protein, fat, carbs] = ['kcal', 'protein', 'fat', 'carbs'].map((k) => read(typed[k]) ?? 0)
  const sum = Math.round(protein * 4 + fat * 9 + carbs * 4)
  return (
    <div className="goal-plate">
      <NormPlate goals={{ protein, fat, carbs }} />
      <div>
        <strong>
          {num(kcal || sum)}
          <small> ккал</small>
        </strong>
        <p aria-live="polite">
          {!sum
            ? 'Впиши БЖУ, и тарелка разделится на части.'
            : !kcal || Math.abs(sum - kcal) <= kcal * 0.05
              ? 'БЖУ и калории сходятся.'
              : `По БЖУ выходит ${num(sum)}\u00a0ккал. Поправь калории или БЖУ.`}
        </p>
      </div>
    </div>
  )
}

export function Goals({ goals, kg, norm, save }) {
  const adult = goals.about?.born && !young(goals.about)
  const [typed, type] = useState(goals)
  const [error, err] = useState(''),
    [busy, set] = useState(false)
  async function submit(e) {
    e.preventDefault()
    set(true)
    err('')
    const data = Object.fromEntries(new FormData(e.target))
    try {
      for (const k in fields)
        if (k in data) data[k] = number(data[k], fields[k], 0, 30000, { optional: true })
      data.water = number(data.water, 'Вода', 100, 20000, { optional: true, integer: true })
      data.steps = number(data.steps, 'Шаги', 1, 200000, { optional: true, integer: true })
      if (data.perWeek) data.perWeek = Number(data.perWeek)
      data.budget = number(data.budget, 'Бюджет', 1, 10_000_000, { optional: true })
      await save(data)
    } catch (ex) {
      err(ex.message)
      set(false)
    }
  }
  return (
    <form
      className="stack"
      onSubmit={submit}
      onChange={(e) => type(Object.fromEntries(new FormData(e.currentTarget)))}
    >
      <label>
        Моя цель
        <textarea
          name="goal"
          defaultValue={goals.goal}
          maxLength="500"
          placeholder="Например, ходить в зал трижды в неделю"
        />
      </label>
      {goals.week ? (
        <p>Тренировок в неделю столько, сколько дней в плане недели: {goals.perWeek}.</p>
      ) : (
        <label>
          Тренировок в неделю
          <select name="perWeek" defaultValue={goals.perWeek ?? 3}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      <button type="button" className="secondary" onClick={norm}>
        <Target />
        {young(goals.about) ? 'Данные обо мне' : 'Посчитать калории и БЖУ за меня'}
      </button>
      <p>
        {goals.about?.born
          ? 'Поля можно заполнить вручную или оставить пустыми.'
          : 'Калории и БЖУ появятся здесь, когда укажешь возраст.'}
      </p>
      {adult && <GoalPlate typed={typed} />}
      <div className="two manual-goals">
        {Object.entries(fields)
          .filter(([k]) => adult || k === 'sleep')
          .map(([k, name]) => (
            <label key={k}>
              {name}
              {/* Chromium reads "68,5" in a number field as 685. */}
              <Goal of={k}>
                <input
                  name={k}
                  inputMode="decimal"
                  maxLength={14}
                  autoComplete="off"
                  defaultValue={String(goals[k] ?? '').replace('.', ',')}
                />
              </Goal>
            </label>
          ))}
        <label>
          Вода, мл
          <Goal of="water">
            <input
              name="water"
              inputMode="numeric"
              maxLength={6}
              autoComplete="off"
              placeholder="2000"
              defaultValue={goals.water ?? ''}
            />
          </Goal>
        </label>
        <label>
          Шаги
          <Goal of="steps">
            <input
              name="steps"
              inputMode="numeric"
              autoComplete="off"
              placeholder="8000"
              defaultValue={goals.steps ?? ''}
            />
          </Goal>
        </label>
      </div>
      {adult && (
        <p>
          При силовых тренировках обычно хватает 1,4–2 г белка на кг веса
          {kg > 0 && `, при ${num(kg)} кг это ${Math.round(kg * 1.4)}–${Math.round(kg * 2)} г`}.
        </p>
      )}
      <label>
        Бюджет на еду в неделю, ₸
        <input
          name="budget"
          inputMode="decimal"
          maxLength={14}
          autoComplete="off"
          placeholder="Если хочешь считать деньги"
          defaultValue={goals.budget ?? ''}
        />
      </label>
      <ErrorMsg value={error} />
      <button disabled={busy} className="primary">
        Сохранить цели
      </button>
    </form>
  )
}
export const ErrorMsg = ({ value }) =>
  value ? (
    <div role="alert" className="error">
      {value}
    </div>
  ) : null

export function Password({ save }) {
  const [error, err] = useState(''),
    [busy, set] = useState(false)
  async function submit(e) {
    e.preventDefault()
    set(true)
    err('')
    try {
      await save(Object.fromEntries(new FormData(e.target)))
    } catch (ex) {
      err(ex.message)
      set(false)
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <label>
        Текущий пароль
        <input name="current" type="password" required maxLength={128} autoComplete="current-password" />
      </label>
      <label>
        Новый пароль
        <input
          name="password"
          type="password"
          required
          minLength={10}
          maxLength={128}
          placeholder="Не меньше 10 символов"
          autoComplete="new-password"
        />
      </label>
      <ErrorMsg value={error} />
      <button disabled={busy} className="primary">
        Сохранить пароль
      </button>
    </form>
  )
}

function OneTimeCode({ code, note, link }) {
  const [copied, mark] = useState('')
  const copy = (kind, value) => () =>
    navigator.clipboard.writeText(value).then(
      () => mark(kind),
      () => mark(''),
    )
  return (
    <div className="tip stack">
      <p>{note}</p>
      <code>{code}</code>
      <button className="secondary" onClick={copy('code', code)}>
        <Copy />
        {copied === 'code' ? 'Код скопирован' : 'Копировать код'}
      </button>
      {link && (
        <button className="secondary" onClick={copy('link', link)}>
          <Copy />
          {copied === 'link' ? 'Ссылка скопирована' : 'Копировать ссылку с кодом'}
        </button>
      )}
    </div>
  )
}

export function Privacy({ api, me, directory, reload }) {
  const { people, shares } = directory
  const [invite, setInvite] = useState(null),
    [reset, setReset] = useState(null)
  const [owner, setOwner] = useState(me.user.id),
    [selected, setViewer] = useState(null)
  const viewer =
    people.find((p) => p.id === selected && p.id !== owner)?.id ?? people.find((p) => p.id !== owner)?.id
  const [busy, set] = useState(false),
    [error, err] = useState(''),
    [message, msg] = useState('')
  const current = shares.find((p) => p.owner === owner && p.viewer === viewer)?.types || []
  const [choices, choose] = useState(current)
  const saved = JSON.stringify(current)
  useEffect(() => {
    choose(JSON.parse(saved))
  }, [owner, viewer, saved])
  useEffect(() => {
    msg('')
    err('')
  }, [owner, viewer])
  async function run(fn) {
    set(true)
    err('')
    msg('')
    try {
      await fn()
    } catch (e) {
      err(e.message)
    } finally {
      set(false)
    }
  }
  function options(except) {
    return people
      .filter((p) => p.id !== except)
      .map((p) => (
        <option key={p.id} value={p.id}>
          {p.name} (@{p.username})
        </option>
      ))
  }
  return (
    <div className="stack">
      <p>
        Доступ только для чтения. Каждый видит свой план и цели только в личном дневнике. Администратор
        управляет доступом к остальным разделам за все дни.
      </p>
      {me.user.admin ? (
        <>
          <button
            disabled={busy}
            className="primary"
            onClick={() =>
              run(async () => {
                setInvite(await api('invites', {}))
              })
            }
          >
            <UserPlus />
            Создать приглашение
          </button>
          {invite && (
            <OneTimeCode
              key={invite.invite}
              code={invite.invite}
              link={`${location.origin}/#invite=${invite.invite}`}
              note="Передай код или ссылку лично. Они действуют одни сутки для одной регистрации."
            />
          )}
          {people.length > 1 ? (
            <>
              <h3>Кто что видит</h3>
              <label>
                Чей дневник
                <select
                  disabled={busy}
                  value={owner}
                  onChange={(e) => {
                    if (e.target.value === viewer) setViewer(owner)
                    setOwner(e.target.value)
                  }}
                >
                  {options()}
                </select>
              </label>
              <button
                disabled={busy}
                className="text-btn"
                onClick={() => {
                  setOwner(viewer)
                  setViewer(owner)
                }}
              >
                <ArrowLeftRight />
                Поменять местами
              </button>
              <label>
                Кому открыт
                <select disabled={busy} value={viewer} onChange={(e) => setViewer(e.target.value)}>
                  {options(owner)}
                </select>
              </label>
              <div className="two">
                {['meals', 'sleep', 'weight', 'workouts', 'steps'].map((k) => (
                  <label key={k} className="check">
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={choices.includes(k)}
                      onChange={(e) =>
                        choose(e.target.checked ? [...choices, k] : choices.filter((x) => x !== k))
                      }
                    />
                    {labels[k]}
                  </label>
                ))}
              </div>
              <p>
                Согласуйте доступ друг с другом. Для взаимного просмотра настрой оба направления. Чтобы
                закрыть доступ, сними все отметки.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api('shares', { owner, viewer, types: choices })
                    await reload()
                    msg('Настройки обновлены')
                  })
                }
              >
                Сохранить доступ
              </button>
              {shares
                .filter((p) => p.types.length)
                .map((p) => (
                  <div key={p.owner + p.viewer} className="tip">
                    {people.find((x) => x.id === p.owner)?.name} →{' '}
                    {people.find((x) => x.id === p.viewer)?.name} ·{' '}
                    {p.types.map((k) => labels[k]).join(', ')}
                  </div>
                ))}
              <h3>Забытый пароль</h3>
              {people
                .filter((p) => p.id !== me.user.id)
                .map((p) => (
                  <button
                    key={p.id}
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const { code } = await api('resets', { user: p.id })
                        setReset({ code, name: p.name, username: p.username })
                      })
                    }
                  >
                    <KeyRound />
                    Код для сброса · {p.name}
                  </button>
                ))}
              {reset && (
                <OneTimeCode
                  key={reset.code}
                  code={reset.code}
                  note={`Передай код лично · ${reset.name}, логин ${reset.username}. Он действует одни сутки и сработает один раз.`}
                />
              )}
            </>
          ) : (
            <p>После регистрации второго участника здесь появятся настройки доступа.</p>
          )}
        </>
      ) : (
        people
          .filter((p) => p.id !== me.user.id)
          .map((p) => (
            <div className="tip" key={p.id}>
              {p.name} · {p.types.map((k) => labels[k]).join(', ')}
            </div>
          ))
      )}
      <ErrorMsg value={error} />
      {message && <p role="status">{message}</p>}
    </div>
  )
}

// Questions worth asking, different for every goal. A tap writes one into the field.
const QUESTIONS = {
  lose: ['Что съесть вечером?', 'Почему вес стоит?', 'Не мало ли я ем?', 'Составь план на неделю'],
  gain: ['Хватает ли белка?', 'Почему вес не растёт?', 'Какие мышцы отстают?', 'Составь план на неделю'],
  keep: ['Что съесть вечером?', 'Чего мне не хватает?', 'Как прошла неделя?', 'Составь план на неделю'],
}

export function Assistant({ date, api, aim, configured, connect, plan, onAdded, toWeek, close }) {
  const [mode, setMode] = useState(plan ? 'plan' : 'coach'),
    [text, input] = useState(''),
    [answer, result] = useState(''),
    [tasks, draft] = useState([]),
    [busy, set] = useState(false),
    [error, err] = useState('')
  const requestId = useRef(null)
  const planning = mode === 'plan'
  // An answer with a plan can go straight into the week.
  const week = !planning && !busy && readWeek(answer).days.some((d) => d.lifts.length)
  function update(i, changes) {
    draft(tasks.map((t, j) => (i === j ? { ...t, ...changes } : t)))
  }
  async function ask(e) {
    e.preventDefault()
    err('')
    set(true)
    result('')
    draft([])
    try {
      const r = await api('ai', { mode, date, text })
      result(r.answer || r.note || 'Проверь план перед сохранением.')
      requestId.current = crypto.randomUUID()
      draft((r.tasks || []).map((t) => ({ ...t, date: shift(date, t.offset) })))
    } catch (ex) {
      err(ex.message)
    } finally {
      set(false)
    }
  }
  async function apply() {
    set(true)
    err('')
    try {
      await api('plan', {
        requestId: requestId.current,
        tasks: tasks.map((t) => ({ date: t.date, name: t.name.trim() })),
      })
      onAdded()
      close()
    } catch (e) {
      err(e.message)
    } finally {
      set(false)
    }
  }
  return (
    <div className="stack">
      <div className="tabs">
        {[
          ['coach', 'Разбор дня'],
          ['plan', 'Список дел'],
        ].map(([m, n]) => (
          <button
            key={m}
            disabled={busy}
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m)
              draft([])
              result('')
              err('')
              input('')
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <form className="stack" onSubmit={ask}>
        {configured && !planning && (
          <div className="questions" role="group" aria-label="Готовые вопросы">
            {(QUESTIONS[aim] ?? QUESTIONS.keep).map((question) => (
              <button
                type="button"
                key={question}
                aria-pressed={text === question}
                disabled={busy}
                onClick={() => input(question)}
              >
                {question}
              </button>
            ))}
          </div>
        )}
        <label>
          {planning ? 'Дела с ' + fmt(date) : 'Вопрос за ' + fmt(date)}
          <textarea
            value={text}
            onChange={(e) => input(e.target.value)}
            rows={planning ? 5 : 3}
            maxLength={planning ? 2000 : 600}
            required={planning}
            placeholder={
              planning
                ? 'Разминка 10 минут\nТяга блока 3 × 12\nРастяжка'
                : 'Составь план на вт, чт и сб или разбери мой день'
            }
          />
        </label>
        <p>
          {configured
            ? planning
              ? 'Текст плана и выбранная дата отправятся в Claude. Изменения появятся после подтверждения.'
              : 'В Claude отправятся вопрос, твои цели и сводка за 14 дней, включая шаги и личные задачи. Чужие дневники не используются.'
            : planning
              ? 'Локальный режим. Напиши по одному пункту на строку, до 14 строк. Даты можно поменять.'
              : 'Claude не подключён. Доступна сводка по дневнику без отправки в ИИ.'}
        </p>
        {connect && (
          <button type="button" className="secondary" onClick={connect}>
            <KeyRound />
            Подключить Claude
          </button>
        )}
        <button className="primary" disabled={busy}>
          {busy
            ? 'Обрабатываю…'
            : planning
              ? 'Разобрать список'
              : configured
                ? 'Спросить Claude'
                : 'Показать сводку'}
          <ArrowRight />
        </button>
      </form>
      {answer && (
        <div className="tip answer" role="status">
          {answer}
        </div>
      )}
      {week && (
        <button className="primary" onClick={() => toWeek(answer)}>
          <CalendarRange />
          Поставить в план недели
        </button>
      )}
      {!planning && !week && (
        <button className="secondary" onClick={() => toWeek()}>
          <CalendarRange />
          Составить или вставить план недели
        </button>
      )}
      {tasks.map((t, i) => (
        <div className="draft" key={i}>
          <input
            aria-label={'Пункт ' + (i + 1)}
            maxLength={240}
            value={t.name}
            onChange={(e) => update(i, { name: e.target.value })}
          />
          <input
            type="date"
            aria-label={'Дата ' + (i + 1)}
            value={t.date}
            onChange={(e) => update(i, { date: e.target.value })}
          />
          <button
            className="icon"
            aria-label="Убрать из плана"
            onClick={() => draft(tasks.filter((_, j) => i !== j))}
          >
            <X />
          </button>
        </div>
      ))}
      <ErrorMsg value={error} />
      {tasks.length > 0 && (
        <button
          className="primary"
          disabled={busy || tasks.some((t) => !t.name.trim() || !t.date)}
          onClick={apply}
        >
          <CalendarPlus />
          Добавить в календарь · {tasks.length}
        </button>
      )}
    </div>
  )
}
