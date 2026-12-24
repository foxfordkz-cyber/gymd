import React, { Component, Suspense, lazy, useEffect } from 'react'
import { recall } from './day'

// The drawing of the pet is as big as a page, so it comes after the day.
const Missing = ({ close }) => {
  useEffect(() => close?.(), [])
  return null
}
// A mistake in the pet must never take the diary along.
class Safe extends Component {
  state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  render = () => (this.state.broken ? <Missing close={this.props.close} /> : this.props.children)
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
  <Safe close={props.close}>
    <Suspense fallback={null}>
      <Screen {...props} />
    </Suspense>
  </Safe>
)
// Its place is there from the beginning, so nothing on the day moves down: a card for who has a pet, a
// row for who may get one and nothing for who has put the row away.
export const PetPlace = ({ id }) =>
  recall('pet-' + id, null) ? (
    <div className="card pet-card" />
  ) : recall('pet-off-' + id, false) ? null : (
    <div className="card pet-none" />
  )
export const PetCard = (props) => (
  <Safe>
    <Suspense fallback={<PetPlace id={props.id} />}>
      <Card {...props} />
    </Suspense>
  </Safe>
)
