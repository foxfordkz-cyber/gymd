import React, { useEffect, useRef, useState } from 'react'
import {
  Camera,
  Check,
  Clock3,
  CookingPot,
  ImagePlus,
  LoaderCircle,
  PencilLine,
  Sparkles,
  X,
} from 'lucide-react'
import {
  estimateDraft,
  frequentMeals,
  makeEntry,
  mealDraft,
  mealNow,
  mealPrice,
  mealRequest,
  mealTotals,
  measures,
} from './nutrition.js'
import NameField from './NameField'
import { SleepDrag, WeightDrag, usualNight } from './Drag'
import Builder from './Builder'
import PackScanner, { PackCard, ScanButton } from './PackScanner'
import { validPack } from './barcode'
import { newPacks, useWords } from './useWords'
import { iso } from './day'
import { dayName, mealsOf, otherDay } from './mealGroups'
import { fromPlate, mealOf, nameOf } from './plateFoods'
import { DayKeys } from './WeekPlan'
import './editor.css'

const fmt = (n) => n.toLocaleString('ru', { maximumFractionDigits: 2 })
const meals = ['Завтрак', 'Обед', 'Ужин', 'Перекус']
async function preparePhoto(file) {
  if (file.size > 20 * 1024 * 1024) throw new Error('Выберите фото до 20 МБ.')
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) {
    throw new Error('Выберите фотографию в формате JPEG, PNG или WebP.')
  }
  const img = new Image()
  const url = URL.createObjectURL(file)
  try {
    img.src = url
    await img.decode()
    const resize = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * resize))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * resize))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    for (const q of [0.86, 0.68, 0.5]) {
      const image = canvas.toDataURL('image/jpeg', q)
      if (image.startsWith('data:image/jpeg;base64,') && image.length < 1_300_000) return image
    }
  } catch {
    throw new Error('Не удалось открыть снимок. Попробуйте сохранить его как JPEG.')
  } finally {
    URL.revokeObjectURL(url)
  }
  throw new Error('Не получилось сжать фото. Выберите другой снимок.')
}

function MealEstimate({
  onPick,
  api,
  date,
  configured,
  connect,
  setError,
  busy,
  setBusy,
  manual,
  write,
  draft,
  change,
}) {
  const { file, text, weight } = draft
  const [prepared, setPrepared] = useState(null)
  const image = prepared?.file === file ? prepared?.image : ''
  const loading = !!file && !image

  // No network here. A File may come from the dashboard camera or either
  // picker below. Discard late decodes if the user retakes or clears the photo.
  useEffect(() => {
    let current = true
    setPrepared(null)
    if (!file) return
    preparePhoto(file).then(
      (jpeg) => {
        if (current) setPrepared({ file, image: jpeg })
      },
      (err) => {
        if (!current) return
        change((prev) => ({ ...prev, file: null }))
        setError(err.message)
      },
    )
    return () => {
      current = false
    }
  }, [file, change, setError])

  function choose(e) {
    const next = e.target.files?.[0]
    e.target.value = ''
    if (next) {
      setError('')
      change((prev) => ({ ...prev, file: next }))
    }
  }

  async function estimate() {
    if (!configured || loading || busy) return
    setError('')
    try {
      const { measured, payload } = mealRequest({ configured, date, text, image, weight })
      setBusy('ai')
      const result = await api('ai', payload)
      onPick(estimateDraft(result.meal, measured), result.note || 'Проверьте размер порции и состав.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      {file && (
        <div className="ge-photo">
          {loading ? (
            <span role="status">
              <LoaderCircle className="ge-spin" size={20} /> Готовим снимок…
            </span>
          ) : (
            <img src={image} alt="Блюдо перед отправкой" />
          )}
          <button
            type="button"
            aria-label="Убрать снимок"
            onClick={() => change((prev) => ({ ...prev, file: null }))}
          >
            <X size={20} />
          </button>
        </div>
      )}
      {!configured ? (
        <div className="ge-note" role="status">
          <strong>
            <Camera size={18} />
            Оценка по фото выключена
          </strong>
          <p>
            {connect
              ? 'Добавь ключ Claude, чтобы оценивать еду по фото. '
              : 'Администратор ещё не подключил Claude. '}
            Фото никуда не отправляется. БЖУ можно указать с упаковки, калории посчитаются автоматически.
          </p>
          {connect && (
            <button type="button" className="secondary" onClick={connect}>
              Подключить Claude
            </button>
          )}
          <button type="button" className="secondary" onClick={manual}>
            Ввести вручную
          </button>
          <button type="button" className="primary" onClick={write}>
            Написать словами
          </button>
        </div>
      ) : (
        <>
          <div className={'ge-pickers' + (file ? ' ge-retake' : '')}>
            <label className="ge-upload ge-camera">
              <Camera size={24} />
              {file ? 'Переснять' : 'Снять фото'}
              <input type="file" accept="image/*" capture="environment" onChange={choose} />
            </label>
            <label className="ge-upload">
              <ImagePlus size={24} />
              Из галереи
              <input type="file" accept="image/*" onChange={choose} />
            </label>
          </div>
          <label className="ge-label">
            Вес порции, г
            <input
              inputMode="decimal"
              name="portionWeight"
              value={weight}
              maxLength={12}
              autoComplete="off"
              enterKeyHint="next"
              placeholder="Если взвесили"
              onChange={(e) => change({ ...draft, weight: e.target.value })}
            />
          </label>
          <label className="ge-label">
            Блюдо и добавки
            <textarea
              rows="2"
              maxLength={560}
              value={text}
              onChange={(e) => change({ ...draft, text: e.target.value })}
              placeholder="Омлет из двух яиц, сыр и ложка масла"
            />
          </label>
          <p className="ge-help">
            Можно без фото. {image ? 'Снимок и описание отправятся' : 'Описание отправится'} в Claude
            только по кнопке. Фото не сохраняется в дневнике.
          </p>
          <button
            type="button"
            className="primary ge-send"
            disabled={loading || (!text.trim() && !image)}
            onClick={estimate}
          >
            {busy === 'ai' ? <LoaderCircle className="ge-spin" size={18} /> : <Sparkles size={18} />}
            {busy === 'ai' ? 'Оцениваем порцию…' : 'Отправить в Claude'}
          </button>
        </>
      )}
    </>
  )
}

function Portion({ values, basis, setBasis, field, autoCalories, estimate, fieldWeight }) {
  let totals, cost
  try {
    totals = mealTotals(values, basis)
    cost = mealPrice(values, basis)
  } catch {
    /* Show validation at submit. */
  }
  const previous = Number(values.originalGrams || 0)
  const hasLabel = String(values.kcal ?? '').trim() !== ''
  const suspicious = totals?.grams && totals.protein + totals.fat + totals.carbs > totals.grams + 2
  const options = [
    { id: 0, label: 'За порцию' },
    { id: 100, label: 'На 100 г' },
  ]
  if (previous && previous !== 100) options.push({ id: previous, label: 'На ' + fmt(previous) + ' г' })
  const macros = (
    <div className="ge-row">
      {field('protein', 'Белки, г')}
      {field('fat', 'Жиры, г')}
      {field('carbs', 'Углеводы, г')}
    </div>
  )
  const summary = (
    <div className="ge-total" aria-live="polite" aria-atomic="true">
      <div className="ge-energy">
        <span>{totals?.grams ? 'За ' + fmt(totals.grams) + ' г' : 'За порцию'}</span>
        <strong>
          {totals ? (
            <>
              {fmt(totals.kcal)} <small>ккал</small>
            </>
          ) : (
            '—'
          )}
        </strong>
      </div>
      {cost > 0 && (
        <div className="ge-energy">
          <span>Стоит</span>
          <strong>
            {fmt(cost)} <small>₸</small>
          </strong>
        </div>
      )}
      {totals ? (
        <div className="ge-macros">
          <div>
            Белки<strong>{fmt(totals.protein)} г</strong>
          </div>
          <div>
            Жиры<strong>{fmt(totals.fat)} г</strong>
          </div>
          <div>
            Углеводы<strong>{fmt(totals.carbs)} г</strong>
          </div>
        </div>
      ) : (
        <small>Введите {basis ? 'вес и ' : ''}БЖУ</small>
      )}
    </div>
  )
  const energyField = field('kcal', basis ? 'ккал на ' + fmt(basis) + ' г' : 'Калории, ккал', {
    placeholder: values.label ? 'С упаковки' : 'Авто по БЖУ',
  })
  const gramsField = field('grams', 'Вес порции, г', {
    placeholder: basis ? 'Обязательно' : 'По желанию',
  })
  const priceField = field(
    'price',
    basis && basis === previous ? 'Цена за ' + fmt(basis) + ' г, ₸' : 'Цена порции, ₸',
    { placeholder: 'Если хочешь считать деньги' },
  )
  const energyHelp = (
    <div className="ge-help">
      {hasLabel ? (
        <>
          Калории заданы вручную.{' '}
          <button type="button" onClick={autoCalories}>
            Пересчитать по БЖУ
          </button>
        </>
      ) : (
        'Без ккал с упаковки считаем по БЖУ — 4, 9 и 4 ккал на грамм. Если нутриента нет, укажите 0.'
      )}
    </div>
  )
  return (
    <>
      {estimate ? (
        <>
          <div className="ge-adjust">
            {gramsField}
            <button
              type="button"
              onClick={() => fieldWeight(previous / 2)}
              aria-label="Половина исходной порции"
            >
              ½
            </button>
            <button type="button" onClick={() => fieldWeight(previous)} aria-label="Исходная порция">
              1×
            </button>
            <button
              type="button"
              disabled={previous * 2 > 10000}
              onClick={() => fieldWeight(previous * 2)}
              aria-label="Двойная порция"
            >
              2×
            </button>
          </div>
          <p className="ge-help">
            Оценка для {fmt(previous)} г. Меняйте вес — БЖУ и калории пересчитаются пропорционально.
          </p>
          {priceField}
          {summary}
          <details className="ge-details">
            <summary>Уточнить БЖУ на {fmt(previous)} г</summary>
            <div className="ge-details-body">
              {macros}
              {energyField}
              {energyHelp}
            </div>
          </details>
          <details className="ge-details">
            <summary>Как Claude оценил порцию</summary>
            <p>{estimate}</p>
          </details>
        </>
      ) : (
        <>
          {values.label ? (
            <strong>Пищевая ценность на 100 г</strong>
          ) : (
            <div className="ge-portion">
              <span>Пищевая ценность</span>
              <div className="ge-pills" role="group" aria-label="База расчёта">
                {options.map(({ id, label }) => (
                  <button
                    type="button"
                    aria-pressed={basis === id}
                    key={id}
                    onClick={() => setBasis(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="ge-row">
            {gramsField}
            {energyField}
          </div>
          {macros}
          {!values.label && energyHelp}
          {priceField}
          {summary}
        </>
      )}
      {suspicious ? (
        <p className="ge-error" role="status">
          Сумма БЖУ больше массы порции. Проверьте вес и единицы измерения.
        </p>
      ) : null}
    </>
  )
}

export default function Editor({
  type,
  date,
  initial,
  recent = [],
  onSave,
  onCancel,
  api,
  configured = false,
  connect,
  photoFirst = false,
  // Starts from the foods, not from the numbers of a label.
  plate = false,
  // The sentence that was written on the page.
  said = '',
  // What is already eaten that day and the goals.
  day = null,
  // The goal of the sleep or the weight.
  aim = null,
  online = true,
  photoFile = null,
  // Opens the tape measurements at once.
  tape = false,
  // The weekly habit being changed.
  habit = null,
}) {
  const isMeal = type === 'meals'
  const [mode, setMode] = useState(() =>
    isMeal && (plate || fromPlate(initial)) ? 'plate' : photoFirst && !initial ? 'photo' : 'manual',
  )
  const [items, putItems] = useState(() => (isMeal && fromPlate(initial) ? initial.parts : []))
  // The name of the plate follows the foods until the person writes another one.
  const [title, setTitle] = useState(() =>
    items.length && initial.name !== nameOf(items) ? initial.name : null,
  )
  const [values, setValues] = useState(() => {
    if (type === 'sleep') {
      const mins = Math.round((initial?.hours || 0) * 60)
      return mins ? { h: Math.floor(mins / 60), m: mins % 60 } : {}
    }
    if (isMeal)
      return { meal: mealNow(), ...(initial && mealDraft(initial)), originalGrams: initial?.grams }
    return initial || {}
  })
  const [basis, setBasis] = useState(isMeal ? initial?.grams || 0 : 0)
  const [draft, change] = useState(() => ({ file: photoFile, text: '', weight: '' }))
  const [estimate, setEstimate] = useState('')
  const [scanning, scan] = useState(false)
  function openScanner() {
    setError('')
    scan(true)
  }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  function changePlate(next) {
    const rows = typeof next === 'function' ? next(items) : next
    putItems(rows)
    if (!rows.length) setTitle(null)
    setError('')
  }
  const words = useWords({
    ...{ items, change: changePlate, recent, date, day, api, setBusy, setError, said },
    meal: values.meal,
  })
  // One sentence can hold several meals and tell about yesterday. `there` is the answer for the day.
  const [there, setThere] = useState(null)
  const page = { date, today: iso(), meal: values.meal, there: there ?? true }
  const groups = mealsOf(items, page)
  const other = otherDay(items, page)
  const ids = useRef({})
  const meal = groups.length === 1 ? groups[0].meal : values.meal
  const choices = isMeal ? frequentMeals(recent) : []
  const editing = !!initial?.id || !!habit
  // Weekdays on which the thing to do comes back. None means only this day.
  const [repeat, setRepeat] = useState(habit?.days ?? [])
  const [open] = useState(tape || Object.keys(measures).some((key) => initial?.[key] != null))

  function update(key, value) {
    // Another dish is made of other foods.
    if (isMeal && key === 'name' && items.length) setTitle(value)
    setValues((v) => ({ ...v, [key]: value, ...(isMeal && key === 'name' ? { parts: undefined } : {}) }))
    setError('')
  }

  function switchMode(next) {
    if (mode === 'plate' && next === 'manual') {
      const made = mealOf(items)
      if (made.grams > 0) {
        setEstimate('')
        setBasis(made.grams)
        setValues((v) => ({
          ...v,
          ...made,
          label: undefined,
          name: title?.trim() || nameOf(items),
          originalGrams: made.grams,
        }))
      } else if (values.parts?.length) {
        setBasis(0)
        setValues({ meal: values.meal })
      }
    }
    setMode(next)
    setError('')
  }

  function pick(item, note) {
    if (fromPlate(item)) {
      putItems(item.parts)
      setTitle(item.name === nameOf(item.parts) ? null : item.name)
      setValues((v) => ({ ...v, price: item.price ?? v.price }))
      switchMode('plate')
      return
    }
    const originalGrams = item.originalGrams ?? item.grams
    setBasis(originalGrams || 0)
    setValues({ ...item, price: item.price ?? values.price, meal: values.meal, originalGrams })
    setEstimate(note || '')
    switchMode('manual')
  }

  const writes = mode === 'manual' || mode === 'plate'

  function field(key, label, options = {}) {
    const text = key === 'name'
    const int = ['h', 'm', 'sets', 'reps'].includes(key)
    return (
      <label className="ge-label">
        {label}
        <input
          type="text"
          inputMode={text ? 'text' : int ? 'numeric' : 'decimal'}
          maxLength={text ? (type === 'tasks' ? 240 : 120) : 14}
          autoComplete="off"
          name={key}
          value={
            typeof values[key] === 'number' ? String(values[key]).replace('.', ',') : (values[key] ?? '')
          }
          onChange={(e) => update(key, e.target.value)}
          {...options}
        />
      </label>
    )
  }

  async function submit(event) {
    event.preventDefault()
    if (busy || (isMeal && !writes)) return
    setError('')
    try {
      const onPlate = isMeal && mode === 'plate'
      // A sentence that nobody has read yet is read first. Only the next tap saves.
      if (onPlate && words.text.trim()) return words.read()
      const made = onPlate && mealOf(items)
      if (onPlate && !(made.grams > 0)) throw new Error('Положи на тарелку хотя бы один продукт.')
      if (onPlate && other && there == null) throw new Error('Выбери, на какой день записать.')
      if (onPlate && groups.length > 1) return await saveAll()
      const entry = onPlate
        ? makeEntry(type, groups[0].date, {
            ...made,
            name: title?.trim() || nameOf(items),
            meal,
            price: values.price,
          })
        : makeEntry(type, date, values, basis)
      const labels = onPlate && newPacks(items)
      if (labels) entry.pack = labels
      if (habit && !repeat.length) throw new Error('Выбери дни недели или удали дело.')
      setBusy('save')
      if (!onPlate && isMeal && values.label) {
        if (!String(values.kcal ?? '').trim()) throw Error('Впиши калории на 100 г с упаковки.')
        const pack = {
          ...mealTotals(values),
          code: values.label.code,
          name: entry.name,
        }
        if (!validPack(pack))
          throw Error(
            'Проверь название и данные на 100 г. До 950 ккал, каждого нутриента до 100 г, вместе до 105 г.',
          )
        entry.pack = pack
      }
      await onSave(entry, repeat)
    } catch (err) {
      setError(err.message || 'Запись не сохранилась. Попробуйте ещё раз.')
    } finally {
      setBusy('')
    }
  }

  // Every meal of the sentence is a record of its own. What is saved leaves the plate, so a second try after a
  // lost connection goes on with the rest.
  async function saveAll() {
    setBusy('save')
    const full = groups.filter(({ rows }) => mealOf(rows).grams > 0)
    for (const [i, { key, date: on, meal, rows }] of full.entries()) {
      const made = mealOf(rows)
      const entry = makeEntry(type, on, { ...made, name: nameOf(rows), meal })
      const labels = newPacks(rows)
      if (labels) entry.pack = labels
      ids.current[key] ??= crypto.randomUUID()
      await onSave(entry, [], { id: ids.current[key], first: i === 0, more: i < full.length - 1 })
      putItems((all) => all.filter((item) => !rows.includes(item)))
    }
  }

  if (scanning)
    return (
      <PackScanner
        api={api}
        packs={day?.packs ?? []}
        back={() => scan(false)}
        pick={({ name, kcal, protein, fat, carbs, grams }, label) => {
          if (scanning.target) {
            const { code, note, warning } = label
            const hint = note || (warning ? 'Проверь по упаковке' : '')
            words.open(scanning.target, { name, kcal, protein, fat, carbs }, { code, hint })
            return scan(false)
          }
          setValues({ meal: values.meal, name, kcal, protein, fat, carbs, grams, label })
          setBasis(100)
          setEstimate('')
          setMode('manual')
          scan(false)
        }}
      />
    )

  const mealField = isMeal && (
    <label className="ge-label">
      Приём пищи
      <select
        value={mode === 'plate' ? meal : values.meal}
        onChange={(e) => {
          // The choice of the person counts more than the sentence.
          putItems((all) => all.map(({ meal: _, ...item }) => item))
          update('meal', e.target.value)
        }}
      >
        {meals.map((label) => (
          <option key={label}>{label}</option>
        ))}
      </select>
    </label>
  )

  return (
    <form className={'gymd-editor' + (isMeal ? ' ge-food' : '')} onSubmit={submit} aria-busy={!!busy}>
      <fieldset disabled={!!busy}>
        {isMeal && (
          <>
            <div className="ge-tabs" role="group" aria-label="Как добавить еду">
              {[
                ['plate', 'Собрать', CookingPot],
                ['manual', 'Вручную', PencilLine],
                ['photo', 'По фото', Camera],
                ['recent', 'Частые', Clock3],
              ].map(([id, label, Icon]) => (
                <button key={id} type="button" aria-pressed={mode === id} onClick={() => switchMode(id)}>
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
            {mode === 'photo' && !online && <p className="tip">Для оценки по фото нужен интернет.</p>}
            {mode === 'photo' && online && (
              <MealEstimate
                api={api}
                draft={draft}
                change={change}
                date={date}
                configured={configured}
                connect={connect}
                busy={busy}
                setBusy={setBusy}
                setError={setError}
                onPick={pick}
                manual={() => switchMode('manual')}
                write={() => switchMode('plate')}
              />
            )}
            {mode === 'recent' &&
              (choices.length ? (
                <div className="ge-choices">
                  {choices.map((item) => (
                    <button key={item.id} type="button" onClick={() => pick(mealDraft(item))}>
                      <span>
                        {item.name}
                        {item.grams ? <small>{fmt(item.grams)} г</small> : null}
                      </span>
                      <strong>{fmt(item.kcal)} ккал</strong>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="ge-note">
                  Здесь появятся ваши блюда из дневника. Добавьте первое вручную или по фото.
                </p>
              ))}
            {mode === 'plate' && (
              <>
                <Builder
                  scan={openScanner}
                  scanFor={(target) => {
                    setError('')
                    scan({ target })
                  }}
                  words={words}
                  claude={configured && online}
                  busy={busy}
                  items={items}
                  groups={groups.map((group) => ({
                    ...group,
                    day: group.date !== date && dayName(group.date, page.today),
                  }))}
                  change={changePlate}
                  recent={recent}
                  day={day}
                  byHand={(name) => {
                    setEstimate('')
                    setValues({ meal: values.meal, name })
                    setBasis(0)
                    setMode('manual')
                    setError('')
                  }}
                />
                {items.length > 0 && other && (
                  <div className="ge-label">
                    На какой день записать?
                    <div className="ge-days">
                      {[other, date].map((on, i) => (
                        <button
                          key={on}
                          type="button"
                          aria-pressed={there === !i}
                          onClick={() => {
                            setThere(!i)
                            setError('')
                          }}
                        >
                          {dayName(on, page.today)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {items.length > 0 && groups.length === 1 && (
                  <>
                    <div className="ge-row ge-dish">
                      {mealField}
                      <label className="ge-label">
                        Название
                        <NameField
                          type="text"
                          maxLength={120}
                          value={title ?? nameOf(items)}
                          change={setTitle}
                        />
                      </label>
                    </div>
                    {field('price', 'Цена порции, ₸', { placeholder: 'Если хочешь считать деньги' })}
                  </>
                )}
              </>
            )}
            {mode === 'manual' && (
              <>
                <ScanButton open={openScanner} />
                {values.label && <PackCard values={values} />}
                {estimate && (
                  <div role="status" className="ge-review">
                    <Sparkles size={18} />
                    Проверьте оценку Claude
                  </div>
                )}
                <div className="ge-row ge-dish">
                  {mealField}
                  {field('name', 'Блюдо', { placeholder: 'Омлет с сыром' })}
                </div>
                <Portion
                  values={values}
                  estimate={estimate}
                  fieldWeight={(n) => update('grams', n)}
                  basis={basis}
                  setBasis={(b) => {
                    setBasis(b)
                    setError('')
                  }}
                  field={field}
                  autoCalories={() => update('kcal', '')}
                />
              </>
            )}
          </>
        )}
        {type === 'tasks' && (
          <>
            {field('name', 'Что сделать', { placeholder: 'Растяжка 10 минут' })}
            {!initial?.id && (
              <div className="ge-label">
                Повторять каждую неделю
                <DayKeys label="Повторять по дням" chosen={repeat} change={setRepeat} />
                <span className="ge-help">
                  {repeat.length
                    ? 'Появится в выбранные дни.'
                    : 'Без дней недели дело будет только на эту дату.'}
                </span>
              </div>
            )}
            {!repeat.length && !habit && (
              <label className="ge-check">
                <input
                  type="checkbox"
                  checked={!!values.done}
                  onChange={(e) => update('done', e.target.checked)}
                />
                Выполнено
              </label>
            )}
          </>
        )}
        {type === 'workouts' && (
          <>
            {field('name', 'Тренировка или упражнение', { placeholder: 'Приседания со штангой' })}
            <div className="ge-row">
              {field('minutes', 'Длительность, мин')}
              {field('kg', 'Нагрузка, кг')}
            </div>
            <div className="ge-row">
              {field('sets', 'Подходы')}
              {field('reps', 'Повторы')}
            </div>
            <label className="ge-label">
              Заметка
              <textarea
                rows="2"
                maxLength="500"
                value={values.note ?? ''}
                placeholder="Как прошла тренировка?"
                onChange={(e) => update('note', e.target.value)}
              />
            </label>
            <p className="ge-help">Достаточно названия. Остальные поля можно оставить пустыми.</p>
          </>
        )}
        {type === 'sleep' && (
          <>
            <SleepDrag
              h={values.h}
              m={values.m}
              goal={aim || undefined}
              usual={usualNight(recent.filter((e) => e.date < date))}
              set={(night) => {
                setValues(night)
                setError('')
              }}
            />
            <div className="ge-row">
              {field('h', 'Часы', { placeholder: '7' })}
              {field('m', 'Минуты', { placeholder: '30' })}
            </div>
            <p className="ge-help">Запиши весь сон на день пробуждения.</p>
          </>
        )}
        {type === 'weight' && (
          <>
            <WeightDrag
              kg={values.kg}
              last={recent.find((e) => e.kg > 0 && e.date < date)}
              goal={aim}
              set={(kg) => update('kg', kg)}
            />
            {field('kg', 'Вес, кг', { placeholder: 'Например, 68,5' })}
            <details className="ge-details" open={open}>
              <summary>Замеры, см</summary>
              <div className="ge-details-body ge-tape">
                {Object.entries(measures).map(([key, label]) => (
                  <React.Fragment key={key}>{field(key, label)}</React.Fragment>
                ))}
                <p className="ge-help">Заполни только свежие замеры. Вес можно не указывать.</p>
              </div>
            </details>
          </>
        )}
        {error && (
          <p className="ge-error" role="alert">
            {error}
          </p>
        )}
        <div className={'ge-actions' + (isMeal && writes ? ' ge-save' : '')}>
          <button type="button" className="secondary" onClick={onCancel}>
            Отмена
          </button>
          {(!isMeal || writes) && (
            <button type="submit" className="primary">
              {busy ? <LoaderCircle className="ge-spin" size={18} /> : <Check size={18} />}
              {busy
                ? 'Сохраняем…'
                : editing
                  ? 'Сохранить'
                  : estimate && isMeal
                    ? 'В дневник'
                    : 'Добавить'}
            </button>
          )}
        </div>
      </fieldset>
    </form>
  )
}
