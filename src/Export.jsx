import React, { useState } from 'react'
import { Download } from 'lucide-react'
import { iso } from './day'
import { ErrorMsg } from './Tools'

export default function ExportData({ api }) {
  const [busy, set] = useState(false),
    [error, err] = useState(''),
    [message, tell] = useState('')
  async function save() {
    set(true)
    err('')
    tell('')
    try {
      const data = await api('export')
      const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = 'gymd-' + iso() + '.json'
      link.click()
      // The browser may still be reading the file right after the click.
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      tell('Файл ' + link.download + ' отправлен в загрузки. В нём личные записи, храни его у себя.')
    } catch (e) {
      err(e.message)
    } finally {
      set(false)
    }
  }
  return (
    <>
      <button className="secondary" disabled={busy} onClick={save}>
        <Download />
        {busy ? 'Готовлю файл…' : 'Скачать мои данные'}
      </button>
      <ErrorMsg value={error} />
      {message && <p role="status">{message}</p>}
    </>
  )
}
