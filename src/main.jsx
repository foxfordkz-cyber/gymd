import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bell,
  CalendarRange,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  CookingPot,
  ImagePlus,
  KeyRound,
  LockKeyhole,
  LogOut,
  MessageCircle,
  Moon,
  PawPrint,
  Pencil,
  PencilLine,
  Play,
  Plus,
  Scale,
  Sparkles,
  Target,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react'
import '@fontsource-variable/onest/index.css'
import '@fontsource-variable/sofia-sans-extra-condensed/index.css'
import './plate-kk.css'
import './style.css'
import './gym.css'
import './week.css'
import './looks'

import Auth, { Logo } from './Auth'
import { Metal, WeekBar } from './Barbell'
import Ground, { Rack, Track } from './Ground'
import { homeLift, outfit, shown, withBarbell, withWeights } from './gear.js'
import { Outfit } from './outfit'
import { cardioOf } from './Moves'
import ExportData from './Export'
import { Morning } from './Feeling'
import { Meals, Summary } from './Food'
import { DayPlate } from './Plate'
import { Dial, Moon as NightMoon, RestDay } from './Scenes'
import {
  ClaudeCost,
  ClaudeKey,
  CoachCard,
  DayPlan,
  EaseLine,
  Editor,
  Finish,
  FoodMark,
  GoalNote,
  Guide,
  Helper,
  Money,
  Month,
  PartForm,
  Password,
  Privacy,
  Pet,
  PetCard,
  Product,
  Progress,
  Protein,
  Relief,
  ReminderSheet,
  Setup,
  Story,
  Suggest,
  Summer,
  TaskList,
  Usual,
  Vitamins,
  WeekImport,
  WeekMaker,
  WeekPage,
  WeightGoal,
  dayHeading,
  fetchDishes,
  fetchFood,
  fetchHelper,
  fetchLater,
  fetchRest,
  forgetTalk,
  pages,
  sheets,
  titleOf,
  useArrived,
} from './later'
import { StoryCard, StoryRow } from './StoryCards'
import { useCoach } from './useCoach'
import { toldOn } from './weekStory'
import Together from './Together'
import { formula, normForWeek, visibleGoals, young } from './norms'
import { SENT_WITH_QUESTION } from './sentToClaude'
import FirstSteps from './FirstSteps'
import Language from './Language'
import { prepare, t } from './lang'
import { firstSteps, isNew } from './newDiary'
import { latestWeight } from './weight'
import { Again, AsideKeys, Library, LiftPicker, Muscles, Programs, Session } from './Training'
import Install from './Install'
import { Lift } from './Lift'
import { Menu, PageHead } from './Menu'
import { keep, leave, tapped } from './push'
import { forgetShared, sharedLost, takeShared } from './shared.js'
import { Phone, StepForm, StepsLine } from './Steps'
import Shape, { WaterLine, hours, waterGoal } from './Shape'
import { RestBar, useRest } from './Rest'
import Tasks from './Tasks'
import Technique from './Technique'
import AddMenu from './AddMenu'
import AskBar from './AskBar'
import { ErrorMsg, Goals, Modal } from './Tools'
import { needConnection } from './api'
import { findExercise, underPlan } from './catalog'
import { activeAccount, useSession, cachePacks } from './offlineSession'
import { putPack } from './barcode'
import { useOutbox } from './useOutbox'
import { overlay } from './outbox'
import { feelingOn, mustRest } from './wellbeing'
import { OutboxLine, Pending } from './OutboxView'
import {
  days,
  fmt,
  goesOn,
  iso,
  labels,
  local,
  monday,
  month,
  num,
  recall,
  remember,
  shift,
  total,
} from './day'
import { passed } from './feel.js'
import { groupNames, mostRested, nextWorkout, plural, streak, trainingDays, weekTraining } from './gym'
import { among, lineUp, openWork, setAside, withWaiting } from './putOff.js'
import { sameExercise, strengthSummary } from './lifting'
import { makeEntry, mealDraft, mealNow } from './nutrition'
import { putFood } from './products'
import { known } from './goalLists'
import { hasGuide } from './guideSteps'
import { useCourse } from './useCourse'
import { leftOver, overWeekday, refit } from './course'
import { asLift, exercises, namesOf, partOfEntry } from './parts'
import { openSections, pageIn } from './sections'
import {
  agenda,
  aimOf,
  habitKey,
  habitsOn,
  onDay,
  plannedOn,
  weekNow,
  weekPatch,
  weekday,
} from './schedule'

const names = {
  workouts: 'Тренировка',
  meals: 'Приём пищи',
  weight: 'Вес и замеры',
  sleep: 'Сон',
  tasks: 'Дело',
}
const isLift = (kind) => kind === 'lift'
// The answers about well-being come apart from the entries, only to their owner.
const withFeelings = (h) => (h.feelings ? { ...h, entries: [...h.entries, ...h.feelings] } : h)

function Week({ date, items, goals, pick }) {
  const trained = trainingDays(items)
  const planned = (d) => d >= iso() && plannedOn(goals, d)
  return (
    <section className="week">
      <button aria-label="Предыдущая неделя" onClick={() => pick(shift(date, -7))}>
        <ChevronLeft />
      </button>
      {days(monday(date), 7).map((d) => (
        <button
          key={d}
          aria-pressed={d === date}
          aria-label={
            fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }) +
            (!trained.has(d) && planned(d) ? ', по плану ' + planned(d).name : '')
          }
          className={[
            trained.has(d)
              ? 'trained'
              : planned(d)
                ? 'planned'
                : items.some((e) => e.date === d && e.type !== 'feeling')
                  ? 'dot'
                  : '',
            d === iso() ? 'today' : '',
          ].join(' ')}
          onClick={() => pick(d)}
        >
          <small>{fmt(d, { weekday: 'short' })}</small>
          <b>{local(d).getDate()}</b>
          <i />
        </button>
      ))}
      <button aria-label="Следующая неделя" onClick={() => pick(shift(date, 7))}>
        <ChevronRight />
      </button>
    </section>
  )
}

function Measures({ list, visible, own, goals, edit }) {
  return ['sleep', 'weight'].filter(visible).map((type) => {
    const Icon = type === 'sleep' ? Moon : Scale
    const e = list(type)[0]
    const known = type === 'sleep' ? e : e?.kg != null
    const value = !known ? 'Нет записи' : type === 'sleep' ? hours(e.hours) : num(e.kg) + ' кг'
    return (
      <button
        key={type}
        className={'card measure ' + type}
        disabled={!own}
        onClick={() => edit(type, e)}
      >
        {type === 'sleep' ? (
          <NightMoon part={known ? e.hours / (goals.sleep || 8) : 0} />
        ) : (
          <Dial kg={e?.kg} goal={own ? goals.weight : null} />
        )}
        <span>
          <Icon />
          {type === 'sleep' ? 'Сон' : 'Вес'}
          {own && (known ? <Pencil /> : <Plus />)}
        </span>
        <strong className={known ? '' : 'none'}>{value}</strong>
        <Pending entry={e} />
        {own && goals[type] > 0 && (
          <small>
            Цель · {num(goals[type])} {type === 'sleep' ? 'ч' : 'кг'}
          </small>
        )}
      </button>
    )
  })
}

// The line at the top of the day: what was trained, what is planned or what has rested longest.
// A day of rest is marked, it has its own picture.
function headline({ workouts, queue, name, schedule, history, date, own, off }) {
  if (workouts.length) return [groupNames(workouts) || workouts[0].name]
  if (off)
    return [
      'Тренировка отложена',
      date === iso() &&
        schedule?.next &&
        `Дальше ${onDay(schedule.next.date, iso())} «${schedule.next.day.name}»`,
      true,
    ]
  if (queue.length)
    return [
      name || groupNames(queue.map((name) => ({ name }))) || queue[0],
      (name ? 'По плану ' : 'Тренировка ') + (date === iso() ? 'на сегодня' : onDay(date, iso())),
    ]
  if (own && date < iso() && schedule?.day)
    return ['Без тренировки', `По плану было «${schedule.day.name}»`]
  if (!own || date < iso()) return ['Без тренировки']
  if (schedule?.missed)
    return [
      schedule.missed.day.name,
      `В плане ${onDay(schedule.missed.date, iso())}, отметки нет. Можно сделать сегодня`,
    ]
  if (schedule?.next)
    return [
      'День отдыха',
      `Дальше ${onDay(schedule.next.date, iso())} «${schedule.next.day.name}»`,
      true,
    ]
  if (date !== iso()) return ['Без тренировки']
  const rested = mostRested(history, date)
  if (rested)
    return [
      rested.name,
      `Без нагрузки ${rested.ago} ${plural(rested.ago, 'день', 'дня', 'дней')}, дольше остальных`,
    ]
  // Cardio alone tires no muscle on the map, so the date of the last training decides.
  const last = [...trainingDays(history)]
    .filter((day) => day <= date)
    .sort()
    .at(-1)
  if (!last) return ['Первая тренировка', 'Выбери упражнение и отметь первый подход']
  return last < shift(date, -1)
    ? ['Можно тренироваться', `Прошлая тренировка была ${fmt(last)}`]
    : ['День отдыха', 'Мышцы работали совсем недавно', true]
}

function Dashboard({ session, exit }) {
  const [me, profile] = useState(session.me)
  const { user } = me
  const [date, pick] = useState(iso()),
    [tab, turn] = useState('day'),
    [owner, view] = useState(user.id),
    [savedGoals, setGoals] = useState(me.goals || {}),
    [claude, setClaude] = useState(me.aiConfigured)
  const [directory, people] = useState({ people: [user], shares: [] }),
    [data, setData] = useState(null),
    [year, setYear] = useState(null),
    [sheet, show] = useState(null),
    [told, tell] = useState(null)
  const modal = useArrived(sheet, sheets[sheet?.kind])
  const [error, err] = useState(''),
    [toast, say] = useState(''),
    [busy, lock] = useState(false),
    [rev, refresh] = useState(0),
    [group, choose] = useState(null)
  const camera = useRef(null),
    gallery = useRef(null),
    guard = useRef(null)
  const rest = useRest()
  // The sign-in page may have been scrolled down to its form.
  useEffect(() => {
    // Chrome returns a promise here. React would call it as a cleanup and empty the page.
    window.scrollTo(0, 0)
  }, [])
  // Exercises chosen for a day but not started yet. They stay on this device.
  const [plan, setPlan] = useState(() => (me.demo ? null : recall('plan-' + user.id, null)))
  const enqueue = (next) => {
    setPlan(next)
    if (!me.demo) remember('plan-' + user.id, next)
  }
  // Reopen today's record of the same exercise instead of starting a second one. Cardio from the list
  // of exercises opens the countdown, also when the plan has it as minutes.
  const begin = (name, record) => {
    const today = list('workouts').filter((e) => sameExercise(e.name, name))
    const initial = record ?? today.find((e) => e.setsData)
    const ticked = !initial && today.find(partOf)
    const part = !initial && partIn(name)
    guard.current = null
    if (ticked) return editWorkout(ticked)
    if (part && part.part !== 'cardio') return show({ kind: 'part', name, part })
    show({ kind: 'lift', name, initial })
  }
  const start = () => open('pickExercise')
  // Not later than now: "Не сейчас" for the first setup, kept on this device.
  const [later, postpone] = useState(() => !me.demo && recall('later-' + user.id, false))
  // What was put behind the others comes back until all its sets are done.
  const finished = (name) => {
    const row = list('workouts').find((e) => sameExercise(e.name, name))
    const enough = among(put.later, name) ? 'every' : 'some'
    return row && (!row.setsData || row.setsData[enough](passed))
  }
  // The next planned exercise after `name`, or the first one that is still untouched.
  const following = (name) => {
    const at = queue.findIndex((n) => sameExercise(n, name))
    return [...queue.slice(at + 1), ...queue.slice(0, at + 1)].find(
      (n) => !sameExercise(n, name) && !finished(n),
    )
  }
  const own = owner === user.id,
    mayLeave = () => {
      if (['lift', 'planDay'].includes(modal?.kind) && guard.current) {
        if (
          guard.current === 'saving' ||
          !window.confirm(t('Есть несохранённые изменения. Закрыть без сохранения?'))
        )
          return false
        guard.current = null
      }
      return true
    },
    close = () => {
      if (mayLeave()) show((active) => (active === modal ? null : active))
    },
    open = (kind) => show({ kind }),
    edit = (type, initial, photoFirst) => show({ kind: 'edit', type, initial, photoFirst })
  const build = () => show({ kind: 'edit', type: 'meals', plate: true })
  const editWorkout = (e) =>
    e.setsData
      ? begin(e.name, e)
      : partOf(e)
        ? show({ kind: 'part', name: e.name, part: partIn(e.name), initial: e })
        : edit('workouts', e)
  const teach = (item, name) => show({ kind: 'technique', item, name: name ?? item.name })
  const connect = user.admin && !claude ? () => open('claude') : null
  const reload = () => refresh((x) => x + 1)
  // Show a saved entry at once. A sheet opened before the refresh ends must not start from old data.
  const place = (entry, gone) => {
    if (entry.type === 'putoff') return keepDay(entry)
    const change = (d) =>
      !d || !d.mark.endsWith('/' + user.id)
        ? d
        : {
            ...d,
            entries: [...d.entries.filter((e) => e.id !== entry.id), ...(gone ? [] : [entry])],
          }
    setData(change)
    setYear(change)
  }
  const store = (entry, gone) => {
    if (entry.type === 'workouts' && entry.date === today.current) trained.current = Date.now()
    if (entry.pending) return
    place(entry, gone)
    reload()
  }
  useEffect(() => {
    if (!me.demo) cachePacks(user.id, savedGoals.packs)
  }, [me.demo, user.id, savedGoals.packs])
  const pending = useOutbox(session, {
    place,
    reload,
    rememberPack: (pack) => setGoals((old) => ({ ...old, packs: putPack(old.packs, pack) })),
    restore: (next) => {
      profile(next)
      setGoals(next.goals)
      setClaude(next.aiConfigured)
    },
  })
  const { api, online, rows } = pending
  // Shared from another app, also before the sign-in.
  useEffect(() => {
    if (me.demo) return
    if (sharedLost()) say('Не удалось принять. Скопируй текст и вставь в помощника.')
    takeShared().then((shared) => {
      if (shared?.link) say('Пришла только ссылка. Скопируй ответ и вставь в помощника.')
      else if (shared) show({ kind: 'coach', first: { ...shared, shared: true } })
    })
  }, [])
  // Products, habits and the week of another device appear without opening the page anew. A form that
  // is open keeps what it was opened with, unless its save has just been refused.
  const saves = useRef(0)
  const keepDay = ({ id, type, date, pending, ...day }) => {
    saves.current++
    setGoals((old) => ({ ...old, putOff: { ...old.putOff, [date]: day } }))
  }
  // The tap is seen at once, the answer comes later. Without a network it waits with the other records.
  const putDay = (date, day) => {
    const entry = { ...day, date }
    keepDay(entry)
    api('putoff', entry, 'PUT').catch((e) => {
      err(e.message)
      freshGoals(true).catch(() => {})
    })
  }
  async function freshGoals(refused) {
    const started = saves.current
    const fresh = await api('me')
    if (saves.current !== started || fresh.user.id !== user.id) return
    if (refused || !windowOpen.current) setGoals(fresh.goals)
  }
  const packs = useMemo(
    () =>
      rows.reduce(
        (list, row) => (!row.deleted && row.body.pack ? putPack(list, row.body.pack) : list),
        savedGoals.packs ?? [],
      ),
    [rows, savedGoals.packs],
  )
  useEffect(() => {
    // Reminders are an extra: without them the diary opens all the same.
    if (online && me.pushKey) keep(api, user.id, me.pushKey).catch(() => {})
  }, [online, me.pushKey])
  const [unreachable, failed] = useState(false)
  const mark = month(date) + '/' + owner
  // Refresh the selected member's permissions on each day change.
  const fetchKey = own ? mark : date + '/' + owner
  async function loadPeople() {
    const d = await api('people')
    people(d)
    return d
  }
  useEffect(() => {
    let active = true
    err('')
    const start = month(date)
    const from = shift(start, -62),
      to = shift(month(start, 1), 13)
    Promise.all([api('people'), api('history?from=' + from + '&to=' + to + '&owner=' + owner)])
      .then(async ([users, h]) => {
        if (h.feelings && mustRest(h.feelings, savedGoals.ease, iso())) await fetchRest()
        if (active) {
          failed(false)
          people(users)
          setData({ ...withFeelings(h), from, to, mark: fetchKey })
        }
      })
      .catch((e) => {
        if (active) {
          if (own && e.offline) return failed(true)
          if (!own && !e.unsure) setData(null)
          err(e.message)
        }
      })
    return () => {
      active = false
    }
  }, [fetchKey, rev])
  // Coming back the next morning opens the new day, unless a window is still open or a training of this
  // evening is going on: the next exercise belongs to the same training.
  const today = useRef(iso()),
    trained = useRef(0),
    windowOpen = useRef(false)
  windowOpen.current = !!modal
  const stays = () =>
    windowOpen.current || (goesOn(today.current) && Date.now() - trained.current < 5400000)
  useEffect(() => {
    const fn = () => {
      if (document.hidden) return
      if (!stays()) {
        const before = today.current
        today.current = iso()
        pick((shown) => (shown === before ? today.current : shown))
      }
      if (!me.demo && !windowOpen.current) freshGoals().catch(() => {})
      reload()
    }
    document.addEventListener('visibilitychange', fn)
    const timer = setInterval(() => {
      if (!stays() && today.current !== iso()) fn()
    }, 60000)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', fn)
    }
  }, [])
  // A year of records for streaks, personal bests and the muscle map. The recent part above is
  // read again after every change, this one only once a day.
  const yearKey = iso() + '/' + owner
  useEffect(() => {
    let active = true
    api('history?from=' + shift(iso(), -364) + '&to=' + iso() + '&owner=' + owner)
      .then((h) => active && setYear({ ...withFeelings(h), mark: yearKey }))
      // The recent records are enough to work with, so this failure stays quiet.
      .catch(() => {})
    return () => {
      active = false
    }
  }, [yearKey, online])
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => say(''), 3200)
      return () => clearTimeout(id)
    }
  }, [toast])
  const loaded = data?.mark === fetchKey
  const ready = loaded || (own && (!online || unreachable || me.local))
  useEffect(() => {
    if (ready || error) fetchLater()
  }, [ready, error])
  const { week } = savedGoals
  const read = (entries) => (own ? underPlan(overlay(entries, rows), week) : entries)
  const items = useMemo(() => read(loaded ? data.entries : []), [loaded, data, own, rows, week])
  const types = loaded ? data.types : own ? ['workouts', 'weight', 'sleep', 'meals'] : []
  const history = useMemo(() => {
    if (!ready) return []
    if (!loaded || year?.mark !== yearKey) return items
    const older = year.entries.filter(
      (e) =>
        (e.date < data.from || e.date > data.to) &&
        (e.type === 'feeling' || types.includes(e.type === 'water' ? 'meals' : e.type)),
    )
    return read([...older, ...data.entries].sort((a, b) => a.date.localeCompare(b.date)))
  }, [ready, loaded, data, year, yearKey, items])
  const visible = (t) => types.includes(t),
    list = (t) => items.filter((e) => e.date === date && e.type === t)
  // The plan of the week fills the day by itself. A choice made for this date comes first, even an
  // empty one.
  const now = iso()
  const lastKg = latestWeight(history, now)?.kg
  const look = useMemo(() => outfit(own ? { week } : null, history, date), [own, week, history, date])
  // A week told from a part of the records would be wrong, so its story waits for the whole year.
  const whole = loaded && year?.mark === yearKey
  const chosen = useMemo(() => withWaiting(savedGoals, rows), [savedGoals, rows])
  const goals = useCourse(
    visibleGoals(chosen, own ? lastKg : null, now),
    history,
    own && whole,
    now,
    user.id,
  )
  const stories = own &&
    ready &&
    online &&
    !unreachable && {
      items: history,
      goals,
      today: now,
      seen: 'stories-' + user.id,
      whole,
      open: tell,
    }
  const schedule = useMemo(
    () => (own && ready ? agenda(goals, history, date, now) : null),
    [own, ready, goals, history, date, now],
  )
  const picked = own && plan?.date === date ? plan : null
  const planned = date >= now ? schedule?.day : null
  // Without a network the goals are not here after a reload, then the plan on this device knows it.
  const put = (own && (goals.putOff?.[date] ?? picked?.put)) || {}
  const base = picked?.names ?? (planned ? namesOf(planned) : [])
  const moved = date >= now ? (put.more ?? []).filter((n) => !among(base, n)) : []
  const all = [...base, ...moved]
  const queue = lineUp(all, put)
  const queueName = picked ? picked.name : planned?.name
  // A tap on a reminder: a new window has it in its address, an open one gets a message.
  const [called, call] = useState(tapped)
  useEffect(() => {
    const hear = ({ data }) => data?.open && call(data.open)
    navigator.serviceWorker?.addEventListener('message', hear)
    return () => navigator.serviceWorker?.removeEventListener('message', hear)
  }, [])
  useEffect(() => {
    if (!called) return
    // An open window may hold something that is not saved yet.
    if (modal) return call(null)
    if (!own) return view(user.id)
    if (date !== now) return pick(now)
    if (!ready) return
    call(null)
    tell(null)
    go(called === 'food' ? 'food' : 'day')
    if (called === 'food') edit('meals')
    if (called === 'weight') record('weight')
    if (called === 'pet') open('pet')
  }, [called, own, date, ready])
  // A training moved to another day brings its own numbers along.
  const aim = (name) => {
    const same = (n) => sameExercise(n, name)
    if (!own) return null
    const lift = picked?.lifts?.find((l) => same(l.name)) ?? aimOf(goals, date, same)
    if (!lift) return null
    const source = picked?.lifts?.includes(lift)
      ? picked
      : [plannedOn(goals, date), ...weekNow(goals)].find((day) => day?.lifts.includes(lift))
    return homeLift(source, lift.name) ? { ...lift, home: true } : lift
  }
  // A warm-up, cardio or a cool-down opens a short form instead of sets.
  const partIn = (name, lifts) => {
    const lift = lifts?.find((l) => sameExercise(l.name, name)) ?? aim(name)
    return lift?.part ? lift : null
  }
  const partOf = (e) => partOfEntry(e, partIn(e.name))
  // Football has no sets: a planned day without exercises opens the form with the duration.
  const launch = (name, lifts) => {
    const part = partIn(name, lifts)
    if (part && !list('workouts').some((e) => sameExercise(e.name, name)))
      return show({ kind: 'part', name, part })
    const football = (d) => d && !exercises(d.lifts).length && d.name === name
    if (!part && [planned, ...(goals.week ?? [])].some(football)) return edit('workouts', { name })
    begin(name)
  }
  const train = (day) => {
    pick(now)
    chooseDay({ date: now, names: namesOf(day), name: day.name, lifts: day.lifts })
    guard.current = null
    close()
    go('day')
  }
  // Water is one number per day. Quick taps add up before the first answer comes back.
  const cup = useRef({}),
    sending = useRef(Promise.resolve())
  function drink(ml) {
    const before = cup.current[date] ?? list('water')[0]?.ml ?? 0
    const entry = { id: 'water-' + date, type: 'water', date, ml: Math.max(0, before + ml) }
    entry.ml = Math.min(20000, entry.ml)
    cup.current[date] = entry.ml
    sending.current = sending.current
      .then(() => api('water', { date: entry.date, ml: entry.ml, ...(!loaded && { delta: ml }) }, 'PUT'))
      .then(({ entry }) => {
        if (!entry.pending) {
          place(entry)
          if (cup.current[entry.date] === entry.ml) reload()
        }
      })
      .catch((e) => {
        delete cup.current[entry.date]
        err(e.message)
      })
      .finally(() => {
        // Only the last tap reads the diary again, an earlier one would show an old number.
        if (cup.current[entry.date] !== undefined && cup.current[entry.date] !== entry.ml) return
        delete cup.current[entry.date]
      })
  }
  async function write(entry, prior, clientId = draft.current) {
    const id = prior?.id
    entry = { ...entry, ...(id ? { previous: prior } : { clientId }) }
    let result
    try {
      result = await api(id ? 'entries/' + id : 'entries', entry, id ? 'PUT' : 'POST')
      store(result.entry)
      if (!result.entry.pending) say('Запись сохранена')
    } catch (e) {
      if (e.status) reload()
      throw e
    }
    if (!helping) close()
    return result.entry
  }
  // Many records of one tap, see src/useOutbox.js.
  async function several(list) {
    const done = await pending.several(list)
    list.forEach(({ prior, gone }, i) => {
      const entry = done[i] ?? prior
      if (!entry.pending) store(entry, gone)
    })
    return done
  }
  async function erase(entry) {
    const result = await api('entries/' + entry.id, { previous: entry }, 'DELETE')
    if (result.entry?.pending) return
    store(entry, true)
    say('Запись удалена')
  }
  async function markPart({ name, minutes }) {
    lock(true)
    err('')
    try {
      await write(makeEntry('workouts', date, { name, minutes }), null, crypto.randomUUID())
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const drop = (name) =>
    enqueue({ ...picked, date, names: all.filter((n) => n !== name), name: queueName })
  // A training that is chosen anew has nothing put off.
  function chooseDay(next) {
    enqueue(next)
    if (goals.putOff?.[next.date]) putDay(next.date, {})
  }
  // `where` is 'later', 'off' or null for back again, without a name it is the whole training.
  function aside(name, where) {
    const next = setAside(put, name, where, { names: all, entries: list('workouts') })
    // The plan stays on this device too, so that a page opened without a network goes on with it.
    const lifts = picked?.lifts ?? planned?.lifts
    enqueue(base.length ? { ...picked, date, names: all, name: queueName, lifts, put: next } : null)
    putDay(date, next)
    // Taken back here, it is not waiting on another day any more.
    const back = where ? [] : name ? [name] : (put.off ?? [])
    for (const [on, day] of Object.entries(goals.putOff ?? {})) {
      const more = day.more?.filter((n) => !among(back, n))
      if (on > date && more && more.length < day.more.length) putDay(on, { ...day, more })
    }
    return openWork(list('workouts'), lineUp(all, next), next)
  }
  // An exercise of today on another day, or away from it again.
  function moveTo(name, on) {
    const day = goals.putOff?.[on] ?? {}
    const more = (day.more ?? []).filter((n) => !sameExercise(n, name))
    putDay(on, { ...day, more: among(day.more, name) ? more : [...more, name] })
  }
  // On the screen of an exercise the next one opens at once, after the last one the end of the training.
  function goOn(name, where) {
    if (!mayLeave()) return
    const { open: record, next, started } = aside(name, where)
    if (record) editWorkout(record)
    else if (next) launch(next)
    else show(started ? { kind: 'finish' } : null)
  }
  async function savePart(entry) {
    const { name, initial, part } = modal
    const next = !initial && hasGuide(part) && queue.includes(name) && following(name)
    await write(entry, initial)
    // After the treadmill the first exercise is the next thing on the screen.
    if (next) launch(next)
    // "Кардио" of the plan was done under another name.
    if (!initial && queue.includes(name) && !sameExercise(entry.name, name)) drop(name)
  }
  // The planned "Эллипс" is done as well when "Эллипсоид" was started from the list of exercises.
  function storeLift(entry, gone) {
    store(entry, gone)
    const item = findExercise(entry.name)
    if (gone || !item?.cardio || !strengthSummary(entry.setsData).completed) return
    const twin = queue.find(
      (n) => partIn(n)?.part === 'cardio' && findExercise(n) === item && !sameExercise(n, entry.name),
    )
    if (twin && !finished(twin)) drop(twin)
  }
  async function change(t, patch) {
    lock(true)
    err('')
    try {
      // The first tick of a weekly habit makes its record for this day.
      if (t.id) await write({ ...t, ...patch }, t)
      else await write({ ...t, ...patch }, null, habitKey(t.habit, t.date))
      if (patch.date) say('В плане на ' + fmt(patch.date) + ' · ' + t.name)
    } catch (e) {
      err(e.message)
    } finally {
      lock(false)
    }
  }
  const [confirm, ask] = useState(false)
  // One id per opened form, so pressing "Добавить" again after a lost answer adds nothing twice.
  const draft = useRef(null)
  useEffect(() => {
    ask(false)
    draft.current = crypto.randomUUID()
  }, [modal])
  async function remove() {
    if (!confirm) return ask(true)
    lock(true)
    try {
      await erase(modal.initial)
    } catch (e) {
      err(e.message)
    } finally {
      close()
      lock(false)
    }
  }
  // The helper stays open after a save, its answer says that it is done. So do the reminders.
  const helping = ['coach', 'reminders', 'finish', 'pet'].includes(modal?.kind)
  // Only the changed part is sent, the server keeps the rest.
  async function saveGoals(patch) {
    const body = me.demo ? patch : { ...patch, previous: known(savedGoals, patch) }
    saves.current++
    const { goals: saved } = await api('goals', body, 'PUT').catch(async (e) => {
      if (e.status === 409) await freshGoals(true).catch(() => {})
      throw e
    })
    saves.current++
    setGoals(saved)
    guard.current = null
    if (!helping) show((active) => (active === modal ? null : active))
    return saved
  }
  const newNorm = (norm) => (norm ? `. Норма теперь ${num(norm.kcal)} ккал` : '')
  // `since` is given when an old week comes back with its own beginning.
  const saveWeek = async (week, since) => {
    const norm = normForWeek(goals, week, lastKg, now)
    const { course } = goals
    await saveGoals({
      ...weekPatch(goals, week, now),
      ...(since && { weekSince: since }),
      ...norm,
      ...(course && { course: refit(course, goals.week, week) }),
    })
    // The plan of today may have been changed by hand before.
    enqueue(null)
    say((week.some(Boolean) ? 'План недели сохранён' : 'План недели пуст') + newNorm(norm))
  }
  async function saveImport(patch) {
    const norm = patch.week && normForWeek(goals, patch.week, lastKg, now)
    const { course } = goals
    const moved = course &&
      patch.week &&
      !patch.course && { course: leftOver(course, goals.week, patch.week) }
    await saveGoals({ ...patch, ...norm, ...moved })
    enqueue(null)
    pick(now)
    go('plan')
    say(norm ? 'План стоит в неделе' + newNorm(norm) : 'План стоит в неделе, каждый день можно поменять')
  }
  // `week` is given when the exercises of the plan leave the week together with it.
  async function saveCourse(course, week) {
    const norm = week && normForWeek(goals, week, lastKg, now)
    await saveGoals({ ...(week && weekPatch(goals, week, now)), ...norm, course })
    enqueue(null)
    say(course ? 'План по неделям сохранён' : 'Плана по неделям больше нет')
  }
  const saveDay = (index, day, more = []) =>
    saveWeek(
      (goals.week ?? Array(7).fill(null)).map((old, i) => (i === index || more.includes(i) ? day : old)),
    )
  async function finishSetup({ goals: patch, kg }) {
    if (kg)
      store((await session.api('entries', { type: 'weight', date: now, kg }, 'POST', user.id)).entry)
    await saveGoals(patch)
    if (patch.week) {
      enqueue(null)
      pick(now)
      go('plan')
    }
    say(patch.week ? 'План готов, каждый день можно поменять' : 'Норма сохранена')
  }
  const habits = goals.habits ?? []
  const editHabit = (task) => {
    const habit = task && habits.find((h) => h.id === (task.habit ?? task.id))
    if (task && !habit) return false
    show({ kind: 'edit', type: 'tasks', habit: habit ?? null, initial: habit && { name: habit.name } })
    return true
  }
  // Without weekdays it is a thing for one date, with them a habit.
  async function saveTask(entry, repeat) {
    const { habit, initial } = modal
    if (!repeat?.length) return write(entry, initial)
    const next = {
      id: habit?.id ?? draft.current,
      name: entry.name,
      days: repeat,
      since: habit?.since ?? (date < now ? date : now),
    }
    await saveGoals({ habits: [...habits.filter((h) => h.id !== next.id), next] })
    say('Дело повторяется каждую неделю')
  }
  async function removeHabit() {
    if (!confirm) return ask(true)
    lock(true)
    try {
      await saveGoals({ habits: habits.filter((h) => h.id !== modal.habit.id) })
      say('Дело больше не повторяется')
    } catch (e) {
      err(e.message)
      close()
    } finally {
      lock(false)
    }
  }
  // An older server has no place for the answers, then nobody is asked.
  const asks = own && loaded && !!data.feelings && date === now
  const feel = async (patch) => store((await api('feeling', { date, ...patch }, 'PUT')).entry)
  const relief = asks && (
    <Relief items={history} goals={goals} today={now} id={me.demo ? null : user.id} save={saveGoals} />
  )
  const record = (type, more) => show({ kind: 'edit', type, initial: list(type)[0], ...more })
  // By its name: the list may have changed on another device since the window was opened.
  const saveFood = (old, food) => {
    const at = old?.index == null ? null : (goals.foods ?? []).findIndex((f) => f.name === old.name)
    return saveGoals({ foods: putFood(goals.foods, at, food) })
  }
  function go(id) {
    turn(id)
    window.scrollTo(0, 0)
  }
  function leaveFor(id) {
    close()
    go(id)
  }
  async function logout() {
    try {
      if (!(await pending.logout())) return
      leave(user.id)
      remember('plan-' + user.id, null)
      forgetTalk(user.id)
      forgetShared()
      exit()
    } catch (e) {
      err(e.message)
      close()
    }
  }
  const filtered = directory.people.filter((p) => p.id === user.id || p.types?.length)
  const titles = {
    pickExercise: 'Выбери упражнение',
    lift: modal?.name,
    part: modal?.name,
    technique: modal?.name,
    finish: 'Итог тренировки',
    plan: 'Список дел',
    add: 'Добавить',
    setup: 'Настроим за минуту',
    norm: 'Цель и норма',
    maker: 'План недели',
    import: 'План от ИИ',
    planDay: modal?.kind === 'planDay' && dayHeading(modal.index, now),
    coach: modal?.ask ? titleOf(modal.ask, goals, now) : 'Помощник',
    calendar: 'Календарь',
    goals: 'Мои цели',
    stepEdit: 'Шаги',
    phone: 'Подключить телефон',
    access: 'Участники и доступ',
    account: user.name,
    password: 'Сменить пароль',
    reminders: 'Напоминания',
    claude: 'Ключ Claude',
    product: modal?.food ? 'Продукт' : 'Новый продукт',
    edit: names[modal?.type],
  }
  const dayTitle =
    date === iso()
      ? 'Сегодня'
      : date === shift(iso(), -1)
        ? 'Вчера'
        : date === shift(iso(), 1)
          ? 'Завтра'
          : fmt(date, { weekday: 'long' })
  const menu = openSections(own, data?.mark.endsWith('/' + owner) ? data.types : null)
  const wanted = pageIn(menu, tab)
  const page = useArrived(wanted, pages[wanted])
  // Pages that show one day. A date chosen in the sheet stays on them, elsewhere it opens «День».
  const daily = ['day', 'gym', 'food', 'money', 'body'].includes(page)
  // One answer for the last full week. It is counted only where somebody sees it.
  const coach = useCoach({
    on:
      (own && whole && modal?.ask === 'week') ||
      (!!stories?.whole &&
        (!!told ||
          ['body', 'progress'].includes(page) ||
          (page === 'day' && !!toldOn(now, new Date().getHours())))),
    items: history,
    goals,
    today: now,
    id: me.demo ? null : user.id,
    hands: {
      saveWeek,
      saveGoals,
      write,
      train,
      open,
      pick,
      go,
      build,
      edit,
      record,
      habits,
      aim: () => setAim(),
    },
  })
  const calendar = {
    api,
    owner,
    own,
    date,
    today: now,
    items: history,
    // Until the diary is loaded `history` holds only what waits on this phone.
    known: !loaded
      ? []
      : [[data.from, data.to], ...(year?.mark === yearKey ? [[shift(now, -364), now]] : [])],
    rows: own ? rows : [],
    goals,
    types,
  }
  const workouts = list('workouts')
  const work = openWork(workouts, queue, put)
  const asideKeys = modal?.name && among(work.todo, modal.name) && (
    <AsideKeys
      later={work.todo[1] && (() => goOn(modal.name, 'later'))}
      off={() => goOn(modal.name, 'off')}
    />
  )
  const moves = workouts.filter((e) => !partOf(e))
  const goal = (own && goals.perWeek) || 3
  const doneWeek = weekTraining(history, date).length
  const inRow = streak(history, iso())
  const [title, under, restful] = ready
    ? headline({
        workouts: put.all && !work.started ? [] : moves.length ? moves : queue.length ? [] : workouts,
        queue,
        name: queueName,
        schedule,
        history,
        date,
        own,
        off: put.all,
      })
    : []
  const kcal = total(list('meals'), 'kcal')
  const steps = queue.filter((n) => !partIn(n))
  // What the scene of the day shows: an exercise, or the cardio of a day without one.
  const item = shown([...steps, ...moves.map((e) => e.name)], look)
  const cardio = cardioOf([
    ...queue.map((name) => ({ name, kind: partIn(name)?.part })),
    ...workouts.map((e) => ({ name: e.name, kind: partOf(e) })),
  ])
  const queued = steps.findIndex((n) => sameExercise(n, modal?.name))
  const sessionProps = {
    entries: workouts,
    own,
    queue,
    aim,
    start: launch,
    add: start,
    resting: !!schedule && !planned,
    restore: put.all
      ? () => aside(null, null)
      : picked && planned && !picked.names.length
        ? () => enqueue(null)
        : null,
    replan: planned && date > now ? () => show({ kind: 'planDay', index: weekday(date) }) : null,
    edit: editWorkout,
    finish: () => open('finish'),
    put,
    aside,
    partOf,
    mark: markPart,
    busy,
  }
  // What the empty day proposes: a missed training of the plan or, without a plan, the last one.
  function proposal() {
    if (!own || date !== now || picked || put.all) return null
    if (schedule?.missed) {
      const { day, date: was } = schedule.missed
      return {
        note: 'Из плана, ' + fmt(was, { weekday: 'long' }),
        title: day.name,
        names: day.lifts.map((l) => l.name),
        action: 'Сделать сегодня',
        start: () => {
          chooseDay({ date, names: namesOf(day), name: day.name, lifts: day.lifts })
          launch(namesOf(day)[0], day.lifts)
        },
        skip: () => aside(null, 'off'),
      }
    }
    const last = !schedule && nextWorkout(history, date)
    return (
      last && {
        note: 'Тренировка от ' + fmt(last.date),
        names: last.names,
        action: 'Повторить тренировку',
        start: () => {
          chooseDay({ date, names: last.names })
          begin(last.names[0])
        },
      }
    )
  }
  // A new diary starts with a short list instead of an empty training.
  const starting = own && ready && !later && date === now && firstSteps(goals, history)
  const blank = starting && isNew(goals, history)
  const early =
    starting &&
    !blank &&
    stories?.whole &&
    trainingDays(history).size < 3 &&
    !starting.every((s) => s.done)
  const setAim = (wish) => show({ kind: goals.week ? 'norm' : 'setup', wish })
  const firstCard = (blank || early) && (
    <FirstSteps
      first={blank}
      steps={starting}
      hide={putOff}
      open={{
        aim: () => setAim(),
        plan: () => go('plan'),
        weight: () => edit('weight'),
        training: start,
        meal: () => go('food'),
      }}
    />
  )
  const invite = own && ready && !goals.week && !later && date === now && !firstCard && (
    <section className="card plan-start">
      <h2>Не собирай каждый день с нуля</h2>
      <p>
        Выбери дни недели, например вт, чт и сб. Тренировки встанут на них сами, норму калорий посчитаю
        по росту и весу.
      </p>
      <button className="primary full" onClick={() => open('setup')}>
        <CalendarRange />
        Настроить за минуту
      </button>
      <button className="secondary full" onClick={() => open('import')}>
        <ClipboardPaste />
        Вставить план от ИИ
      </button>
      <button className="secondary full" onClick={putOff}>
        Не сейчас
      </button>
    </section>
  )
  function putOff() {
    postpone(true)
    if (!me.demo) remember('later-' + user.id, true)
  }
  const chooseSet = (list) => {
    chooseDay({ date, names: list })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  // On the day of a training its main button comes first, the card of the week stands below it.
  const story = stories && page === 'day' && date === now && <StoryCard {...stories} coach={coach} />
  const morning = asks && page === 'day' && trainingDays(history).has(shift(now, -1)) && (
    <Morning key={now} felt={feelingOn(items, now)} answer={feel} />
  )
  const pet = own && date === now && !me.demo && !firstCard && (
    <PetCard api={api} id={user.id} date={now} changed={data} open={() => open('pet')} />
  )
  const addMeal = () => (claude && online ? camera.current?.click() : edit('meals', null, true))
  const screen = (
    <>
      <header className="top">
        <div className="wrap">
          <Logo />
          <Menu menu={menu} page={page} go={go} />
          <button className="date" onClick={() => open('calendar')}>
            <strong>{dayTitle}</strong>
            <span>{fmt(date)}</span>
            <ChevronDown />
          </button>
          <div className="actions">
            {own && (
              <button className="icon" aria-label="Добавить запись" onClick={() => open('add')}>
                <Plus />
              </button>
            )}
            {own && (
              <button className="icon" aria-label="Помощник" onClick={() => open('coach')}>
                <MessageCircle />
              </button>
            )}
            <button className="avatar" aria-label="Профиль и доступ" onClick={() => open('account')}>
              <span translate="no">{user.name[0].toUpperCase()}</span>
            </button>
          </div>
        </div>
      </header>
      <main className={'wrap page-' + page}>
        {me.demo && (
          <div className="note-line">
            Демо, изменения временные
            <button className="text-btn" onClick={logout}>
              Выйти <LogOut />
            </button>
          </div>
        )}
        {(filtered.length > 1 || !own) && (
          <label className="switch">
            <Users />
            <select aria-label="Чей дневник" value={owner} onChange={(e) => view(e.target.value)}>
              {filtered.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id === user.id ? 'Мой дневник' : p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {own && !me.demo && (
          <OutboxLine {...pending} online={online && !unreachable} reload={reload} pick={pick} />
        )}
        <ErrorMsg value={error} />
        {error && (
          <button className="secondary" onClick={reload}>
            Обновить
          </button>
        )}
        {!own && !ready && error && (
          <button className="secondary" onClick={() => view(user.id)}>
            Вернуться в мой дневник
          </button>
        )}
        {!own && ready && (
          <div className="note-line">
            <span>
              <LockKeyhole /> Только просмотр · {types.map((t) => labels[t]).join(', ')}
            </span>
          </div>
        )}
        <PageHead
          menu={menu}
          page={page}
          go={go}
          note={['gym', 'food', 'money', 'body'].includes(page) && date !== now && fmt(date)}
        />
        {stories && ['body', 'progress'].includes(page) && <StoryRow {...stories} />}
        {coach && page === 'body' && <CoachCard coach={coach} />}
        {['day', 'food', 'money', 'body'].includes(page) && (
          <Week date={date} items={items} goals={own ? goals : {}} pick={pick} />
        )}
        {!ready && !error && <p className="wait">Загружаю дневник…</p>}
        {[
          [camera, 'environment'],
          [gallery, undefined],
        ].map(([ref, capture], i) => (
          <input
            key={i}
            type="file"
            ref={ref}
            hidden
            accept="image/*"
            capture={capture}
            onChange={(e) => {
              const photoFile = e.target.files?.[0]
              e.target.value = ''
              if (photoFile) show({ kind: 'edit', type: 'meals', photoFirst: true, photoFile })
            }}
          />
        ))}
        {page === 'day' && relief}
        {!queue.length && morning}
        {!queue.length && story}
        {ready && own && (page === 'day' || (page === 'food' && date === now)) && (
          <AskBar
            key={page}
            food={page === 'food' ? 'Вставь ответ из Gemini или напиши, что было на столе' : undefined}
            wake={fetchHelper}
            note={claude && online && !young(goals.about) && SENT_WITH_QUESTION}
            send={(text) => show({ kind: 'coach', first: { text, ate: page === 'food' } })}
          />
        )}
        {ready && page === 'day' && (
          <div className="columns">
            <div className="col">
              {!queue.length && pet}
              {visible('workouts') && (
                <>
                  {blank ? (
                    firstCard
                  ) : (
                    <section className="hero">
                      <h1>{title}</h1>
                      {under && <p>{under}</p>}
                      {restful ? (
                        <RestDay />
                      ) : withWeights(own ? goals : null, history, date) ? (
                        withBarbell(own ? goals : null, history, date) ? (
                          <WeekBar key={monday(date) + owner} done={doneWeek} goal={goal} />
                        ) : (
                          <Rack key={monday(date) + owner} done={doneWeek} goal={goal} item={item} />
                        )
                      ) : !item && cardio ? (
                        <Track key={monday(date) + owner} done={doneWeek} goal={goal} {...cardio} />
                      ) : (
                        <Ground key={monday(date) + owner} done={doneWeek} goal={goal} item={item} />
                      )}
                      <p className="week-count">
                        <b>
                          {doneWeek} {own ? 'из ' + goal + ' ' : ''}
                          {own
                            ? plural(goal, 'тренировки', 'тренировок', 'тренировок')
                            : plural(doneWeek, 'тренировка', 'тренировки', 'тренировок')}{' '}
                          за неделю
                        </b>
                        {inRow > 0 && (
                          <span>
                            {inRow} {plural(inRow, 'неделя', 'недели', 'недель')} подряд
                          </span>
                        )}
                      </p>
                    </section>
                  )}
                  {!blank && <Session {...sessionProps} offer={proposal()} />}
                  {queue.length > 0 && pet}
                  {queue.length > 0 && morning}
                  {queue.length > 0 && story}
                  {early && firstCard}
                  {invite}
                </>
              )}
            </div>
            <div className="col">
              <div className="glance">
                {visible('meals') && (
                  <section className="card eaten food-line">
                    <button className="eaten-open" onClick={() => go('food')}>
                      <span>
                        <Utensils />
                        Еда
                      </span>
                      <strong>
                        {num(Math.round(kcal))}
                        <small>{own && goals.kcal ? 'из ' + num(goals.kcal) + ' ' : ''}ккал</small>
                      </strong>
                      <DayPlate meals={list('meals')} goal={own ? goals.kcal : 0} bare />
                    </button>
                    {own && (
                      <button
                        className="icon"
                        aria-label="Фото еды"
                        onClick={() => edit('meals', null, true)}
                      >
                        <Camera />
                      </button>
                    )}
                  </section>
                )}
                {visible('meals') && (
                  <WaterLine
                    entry={list('water')[0]}
                    ml={list('water')[0]?.ml ?? 0}
                    goal={waterGoal(own ? goals : {})}
                    own={own}
                    drink={drink}
                    open={() => go('body')}
                  />
                )}
                {visible('steps') && (
                  <StepsLine
                    count={list('steps')[0]?.count}
                    goal={goals.steps}
                    open={() => go('body')}
                    write={own && date <= iso() ? () => open('stepEdit') : null}
                  />
                )}
                <Measures list={list} visible={visible} own={own} goals={goals} edit={edit} />
              </div>
              {own && date === now && (
                <Together
                  me={user}
                  people={directory.people}
                  items={history}
                  goal={goal}
                  planned={queue.length > 0}
                  today={now}
                  api={api}
                  open={view}
                />
              )}
              {own && (
                <Tasks
                  overdue={items.filter(
                    (e) => e.type === 'tasks' && !e.done && !e.habit && e.date === shift(date, -1),
                  )}
                  tasks={[...habitsOn(habits, list('tasks'), date), ...list('tasks')]}
                  editHabit={editHabit}
                  date={date}
                  edit={edit}
                  open={open}
                  save={change}
                  busy={busy}
                />
              )}
            </div>
          </div>
        )}
        {ready && page === 'plan' && own && <EaseLine goals={goals} today={now} save={saveGoals} />}
        {ready && page === 'plan' && own && (
          <WeekPage
            goals={goals}
            items={history}
            today={now}
            openDay={(index) => show({ kind: 'planDay', index })}
            make={() => open('maker')}
            bring={() => open('import')}
            editHabit={editHabit}
            putCourse={saveCourse}
          />
        )}
        {ready && page === 'body' && (
          <Shape
            key={owner}
            items={history}
            date={date}
            own={own}
            goals={goals}
            types={types}
            record={record}
            drink={drink}
            open={open}
            road={
              stories?.whole && <Summer items={history} goals={goals} today={now} aim={() => setAim()} />
            }
          />
        )}
        {ready && page === 'gym' && (
          <>
            <div className="columns">
              <div className="col">
                <Session {...sessionProps} />
                {own && (
                  <Again
                    items={history}
                    date={date}
                    start={begin}
                    repeat={queue.length ? null : chooseSet}
                  />
                )}
              </div>
              <div className="col">
                <Muscles items={history} date={date} chosen={group} choose={choose} />
              </div>
            </div>
            {own && <Programs choose={chooseSet} iron={withWeights(goals, history, date)} />}
            {own && (
              <Library
                items={history}
                date={date}
                start={begin}
                teach={teach}
                group={group}
                choose={choose}
                free={!withWeights(goals, history, date)}
              />
            )}
          </>
        )}
        {ready && page === 'food' && (
          <div className="columns">
            <div className="col">
              <Summary
                meals={list('meals')}
                goals={own ? goals : {}}
                edit={own ? () => open('goals') : null}
              >
                {own && (
                  <Vitamins
                    key={date}
                    items={history}
                    date={date}
                    today={now}
                    goals={goals}
                    ask={() => open('norm')}
                    eat={({ gives, ...food }) => edit('meals', { ...mealDraft(food), meal: mealNow() })}
                  />
                )}
              </Summary>
              {own && (
                <div className="food-keys">
                  <button className="primary" onClick={addMeal}>
                    <Camera />
                    {claude ? 'Снять еду' : 'Фото еды'}
                  </button>
                  {claude && online && (
                    <button className="secondary" onClick={() => gallery.current?.click()}>
                      <ImagePlus />
                      Галерея
                    </button>
                  )}
                  <button className="secondary" onClick={build}>
                    <CookingPot />
                    Собрать
                  </button>
                  <button className="secondary" onClick={() => edit('meals')}>
                    <PencilLine />
                    Вручную
                  </button>
                </div>
              )}
              {own && date === now && (
                <GoalNote items={history} goals={goals} today={now} open={() => go('aim')} />
              )}
            </div>
            <div className="col">
              <Meals entries={list('meals')} own={own} edit={edit} />
              {own && date <= now && (
                <Usual
                  items={history}
                  date={date}
                  today={now}
                  add={(meal) => write({ ...meal, type: 'meals', date }, null, crypto.randomUUID())}
                  change={(meal) => edit('meals', meal)}
                />
              )}
              {own && date === iso() && (
                <Suggest
                  meals={list('meals')}
                  history={history}
                  goals={goals}
                  put={(meal) => edit('meals', meal)}
                />
              )}
              {own && date <= now && (
                <FoodMark
                  key={date}
                  date={date}
                  goals={goals}
                  meals={list('meals')}
                  save={saveGoals}
                  rest={formula(goals, lastKg, now).rest}
                />
              )}
            </div>
          </div>
        )}
        {ready && page === 'aim' && own && (
          <div className="col aim-page">
            <WeightGoal
              items={history}
              goals={goals}
              today={now}
              save={saveGoals}
              edit={setAim}
              api={api}
              claude={claude}
            />
          </div>
        )}
        {ready && page === 'money' && own && (
          <div className="columns">
            {date === iso() && (
              <div className="col">
                <Protein
                  meals={list('meals')}
                  goals={goals}
                  aim={() => open('goals')}
                  edit={(food) => show({ kind: 'product', food })}
                  eat={(meal) => edit('meals', meal)}
                />
              </div>
            )}
            <div className="col">
              <Money
                items={items}
                date={date}
                today={now}
                budget={goals.budget}
                aim={() => open('goals')}
              />
            </div>
          </div>
        )}
        {ready && page === 'progress' && (
          <Progress
            key={owner}
            items={history}
            date={date}
            today={iso()}
            types={types}
            goals={own ? goals : {}}
          />
        )}
        {ready && page === 'calendar' && (
          <Month
            key={owner}
            {...calendar}
            open={(d) => {
              pick(d)
              go('day')
            }}
          />
        )}
      </main>
      {told && (
        <Story
          key={told}
          items={history}
          goals={goals}
          start={told}
          today={now}
          seen={'stories-' + user.id}
          coach={coach}
          close={() => tell(null)}
        />
      )}
      {rest.active && !modal && !told && (
        <div className="rest-dock">
          <RestBar
            rest={rest}
            open={() => {
              const row = work.open ?? workouts.at(-1)
              if (row) {
                rest.resize(true)
                editWorkout(row)
              } else rest.stop()
            }}
          />
        </div>
      )}
      <div role="status">{toast && <div className="toast">{toast}</div>}</div>
      {modal?.kind === 'pet' && (
        <Pet
          {...{ api, goals, close }}
          id={user.id}
          date={now}
          changed={data}
          people={directory.people}
          save={saveGoals}
          pushKey={me.pushKey}
          reminders={() => open('reminders')}
          hands={{
            food: build,
            foods: () => leaveFor('food'),
            day: () => leaveFor('day'),
            sleep: () => record('sleep'),
            steps: () => open('stepEdit'),
            water: () => drink(250),
          }}
        />
      )}
      {modal && modal.kind !== 'pet' && (
        <Modal
          key={modal.kind + (modal.name ?? '')}
          title={titles[modal.kind]}
          close={close}
          back={modal.ask && (() => window.history.back())}
          full={[
            'coach',
            'lift',
            'technique',
            'finish',
            'pickExercise',
            'planDay',
            'setup',
            'maker',
            'import',
            'calendar',
          ].includes(modal.kind)}
          above={
            isLift(modal.kind) && queued >= 0 && steps.length > 1
              ? `Упражнение ${queued + 1} из ${steps.length}`
              : ''
          }
        >
          {modal.kind === 'phone' && own && <Phone api={api} demo={me.demo} />}
          {modal.kind === 'stepEdit' && own && (
            <StepForm
              date={date}
              entry={list('steps')[0]}
              goal={goals.steps || undefined}
              api={api}
              save={(entry) => {
                store(entry)
                close()
              }}
            />
          )}
          {modal.kind === 'add' && own && (
            <AddMenu
              pick={{
                workout: start,
                meal: build,
                water: () => {
                  drink(250)
                  close()
                },
                weight: () => record('weight'),
                tape: () => record('weight', { tape: true }),
                sleep: () => record('sleep'),
                task: () => edit('tasks'),
                product: () => show({ kind: 'product' }),
              }}
            />
          )}
          {['setup', 'norm'].includes(modal.kind) && own && (
            <Setup
              only={modal.kind}
              wish={modal.wish}
              goals={goals}
              kg={lastKg}
              today={now}
              save={finishSetup}
            />
          )}
          {modal.kind === 'maker' && own && <WeekMaker goals={goals} save={saveWeek} />}
          {modal.kind === 'import' && own && (
            <WeekImport
              goals={goals}
              items={history}
              today={now}
              api={api}
              configured={claude}
              initial={modal.text}
              save={saveImport}
            />
          )}
          {modal.kind === 'planDay' && own && (
            <DayPlan
              index={modal.index}
              day={goals.week?.[modal.index]}
              week={goals.week}
              items={history}
              date={now}
              save={saveDay}
              use={(day) => train((goals.course && overWeekday(goals.course, modal.index, day)) || day)}
              guard={guard}
              course={goals.course}
              putCourse={(course) => saveCourse(course).catch((e) => err(e.message))}
            />
          )}
          {modal.kind === 'pickExercise' && own && (
            <LiftPicker
              items={history}
              date={date}
              start={begin}
              teach={teach}
              free={!withWeights(goals, history, date)}
              other={() => edit('workouts')}
            />
          )}
          {isLift(modal.kind) && own && (
            <Lift
              pending={pending}
              items={history}
              date={date}
              name={modal.name}
              initial={modal.initial}
              api={api}
              store={storeLift}
              reload={reload}
              guard={guard}
              close={close}
              rest={rest}
              following={following(modal.name)}
              last={queue.length > 0 && !following(modal.name)}
              aside={asideKeys}
              careful={mustRest(history, goals.ease, date)}
              aim={partIn(modal.name) ? asLift(partIn(modal.name)) : aim(modal.name)}
              next={(name) => {
                const planned = following(name)
                if (planned) launch(planned)
                else if (queue.length) open('finish')
                else start()
              }}
            />
          )}
          {modal.kind === 'part' && own && !modal.initial && hasGuide(modal.part) && (
            <Guide part={modal.part} date={date} save={savePart}>
              {asideKeys}
            </Guide>
          )}
          {modal.kind === 'part' && own && (modal.initial || !hasGuide(modal.part)) && (
            <>
              <PartForm part={modal.part} initial={modal.initial} date={date} save={savePart}>
                {!modal.initial && asideKeys}
              </PartForm>
              {modal.initial?.id && (
                <button className="danger" disabled={busy} onClick={remove}>
                  <Trash2 />
                  {confirm ? 'Подтвердить удаление' : 'Удалить запись'}
                </button>
              )}
            </>
          )}
          {modal.kind === 'technique' && (
            <Technique item={modal.item}>
              {own && (
                <div className="lift-save">
                  <button className="primary" onClick={() => begin(modal.name)}>
                    <Play />
                    Начать упражнение
                  </button>
                </div>
              )}
            </Technique>
          )}
          {modal.kind === 'finish' && (
            <Finish
              items={history}
              date={date}
              close={close}
              felt={feelingOn(items, date)}
              feel={asks && feel}
              later={{ put, todo: work.todo, goals, now, aside, moveTo, start: launch }}
            >
              {relief}
            </Finish>
          )}
          {modal.kind === 'account' && (
            <div className="stack">
              {!online && !me.demo && <p>{needConnection}</p>}
              <p>
                @{user.username} · {user.admin ? 'Администратор' : me.demo ? 'Демо' : 'Участник'}
              </p>
              <Language />
              {user.admin && claude && <ClaudeCost api={api} />}
              <button className="secondary" onClick={() => open('goals')}>
                <Target />
                Мои цели
              </button>
              {(me.demo || me.pushKey) && (
                <button className="secondary" onClick={() => open('reminders')}>
                  <Bell />
                  Напоминания
                </button>
              )}
              {!me.demo && (
                <>
                  <button className="secondary" onClick={() => open('pet')}>
                    <PawPrint />
                    Питомец
                  </button>
                  <button className="secondary" onClick={() => open('access')}>
                    <Users />
                    Участники и доступ
                  </button>
                  {user.admin && (
                    <button className="secondary" onClick={() => open('claude')}>
                      <Sparkles />
                      {claude ? 'Ключ Claude' : 'Подключить Claude'}
                    </button>
                  )}
                  <button className="secondary" onClick={() => open('password')}>
                    <KeyRound />
                    Сменить пароль
                  </button>
                  <ExportData api={api} />
                </>
              )}
              <button className="secondary" onClick={logout}>
                <LogOut />
                Выйти
              </button>
              <Install />
            </div>
          )}
          {!online &&
            !me.demo &&
            [
              ...['plan', 'access', 'password', 'claude'],
              ...['goals', 'norm', 'setup', 'reminders'],
            ].includes(modal.kind) && <p className="tip">{needConnection}</p>}
          {modal.kind === 'password' && (
            <Password
              save={async (body) => {
                await api('password', body, 'PUT')
                close()
                say('Пароль обновлён. На других устройствах нужно войти заново.')
              }}
            />
          )}
          {modal.kind === 'reminders' && (
            <ReminderSheet
              api={api}
              id={user.id}
              pushKey={me.pushKey}
              demo={me.demo}
              goals={goals}
              save={saveGoals}
            />
          )}
          {modal.kind === 'claude' && <ClaudeKey api={api} changed={setClaude} />}
          {modal.kind === 'access' && (
            <Privacy
              api={api}
              directory={directory}
              me={me}
              reload={async () => {
                await loadPeople()
                reload()
              }}
            />
          )}
          {modal.kind === 'calendar' && (
            <Month
              {...calendar}
              jump
              open={(d) => {
                pick(d)
                close()
                if (!daily) go('day')
              }}
            />
          )}
          {modal.kind === 'goals' && (
            <Goals
              goals={{ ...goals, steps: savedGoals.steps }}
              kg={lastKg}
              norm={() => open('norm')}
              save={saveGoals}
            />
          )}
          {modal.kind === 'product' && own && (
            <Product
              food={modal.food}
              goal={goals.protein}
              save={(food) => saveFood(modal.food, food)}
              remove={modal.food?.index == null ? null : () => saveFood(modal.food)}
            />
          )}
          {modal.kind === 'coach' && own && (
            <Helper
              {...{ claude, connect, goals, coach }}
              asked={modal.ask}
              first={modal.first}
              // The answers are about today, so is the page behind them.
              pick={(ask) => {
                if (ask) pick(now)
                show({ kind: 'coach', ask })
              }}
              id={me.demo ? null : user.id}
              items={history}
              today={now}
              online={me.demo || online}
              ready={{
                ...{ eat: loaded, muscles: loaded, vitamins: loaded, training: loaded },
                ...{ week: !!coach, summer: whole },
              }}
              day={{ queue, put, name: queueName, entries: workouts, schedule, offer: proposal(), aim }}
              hands={{
                ...{
                  write,
                  several,
                  erase,
                  saveWeek,
                  saveGoals,
                  drink,
                  open,
                  start,
                  build,
                  record,
                  launch,
                  close,
                },
                walk: async (count) => store((await api('steps', { date: now, count }, 'PUT')).entry),
                toWeek: (text) => show({ kind: 'import', text }),
                edit: editWorkout,
                aim: () => setAim(),
              }}
            />
          )}
          {modal.kind === 'plan' && own && (
            <TaskList {...{ api, date, connect, close }} configured={claude} onAdded={reload} />
          )}
          {modal.kind === 'edit' && own && (
            <>
              <Editor
                online={online}
                {...modal}
                date={date}
                api={api}
                configured={claude}
                connect={connect}
                day={
                  modal.type === 'meals'
                    ? {
                        goals,
                        packs,
                        kcal: total(
                          list('meals').filter((e) => e.id !== modal.initial?.id),
                          'kcal',
                        ),
                      }
                    : null
                }
                aim={goals[modal.type]}
                recent={history
                  .filter((e) => e.type === modal.type && e.date <= date)
                  .sort((a, b) => b.date.localeCompare(a.date))}
                onCancel={close}
                onSave={(v, repeat) =>
                  modal.type === 'tasks' && !modal.initial?.id
                    ? saveTask(v, repeat)
                    : write(
                        modal.initial?.habit ? { ...v, habit: modal.initial.habit } : v,
                        modal.initial,
                      )
                }
              />
              {modal.habit && (
                <button className="danger" disabled={busy} onClick={removeHabit}>
                  <Trash2 />
                  {confirm ? 'Подтвердить удаление' : 'Удалить дело'}
                </button>
              )}
              {modal.initial?.id && (
                <button className="danger" disabled={busy} onClick={remove}>
                  <Trash2 />
                  {confirm ? 'Подтвердить удаление' : 'Удалить запись'}
                </button>
              )}
            </>
          )}
        </Modal>
      )}
    </>
  )
  return <Outfit value={look}>{screen}</Outfit>
}
function App() {
  const { session, exit, enter, offline, warning, connect } = useSession()
  useEffect(() => {
    if (activeAccount()) fetchFood()
  }, [])
  useEffect(() => {
    if (session === null) fetchLater()
  }, [session])
  if (session === undefined)
    return (
      <div className="loading">
        <Logo />
        {offline && (
          <>
            <p role="alert">{offline}</p>
            <button className="primary" onClick={connect}>
              Повторить
            </button>
          </>
        )}
      </div>
    )
  return (
    <>
      <Metal />
      {session ? (
        <Dashboard key={session.me.user.id} session={session} exit={exit} />
      ) : (
        <Auth warning={warning} enter={enter} />
      )}
    </>
  )
}
fetchDishes()
const root = createRoot(document.getElementById('root'))
prepare()
  .catch(() => {})
  .finally(() => root.render(<App />))
