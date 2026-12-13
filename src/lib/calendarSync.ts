import type { CalEvent, State } from './types'
import { deleteGoogleEvent, fromGoogle, getToken, googleEmail, listGoogleEvents, pushGoogleEvent } from './google'
import { ymd } from './utils'

type Update = (fn: (s: State) => State) => void

/** Pulls Google events from the month before to three months after `around`. */
export async function pullFromGoogle(state: State, update: Update, around: Date) {
  const token = await getToken(state.settings.googleClientId)
  const from = new Date(around.getFullYear(), around.getMonth() - 1, 1)
  const to = new Date(around.getFullYear(), around.getMonth() + 4, 1)
  const items = await listGoogleEvents(token, from, to)
  const fromY = ymd(from)
  const toY = ymd(to)
  if (!state.settings.googleEmail) {
    googleEmail(token)
      .then((email) => email && update((s) => ({ ...s, settings: { ...s.settings, googleEmail: email } })))
      .catch(() => {})
  }
  update((s) => {
    const mine = new Set(s.events.filter((e) => !e.fromGoogle && e.googleId).map((e) => e.googleId))
    const pulled = items.map(fromGoogle).filter((e): e is CalEvent => !!e && !mine.has(e.googleId))
    const kept = s.events.filter((e) => !(e.fromGoogle && e.date >= fromY && e.date < toY))
    return { ...s, events: [...kept, ...pulled] }
  })
  return items.length
}

/** Sends local events of the range that are not in Google yet. */
export async function pushAllToGoogle(state: State, update: Update) {
  const token = await getToken(state.settings.googleClientId)
  const pending = state.events.filter((e) => !e.fromGoogle && !e.googleId)
  for (const e of pending) {
    const gid = await pushGoogleEvent(token, e)
    update((s) => ({ ...s, events: s.events.map((x) => (x.id === e.id ? { ...x, googleId: gid } : x)) }))
  }
  return pending.length
}

export async function saveEventToGoogle(state: State, e: CalEvent) {
  const token = await getToken(state.settings.googleClientId)
  return pushGoogleEvent(token, e)
}

export async function removeEventFromGoogle(state: State, googleId: string) {
  const token = await getToken(state.settings.googleClientId)
  await deleteGoogleEvent(token, googleId)
}
