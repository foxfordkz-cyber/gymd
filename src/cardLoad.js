// The coaching cards are a large file. It is not a part of the first page: it comes when a card is shown,
// once, and then stays on the phone (src/sw.js).
let files = null
let wait = null
export const loadedCards = () => files
export function loadCards() {
  wait ??= import('./cardFiles.js').then(
    (all) => (files = all),
    (error) => {
      // Without a network the next look tries again.
      wait = null
      throw error
    },
  )
  return wait
}
