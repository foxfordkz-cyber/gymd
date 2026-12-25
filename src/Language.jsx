import React from 'react'
import { choose, lang } from './lang'

// Both names stay in their own language, so that everybody finds the way back.
// `before` runs while the page is still there: the other language opens it anew.
const Language = ({ before }) => (
  <div className="tabs" role="group" aria-label="Язык">
    {[
      ['ru', 'Русский'],
      ['kk', 'Қазақша'],
    ].map(([id, name]) => (
      <button
        type="button"
        key={id}
        lang={id}
        translate="no"
        aria-pressed={lang === id}
        onClick={() => {
          if (lang === id) return
          before?.()
          choose(id)
        }}
      >
        {name}
      </button>
    ))}
  </div>
)
export default Language
