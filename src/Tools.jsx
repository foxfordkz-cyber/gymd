import React, { useState, useLayoutEffect, useRef } from 'react'
import { X, ChevronLeft, Footprints, Target } from 'lucide-react'
import { fields, num } from './day'
import { read } from './Drag'
import Fence from './Fence'
import { Food } from './foodArt'
import { number } from './nutrition'
import { Dial, Glass, Moon, NormPlate } from './Scenes'
import { young } from './norms'

// `full` takes the whole phone screen, the rest rise from the bottom edge. `back` leads one step back
// inside the sheet, the back button of the phone does the same. A window over another one brings its own `id`.
export function Modal({ title, above, full, back, close, id = 'heading', children }) {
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
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        ;(back ?? close)()
      }}
      // Two steps back without a tap between them: the browser closes the dialog itself, unasked.
      onClose={(e) => e.target === ref.current && close()}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="inner">
        <div className="modal-heading">
          {back && (
            <button className="icon modal-back" aria-label="Назад" onClick={back}>
              <ChevronLeft />
            </button>
          )}
          <div>
            {above && <small>{above}</small>}
            <h2 id={id}>{title}</h2>
          </div>
          <button className="icon" aria-label="Закрыть" onClick={close}>
            <X />
          </button>
        </div>
        <Fence>{children}</Fence>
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
