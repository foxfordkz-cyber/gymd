import React from 'react'
import { findExercise } from './catalog'
import Figure from './Figure'
import { Basket, DayPlate } from './Plate'
import { Dial, Glass, Moon } from './Scenes'
import { TapeBody } from './later'

const bench = findExercise('Жим лёжа')
const lunch = ['Рис', 'Курица', 'Помидор', 'Огурец'].map((name) => ({ name }))

const List = () => (
  <svg viewBox="0 0 96 96" aria-hidden="true">
    <path d="M22 10h52a6 6 0 0 1 6 6v64a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6V16a6 6 0 0 1 6-6z" fill="#fff" />
    <path d="M62 86h12a6 6 0 0 0 6-6V16a6 6 0 0 0-6-6h-4z" fill="#e8ebef" />
    <path d="M36 4h24a4 4 0 0 1 4 4v10H32V8a4 4 0 0 1 4-4z" fill="#8b9098" />
    <path d="M44 34h24M44 52h24M44 70h16" stroke="#b4bac3" strokeWidth="5" strokeLinecap="round" />
    <path
      d="M25 34l4 4 7-8M25 52l4 4 7-8"
      fill="none"
      stroke="#d9303c"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect x="25" y="65" width="10" height="10" rx="3" fill="none" stroke="#8b9098" strokeWidth="3" />
  </svg>
)

// Everything that can be written down, in one place. Each thing looks as it does on its own card.
export default function AddMenu({ pick }) {
  return (
    <div className="add-menu">
      {[
        ['workout', 'Тренировка', <Figure item={bench} still />],
        ['meal', 'Еда', <DayPlate meals={lunch} bare />],
        ['water', 'Стакан воды', <Glass full={0.8} id="add" />],
        ['weight', 'Вес', <Dial kg={70} />],
        ['tape', 'Замеры', <TapeBody known={['chest', 'arm', 'waist']} half />],
        ['sleep', 'Сон', <Moon part={1} />],
        ['task', 'Дело', <List />],
        ['product', 'Покупка', <Basket foods={['milk', 'bread', 'apple']} />],
      ].map(([id, name, picture]) => (
        <button key={id} className={'add-' + id} onClick={pick[id]}>
          <span aria-hidden="true">{picture}</span>
          {name}
        </button>
      ))}
    </div>
  )
}
