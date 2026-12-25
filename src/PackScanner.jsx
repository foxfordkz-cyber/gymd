import React, { useState, useRef, useEffect, useEffectEvent } from 'react'
import { Barcode, Flashlight } from 'lucide-react'
import { validCode, checkEnergy } from './barcode'
import { scanCamera } from './scanCamera'
import { FoodPic } from './Plate'

export function ScanButton({ open, compact }) {
  return (
    <button type="button" className="secondary pack-open" aria-label="Штрихкод" onClick={open}>
      <Barcode />
      {!compact && 'Штрихкод'}
    </button>
  )
}

export function PackCard({ values }) {
  const { label, name } = values
  return (
    <div className="pack-card" role="status">
      <FoodPic name={name || ''} />
      <div>
        <strong>{name || 'Упаковка'}</strong>
        <small>
          {label.source} · {label.code}
        </small>
      </div>
      {label.note && <p>{label.note}</p>}
      {label.warning && <p>Проверь по упаковке</p>}
    </div>
  )
}

export default function PackScanner({ api, packs, pick, back }) {
  const [digits, type] = useState('')
  const [reason, explain] = useState('')
  const [track, torch] = useState(null)
  const [lit, light] = useState(false)
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const video = useRef(null)
  const camera = useRef(null)
  const onRead = useEffectEvent(find)
  useEffect(() => {
    camera.current = scanCamera(video.current, {
      ...{ read: onRead, unavailable: explain, torch },
      reader: () => import('./packReader'),
    })
    return () => {
      camera.current()
      camera.current = null
    }
  }, [])

  async function toggle() {
    try {
      await track.applyConstraints({ advanced: [{ torch: !lit }] })
      light(!lit)
    } catch {
      torch(null)
      warn('Фонарик недоступен.')
    }
  }

  async function find(code) {
    if (busy) return
    if (!validCode(code)) return warn('Проверь цифры штрихкода.')
    camera.current()
    type(code)
    explain('Камера выключена.')
    warn('')
    const own = packs.find((p) => p.code === code)
    if (own) return pick(own, { code, source: 'Мои продукты', warning: checkEnergy(own) })
    wait(true)
    try {
      const result = await api('barcode?code=' + code)
      if (!camera.current) return
      if (result.status === 0) {
        pick(
          {},
          {
            code,
            source: 'Новый товар',
            note: 'Такого товара пока нет. Впиши с упаковки, и в следующий раз он найдётся сам.',
          },
        )
        return
      }
      const { product, incomplete, warning, demo } = result
      if (result.status !== 1 || product?.code !== code) throw Error()
      pick(product, {
        code,
        source: demo ? 'Демо' : 'Open Food Facts',
        warning,
        note:
          incomplete ||
          ['name', 'fat', 'carbs'].some((key) => product[key] == null || product[key] === '')
            ? 'Впиши недостающие данные с упаковки.'
            : '',
      })
    } catch (e) {
      warn(
        e.offline
          ? 'Для нового товара нужен интернет.'
          : e.status === 429
            ? 'Слишком много запросов. Попробуй позже.'
            : 'Не удалось найти товар. Попробуй ещё раз.',
      )
    } finally {
      wait(false)
    }
  }
  return (
    <form
      className="gymd-editor ge-food"
      onSubmit={(e) => {
        e.preventDefault()
        find(digits)
      }}
    >
      <fieldset>
        {reason ? (
          <p role="status">{reason}</p>
        ) : (
          <>
            <div className="pack-view">
              <video ref={video} muted playsInline aria-label="Камера" />
              {track && (
                <button type="button" aria-label="Фонарик" aria-pressed={lit} onClick={toggle}>
                  <Flashlight />
                </button>
              )}
            </div>
            <p>Наведи на штрихкод. Если он размыт, отодвинь телефон дальше.</p>
          </>
        )}
        <div className="pack-line">
          <label className="ge-label">
            Цифры под штрихкодом
            <input
              inputMode="numeric"
              enterKeyHint="search"
              autoComplete="off"
              value={digits}
              disabled={busy}
              onChange={(e) => {
                type(e.target.value)
                warn('')
              }}
            />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? 'Ищем…' : 'Найти'}
          </button>
        </div>
        {error && (
          <p className="ge-error" role="alert">
            {error}
          </p>
        )}
        {error && validCode(digits) && !busy && (
          <button
            type="button"
            className="secondary"
            onClick={() => pick({}, { code: digits, source: 'С упаковки' })}
          >
            Вписать с упаковки
          </button>
        )}
        <button type="button" className="secondary" onClick={back}>
          Назад
        </button>
      </fieldset>
    </form>
  )
}
