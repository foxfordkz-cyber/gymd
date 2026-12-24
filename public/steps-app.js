// Runs in the head of /steps-app: the language, and the key that Gymd put behind the #.
;(() => {
  const page = document.documentElement
  const KEPT = 'gymd-steps-key'
  let chosen = null
  try {
    chosen = localStorage.getItem('gymd-lang')
  } catch {
    // The language of the phone is used.
  }
  if (chosen ? chosen === '"kk"' : /^kk\b/i.test(navigator.language)) {
    page.lang = 'kk'
    document.title = 'Gymd: қадам қолданбасы'
  }

  // The key leaves the address bar at once. This tab keeps it, because Android may close the page while
  // the app is being installed.
  function take() {
    let key = /^#key=(gymd_steps_[a-f0-9]{64})$/.exec(location.hash)?.[1]
    if (location.hash) history.replaceState(null, '', location.pathname)
    try {
      if (key) sessionStorage.setItem(KEPT, key)
      else key = sessionStorage.getItem(KEPT)
    } catch {
      // Without a memory the page works until it is closed.
    }
    return key
  }

  const key = take()
  if (!key) return
  page.dataset.key = ''
  // The same address as appLink in src/Steps.jsx.
  const link = `${location.origin}/steps-app#key=${key}`
  const [scheme, rest] = link.split('://')
  addEventListener('DOMContentLoaded', () => {
    document.getElementById('open').href =
      `intent://${rest}#Intent;scheme=${scheme};package=io.github.foxfordkz_cyber.gymd;S.browser_fallback_url=${encodeURIComponent(link)};end`
  })
  // Without the app the button leads back to this page, and only the part behind the # changes.
  addEventListener('hashchange', () => {
    if (location.hash) page.dataset.missing = ''
    take()
  })
})()
