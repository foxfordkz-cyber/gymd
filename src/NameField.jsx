import { useState } from 'react'
import { t } from './lang'

// A name the site gave is shown in the chosen language and stays Russian in the diary. What a
// person types is kept letter by letter.
export default function NameField({ value, change, ...props }) {
  const [given] = useState(value)
  const [typed, setTyped] = useState(null)
  return (
    <input
      autoComplete="off"
      {...props}
      value={typed?.name === value ? typed.text : t(value)}
      onChange={(e) => {
        const text = e.target.value
        const name = text === t(given) ? given : text
        setTyped({ text, name })
        change(name)
      }}
    />
  )
}
