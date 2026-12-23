import React, { useState } from 'react'
import { Dumbbell, Scale, Utensils } from 'lucide-react'
import { fmt, num, shift } from './day'

const x = (i) => 42 + 30 * (i + 0.5)
const shortDate = (date) => fmt(date, { day: '2-digit', month: '2-digit' })

function Plot({ weeks, field, goal, label, icon, selected }) {
  const weight = field === 'kg'
  const values = weeks.map((w) => w[field])
  const dots = weight ? weeks.flatMap((w) => w.rows.filter((r) => r.kg)) : []
  const known = [...values, ...dots.map((r) => r.kg), goal].filter((v) => v != null)
  const low = weight && known.length ? Math.floor(Math.min(...known)) : 0
  const high = Math.max(low + 1, Math.ceil(Math.max(0, ...known)))
  const y = (v) => 74 - (60 * (v - low)) / (high - low)
  return (
    <div className="mini-plot">
      <small>
        {icon}
        {label}
      </small>
      <svg
        viewBox="0 0 284 86"
        role="img"
        aria-label={label + ' · ' + values.map((v) => (v == null ? '—' : num(v))).join(', ')}
      >
        <rect x={x(selected) - 15} y="4" width="30" height="76" rx="5" fill="var(--soft)" />
        {[high, low].map((v) => (
          <g key={v}>
            <text x="38" y={y(v) + 4} textAnchor="end">
              {num(v)}
            </text>
            <path d={`M42 ${y(v)} H282`} stroke="var(--line)" />
          </g>
        ))}
        {goal && (
          <path d={`M42 ${y(goal)} H282`} stroke="var(--blue)" strokeWidth="1.5" strokeDasharray="4 3" />
        )}
        {dots.map((r) => (
          <circle key={r.date} cx={x((r.i - 3) / 7)} cy={y(r.kg)} r="2" fill="#a2a8b1" />
        ))}
        {values.map((v, i) => (
          <g key={i}>
            {v == null ? (
              <text x={x(i)} y="54" textAnchor="middle">
                —
              </text>
            ) : weight ? (
              <>
                {values[i - 1] != null && (
                  <line
                    x1={x(i - 1)}
                    y1={y(values[i - 1])}
                    x2={x(i)}
                    y2={y(v)}
                    stroke="var(--ink)"
                    strokeWidth="2"
                  />
                )}
                <circle cx={x(i)} cy={y(v)} r="3" />
              </>
            ) : (
              <>
                <rect
                  x={x(i) - 10}
                  y={y(v)}
                  width="20"
                  height={74 - y(v)}
                  rx="2"
                  fill={field === 'trained' ? 'var(--red)' : '#626872'}
                />
                {field === 'trained' && (
                  <text x={x(i)} y={y(v) - 3} textAnchor="middle">
                    {v}
                  </text>
                )}
              </>
            )}
          </g>
        ))}
      </svg>
    </div>
  )
}

export default function WeightCharts({ weeks, goal }) {
  const [selected, pick] = useState(7)
  const w = weeks[selected]
  return (
    <details className="fold weight-plots">
      <summary>
        <Scale />
        За восемь недель
      </summary>
      <Plot
        weeks={weeks}
        selected={selected}
        field="kg"
        goal={goal}
        icon={<Scale />}
        label="Вес и тренд, кг"
      />
      <small>Точки — вес, линия — медиана.{goal && ` Пунктир — цель ${num(goal)} кг.`}</small>
      <Plot
        weeks={weeks}
        selected={selected}
        field="kcal"
        icon={<Utensils />}
        label="Среднее за полный день, ккал"
      />
      <Plot
        weeks={weeks}
        selected={selected}
        field="trained"
        icon={<Dumbbell />}
        label="Дней с тренировкой"
      />
      <div className="nights-dates">
        <span>{shortDate(weeks[0].date)}</span>
        <span>{shortDate(weeks[4].date)}</span>
        <span>{shortDate(shift(weeks[7].date, 6))}</span>
      </div>
      <div className="week-readings">
        <select
          aria-label="Неделя на графиках"
          value={selected}
          onChange={(e) => pick(Number(e.target.value))}
        >
          {weeks.map((week, i) => (
            <option key={week.date} value={i}>
              {shortDate(week.date)} – {shortDate(shift(week.date, 6))}
            </option>
          ))}
        </select>
        <small aria-live="polite">
          {w.kg ? num(w.kg) + ' кг' : 'Нет веса'} ·{' '}
          {w.kcal != null ? num(Math.round(w.kcal)) + ' ккал' : 'Нет полных дней'} · дней в зале{' '}
          {w.trained}
        </small>
      </div>
    </details>
  )
}
