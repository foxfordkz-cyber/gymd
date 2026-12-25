import look from '../pet.css?inline'
import moves from '../petCapyMoves.css?inline'
export { default as Pet } from '../Pet.jsx'
export { default as PetCard } from '../PetCard.jsx'

// The drawing brings its own styles, so the first page of the site does not wait for them. All of their
// names begin with `pet`, nothing else changes its look when they come.
const style = document.createElement('style')
style.textContent = look + moves
document.head.append(style)
