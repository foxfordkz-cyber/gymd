import React from 'react'
import { CalendarDays, ChartNoAxesColumn, Dumbbell, Utensils } from 'lucide-react'
import { recall, remember } from './day'
import { sectionOf, sections } from './sections'
import './menu.css'

const icons = {
  day: CalendarDays,
  training: Dumbbell,
  food: Utensils,
  results: ChartNoAxesColumn,
}
// The page chosen at the top of a section opens first the next time. Kept on this device.
const chosen = () => recall('pages', {})

export function Menu({ menu, page, go }) {
  const now = sectionOf(menu, page)
  return (
    <nav aria-label="Разделы">
      {menu.map((section) => {
        const Icon = icons[section.id]
        const ids = section.pages.map(([id]) => id)
        return (
          <button
            key={section.id}
            aria-current={section === now ? 'page' : undefined}
            onClick={() => {
              const last = !section.fresh && chosen()[section.id]
              go(ids.includes(last) ? last : ids[0])
            }}
          >
            <Icon />
            {section.name}
          </button>
        )
      })}
    </nav>
  )
}

// The title of a section with several pages and the switch between them. `note` is the date when
// the page shows another day than today.
export function PageHead({ menu, page, go, note }) {
  const { id, name, pages } = sectionOf(menu, page)
  // «День» is a single page with a heading of its own.
  if (sections.find((section) => section.id === id).pages.length < 2) return null
  return (
    <div className="page-head">
      <h1>
        {name} {note && <small>{note}</small>}
      </h1>
      {pages.length > 1 && (
        <div className="tabs" role="group" aria-label={name}>
          {pages.map(([key, title]) => (
            <button
              key={key}
              aria-pressed={key === page}
              onClick={() => {
                remember('pages', { ...chosen(), [id]: key })
                go(key)
              }}
            >
              {title}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
