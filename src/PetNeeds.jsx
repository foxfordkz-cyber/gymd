import React, { useState } from 'react'
import { Check, ChevronRight } from 'lucide-react'
import { plural } from './gym'
import { Person } from './Scenes'
import { COATS } from './sharedWeek'
import PetArt from './petArt'
import { FINDS } from './PetRoom'
import { d } from './petPath'
import { Bell, Cloth, Scarf, Takiya } from './petThings'
import { HABITS, LEVELS, NEEDS, THINGS, thingName } from './petWords'

export const daysWord = (n) => `${n} ${plural(n, 'день', 'дня', 'дней')}`

// What the four needs look like: a bowl, a feather, a kettlebell, the sun. The shape fills from below in
// three steps.
const SHAPES = {
  food: {
    tone: '#e09a12',
    path: 'M3 23h42c0 9-5 15-11 17.5V44H14v-3.5C8 38 3 32 3 23zM8 20c-1-5 3-8 7-7 1-6 9-9 13-4 5-1 8 2 8 6 4 0 5 3 4 5z',
  },
  light: { tone: '#4f7fc6', path: 'M41 4C23 5 11 14 10 31L4 42l5 3 6-10c17 1 29-10 26-31z' },
  power: {
    tone: '#d9303c',
    path: 'M15 16C12 1 36 1 33 16c7 4 10 9 10 15 0 6-3 10-7 13H12c-4-3-7-7-7-13 0-6 3-11 10-15zM21 14.5h6c2-7-8-7-6 0z',
  },
  energy: {
    tone: '#edb51c',
    path: 'M24 12a12 12 0 1 1 0 24 12 12 0 0 1 0-24zM21.5 1h5v7h-5zM21.5 40h5v7h-5zM1 21.5h7v5H1zM40 21.5h7v5h-7zM6 9.5L9.5 6l5 5L11 14.5zM33.5 37l3.5-3.5 5 5-3.5 3.5zM38.5 6L42 9.5l-5 5-3.5-3.5zM11 33.5l3.5 3.5-5 5L6 38.5z',
  },
}
const LEVEL = [48, 31, 17, 0]
function Shape({ need, level }) {
  const { tone, path } = SHAPES[need]
  const top = LEVEL[level ?? 0]
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
      <clipPath id={'pet-need-' + need}>
        <path d={path} clipRule="evenodd" />
      </clipPath>
      <g clipPath={`url(#pet-need-${need})`}>
        <path d="M0 0h48v48H0z" fill="#dbe0e6" />
        <path className="pet-fill" d="M0 0h48v48H0z" fill={tone} style={{ translate: `0 ${top}px` }} />
        {level === null && (
          <g fill="#5c6068">
            <circle cx="16" cy="28" r="2.4" />
            <circle cx="24" cy="28" r="2.4" />
            <circle cx="32" cy="28" r="2.4" />
          </g>
        )}
      </g>
    </svg>
  )
}

// The four needs. The picture belongs to the pet, the five marks below only to the own half.
export function Needs({ pet }) {
  const [chosen, choose] = useState(null)
  const list = Object.keys(NEEDS).filter((need) => !pet.foodless || !['food', 'light'].includes(need))
  return (
    <section className="card pet-needs">
      <h3 className="sr">Как живётся питомцу</h3>
      <div>
        {list.map((need) => (
          <button
            key={need}
            aria-pressed={chosen === need}
            aria-label={`${NEEDS[need].name}: ${LEVELS[pet.needs[need] ?? 0]}`}
            onClick={() => choose(chosen === need ? null : need)}
          >
            <Shape need={need} level={pet.needs[need]} />
            <b>{NEEDS[need].name}</b>
            <span className="pet-marks" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <i key={n} className={(pet.mine[need] ?? 0) >= n ? 'on' : undefined} />
              ))}
            </span>
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {chosen
          ? NEEDS[chosen].text
          : pet.parents.length > 1
            ? 'Рисунок общий, отметки под ним только твоя половина.'
            : 'Отметки показывают последние дни.'}
      </p>
      {chosen && (
        <p>
          {pet.mine[chosen] == null
            ? 'Пока ждёт твоей записи.'
            : pet.parents.length > 1
              ? `Твоя половина: ${pet.mine[chosen]} из 5.`
              : `Сейчас ${pet.mine[chosen]} из 5.`}
        </p>
      )}
      {pet.calm && (
        <p className="tip">Давай пока без счёта. Если с едой сейчас трудно, поговори с врачом.</p>
      )}
    </section>
  )
}

const FOUND = { leaf: 'лист', feather: 'перо', stone: 'камешек', cone: 'шишка', shell: 'ракушка' }
const wayText = ({ road, find }) =>
  find
    ? `С прогулки принесено: ${FOUND[find]}.`
    : road >= 1
      ? 'Дорога пройдена до флага.'
      : road >= 0.5
        ? 'Половина дороги позади.'
        : road > 0
          ? 'Дорога началась.'
          : 'Дорога ждёт первых шагов.'

// The steps of today: the pet walks between its people, the flag stands at the norm.
export function Way({ pet, walk }) {
  const { road, find } = pet.today
  const x = 62 + Math.min(1, road) * 200
  return (
    <section className="card pet-way">
      <h3>Дорога дня</h3>
      <svg viewBox="0 0 350 104" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path d="M0 0h350v104H0z" fill="#dce8f4" />
        <circle cx="262" cy="26" r="11" fill="#f7b43c" />
        <path d="M0 74l56-38 34 22 46-40 52 44 40-26 60 34 62-22v56H0z" fill="#a9bfdd" />
        <path d="M136 18l13 11-8 4-6-4-8 5-6-3zM228 36l12 7-8 4-5-3-7 3-4-3z" fill="#fff" />
        <path d="M0 78c90-14 230-14 350 0v26H0z" fill="#dc9a5e" />
        <path d="M0 88h350v11H0z" fill="#e9b98a" />
        <path
          className="pet-walked"
          d="M0 88h350v11H0z"
          fill="#fff"
          style={{ transform: `scaleX(${x / 350})` }}
        />
        <path d="M326 93V52" stroke="#17181b" strokeWidth="3" strokeLinecap="round" />
        <path d="M327 52l19 7-19 8z" fill="#d9303c" />
        {find && <g transform="translate(236 94) scale(.7)">{FINDS[find]}</g>}
        <g className="pet-walkers" style={{ transform: `translateX(${x}px)` }}>
          {pet.parents.map((person, i) => (
            <g key={person.id} transform={d`translate(${i ? 38 : -38} 94) scale(1.12)`}>
              <Person coat={COATS[i]} />
            </g>
          ))}
          <svg x="-32" y="37" width="64" height="60">
            <PetArt {...pet} mood="calm" act="walk" calm fit />
          </svg>
        </g>
      </svg>
      <button onClick={walk}>
        <span>{wayText(pet.today)}</span>
        <ChevronRight />
      </button>
    </section>
  )
}

const WORN = {
  scarf: (
    <g transform="translate(-4 -44)">
      <Scarf w={26} long={34} />
    </g>
  ),
  takiya: (
    <g transform="translate(0 -14)">
      <Takiya />
    </g>
  ),
  blanket: (
    <g transform="translate(0 -46)">
      <Cloth w={48} h={36} />
    </g>
  ),
  bell: (
    <g transform="translate(0 -40)">
      <Bell w={22} />
    </g>
  ),
}
export function Clothes({ pet, busy, change }) {
  const things = THINGS.filter(({ id }) => WORN[id])
  const next = [...THINGS, ...HABITS].filter(({ at }) => at > pet.days).sort((a, b) => a.at - b.at)[0]
  return (
    <section className="card pet-clothes">
      <h3>{pet.days ? `Вместе ${daysWord(pet.days)}` : 'Первый день вместе'}</h3>
      <p>
        <span>
          {pet.next
            ? `Подрастёт через ${daysWord(pet.next - pet.days)}.`
            : 'Рост закончен, жизнь продолжается.'}
        </span>{' '}
        {next && (
          <span>
            {next.text
              ? `Новая привычка через ${daysWord(next.at - pet.days)}.`
              : `Новая вещь через ${daysWord(next.at - pet.days)}.`}
          </span>
        )}
      </p>
      <ul>
        {things.map((thing) => {
          const has = pet.things.includes(thing.id)
          return (
            <li key={thing.id}>
              <button
                aria-pressed={pet.wears === thing.id}
                disabled={!has || busy}
                onClick={() => change({ wears: pet.wears === thing.id ? null : thing.id })}
              >
                <svg viewBox="-36 -58 72 64" width="64" height="57" aria-hidden="true">
                  {WORN[thing.id]}
                </svg>
                <span>{has ? thingName(thing, pet.kind) : `${thing.at}-й день`}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// What came since the last look: it has grown, a thing, a habit.
export function News({ pet, news, done }) {
  return (
    <section className="card pet-news">
      <h3>{pet.stage > news.from ? 'Питомец подрос' : 'Есть новость'}</h3>
      {news.fresh.length > 0 && (
        <ul>
          {news.fresh.map((it) => (
            <li key={it.id}>
              <Check />
              <span>
                {it.text
                  ? `Новая привычка: ${thingName(it, pet.kind)}`
                  : `Новая вещь: ${thingName(it, pet.kind)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <button className="primary" onClick={done}>
        Посмотреть
      </button>
    </section>
  )
}
