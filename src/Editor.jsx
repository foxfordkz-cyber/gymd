import React, { useState } from 'react'
import { Camera, Check, Clock3, ImagePlus, LoaderCircle, PencilLine, Sparkles, X } from 'lucide-react'
import { frequentMeals, makeEntry, mealTotals } from './nutrition.js'
import './editor.css'

const fmt = (n) => n.toLocaleString('ru', { maximumFractionDigits: 2 })
const meals = ['Завтрак', 'Обед', 'Ужин', 'Перекус']
const localMeal = () => {
  const hour = new Date().getHours()
  return hour < 11 ? 'Завтрак' : hour < 16 ? 'Обед' : hour < 21 ? 'Ужин' : 'Перекус'
}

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

function MealEstimate({ onPick, api, date, configured, setError, busy, setBusy, manual }) {
  const [text, setText] = useState('')
  const [image, setImage] = useState('')
  if (!configured)
    return (
      <div className="ge-note">
        <p>Оценка по фото будет доступна после подключения Claude администратором.</p>
        <button type="button" className="secondary" onClick={manual}>
          Ввести вручную
        </button>
      </div>
    )

  async function choose(event) {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''
    setBusy('image')
    setError('')
    setImage('')
    try {
      setImage(await preparePhoto(file))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  async function estimate() {
    if (!text.trim() && !image) return
    setBusy('ai')
    setError('')
    try {
      const result = await api('ai', {
        mode: 'meal',
        date,
        text: text.trim(),
        image: image || undefined,
      })
      // The estimate uses 4/9/4. Keep kcal automatic if the user corrects a macro.
      onPick({ ...result.meal, kcal: '' }, result.note || 'Проверьте размер порции и состав.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      {image ? (
        <div className="ge-photo">
          <img src={image} alt="Снимок блюда перед отправкой" />
          <button type="button" aria-label="Убрать снимок" onClick={() => setImage('')}>
            <X size={18} />
          </button>
        </div>
      ) : (
        <label className="ge-upload">
          <ImagePlus size={28} />
          <strong>{busy === 'image' ? 'Готовим снимок…' : 'Выберите фото блюда'}</strong>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            onChange={choose}
          />
        </label>
      )}
      <label className="ge-label">
        Блюдо, порция и добавки
        <textarea
          rows="3"
          maxLength="600"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Например, омлет из двух яиц, сыр 30 г и ложка масла"
        />
      </label>
      <p className="ge-help">
        Можно отправить только описание. Снимок и текст попадут в Claude после нажатия кнопки. В дневнике
        фото не сохраняется. Оценку можно исправить перед записью.
      </p>
      <button type="button" className="primary" disabled={!text.trim() && !image} onClick={estimate}>
        {busy === 'ai' ? <LoaderCircle className="ge-spin" size={18} /> : <Sparkles size={18} />}
        {busy === 'ai' ? 'Считаем…' : 'Отправить в Claude'}
      </button>
    </>
  )
}

function Portion({ values, basis, setBasis, field, autoCalories }) {
  let totals
  try {
    totals = mealTotals(values, basis)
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
  return (
    <>
      <div className="ge-portion">
        <span>Пищевая ценность</span>
        <div className="ge-pills" role="group" aria-label="База расчёта">
          {options.map(({ id, label }) => (
            <button type="button" aria-pressed={basis === id} key={id} onClick={() => setBasis(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="ge-row">
        {field('grams', 'Вес порции, г', { placeholder: basis ? 'Обязательно' : 'По желанию' })}
        {field('kcal', basis ? 'ккал на ' + fmt(basis) + ' г' : 'Калории, ккал', {
          placeholder: 'Авто по БЖУ',
        })}
      </div>
      <div className="ge-row">
        {field('protein', 'Белки, г')}
        {field('fat', 'Жиры, г')}
        {field('carbs', 'Углеводы, г')}
      </div>
      <div className="ge-help">
        {basis ? 'При изменении веса пересчитаем всю порцию. ' : 'Указывайте БЖУ за всю порцию. '}
        {hasLabel ? (
          <>
            Калории заданы вручную.{' '}
            <button type="button" onClick={autoCalories}>
              Пересчитать по БЖУ
            </button>
          </>
        ) : (
          'Пустое поле калорий считаем по БЖУ — 4, 9 и 4 ккал на грамм. Если нутриента нет, укажите 0.'
        )}
      </div>
      <div className="ge-total" aria-live="polite">
        <span>За порцию</span>
        {totals ? (
          <div>
            <strong>{fmt(totals.kcal)} ккал</strong>
            <small>
              Б {fmt(totals.protein)} · Ж {fmt(totals.fat)} · У {fmt(totals.carbs)} г
            </small>
          </div>
        ) : (
          <small>Введите {basis ? 'вес и ' : ''}БЖУ</small>
        )}
      </div>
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
  photoFirst = false,
}) {
  const isMeal = type === 'meals'
  const [mode, setMode] = useState(photoFirst && !initial ? 'photo' : 'manual')
  const [values, setValues] = useState(() => {
    if (type === 'sleep') {
      const mins = Math.round((initial?.hours || 0) * 60)
      return mins ? { h: Math.floor(mins / 60), m: mins % 60 } : {}
    }
    if (isMeal) return { meal: localMeal(), ...initial, originalGrams: initial?.grams }
    return initial || {}
  })
  const [basis, setBasis] = useState(isMeal ? initial?.grams || 0 : 0)
  const [estimate, setEstimate] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const choices = isMeal ? frequentMeals(recent) : []
  const editing = !!initial?.id

  function update(key, value) {
    setValues((v) => ({ ...v, [key]: value }))
    setError('')
  }

  function switchMode(next) {
    setMode(next)
    setError('')
  }

  function pick(item, note) {
    setBasis(item.grams || 0)
    setValues({ ...item, meal: values.meal, originalGrams: item.grams })
    setEstimate(note || '')
    switchMode('manual')
  }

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
          value={values[key] ?? ''}
          onChange={(e) => update(key, e.target.value)}
          {...options}
        />
      </label>
    )
  }

  async function submit(event) {
    event.preventDefault()
    if (busy || (isMeal && mode !== 'manual')) return
    setError('')
    try {
      const entry = makeEntry(type, date, values, basis)
      setBusy('save')
      await onSave(entry)
    } catch (err) {
      setError(err.message || 'Запись не сохранилась. Попробуйте ещё раз.')
    } finally {
      setBusy('')
    }
  }

  return (
    <form className="gymd-editor" onSubmit={submit} aria-busy={!!busy}>
      <fieldset disabled={!!busy}>
        {isMeal && (
          <>
            <div className="ge-tabs" role="group" aria-label="Как добавить еду">
              {[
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
            {mode === 'photo' && (
              <MealEstimate
                api={api}
                date={date}
                configured={configured}
                busy={busy}
                setBusy={setBusy}
                setError={setError}
                onPick={pick}
                manual={() => switchMode('manual')}
              />
            )}
            {mode === 'recent' &&
              (choices.length ? (
                <div className="ge-choices">
                  {choices.map((item) => (
                    <button key={item.id} type="button" onClick={() => pick(item)}>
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
            {mode === 'manual' && (
              <>
                {estimate && (
                  <div className="ge-note" role="status">
                    <strong>
                      <Sparkles size={16} /> Предварительная оценка Claude
                    </strong>
                    <p>{estimate}</p>
                  </div>
                )}
                <div className="ge-row ge-dish">
                  <label className="ge-label">
                    Приём пищи
                    <select value={values.meal} onChange={(e) => update('meal', e.target.value)}>
                      {meals.map((label) => (
                        <option key={label}>{label}</option>
                      ))}
                    </select>
                  </label>
                  {field('name', 'Блюдо', { placeholder: 'Омлет с сыром' })}
                </div>
                <Portion
                  values={values}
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
            {field('name', 'Задача', { placeholder: 'Записаться на тренировку' })}
            <label className="ge-check">
              <input
                type="checkbox"
                checked={!!values.done}
                onChange={(e) => update('done', e.target.checked)}
              />
              Выполнено
            </label>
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
            <div className="ge-row">
              {field('h', 'Часы', { placeholder: '7' })}
              {field('m', 'Минуты', { placeholder: '30' })}
            </div>
            <p className="ge-help">Записывайте общую длительность сна на дату пробуждения.</p>
          </>
        )}
        {type === 'weight' && field('kg', 'Вес, кг', { placeholder: 'Например, 68,5' })}
        {error && (
          <p className="ge-error" role="alert">
            {error}
          </p>
        )}
        <div className="ge-actions">
          <button type="button" className="secondary" onClick={onCancel}>
            Отмена
          </button>
          {(!isMeal || mode === 'manual') && (
            <button type="submit" className="primary">
              {busy ? <LoaderCircle className="ge-spin" size={18} /> : <Check size={18} />}
              {busy ? 'Сохраняем…' : editing ? 'Сохранить' : 'Добавить'}
            </button>
          )}
        </div>
      </fieldset>
    </form>
  )
}
