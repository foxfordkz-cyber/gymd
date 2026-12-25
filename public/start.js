// Runs before the app. For a few seconds after a new version goes live the page can be newer than the
// files it asks for. Then it loads itself again instead of staying empty.
;(() => {
  const KEY = 'gymd-start'
  const MOST = 5
  let tries = MOST
  try {
    tries = Number(sessionStorage.getItem(KEY)) || 0
  } catch {
    // Without a memory of the attempts the page must not reload for ever.
  }
  // The app and its Kazakh words may be the very files that are missing.
  let kazakh = /^kk\b/i.test(navigator.language)
  try {
    const chosen = localStorage.getItem('gymd-lang')
    if (chosen) kazakh = chosen === '"kk"'
  } catch {
    // The language of the phone is used.
  }
  let lost = false
  let loaded = false
  let message = ''
  const show = () => {
    const text = document.getElementById('start')
    if (text) text.textContent = message
  }
  // Says what is wrong in #start and opens the site again. `needed` is asked right before that.
  function again(needed) {
    lost = true
    message = kazakh ? 'Байланыс жоқ. Қосылуды күтіп тұрмын…' : 'Нет связи. Жду подключения…'
    const retry = () => {
      if (!needed()) return (lost = false)
      try {
        if (tries < MOST) sessionStorage.setItem(KEY, tries + 1)
      } catch {
        tries = MOST
      }
      message =
        tries < MOST
          ? kazakh
            ? 'Сайт жаңарып жатыр…'
            : 'Обновляю сайт…'
          : kazakh
            ? 'Сайт жүктелмеді. Бетті жаңарт.'
            : 'Сайт не загрузился. Обнови страницу.'
      show()
      if (tries < MOST)
        setTimeout(() => (needed() ? location.reload() : (lost = false)), 1500 + tries * 1500)
    }
    addEventListener('DOMContentLoaded', show)
    if (navigator.onLine === false) {
      show()
      addEventListener('online', retry, { once: true })
    } else retry()
  }
  addEventListener(
    'error',
    (event) => {
      if (
        loaded ||
        lost ||
        !(event.target instanceof Element) ||
        !event.target.matches('script, link[rel~=stylesheet]')
      )
        return
      again(() => true)
    },
    true,
  )
  // A screen of the open diary has no file, see src/later.jsx. Whoever has left that screen may be
  // writing something, so nothing is reloaded then.
  addEventListener('missing', () => {
    if (lost) show()
    else again(() => !!document.getElementById('start'))
  })
  addEventListener('load', () => {
    loaded = true
    if (lost) return
    try {
      sessionStorage.removeItem(KEY)
    } catch {
      // Nothing was stored.
    }
  })
  // A tab may stay open for days and would go on with the version of the first one. Whoever comes back to
  // it gets the new version, but no training and no word is lost: while a sheet is open or something is
  // written in a field, the page stays as it is until the next time.
  const PAUSE = 10 * 60000
  let looked = Date.now()
  let outdated = false
  const busy = () =>
    !!document.querySelector('dialog[open]') ||
    [...document.querySelectorAll('input, textarea')].some(
      (field) =>
        field === document.activeElement ||
        (/^(text|textarea|search|number|password)$/.test(field.type) && field.value),
    )
  addEventListener('visibilitychange', async () => {
    if (document.hidden || navigator.onLine === false) return
    if (!outdated && Date.now() - looked > PAUSE) {
      looked = Date.now()
      try {
        // The worker names every file of the version that is live now.
        const own = new URL(document.querySelector('script[type=module]').src).pathname
        const response = await fetch('/sw.js', { cache: 'no-store' })
        outdated = response.ok && !(await response.text()).includes('"' + own + '"')
      } catch {
        // No connection. The next return asks again.
      }
    }
    if (outdated && !document.hidden && !busy()) location.reload()
  })
  // The diary of whoever is signed in is asked for at once and not after the app has arrived and
  // started. src/api.js takes every answer once, src/main.jsx asks for the same days.
  try {
    const id = localStorage.getItem('gymd-active')
    if (id && !localStorage.getItem('gymd-signout') && navigator.onLine !== false) {
      const now = new Date()
      const day = (month, date) =>
        new Date(Date.UTC(now.getFullYear(), now.getMonth() + month, date)).toISOString().slice(0, 10)
      const ask = (path, headers) =>
        fetch('/api/' + path, {
          headers,
          cache: 'no-store',
          signal: AbortSignal.timeout?.(12000),
        }).catch(() => null)
      const account = { 'X-Gymd-Account': id }
      const history = 'history?from=' + day(0, -61) + '&to=' + day(1, 14) + '&owner=' + id
      window.gymdAsked = {
        id,
        me: ask('me'),
        people: ask('people', account),
        [history]: ask(history, account),
      }
      // Later the diary may have changed.
      setTimeout(() => delete window.gymdAsked, 20000)
    }
  } catch {
    // The app asks by itself.
  }
})()
