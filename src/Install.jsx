import React, { useEffect, useState } from 'react'
import { Share, Smartphone } from 'lucide-react'

// Android fires this once, often before the account menu is opened.
let offer = null
const listeners = new Set()
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  offer = event
  listeners.forEach((tell) => tell(event))
})
window.addEventListener('appinstalled', () => {
  offer = null
  listeners.forEach((tell) => tell(null))
})

const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
const iPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent)

export default function Install() {
  const [prompt, set] = useState(offer)
  useEffect(() => {
    listeners.add(set)
    return () => listeners.delete(set)
  }, [])
  if (installed()) return null
  if (prompt)
    return (
      <button
        className="secondary"
        onClick={async () => {
          offer = null
          set(null)
          await prompt.prompt()
        }}
      >
        <Smartphone />
        Установить на телефон
      </button>
    )
  if (!iPhone()) return null
  return (
    <p className="install-hint">
      <Share />
      <span>
        Чтобы Gymd открывался как приложение, нажми «Поделиться» в Safari и выбери «На экран „Домой“».
      </span>
    </p>
  )
}
