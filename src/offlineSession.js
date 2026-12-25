import { useState, useEffect } from 'react'
import { request } from './api.js'
import { storageError } from './outbox.js'
import { maxPacks, validPack } from './barcode.js'
import { t } from './lang.js'

// Safari 15 has Web Locks but no AbortSignal.timeout. There a request simply has no limit.
export const limit = () => AbortSignal.timeout?.(12000)

// The active account unlocks its outbox and saved labels only. A server
// request still needs the matching cookie.
const accountKey = 'gymd-active'
const packKey = 'gymd-packs-'
const signOutKey = 'gymd-signout'
// The conversation with the helper, see src/talk.js.
const talkKey = 'gymd-talk-'
export function activeAccount() {
  try {
    return localStorage.getItem(accountKey)
  } catch {
    return null
  }
}

function activate(id) {
  const previous = activeAccount()
  if (previous === id) return
  try {
    localStorage.removeItem(accountKey)
    if (previous) for (const key of [packKey, talkKey]) localStorage.removeItem(key + previous)
    if (id) localStorage.setItem(accountKey, id)
  } catch {
    // Online access can still work with storage disabled.
  }
}

export function cachePacks(id, packs) {
  if (activeAccount() !== id) return
  try {
    if (packs?.length) localStorage.setItem(packKey + id, JSON.stringify(packs))
    else localStorage.removeItem(packKey + id)
  } catch {
    // Storage can be unavailable. The open diary still has the labels in memory.
  }
}

export function offlineProfile() {
  const id = activeAccount()
  if (!id) return
  let packs = []
  try {
    const cached = JSON.parse(localStorage.getItem(packKey + id))
    if (Array.isArray(cached)) packs = cached.slice(0, maxPacks).filter(validPack)
  } catch {}
  const user = { id, name: 'Профиль', username: 'без сети' }
  return { me: { user, local: true, goals: { packs } }, api: request }
}

// Offline sign-out locks this device immediately. Clear the HttpOnly cookie
// before asking /me again. A later login must never be signed out by mistake.
export async function finishSignOut() {
  let id
  try {
    id = localStorage.getItem(signOutKey)
  } catch {
    return
  }
  if (!id) return
  try {
    await request('logout', {}, 'POST', id)
  } catch (e) {
    if (e.status !== 401) throw e
  }
  if (localStorage.getItem(signOutKey) === id) localStorage.removeItem(signOutKey)
}

export async function signOut(id, count) {
  if (
    count &&
    !window.confirm(t('Ждут отправки: ' + count + '. При выходе они удалятся с телефона. Выйти?'))
  )
    return false
  try {
    await request('logout', {}, 'POST', id, limit())
  } catch (e) {
    if (e.offline) {
      try {
        localStorage.setItem(signOutKey, id)
      } catch {
        throw Error(storageError)
      }
    } else if (e.status !== 401) {
      throw e
    }
  }
  if (activeAccount() === id) activate(null)
  return true
}

export function useSession() {
  const [session, set] = useState(undefined),
    [warning, warn] = useState(''),
    [offline, lost] = useState(''),
    [farewell, bid] = useState('')
  function enter(next) {
    if (!next?.me.demo) activate(next?.me.user.id ?? null)
    set(next)
  }
  function connect() {
    lost('')
    finishSignOut()
      .then(() => request('me'))
      .then((me) => enter(me.user ? { me, api: request } : null))
      .catch((e) => {
        if (e.offline) {
          const local = offlineProfile()
          return local ? set(local) : lost(e.message)
        }
        warn(e.message)
        set(null)
      })
  }
  useEffect(() => {
    if (session === undefined) return connect()
    if (!session) {
      const finish = () => finishSignOut().catch(() => {})
      window.addEventListener('online', finish)
      return () => window.removeEventListener('online', finish)
    }
    if (session.me.demo) return
    const id = session.me.user.id
    const expired = (event) => {
      if (event.detail !== id) return
      if (activeAccount() === id) activate(null)
      set(null)
      warn('Сессия истекла. Войди в тот же аккаунт для отправки записей.')
    }
    const changed = (e) => {
      if ((!e.key || e.key === accountKey) && activeAccount() !== id) set(null)
    }
    window.addEventListener('storage', changed)
    window.addEventListener('expired', expired)
    return () => {
      window.removeEventListener('storage', changed)
      window.removeEventListener('expired', expired)
    }
  }, [session])

  function exit(words = '') {
    set(null)
    warn('')
    bid(words)
  }
  return { session, enter, exit, warning, farewell, offline, connect }
}
