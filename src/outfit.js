import { createContext, useContext } from 'react'
import { findExercise } from './catalog'

// How this person does an exercise: `outfit` of gear.js, given to every screen by main.jsx.
export const Outfit = createContext(findExercise)
export const useOutfit = () => useContext(Outfit)
