import React, { useState } from 'react'
import { Bookmark, BookmarkCheck, LoaderCircle, RefreshCw } from 'lucide-react'
import { dishCalled, dishOf, putDish, sameDish, together } from './ownDishes.js'

const WHOLE = {
  Завтрак: 'Весь завтрак одним блюдом',
  Обед: 'Весь обед одним блюдом',
  Ужин: 'Весь ужин одним блюдом',
  Перекус: 'Весь перекус одним блюдом',
}

// One key: it keeps the dish, renews it when the portion or the name is another one, and takes it away.
function Keep({ dish, old, dishes, save, label, fail }) {
  const [busy, lock] = useState(false)
  // A dish that was opened from the list may get another name here.
  const [name, follow] = useState(old)
  const had = dishCalled(dishes, dish.name) ?? (name && dishCalled(dishes, name))
  const kept = had && sameDish(had, dish)
  async function tap() {
    lock(true)
    fail('')
    try {
      await save(kept ? dishes.filter((one) => one !== had) : putDish(dishes, dish, had))
      follow(dish.name)
    } catch (e) {
      fail(e.message)
    } finally {
      lock(false)
    }
  }
  const Icon = busy ? LoaderCircle : kept ? BookmarkCheck : had ? RefreshCw : Bookmark
  return (
    <button type="button" className="secondary" aria-pressed={!!kept} disabled={busy} onClick={tap}>
      <Icon className={busy ? 'ge-spin' : undefined} size={18} />
      {kept ? 'В моих блюдах' : had ? 'Обновить моё блюдо' : label}
    </button>
  )
}

// `read` gives the meal of the form or throws while it is not whole. `table` are the records of the same meal.
export default function MyDish({ read, table, old, dishes, save, fail }) {
  let dish = null
  try {
    dish = dishOf(read())
  } catch {
    /* The form says what is missing when it is saved. */
  }
  if (!dish) return null
  const all = table.length > 1 && together(table)
  return (
    <div className="ge-mine">
      <Keep {...{ dish, old, dishes, save, fail }} label="В мои блюда" />
      {all && <Keep {...{ dishes, save, fail }} dish={all} label={WHOLE[table[0].meal]} />}
    </div>
  )
}
