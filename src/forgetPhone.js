const account = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/

// How this phone is set, without a word of a diary: the language, the bar, the rest and the pages that were open.
// `signout` tells the server at the next connection that somebody has signed out here without a network.
const SETTINGS = ['lang', 'bar', 'rest', 'rest-big', 'pages', 'signout'].map((name) => 'gymd-' + name)
// What the account has already been shown here: a reset of the password and the rules. Only dates.
const SHOWN = ['resets-', 'rules-'].map((name) => 'gymd-' + name)

// These carry the number of the pet and not of the person, so nobody can tell whose they are.
const PETS = /^gymd-pet-(seen|finds)-/

// After signing out, and after the account is deleted, this phone forgets the person: the talk with the helper,
// the advice of the coach, what hurts, plans, timers. What another person has on the same phone stays. A new key
// is forgotten as well, unless it stands above.
export function forgetPhone(id, { deleted = false, storage = localStorage } = {}) {
  for (const key of Array.from({ length: storage.length }, (_, i) => storage.key(i))) {
    if (!key.startsWith('gymd-') || SETTINGS.includes(key)) continue
    // Somebody else may have signed in next door, in another tab.
    if (key === 'gymd-active' && storage.getItem(key) !== id) continue
    if (!deleted && SHOWN.some((start) => key === start + id)) continue
    if (key.includes(id) || PETS.test(key) || !account.test(key)) storage.removeItem(key)
  }
}
