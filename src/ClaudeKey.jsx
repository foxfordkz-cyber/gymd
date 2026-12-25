import { useEffect, useState } from 'react'
import { KeyRound, Trash2 } from 'lucide-react'
import { ErrorMsg } from './Tools'

// Only the administrator sees this. The server returns the last four characters, never the key.
export default function ClaudeKey({ api, changed }) {
  const [state, setState] = useState(null),
    [busy, set] = useState(true),
    [error, err] = useState(''),
    [message, say] = useState(''),
    [confirm, ask] = useState(false)
  async function run(body, method, done) {
    set(true)
    err('')
    say('')
    ask(false)
    try {
      const next = await api('ai-key', body, method)
      setState(next)
      changed(next.configured)
      if (done) say(next.warning || done)
      return true
    } catch (e) {
      err(e.message)
    } finally {
      set(false)
    }
  }
  useEffect(() => {
    run()
  }, [])
  async function submit(e) {
    e.preventDefault()
    const form = e.target
    const key = new FormData(form).get('key')
    if (await run({ key }, 'PUT', 'Claude подключён. Можно оценивать еду по фото.')) form.reset()
  }
  return (
    <div className="stack">
      <p>
        Ключ включает оценку еды по фото и ответы помощника для всех участников. Запросы оплачиваются с
        твоего счёта Anthropic. Сколько можно потратить за месяц, видно в профиле под расходами на
        Claude.
      </p>
      {state?.configured && (
        <div className="tip">
          Подключён ключ …{state.hint}
          {state.source === 'cloudflare' && '. Он задан в Cloudflare, ключ с сайта его заменит'}
        </div>
      )}
      <form className="stack" onSubmit={submit}>
        <label>
          {state?.configured ? 'Новый ключ API' : 'Ключ API'}
          <input
            name="key"
            type="password"
            required
            maxLength={300}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="sk-ant-api…"
          />
        </label>
        <p>
          Создай его на{' '}
          <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">
            platform.claude.com
          </a>{' '}
          и поставь там месячный лимит расходов. Подписка Claude Pro или Max ключ не заменяет.
        </p>
        <ErrorMsg value={error} />
        {message && <p role="status">{message}</p>}
        <button className="primary" disabled={busy}>
          <KeyRound />
          {busy ? 'Проверяю…' : 'Проверить и сохранить'}
        </button>
      </form>
      {state?.source === 'site' && (
        <button
          className="danger"
          disabled={busy}
          onClick={() => (confirm ? run({}, 'DELETE', 'Ключ удалён') : ask(true))}
        >
          <Trash2 />
          {confirm ? 'Подтвердить удаление' : 'Удалить ключ'}
        </button>
      )}
      <p className="small">
        Ключ хранится на сервере в зашифрованном виде. Посмотреть его здесь нельзя.
      </p>
    </div>
  )
}
