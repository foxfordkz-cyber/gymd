import { Fragment, jsx as one, jsxs as many } from 'react/jsx-runtime'
import { spell } from '../lang'

// Every element of the site is made here, so this is the one place where a text can be spelled in
// the other language. Components get the Russian text and hand it on to an element.
const text = (type) => typeof type === 'string' || type === Fragment
export { Fragment }
export const jsx = (type, props, key) => one(type, text(type) ? spell(type, props) : props, key)
export const jsxs = (type, props, key) => many(type, text(type) ? spell(type, props) : props, key)
