import React, { useEffect, useRef, useState } from 'react'
import { PetPlace, PetWait, safe } from './petPlace'
import { iso, remember } from './day'

// The day and the sets of a training are in the first file of the site. The other screens arrive in a few
// more files, as soon as the day is drawn and the phone has nothing to do. `parts` is empty until then.
function file(load) {
  let asked = null
  const it = {
    parts: null,
    get: () =>
      (asked ??= load().then(
        (parts) => (it.parts = parts),
        (e) => {
          // The next one who needs it asks again.
          asked = null
          throw e
        },
      )),
  }
  return it
}
const dishes = file(() => import('./later/dishes'))
const food = file(() => import('./later/food'))
const body = file(() => import('./later/body'))
const plan = file(() => import('./later/plan'))
const guide = file(() => import('./later/guide'))
const results = file(() => import('./later/results'))
const more = file(() => import('./later/more'))
const account = file(() => import('./later/account'))
const pet = file(() => import('./later/pet'))

// Which files a page and a sheet need. Without them it opens a moment later, see `useArrived`.
export const pages = {
  ...{ plan: [plan], gym: [body], food: [food], aim: [food], money: [food] },
  ...{ body: [results, body], progress: [results], calendar: [results] },
}
export const sheets = {
  ...{ edit: [food], product: [food], add: [body], technique: [body], calendar: [results] },
  ...{ setup: [plan], norm: [plan], maker: [plan], planDay: [plan, body], coach: [more, results] },
  ...{ import: [more], finish: [more, body, results], plan: [more], reminders: [more], claude: [more] },
  ...{ account: [account, more], access: [account], password: [account], leave: [account] },
  ...{ consent: [account], limits: [account], report: [account], faults: [account] },
  part: [guide],
  pet: [pet],
}

// Dishes may lie on the plate of the day. Their small file is asked for before the fonts are, so the plate
// waits for it as short as possible. Nothing waits for it to draw the page.
export const fetchDishes = () => dishes.get().catch(() => {})
// Food is what people write down most often, so its file comes while the diary is still on its way.
export const fetchFood = () => food.get().catch(() => {})
// Who needs rest has a card about it on top of the day. It is drawn together with the day.
export const fetchRest = () => results.get().catch(() => {})
// The helper is on its way while the question is being written.
export const fetchHelper = () => Promise.all([more.get(), results.get()]).catch(() => {})
// A day of food from another chat, read by the file of the helper. Without the file the text stays in the field.
export const dayFrom = (parts) =>
  more
    .get()
    .then(({ pastedFrom }) => pastedFrom(parts, { today: iso(), hour: new Date().getHours() }))
    .catch(() => null)
// The others follow one by one. A screen that is opened without its file asks for it again.
let started = false
export async function fetchLater() {
  if (started) return
  started = true
  const idle = globalThis.requestIdleCallback ?? ((done) => setTimeout(done, 200))
  for (const { get } of [food, body, plan, guide, results, more, account, pet]) {
    await new Promise((done) => idle(done, { timeout: 1500 }))
    await get().catch(() => {})
  }
  // The worker stores the whole site. By now the phone has loaded most of it.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js')
}

// The page that was there stays until the files of the next one have come, so nothing blinks or jumps.
export function useArrived(next, files = []) {
  const [, draw] = useState(0)
  const shown = useRef(next),
    tried = useRef(null)
  if (files.every(({ parts }) => parts) || tried.current === next) shown.current = next
  useEffect(() => {
    if (shown.current === next) return
    let wanted = true
    Promise.allSettled(files.map(({ get }) => get())).then(() => {
      if (!wanted) return
      tried.current = next
      draw((n) => n + 1)
    })
    return () => {
      wanted = false
    }
  }, [next])
  return shown.current
}

// The file did not come: no network before the site was stored, or a new version has just replaced it.
// public/start.js writes here what it waits for and opens the site again. One line is enough for a page.
let told = false
function Missing() {
  const [first, be] = useState(false)
  useEffect(() => {
    if (told) return
    told = true
    be(true)
    return () => {
      told = false
    }
  }, [])
  useEffect(() => {
    if (first) window.dispatchEvent(new Event('missing'))
  }, [first])
  return first ? <p id="start" className="wait" role="status" /> : null
}

// `quiet` is for pictures and for a card on the day: the site is not opened again for them, `instead` stands
// there. `Place` stands there instead of the screen until it has come.
function screen(from, name, quiet, Place) {
  return function Later(props) {
    const [missing, miss] = useState(false)
    const [, draw] = useState(false)
    const Screen = from.parts?.[name]
    useEffect(() => {
      // The file may arrive between the drawing and this line. What was drawn counts, not what is here now,
      // otherwise the place stays empty until something else draws the page again.
      if (Screen) return
      let wanted = true
      from.get().then(
        () => wanted && draw(true),
        () => wanted && miss(true),
      )
      return () => {
        wanted = false
      }
    }, [])
    if (Screen) return <Screen {...props} />
    if (Place) return <Place {...props} missing={missing && (quiet || <Missing />)} />
    return !missing ? null : quiet ? (props.instead ?? null) : <Missing />
  }
}
export const Dish = screen(dishes, 'Dish', true)
export const Editor = screen(food, 'Editor')
export const Vitamins = screen(food, 'Vitamins')
export const Suggest = screen(food, 'Suggest')
export const Usual = screen(food, 'Usual')
export const WeightGoal = screen(food, 'WeightGoal')
export const FoodMark = screen(food, 'FoodMark')
export const GoalNote = screen(food, 'GoalNote')
export const Money = screen(food, 'Money')
export const Product = screen(food, 'Product')
export const Protein = screen(food, 'Protein')
export const Body = screen(body, 'Body', true)
export const TapeBody = screen(body, 'TapeBody', true)
export const PlaceMap = screen(body, 'PlaceMap', true)
export const DayPlan = screen(plan, 'DayPlan')
export const WeekMaker = screen(plan, 'WeekMaker')
export const WeekPage = screen(plan, 'WeekPage')
export const Setup = screen(plan, 'Setup')
export const EaseLine = screen(plan, 'EaseLine')
export const Guide = screen(guide, 'Guide')
export const PartForm = screen(guide, 'PartForm')
export const FirstStretch = screen(guide, 'FirstStretch', true)
export const Progress = screen(results, 'Progress')
export const Month = screen(results, 'Month')
export const Story = screen(results, 'Story')
export const CoachCard = screen(results, 'CoachCard')
export const Summer = screen(results, 'Summer')
export const Relief = screen(results, 'Relief', true)
export const Helper = screen(more, 'Helper')
export const WeekImport = screen(more, 'WeekImport')
export const Finish = screen(more, 'Finish')
export const ReminderSheet = screen(more, 'ReminderSheet')
export const ClaudeKey = screen(more, 'ClaudeKey')
export const TaskList = screen(more, 'TaskList')
export const Pet = safe(screen(pet, 'Pet', false, PetWait))
export const PetCard = safe(screen(pet, 'PetCard', true, PetPlace))
export const ClaudeCost = screen(more, 'ClaudeCost', true)
export const Account = screen(account, 'Account')
export const Access = screen(account, 'Access')
export const Password = screen(account, 'Password')
export const Leave = screen(account, 'Leave')
export const Notes = screen(account, 'Notes', true)
export const Consent = screen(account, 'Consent')
export const ConsentSheet = screen(account, 'ConsentSheet')
export const Rules = screen(account, 'Rules')
export const ClaudeLimits = screen(account, 'ClaudeLimits')
export const Report = screen(account, 'Report')
export const Faults = screen(account, 'Faults')

// Titles of sheets, asked for when the sheet is open.
export const dayHeading = (...day) => plan.parts?.dayHeading(...day)
export const titleOf = (...question) => more.parts?.titleOf(...question)

// After the sign-out nothing of the talk with the helper stays on the phone. Without its file there is no
// open talk, only the stored one.
export function forgetTalk(id) {
  more.parts?.forgetTalk(id)
  remember('talk-' + id, null)
}

// Everything else of the person. Its file is there: the button to sign out comes with it.
export const forgetPhone = (id) => account.parts?.forgetPhone(id)

// The rules of the coach. Undefined while they are on their way, null when nobody needs them.
export function useCoachRules(wanted) {
  const [failed, fail] = useState(false)
  const [, draw] = useState(false)
  const waits = wanted && !results.parts
  useEffect(() => {
    if (!waits) return
    let on = true
    results.get().then(
      () => on && draw(true),
      () => on && fail(true),
    )
    return () => {
      on = false
    }
  }, [waits])
  return !wanted || (waits && failed) ? null : (results.parts ?? undefined)
}
