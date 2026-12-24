export { Fragment } from 'react/jsx-runtime'
import { jsx, jsxs } from './jsx-runtime'

export const jsxDEV = (type, props, key, several) => (several ? jsxs : jsx)(type, props, key)
