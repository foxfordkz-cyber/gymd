import React, { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { PartThumb } from './Part'
import Thumb from './Thumb'
import { findExercise } from './catalog'
import { recall } from './day'
import { Food } from './foodArt'
import { picturesOf } from './foodPictures'
import { completedSets } from './lifting'
import { partOfEntry } from './parts'
import { inShort, shortSpan, span, toldOn, toldWeeks, weekStory } from './weekStory'

// The way to a story stands on the day itself, the story comes later with Story.jsx.

// What stands for a training: the exercise with the most sets. Without exercises it is the longest part.
export const Face = ({ rows }) => {
  const weight = (row) => completedSets(row).length * 1000 + (row.minutes ?? 0)
  const row = rows.reduce((a, b) => (weight(b) > weight(a) ? b : a))
  const kind = partOfEntry(row)
  return kind ? (
    <PartThumb kind={kind} name={row.name} />
  ) : (
    <Thumb item={findExercise(row.name)} name={row.name} />
  )
}

// A week as a circle: an arc for every training of the goal, the best thing of the week inside. The week that
// goes on shows its count: the drawing of an exercise looked like one that waits to be done.
const Circle = ({ story }) => {
  const done = story.training?.days.length ?? 0
  const all = Math.max(story.training?.goal ?? 3, done)
  const step = 360 / all
  const best = story.training?.records.at(-1)
  const dish = story.food?.often?.name ?? story.food?.days.at(-1)?.meals[0].name
  return (
    <span className="week-circle" aria-hidden="true">
      <svg viewBox="0 0 80 80">
        {Array.from({ length: all }, (_, i) => (
          <circle
            key={i}
            className={i < done ? 'done' : undefined}
            cx="40"
            cy="40"
            r="37"
            pathLength="360"
            strokeDasharray={`${Math.max(4, step - 12)} 360`}
            transform={`rotate(${i * step - 84} 40 40)`}
          />
        ))}
      </svg>
      {story.live && done ? (
        <i className="week-done">
          <b>{done}</b>
          из {all}
        </i>
      ) : best ? (
        <Thumb item={findExercise(best.name)} name={best.name} />
      ) : story.training ? (
        <Face rows={story.training.rows} />
      ) : (
        <i>{dish && <Food of={picturesOf(dish)[0]} />}</i>
      )}
    </span>
  )
}

// `whole` tells that all records are here. Until then the weeks only hold their place.
export function StoryRow({ items, goals, today, whole, open }) {
  const weeks = useMemo(() => toldWeeks(items, goals, today), [items, goals, today])
  if (!weeks.length) return null
  return (
    <section className="story-row" aria-label="Итоги недель">
      <ul>
        {weeks.map((story) => (
          <li key={story.start}>
            <button
              disabled={!whole}
              onClick={() => open(story.start)}
              aria-label={'Итоги недели ' + span(story.start)}
            >
              <Circle story={story} />
              <small aria-hidden="true">{story.live ? 'Эта неделя' : shortSpan(story.start)}</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

// On Sunday evening, Monday and Tuesday the page of the day offers the week until it was opened.
export function StoryCard({ items, goals, today, seen, whole, open, coach }) {
  const start = toldOn(today, new Date().getHours())
  const fresh = start && !recall(seen, []).includes(start)
  const story = useMemo(
    () => (fresh ? weekStory(items, goals, start, today) : null),
    [items, goals, start, today, fresh],
  )
  if (!story) return null
  // The story and the step of the coach come in one file. Both lines appear together, not one by one.
  const ready = whole && coach !== undefined
  return (
    <button className="card story-card" disabled={!ready} onClick={() => open(start)}>
      <Circle story={story} />
      <span>
        <b>Итоги недели</b>
        <small>{ready && inShort(story)}</small>
        {coach?.answer.start === start && <span className="story-next">{coach.answer.verdict}</span>}
      </span>
      <ChevronRight />
    </button>
  )
}
