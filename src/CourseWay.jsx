import React from 'react'
import { strokes } from './Moves'
import { loads } from './course'
import './course.css'

const WIDE = 350
const GROUND = 150
const LOW = 34
const HIGH = 78

// The weeks of a plan as a way uphill: every week is a terrace, as high as it is hard. The person stands on
// the week that goes on now. The first look says how long the way is and where it gets harder.
export default function CourseWay({ course, at = 1, over }) {
  const weeks = loads(course)
  const step = (WIDE - 14) / weeks.length
  const slope = Math.min(12, step / 5)
  const least = Math.min(...weeks.map((w) => w.share))
  // Small steps between the weeks must still be seen, equal weeks stay level.
  const room = Math.max(0.25, 1 - least)
  const top = weeks.map((w) => GROUND - LOW - HIGH * ((w.share - least) / room))
  const middle = (i) => (top[i - 1] == null || top[i] == null ? null : (top[i - 1] + top[i]) / 2)
  const many = weeks.length > 8
  const x = step * (at - 0.5)
  return (
    <svg className="course-way" viewBox={`0 0 ${WIDE} 178`} role="img" aria-label="Путь по неделям">
      {weeks.map((week, i) => {
        const [from, to] = [i * step, (i + 1) * step]
        const [a, b] = [middle(i) ?? top[i], middle(i + 1) ?? top[i]]
        const now = i + 1 === at && !over
        // With many weeks only every fourth, the last and the current one have a number.
        const named = !many || now || i + 1 === weeks.length || (i % 4 === 0 && Math.abs(i + 1 - at) > 1)
        return (
          <g key={i} className={now ? 'now' : i + 1 < at || over ? 'been' : ''}>
            <path
              className="course-week"
              d={`M${from} ${GROUND}V${a}L${from + slope} ${top[i]}H${to - slope}L${to} ${b}V${GROUND}z`}
            />
            {!many && week.minutes > 0 && (
              <text x={(from + to) / 2} y={GROUND - 10} className="course-min">
                {`${Math.round(week.minutes)} мин`}
              </text>
            )}
            {named && (
              <text x={(from + to) / 2} y={GROUND + 20}>
                {i + 1}
              </text>
            )}
          </g>
        )
      })}
      <path className="course-flag" d={`M${WIDE - 12} ${top.at(-1)}v-44l-22 9 22 9`} />
      {!over && (
        <g
          className="mv-body course-walker"
          transform={`translate(${x - 195 * 0.34} ${top[at - 1] - 166 * 0.34}) scale(0.34)`}
        >
          {strokes('walk', 0.12).list.map(([kind, d], i) => (
            <path key={i} className={kind} d={d} />
          ))}
        </g>
      )}
    </svg>
  )
}
