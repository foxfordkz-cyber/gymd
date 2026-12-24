import React from 'react'
import Figure from './Figure'
import { useOutfit } from './outfit'

// The picture of an exercise. An exercise without one shows the first letter of its name.
export default function Thumb({ item, name }) {
  const look = useOutfit()
  return (
    <span className="thumb">
      {item ? (
        <Figure item={look(name) ?? item} still />
      ) : (
        <b aria-hidden="true">{/\p{L}/u.exec(name)?.[0]}</b>
      )}
    </span>
  )
}
