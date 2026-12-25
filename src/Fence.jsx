import React, { Component } from 'react'
import { RotateCcw } from 'lucide-react'
import { broken } from './faults'

// A screen that breaks takes nothing else with it: the menu, the other pages and the records stay. With `page`
// it is the main part of the site, and the next page is tried again. `whole` is around everything.
export default class Fence extends Component {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  componentDidCatch(error) {
    broken(error)
  }
  componentDidUpdate({ page }) {
    if (page !== this.props.page && this.state.broken) this.setState({ broken: false })
  }
  render() {
    const { page, children } = this.props
    const shown = this.state.broken ? this.message() : children
    return page ? <main className={'wrap page-' + page}>{shown}</main> : shown
  }
  message() {
    const words = (
      <section className="card notice" role="alert">
        <h2>Экран сломался</h2>
        <p>
          Записи на месте. Открой сайт заново. Если не поможет, напиши: профиль, «Сообщить о проблеме».
        </p>
        <button className="primary" onClick={() => location.reload()}>
          <RotateCcw />
          Открыть заново
        </button>
      </section>
    )
    return this.props.whole ? <div className="loading">{words}</div> : words
  }
}
