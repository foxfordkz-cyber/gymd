import { useDeferredValue } from 'react'

// What stands below the edge of the screen. It is drawn after the page, in small steps, so that a phone
// answers the tap first. Nothing above it moves when it comes.
export const Below = ({ children }) => (useDeferredValue(true, false) ? children : null)
