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
      lost = true
      let message = kazakh ? 'Байланыс жоқ. Қосылуды күтіп тұрмын…' : 'Нет связи. Жду подключения…'
      const show = () => {
        const text = document.getElementById('start')
        if (text) text.textContent = message
      }
      const retry = () => {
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
        if (tries < MOST) setTimeout(() => location.reload(), 1500 + tries * 1500)
      }
      addEventListener('DOMContentLoaded', show)
      if (navigator.onLine === false) {
        show()
        addEventListener('online', retry, { once: true })
      } else retry()
    },
    true,
  )
  addEventListener('load', () => {
    loaded = true
    if (lost) return
    try {
      sessionStorage.removeItem(KEY)
    } catch {
      // Nothing was stored.
    }
  })
})()
