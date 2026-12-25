import React, { Component } from 'react'
import { recall } from './day'
import { Modal } from './Tools'

// What stands on the day until the drawing of the pet has come, see src/later.jsx. Nothing moves down
// then: a card for who has a pet, a row for who may get one, nothing for who has put the row away.
export function PetPlace({ id, missing }) {
  if (missing) return null
  if (recall('pet-' + id, null)) return <div className="card pet-card" />
  return recall('pet-off-' + id, false) ? null : <div className="card pet-none" />
}
export const PetWait = ({ close, missing }) =>
  missing ? (
    <Modal title="Питомец" close={close}>
      {missing}
    </Modal>
  ) : null

// A mistake in the pet must never take the diary along.
class Safe extends Component {
  state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  componentDidCatch() {
    this.props.close?.()
  }
  render() {
    return this.state.broken ? null : this.props.children
  }
}
export const safe = (Screen) => (props) => (
  <Safe close={props.close}>
    <Screen {...props} />
  </Safe>
)
