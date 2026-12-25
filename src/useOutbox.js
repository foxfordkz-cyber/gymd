import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { request } from './api.js'
import { activeAccount, limit, signOut } from './offlineSession.js'
import { outbox, storageError } from './outbox.js'

export function useOutbox(session, { place, reload, restore, rememberPack }) {
  const { me } = session
  const owner = me.user.id
  const [rows, change] = useState([])
  const [problem, warn] = useState('')
  const [online, connection] = useState(navigator.onLine)
  const actions = useRef(null)
  actions.current = { place, reload, restore, rememberPack }
  const channel = useRef(null)
  const box = useMemo(() => {
    if (me.demo) return null
    return outbox({
      owner,
      storage: () => localStorage,
      online: () => navigator.onLine && activeAccount() === owner,
      lock: (key, fn) => {
        if (!navigator.locks || activeAccount() !== owner) throw Error(storageError)
        return navigator.locks.request(key, () => {
          if (activeAccount() !== owner) throw Error(storageError)
          return fn()
        })
      },
      send: (path, body, method) => request(path, body, method, owner, limit()),
      change,
      saved: (id, entry, gone, pack) => {
        if (pack) actions.current.rememberPack(pack)
        actions.current.place(entry, gone)
        if (id !== entry.id) channel.current?.postMessage([id, entry.id])
      },
    })
  }, [owner, me.demo])
  useEffect(() => {
    if (!box) return
    let alive = true
    const refresh = () => {
      try {
        change(box.read())
        warn(activeAccount() === owner && navigator.locks ? '' : storageError)
      } catch (e) {
        warn(e.message)
      }
    }
    refresh()
    if (typeof BroadcastChannel !== 'undefined') {
      channel.current = new BroadcastChannel(box.key)
      channel.current.onmessage = ({ data: [from, to] }) => box.aliases.set(from, to)
    }
    let local = me.local
    let running = false
    async function sync(force = false) {
      if (!navigator.onLine || running || activeAccount() !== owner) return
      running = true
      try {
        if (local) {
          const profile = await request('me', undefined, 'GET', owner)
          if (!alive || profile.user?.id !== owner) return
          actions.current.restore(profile)
          local = false
          force = true
        }
        const first = box.read()[0]
        if (first && !first.error) {
          await box.flush()
          force = true
        }
        if (alive && force) actions.current.reload()
      } catch (e) {
        if (alive && !e.offline && !e.status) warn(e.message)
      } finally {
        running = false
      }
    }
    const update = () => {
      connection(navigator.onLine)
      sync(true)
    }
    const other = (e) => {
      if (e.key !== box.key) return
      refresh()
      if (navigator.onLine) actions.current.reload()
    }
    const resume = () => {
      if (!document.hidden) sync()
    }
    window.addEventListener('storage', other)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    document.addEventListener('visibilitychange', resume)
    const retry = setInterval(resume, 15000)
    sync()
    return () => {
      alive = false
      clearInterval(retry)
      channel.current?.close()
      window.removeEventListener('storage', other)
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [box])

  const api = useCallback(
    async (path, body, method) => {
      if (!box) {
        const result = await session.api(path, body, method)
        if (body?.pack) actions.current.rememberPack(body.pack)
        return result
      }
      const day = ['water', 'feeling', 'putoff'].find((own) => own === path)
      if (path === 'entries' || path.startsWith('entries/') || day) {
        const { previous, delta, ...data } = body
        const deleted = method === 'DELETE'
        if (navigator.onLine && (!navigator.locks || activeAccount() === null) && !rows.length) {
          const result = await request(path, body, method, owner)
          if (body.pack) actions.current.rememberPack(body.pack)
          return result
        }
        const result = await box.write(
          deleted ? previous : day ? { ...data, type: day } : data,
          previous,
          deleted,
          delta,
        )
        warn('')
        return result
      }
      return request(path, body, method, owner, path.startsWith('barcode?') ? limit() : undefined)
    },
    [session, box, owner, rows.length],
  )
  // `list` holds { entry, prior, gone }. They stand on the phone at once and travel behind the screen.
  async function several(list) {
    if (box && navigator.locks && activeAccount() === owner) {
      const entries = await box.several(list)
      box
        .flush()
        .catch(() => {})
        .then(() => actions.current.reload())
      return entries
    }
    const entries = []
    for (const { entry, prior, gone } of list) {
      const path = prior ? 'entries/' + prior.id : 'entries'
      const body = gone ? { previous: prior } : { ...entry, ...(prior && { previous: prior }) }
      const result = await api(path, body, gone ? 'DELETE' : prior ? 'PUT' : 'POST')
      entries.push(result.entry ?? null)
    }
    return entries
  }
  const logout = async () => {
    if (!box) return true
    if (activeAccount() === null || !navigator.locks) {
      // A browser without storage cannot have accepted an offline save.
      if (rows.length) throw Error(storageError)
      return signOut(owner, 0)
    }
    return box.logout((count) => signOut(owner, count))
  }
  return { api, several, box, rows, problem, online, logout }
}
