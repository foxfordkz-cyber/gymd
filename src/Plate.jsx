import React from 'react'
import { Check, TriangleAlert } from 'lucide-react'
import { macros, num, total } from './day'
import { Drawn, Food } from './foodArt'
import { picturesOf } from './foodPictures'
import './food.css'

const PAINT = { protein: '#d9303c', fat: '#f0ae1e', carbs: '#2f62b5' }
const KCAL = { protein: 4, fat: 9, carbs: 4 }
const LOOK = { protein: 'chicken', fat: 'cheese', carbs: 'bread' }

export const FoodPic = ({ name }) => (
  <span className="food-pic">
    <Food of={picturesOf(name)[0]} />
  </span>
)

// Where the food lies: the centre of each picture from the middle of the plate, and its size.
const around = (n, r, turn = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i / n) * 360 + turn - 90) * (Math.PI / 180)
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
const LAY = {
  1: [104, [[0, 0]]],
  2: [80, around(2, 40, 90)],
  3: [72, around(3, 42)],
  4: [64, around(4, 45, 45)],
  5: [58, around(5, 50)],
  6: [52, [[0, 0], ...around(5, 57)]],
  7: [50, [[0, 0], ...around(6, 57)]],
  8: [46, [[0, 0], ...around(7, 59)]],
}

// The plate of the day from above. What was eaten lies on it, the rim fills with the calories in the
// colours of protein, fat and carbohydrates.
// `bare` leaves out the fork, the knife and the shadow, for the small plate on the page of the day.
export function DayPlate({ meals, goal, bare }) {
  const eaten = [...new Set(meals.flatMap((m) => picturesOf(m.name)))].slice(-8)
  const [size, places] = LAY[eaten.length] ?? [0, []]
  const parts = Object.keys(PAINT).map((key) => [key, total(meals, key) * KCAL[key]])
  const all = parts.reduce((sum, [, n]) => sum + n, 0)
  const filled = goal > 0 ? Math.min(1, total(meals, 'kcal') / goal) : all > 0 ? 1 : 0
  const R = 109,
    ROUND = 2 * Math.PI * R
  let from = 0
  return (
    <svg className="day-plate" viewBox={bare ? '48 12 244 244' : '0 0 340 268'} aria-hidden="true">
      {!bare && <circle cx="170" cy="140" r="122" fill="#d99a22" opacity=".55" />}
      <g fill="#8a93a1">
        <path d="M17 52c0-2 3-2 3 0v32h4V52c0-2 3-2 3 0v32h4V52c0-2 3-2 3 0v38c0 6-3 9-6 11l1 110c0 6-7 6-7 0l1-110c-3-2-6-5-6-11z" />
        <path d="M309 50c9 6 13 24 13 44 0 12-3 20-7 24l1 93c0 6-7 6-7 0z" />
      </g>
      <circle cx="170" cy="134" r="122" fill="#fff" />
      <circle cx="170" cy="134" r={R} fill="none" stroke="#e6eaef" strokeWidth="12" />
      <g className="rim" transform="rotate(-90 170 134)" fill="none" strokeWidth="12">
        {all > 0 &&
          parts.map(([key, n]) => {
            const part = (n / all) * filled
            const start = from
            from += part
            return part > 0.004 ? (
              <circle
                key={key}
                cx="170"
                cy="134"
                r={R}
                stroke={PAINT[key]}
                strokeDasharray={`${Math.max(1, part * ROUND - 2)} ${ROUND}`}
                strokeDashoffset={-start * ROUND}
              />
            ) : null
          })}
      </g>
      <circle cx="170" cy="134" r="95" fill="#e9edf2" />
      <circle cx="170" cy="136" r="92" fill="#f8fafc" />
      {eaten.map((of, i) => (
        <g key={of} transform={`translate(${170 + places[i][0]} ${135 + places[i][1]})`}>
          <Drawn of={of}>
            {(drawing) => (
              <g className="served" style={{ '--order': i }}>
                <ellipse cx="0" cy={size * 0.42} rx={size * 0.38} ry={size * 0.09} fill="#cdd5de" />
                <svg x={-size / 2} y={-size / 2} width={size} height={size} viewBox="0 0 64 64">
                  {drawing}
                </svg>
              </g>
            )}
          </Drawn>
        </g>
      ))}
    </svg>
  )
}

// A plate of a finger's size: the rim as above and the largest meal of the day in the middle.
export function SmallPlate({ meals, part }) {
  const parts = Object.keys(PAINT).map((key) => [key, total(meals, key) * KCAL[key]])
  const all = parts.reduce((sum, [, n]) => sum + n, 0)
  const main = [...meals].sort((a, b) => b.kcal - a.kcal)[0]
  let from = 0
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="#fff" stroke="#dfe3e8" />
      {!main && <circle cx="24" cy="24" r="14" fill="#f3f4f6" stroke="#dfe3e8" />}
      <g transform="rotate(-90 24 24)" fill="none" strokeWidth="4">
        {all > 0 &&
          parts.map(([key, n]) => {
            const share = (n / all) * Math.min(1, part || 0)
            const start = from
            from += share
            return (
              <circle
                key={key}
                cx="24"
                cy="24"
                r="20"
                stroke={PAINT[key]}
                strokeDasharray={`${share * 125.7} 126`}
                strokeDashoffset={-start * 125.7}
              />
            )
          })}
      </g>
      {main && (
        <svg x="10" y="10" width="28" height="28" viewBox="0 0 64 64">
          <Drawn of={picturesOf(main.name)[0]} />
        </svg>
      )}
    </svg>
  )
}

const RING = 2 * Math.PI * 33

export const MacroRings = ({ sum, goals }) => (
  <div className="macro-line macro-rings">
    {Object.entries(macros).map(([key, name], i) => (
      <div key={key}>
        <span>
          <svg viewBox="0 0 72 72" aria-hidden="true" style={{ '--order': i }}>
            <circle cx="36" cy="36" r="33" fill="none" stroke="#e6eaef" strokeWidth="6" />
            <circle
              className="ring"
              cx="36"
              cy="36"
              r="33"
              fill="none"
              stroke={PAINT[key]}
              strokeWidth="6"
              strokeDasharray={`${(goals[key] ? Math.min(1, sum(key) / goals[key]) : 0) * RING} ${RING}`}
              transform="rotate(-90 36 36)"
            />
          </svg>
          <Food of={LOOK[key]} />
        </span>
        <small>{name}</small>
        <strong>
          {num(Math.round(sum(key)))}
          <small>{goals[key] ? ' из ' + num(goals[key]) : ''} г</small>
        </strong>
      </div>
    ))}
  </div>
)

// A food that gets its colour from below while the norm fills.
// Without a norm (`part` is null) it is just coloured.
export const Filling = ({ of, part, high, order = 0 }) => (
  <span className="filling" style={{ '--part': Math.min(1, Math.max(0, part ?? 1)), '--order': order }}>
    <Food of={of} />
    <Food of={of} className="color" />
    {high ? (
      <i className="high">
        <TriangleAlert />
      </i>
    ) : (
      part >= 0.995 && (
        <i>
          <Check />
        </i>
      )
    )}
  </span>
)

// Places behind the front of the basket, the last ones are in front. The fewer foods, the bigger.
const inBasket = (n) => {
  if (n <= 5)
    return [88, Array.from({ length: n }, (_, i) => [175 + (i - (n - 1) / 2) * 52, 76 - (i % 2) * 10])]
  const row = (count, y, wide) =>
    Array.from({ length: count }, (_, i) => [175 + (i - (count - 1) / 2) * wide, y + (i % 2) * 6])
  if (n <= 11) return [68, [...row(Math.floor(n / 2), 46, 46), ...row(Math.ceil(n / 2), 82, 46)]]
  const third = Math.floor(n / 3)
  return [58, [...row(third, 38, 42), ...row(third, 64, 48), ...row(n - 2 * third, 90, 40)]]
}

export function Basket({ foods }) {
  const [size, places] = inBasket(foods.length)
  return (
    <svg className="basket" viewBox="0 0 350 188" aria-hidden="true">
      <path d="M40 96C48 24 118 6 175 6s127 18 135 90" fill="none" stroke="#a8692c" strokeWidth="9" />
      <ellipse cx="175" cy="100" rx="147" ry="22" fill="#7b4a1c" />
      {foods.map((of, i) => (
        <g key={of} transform={`translate(${places[i][0]} ${places[i][1]})`}>
          <svg
            className="served"
            style={{ '--order': i }}
            x={-size / 2}
            y={-size / 2}
            width={size}
            height={size}
            viewBox="0 0 64 64"
          >
            <Drawn of={of} />
          </svg>
        </g>
      ))}
      <path d="M26 104c40 26 258 26 298 0l-20 68c-3 9-9 13-18 13H64c-9 0-15-4-18-13z" fill="#d2934a" />
      <path d="M270 119c23-3 42-8 54-15l-20 68c-3 9-9 13-18 13h-36c12-18 18-42 20-66z" fill="#b87833" />
      <path
        d="M34 128c50 22 232 22 282 0M41 151c50 20 218 20 268 0M88 118l10 66M134 122l5 63M181 123v62M228 122l-6 63"
        fill="none"
        stroke="#a8692c"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M22 100c42 28 264 28 306 0"
        fill="none"
        stroke="#e8b06a"
        strokeWidth="11"
        strokeLinecap="round"
      />
    </svg>
  )
}
