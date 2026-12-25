const account = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/

// After the account is deleted this phone forgets it as well: the talk with the helper, records that wait,
// plans, timers. What another person has on the same phone stays, and so does the language.
export function forgetPhone(id, storage = localStorage) {
  for (const key of Array.from({ length: storage.length }, (_, i) => storage.key(i)))
    if (key.startsWith('gymd-') && key !== 'gymd-lang' && (key.includes(id) || !account.test(key)))
      storage.removeItem(key)
}
