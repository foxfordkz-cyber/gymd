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
  let lost = false
  addEventListener(
    'error',
    (event) => {
      if (
        lost ||
        !(event.target instanceof Element) ||
        !event.target.matches('script, link[rel~=stylesheet]')
      )
        return
      lost = true
      const show = () => {
        const text = document.getElementById('start')
        if (text)
          text.textContent = tries < MOST ? 'Обновляю сайт…' : 'Сайт не загрузился. Обнови страницу.'
      }
      show()
      addEventListener('DOMContentLoaded', show)
      if (tries >= MOST) return
      sessionStorage.setItem(KEY, tries + 1)
      setTimeout(() => location.reload(), 1500 + tries * 1500)
    },
    true,
  )
  addEventListener('load', () => {
    if (lost) return
    try {
      sessionStorage.removeItem(KEY)
    } catch {
      // Nothing was stored.
    }
  })
})()
