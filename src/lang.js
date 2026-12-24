import { recall, remember } from './day.js'
import { translator } from './translate.js'

const wanted = () =>
  typeof navigator !== 'undefined' && /^kk\b/i.test(navigator.language ?? '') ? 'kk' : 'ru'
export const lang = recall('lang', null) ?? wanted()
let say = null

// Only for texts that never pass through JSX: a question of the browser, a drawn picture.
export const t = (text) => (say ? say(text) : text)

// The words are loaded only when they are needed. Without them the site stays Russian.
export async function prepare() {
  if (lang !== 'kk') return
  const [{ default: words }, { calendar }] = await Promise.all([
    import('./kk.js'),
    import('./kkDates.js'),
  ])
  say = translator({ ...calendar, ...words })
  document.documentElement.lang = 'kk'
  document.title = say(document.title)
}

export function choose(next) {
  remember('lang', next)
  location.reload()
}

const spoken = [
  'aria-label',
  'aria-valuetext',
  'aria-description',
  'placeholder',
  'title',
  'alt',
  'label',
]

// Text next to text is one line: «{done} из {all}» arrives as three children.
function line(children) {
  const next = [...children]
  for (let i = 0; i < next.length; i++) {
    if (typeof next[i] !== 'string' && typeof next[i] !== 'number') continue
    let end = i + 1
    while (typeof next[end] === 'string' || typeof next[end] === 'number') end++
    next[i] = say(next.slice(i, end).join(''))
    // The places stay, otherwise React would build the elements after them anew.
    next.fill(null, i + 1, end)
    i = end
  }
  return next
}

export function spell(type, props) {
  if (!say || props.translate === 'no') return props
  const next = { ...props }
  for (const name of spoken) if (typeof next[name] === 'string') next[name] = say(next[name])
  const { children } = props
  if (typeof children === 'string') next.children = say(children)
  else if (Array.isArray(children)) next.children = line(children)
  // A choice is saved in Russian.
  if (type === 'option' && props.value === undefined && children != null)
    next.value = [children].flat().join('')
  return next
}
