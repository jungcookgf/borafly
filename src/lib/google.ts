// Google Calendar straight from the browser (no server):
// Google Identity Services gives a short-lived access token, then we call the Calendar REST API.
import type { CalEvent } from './types'
import { addDays, pad, parseYmd, uid, ymd } from './utils'
import { OWNER_CLIENT_ID, OWNER_HOST } from './config'

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    google?: any
  }
}

// one sign-in covers both: your calendar + a hidden Borafly folder in your Drive (for sync)
const SCOPES = 'openid email https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/calendar.events'
const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
const TOKEN_KEY = 'locker-google-token'

// Google's 11 event colours, so colours survive the round trip
export const GOOGLE_COLORS: Record<string, string> = {
  '1': '#7986CB', '2': '#33B679', '3': '#8E24AA', '4': '#E67C73', '5': '#F6BF26', '6': '#F4511E',
  '7': '#039BE5', '8': '#616161', '9': '#3F51B5', '10': '#0B8043', '11': '#D50000',
}
const DEFAULT_GOOGLE_COLOR = '#F48FB8'

function nearestColorId(hex: string) {
  const c = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [r, g, b] = c(hex)
  let best = '4'
  let bestD = Infinity
  for (const [id, h] of Object.entries(GOOGLE_COLORS)) {
    const [r2, g2, b2] = c(h)
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2
    if (d < bestD) {
      bestD = d
      best = id
    }
  }
  return best
}

let gisPromise: Promise<void> | null = null
export function loadGoogleScript() {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://accounts.google.com/gsi/client'
      s.async = true
      s.onload = () => resolve()
      s.onerror = () => {
        gisPromise = null
        reject(new Error('Could not load Google sign-in'))
      }
      document.head.appendChild(s)
    })
  }
  return gisPromise
}

export function validToken(): string | null {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null')
    if (t && t.expiresAt > Date.now() + 60_000) return t.accessToken
  } catch {
    /* ignore */
  }
  return null
}

export function forgetGoogle() {
  const t = validToken()
  localStorage.removeItem(TOKEN_KEY)
  if (t && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(t, () => {})
}

// Each person uses their own Google Client ID, remembered on this device (and in their synced settings).
const CLIENT_KEY = 'borafly-client-id'
export const isClientId = (v?: string | null): v is string => !!v && /^[\w-]+\.apps\.googleusercontent\.com$/.test(v.trim())
export const deviceClientId = () => localStorage.getItem(CLIENT_KEY) || ''
export const rememberClientId = (id: string) => localStorage.setItem(CLIENT_KEY, id.trim())

/** Runs once when the app opens. */
export function initClientId() {
  // a personal link like …/borafly/?client=XXXX.apps.googleusercontent.com sets it up on a new device
  const params = new URLSearchParams(location.search)
  const fromLink = params.get('client')
  if (fromLink !== null) {
    if (isClientId(fromLink)) rememberClientId(fromLink)
    params.delete('client')
    const q = params.toString()
    history.replaceState(null, '', location.pathname + (q ? `?${q}` : '') + location.hash)
    return
  }
  if (deviceClientId()) return
  // devices that were already signed in with the owner's Client ID (before it stopped being the default) keep it
  let signedIn = !!localStorage.getItem(TOKEN_KEY)
  try {
    signedIn ||= !!JSON.parse(localStorage.getItem('borafly-sync') || '{}').enabled
  } catch {
    /* ignore */
  }
  if ((signedIn && location.hostname === OWNER_HOST) || import.meta.env.DEV) rememberClientId(OWNER_CLIENT_ID)
}

/** Must be called from a click (Safari blocks the Google popup otherwise). */
export async function getToken(clientIdSetting?: string): Promise<string> {
  const cached = validToken()
  if (cached) return cached
  const clientId = clientIdSetting || deviceClientId()
  if (!clientId) throw new Error('Google sign-in is not set up yet (Settings → Google sign-in setup)')
  await loadGoogleScript()
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      callback: (r: any) => {
        if (r.error) return reject(new Error(r.error_description || r.error))
        localStorage.setItem(TOKEN_KEY, JSON.stringify({ accessToken: r.access_token, expiresAt: Date.now() + r.expires_in * 1000 }))
        resolve(r.access_token)
      },
      error_callback: (e: any) => reject(new Error(e?.message || 'Google sign-in was closed')),
    })
    client.requestAccessToken({ prompt: '' })
  })
}

export async function api(token: string, url: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init?.headers || {}) },
  })
  if (res.status === 401) {
    localStorage.removeItem(TOKEN_KEY)
    throw new Error('Google session expired — tap sync again')
  }
  if (!res.ok && res.status !== 204 && res.status !== 410) throw new Error(`Google Calendar error ${res.status}`)
  return res.status === 204 || res.status === 410 ? null : res.json()
}

export async function googleEmail(token: string): Promise<string | undefined> {
  const r = await api(token, 'https://www.googleapis.com/oauth2/v3/userinfo')
  return r?.email
}

function toLocal(iso: string) {
  const d = new Date(iso)
  return { date: ymd(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }
}

export function fromGoogle(g: any): CalEvent | null {
  if (!g.start || g.status === 'cancelled') return null
  const color = g.colorId ? GOOGLE_COLORS[g.colorId] : DEFAULT_GOOGLE_COLOR
  if (g.start.date) {
    const last = ymd(addDays(parseYmd(g.end?.date ?? g.start.date), -1))
    return {
      id: uid(),
      title: g.summary || '(no title)',
      date: g.start.date,
      endDate: last > g.start.date ? last : undefined,
      allDay: true,
      color,
      notes: g.description,
      googleId: g.id,
      fromGoogle: true,
    }
  }
  const s = toLocal(g.start.dateTime)
  const e = g.end?.dateTime ? toLocal(g.end.dateTime) : s
  return {
    id: uid(),
    title: g.summary || '(no title)',
    date: s.date,
    endDate: e.date > s.date ? e.date : undefined,
    allDay: false,
    start: s.time,
    end: e.time,
    color,
    notes: g.description,
    googleId: g.id,
    fromGoogle: true,
  }
}

export async function listGoogleEvents(token: string, from: Date, to: Date) {
  const out: any[] = []
  let pageToken = ''
  do {
    const q = new URLSearchParams({
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '2500',
    })
    if (pageToken) q.set('pageToken', pageToken)
    const r = await api(token, `${API}?${q}`)
    out.push(...(r?.items ?? []))
    pageToken = r?.nextPageToken ?? ''
  } while (pageToken)
  return out
}

function toGoogleBody(e: CalEvent) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const last = e.endDate ?? e.date
  if (e.allDay) {
    return {
      summary: e.title,
      description: e.notes ?? '',
      start: { date: e.date },
      end: { date: ymd(addDays(parseYmd(last), 1)) },
      colorId: nearestColorId(e.color),
    }
  }
  return {
    summary: e.title,
    description: e.notes ?? '',
    start: { dateTime: `${e.date}T${e.start ?? '09:00'}:00`, timeZone: tz },
    end: { dateTime: `${last}T${e.end ?? e.start ?? '10:00'}:00`, timeZone: tz },
    colorId: nearestColorId(e.color),
  }
}

export async function pushGoogleEvent(token: string, e: CalEvent): Promise<string> {
  if (e.googleId) {
    await api(token, `${API}/${encodeURIComponent(e.googleId)}`, { method: 'PATCH', body: JSON.stringify(toGoogleBody(e)) })
    return e.googleId
  }
  const r = await api(token, API, { method: 'POST', body: JSON.stringify(toGoogleBody(e)) })
  return r.id
}

export async function deleteGoogleEvent(token: string, googleId: string) {
  await api(token, `${API}/${encodeURIComponent(googleId)}`, { method: 'DELETE' })
}
