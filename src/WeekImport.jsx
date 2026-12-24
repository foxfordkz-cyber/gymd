import React, { useRef, useState } from 'react'
import { CalendarCheck, Check, ChevronLeft, ClipboardPaste, Copy, Sparkles, X } from 'lucide-react'
import NameField from './NameField'
import CourseSetup from './CourseSetup'
import Thumb from './Thumb'
import { ErrorMsg } from './Tools'
import { DayKeys, firstChoice } from './WeekPlan'
import { findExercise } from './catalog'
import { readCourse } from './courseText'
import { num } from './day'
import { outfit } from './gear.js'
import { visibleGoals } from './norms'
import { Outfit } from './outfit'
import { latestWeight } from './weight'
import { plural } from './gym'
import { inDiaryWords } from './kazakhPlan'
import { PartThumb } from './Part'
import { exercises, joinThings } from './parts'
import { amount, dayList, plannedDays, trainingsOn } from './schedule'
import { MAX_TEXT, askWeek, readWeek, spread, weekFrom } from './weekText'

const TOO_LONG =
  'Текст длиннее 20 000 знаков или 1000 строк. Прочитано только начало, остальное вставь отдельно.'

const Tick = ({ on, change, children }) => (
  <button type="button" className="option" role="checkbox" aria-checked={on} onClick={() => change(!on)}>
    <span>{on && <Check />}</span>
    <div>{children}</div>
  </button>
)

// Nothing of the pasted text goes away without a word.
const Lines = ({ title, list }) =>
  list.length > 0 && (
    <details className="card fold">
      <summary>{title}</summary>
      <ul className="skipped">
        {list.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
    </details>
  )

// What was understood. Every training can go to any weekday before it is saved.
function Preview({ goals, found, today, kg, save, back, again }) {
  const [rows, setRows] = useState(() => spread(found.days, goals)),
    [things, pickThings] = useState(found.things),
    [withNorm, takeNorm] = useState(true),
    // One pasted training joins the others. A text that names several days is a whole program and
    // takes their place.
    [keep, setKeep] = useState(found.days.length === 1 && found.days[0].days.length < 2),
    [error, err] = useState(''),
    [busy, lock] = useState(false)
  const { skipped = [], unread = [], whole = true, note } = found
  // The new plan says whether it is done with iron, not the one that it replaces.
  const look = outfit({ week: rows }, [], today)
  const norm =
    found.norm && goals.about?.born && visibleGoals({ ...goals, ...found.norm }, kg, today).kcal
      ? found.norm
      : null
  const change = (i, values) => setRows(rows.map((r, j) => (i === j ? { ...r, ...values } : r)))
  // One weekday holds one training, so a chosen day leaves the training that had it.
  const move = (i, chosen) =>
    setRows(
      rows.map((r, j) =>
        i === j ? { ...r, days: chosen } : { ...r, days: r.days.filter((d) => !chosen.includes(d)) },
      ),
    )
  const used = rows.flatMap((r) => r.days)
  const others = plannedDays(goals).filter((d) => !used.includes(d))
  const nameless = rows.some((r) => r.days.length && !r.name.trim())
  async function submit() {
    lock(true)
    err('')
    try {
      const chosen = {
        days: rows.map((r) => ({ ...r, name: r.name.trim() })),
        things,
        norm: withNorm ? norm : null,
      }
      await save(weekFrom(goals, chosen, keep && others.length > 0, today, () => crypto.randomUUID()))
    } catch (e) {
      err(e.message)
      lock(false)
    }
  }
  return (
    <div className="stack week-import">
      <button type="button" className="back" onClick={back}>
        <ChevronLeft />
        Другой текст
      </button>
      {note && <div className="tip">{note}</div>}
      {!whole && <div className="tip">{TOO_LONG}</div>}
      <p>Поставь тренировки на любые дни. Подходы и порядок потом меняются в плане.</p>
      {rows.map((row, i) => (
        <section className="card import-day" key={i}>
          <NameField
            aria-label={'Название тренировки ' + (i + 1)}
            maxLength={40}
            value={row.name}
            change={(name) => change(i, { name })}
          />
          <p>Отметь все дни, когда её делать.</p>
          <DayKeys
            label={'Дни для тренировки ' + (i + 1)}
            chosen={row.days}
            change={(chosen) => move(i, chosen)}
          />
          {!row.days.length && (
            <p>
              {others.length === 7
                ? 'Все дни заняты. Выбери, какую тренировку заменить.'
                : 'Без дня тренировка в план не попадёт.'}
            </p>
          )}
          {trainingsOn(goals.week, row.days) && (
            <p className="replaced">Встанет вместо старой: {trainingsOn(goals.week, row.days)}.</p>
          )}
          <ul>
            {row.lifts.map((lift) => (
              <li key={lift.name}>
                {lift.part ? (
                  <PartThumb kind={lift.part} name={lift.name} />
                ) : (
                  <Outfit value={look}>
                    <Thumb item={findExercise(lift.name)} name={lift.name} />
                  </Outfit>
                )}
                <span>
                  {lift.name}
                  <b>{amount(lift)}</b>
                  {lift.said && (
                    <small>В плане {lift.said.replaceAll(' ', '\u00a0')}, а здесь время</small>
                  )}
                  {lift.part && lift.note && <small className="part-about">{lift.note}</small>}
                </span>
                <button
                  type="button"
                  className="icon"
                  aria-label={'Убрать · ' + lift.name}
                  onClick={() => change(i, { lifts: row.lifts.filter((l) => l !== lift) })}
                >
                  <X />
                </button>
                {!lift.part && lift.note && <p className="lift-advice">{lift.note}</p>}
              </li>
            ))}
          </ul>
          {!exercises(row.lifts).length && <p>Занятие без упражнений.</p>}
        </section>
      ))}
      {(found.things.length > 0 || norm || others.length > 0) && (
        <section className="card options">
          {found.things.map((thing) => (
            <Tick
              key={thing.name}
              on={things.includes(thing)}
              change={(on) => pickThings(on ? [...things, thing] : things.filter((t) => t !== thing))}
            >
              {thing.name}
              <small>Дело, {dayList(thing.days)}</small>
            </Tick>
          ))}
          {norm && (
            <Tick on={withNorm} change={takeNorm}>
              Норма {num(norm.kcal)} ккал
              <small>
                {[
                  norm.protein && `белки ${norm.protein}`,
                  norm.fat && `жиры ${norm.fat}`,
                  norm.carbs && `углеводы ${norm.carbs}`,
                ]
                  .filter(Boolean)
                  .join(', ') || 'БЖУ останутся прежними'}
              </small>
            </Tick>
          )}
          {others.length > 0 && (
            <Tick on={keep} change={setKeep}>
              Оставить старые тренировки
              <small>
                {keep ? 'Останутся: ' : 'Уйдут из плана: '}
                {trainingsOn(goals.week, others)}
              </small>
            </Tick>
          )}
        </section>
      )}
      <Lines title={`Не вошло в план строк: ${skipped.length}`} list={skipped} />
      <Lines title={`Слова вокруг плана, строк: ${unread.length}`} list={unread} />
      {again}
      <ErrorMsg value={error} />
      <div className="lift-save">
        <button
          type="button"
          className="primary"
          disabled={busy || !used.length || nameless}
          onClick={submit}
        >
          <CalendarCheck />
          {nameless
            ? 'Назови тренировку'
            : used.length
              ? `Поставить в неделю · ${used.length} ${plural(used.length, 'день', 'дня', 'дней')}`
              : 'Выбери хотя бы один день'}
        </button>
      </div>
    </div>
  )
}

// A plan from any AI: the request with everything the diary knows goes out, the answer comes back.
export default function WeekImport({ goals, items, today, api, configured, initial, save }) {
  const read = (text) => {
    // A plan that changes from week to week, or that has a treadmill with stages, comes first.
    const course = readCourse(text, today)
    if (course) return { course }
    const found = readWeek(text)
    return found.days.length ? inDiaryWords(found) : null
  }
  const [text, input] = useState(initial ?? ''),
    [found, show] = useState(() => (initial ? read(initial) : null)),
    [choice, choose] = useState(() => firstChoice(goals)),
    [wish, want] = useState(''),
    [copied, mark] = useState(false),
    [error, err] = useState(''),
    [busy, lock] = useState('')
  const field = useRef(null)
  const request = askWeek({ goals, items, date: today, ...choice, wish })
  const pick = (values) => {
    choose({ ...choice, ...values })
    mark(false)
  }
  function take(value) {
    input(value)
    err('')
    const plan = read(value)
    if (plan) show(plan)
    else if (!readWeek(value).whole) err(TOO_LONG)
    else err('Не нашёл здесь тренировок. Нужны строки вроде «Вторник: Ноги» и «Приседания 3x8».')
  }
  async function copy() {
    err('')
    try {
      await navigator.clipboard.writeText(request)
      mark(true)
    } catch {
      err('Браузер не дал скопировать. Открой «Что в запросе» и скопируй текст оттуда.')
    }
  }
  async function paste() {
    try {
      const value = await navigator.clipboard.readText()
      if (value.trim()) take(value)
      else err('Буфер пуст. Сначала скопируй ответ своей ИИ.')
    } catch {
      err('Браузер не дал прочитать буфер. Вставь ответ в поле.')
      field.current?.focus()
    }
  }
  // `source` is a ready plan to read or a wish to make one from.
  async function askClaude(source, kind) {
    lock(kind)
    err('')
    try {
      const { days, place } = choice
      const answer = await api('ai', {
        mode: 'week',
        date: today,
        text: source.slice(0, 6000),
        days,
        place,
      })
      if (!answer.days.length)
        throw Error(answer.note || 'План не получился. Опиши подробнее, чего хочешь.')
      show(inDiaryWords(joinThings({ ...answer, norm: readWeek(source).norm, claude: true })))
    } catch (e) {
      err(e.message)
    } finally {
      lock('')
    }
  }
  const sent = (
    <p>
      В Claude отправятся текст, твои цели и сводка за 14 дней, включая вес, сон, самочувствие, еду и
      личные задачи. Чужие дневники не используются.
    </p>
  )
  if (found?.course) {
    const { skipped, unread } = found.course
    return (
      <CourseSetup goals={goals} found={found.course} today={today} save={save} back={() => show(null)}>
        <Lines title={`Не вошло в план строк: ${skipped.length}`} list={skipped} />
        <Lines title={`Слова вокруг плана, строк: ${unread.length}`} list={unread} />
      </CourseSetup>
    )
  }
  if (found)
    return (
      <Preview
        key={found.claude ? 'claude' : 'text'}
        goals={goals}
        found={found}
        kg={latestWeight(items, today)?.kg}
        today={today}
        save={save}
        back={() => {
          show(null)
          err('')
        }}
        again={
          configured && !found.claude && found.skipped.length > 0 ? (
            <>
              <button
                type="button"
                className="secondary"
                disabled={!!busy}
                onClick={() => askClaude(text, 'text')}
              >
                <Sparkles />
                {busy ? 'Разбираю…' : 'Разобрать через Claude'}
              </button>
              {sent}
              <ErrorMsg value={error} />
            </>
          ) : null
        }
      />
    )
  return (
    <div className="stack week-import">
      <section className="card import-step">
        <h3>1. Попроси план</h3>
        <DayKeys label="Дни тренировок" chosen={choice.days} change={(days) => pick({ days })} />
        <div className="tabs" role="group" aria-label="Где тренируешься">
          {[
            ['gym', 'В зале'],
            ['home', 'Дома'],
          ].map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={choice.place === id}
              onClick={() => pick({ place: id })}
            >
              {name}
            </button>
          ))}
        </div>
        <label>
          Пожелания, если есть
          <textarea
            rows={2}
            maxLength={600}
            value={wish}
            placeholder="Упор на грудь, до часа, колено не нагружать"
            onChange={(e) => {
              want(e.target.value)
              mark(false)
            }}
            onPaste={(e) => {
              // Who already has a plan may paste it into the first field.
              const value = e.clipboardData.getData('text/plain')
              const plan = /\n/.test(value) && read(value)
              if (!(plan && (plan.course || plan.days.some((day) => day.lifts.length)))) return
              e.preventDefault()
              take(value)
            }}
          />
        </label>
        {configured && (
          <button
            type="button"
            className="primary"
            disabled={!!busy || !choice.days.length}
            onClick={() => askClaude(wish, 'wish')}
          >
            <Sparkles />
            {busy === 'wish' ? 'Составляю, это до минуты…' : 'Составить через Claude здесь'}
          </button>
        )}
        {configured && sent}
        <button type="button" className={configured ? 'secondary' : 'primary'} onClick={copy}>
          {copied ? <Check /> : <Copy />}
          {copied ? 'Скопировано' : 'Скопировать запрос для ИИ'}
        </button>
        <div role="status">
          {copied && <p>Вставь его в ChatGPT, Claude, Gemini или другую ИИ. Потом скопируй ответ.</p>}
        </div>
        <details className="fold request">
          <summary>Что в запросе</summary>
          <p>Твои данные из дневника. Сам этот текст уйдёт, только если вставить его в чат.</p>
          <pre tabIndex={0}>{request}</pre>
        </details>
      </section>
      <section className="card import-step">
        <h3>2. Вставь ответ</h3>
        <button type="button" className="secondary" onClick={paste}>
          <ClipboardPaste />
          Вставить из буфера
        </button>
        <label>
          Или любой план текстом
          <textarea
            ref={field}
            rows={5}
            maxLength={MAX_TEXT}
            value={text}
            placeholder={'Вторник: Ноги\nПриседания 3x8\nЖим ногами 3x12'}
            onChange={(e) => input(e.target.value)}
            onPaste={(e) => {
              // A whole plan pasted into the empty field is read at once.
              const value = e.clipboardData.getData('text/plain')
              if (text.trim() || !read(value)) return
              e.preventDefault()
              take(value)
            }}
          />
        </label>
        <ErrorMsg value={error} />
        {text.trim() && (
          <button type="button" className="primary" disabled={!!busy} onClick={() => take(text)}>
            Разобрать план
          </button>
        )}
        {configured && text.trim() && error && (
          <button
            type="button"
            className="secondary"
            disabled={!!busy}
            onClick={() => askClaude(text, 'text')}
          >
            <Sparkles />
            {busy === 'text' ? 'Разбираю…' : 'Разобрать через Claude'}
          </button>
        )}
        {configured && text.trim() && error && sent}
      </section>
    </div>
  )
}
