import React, { Suspense, lazy, useEffect } from 'react'
import { recall } from './day'

// The drawing of the pet is as big as a page, so it comes after the day.
const Missing = ({ close }) => {
  useEffect(() => close?.(), [])
  return null
}
const later = (name) =>
  lazy(() =>
    import('./later/pet').then(
      (parts) => ({ default: parts[name] }),
      // No network before the site was stored: the diary goes on without the pet.
      () => ({ default: Missing }),
    ),
  )
const Screen = later('Pet'),
  Card = later('PetCard')
export const Pet = (props) => (
  <Suspense fallback={null}>
    <Screen {...props} />
  </Suspense>
)
// Who has a pet sees its place from the beginning, so nothing on the day moves down.
export const PetCard = (props) => (
  <Suspense
    fallback={
      recall('pet-' + props.id, null) && <div className="card pet-card" style={{ height: 128 }} />
    }
  >
    <Card {...props} />
  </Suspense>
)
