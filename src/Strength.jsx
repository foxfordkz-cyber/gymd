import React from 'react'
import { CAREFUL, LEVELS } from './wellbeing'
import './health.css'

// How strong the pain is, one tap. Nobody has to answer: the careful sentence stands until then.
export default function Strength({ level, busy, choose, label = 'Насколько сильно болит?' }) {
  return (
    <div className="strength">
      <small>0 уже не болит, 10 сильнее не бывает</small>
      <div className="levels" role="group" aria-label={label}>
        {LEVELS.map((n) => (
          <button key={n} disabled={busy} aria-pressed={level === n} onClick={() => choose(n)}>
            {n}
          </button>
        ))}
      </div>
      {level === undefined && <p>{CAREFUL}</p>}
    </div>
  )
}
