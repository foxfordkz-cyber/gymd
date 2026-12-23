import React from 'react'
import Figure from './Figure'

// The picture of an exercise. An exercise without one shows the first letter of its name.
export default function Thumb({ item, name }) {
  return (
    <span className="thumb">
      {item ? <Figure item={item} still /> : <b aria-hidden="true">{/\p{L}/u.exec(name)?.[0]}</b>}
    </span>
  )
}
