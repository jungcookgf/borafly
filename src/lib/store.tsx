import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createStore, del, get, set, keys } from 'idb-keyval'
import type { IdCard, State } from './types'
import { uid } from './utils'

// Everything lives in this browser's IndexedDB: one record for the app state,
// one store for pictures and files (so big PNGs and PDFs are fine).
const stateDb = createStore('locker-state', 'state')
const blobDb = createStore('locker-blobs', 'blobs')

export const DEFAULT_PALETTE = [
  '#FBD3E3', '#F48FB8', '#111114', '#FFE14D', '#FAF98F', '#BFDFFF',
  '#5AA2F7', '#D9C8FF', '#C8F0D8', '#FFD3B0', '#FF6B6B', '#FFFFFF',
]

export function defaultState(): State {
  return {
    version: 1,
    courses: [],
    todos: [],
    files: [],
    studySets: [],
    links: [],
    events: [],
    schedule: [],
    study: [],
    studySheets: [{ id: 'main', name: 'My plan', createdAt: 0 }],
    idCard: {
      fields: [
        { label: 'NAME', value: '' },
        { label: 'BIRTHDAY', value: '' },
        { label: 'SCHOOL', value: '' },
        { label: 'YEAR LEVEL', value: '' },
      ],
      emblem: 'BORAFLY',
      cardColor: '#111114',
      textColor: 'auto',
      lineColor: 'auto',
      frameColor: '#FFFFFF',
      barcodeColor: '#111114',
    },
    settings: {
      userName: '',
      weekStartsSunday: false,
      pauseScheduleNotifications: false,
      defaultTodoIcon: '🖤',
      palette: DEFAULT_PALETTE,
      googleClientId: '',
      googleEnabled: false,
      notifyMinutesBefore: 10,
      onboarded: false,
    },
  }
}

// ---------- blobs ----------
export async function putBlob(blob: Blob): Promise<string> {
  const key = uid()
  await set(key, blob, blobDb)
  return key
}
export const getBlob = (key: string) => get<Blob>(key, blobDb)
export async function delBlob(key?: string) {
  if (key) {
    urlCache.delete(key)
    await del(key, blobDb)
  }
}
export async function allBlobKeys() {
  return (await keys(blobDb)) as string[]
}
export const setBlob = (key: string, blob: Blob) => set(key, blob, blobDb)

const urlCache = new Map<string, string>()
export function useBlobUrl(key?: string) {
  const [url, setUrl] = useState<string | undefined>(key ? urlCache.get(key) : undefined)
  useEffect(() => {
    let alive = true
    if (!key) {
      setUrl(undefined)
      return
    }
    const cached = urlCache.get(key)
    if (cached) {
      setUrl(cached)
      return
    }
    getBlob(key).then((b) => {
      if (!alive || !b) return
      const u = URL.createObjectURL(b)
      urlCache.set(key, u)
      setUrl(u)
    })
    return () => {
      alive = false
    }
  }, [key])
  return url
}

// ---------- state ----------
type Updater = (fn: (s: State) => State) => void
interface Ctx {
  state: State
  update: Updater
  replaceAll: (s: State) => void
}
const StoreCtx = createContext<Ctx | null>(null)

function migrateCard(raw: Partial<IdCard> | undefined, base: IdCard): IdCard {
  if (!raw) return base
  const card = { ...base, ...raw }
  // the app was called Locker for a day
  if (card.emblem === 'LOCKER') card.emblem = 'BORAFLY'
  if (!raw.fields) {
    card.fields = [
      { label: 'NAME', value: raw.name ?? '' },
      { label: 'BIRTHDAY', value: raw.birthday ?? '' },
      { label: 'SCHOOL', value: raw.school ?? '' },
      { label: 'YEAR LEVEL', value: raw.yearLevel ?? '' },
    ]
  }
  delete card.name
  delete card.birthday
  delete card.school
  delete card.yearLevel
  return card
}

function migrate(raw: Partial<State> | undefined): State {
  const base = defaultState()
  if (!raw) return base
  // study sheets: there is always at least one, and every row belongs to one
  const sheets = raw.studySheets?.length ? raw.studySheets : base.studySheets
  const ids = new Set(sheets.map((x) => x.id))
  const study = (raw.study ?? []).map((i) => (i.sheetId && ids.has(i.sheetId) ? i : { ...i, sheetId: sheets[0].id }))
  return {
    ...base,
    ...raw,
    study,
    studySheets: sheets,
    idCard: migrateCard(raw.idCard, base.idCard),
    settings: { ...base.settings, ...raw.settings },
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null)
  const saveTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    get<State>('state', stateDb).then(async (s) => {
      if (import.meta.env.DEV && new URLSearchParams(location.search).has('seed')) {
        const { demoState } = await import('./demo')
        return setState(demoState())
      }
      setState(migrate(s))
    })
  }, [])

  useEffect(() => {
    if (!state) return
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => set('state', state, stateDb), 250)
  }, [state])

  // save right away when the app goes to the background (iPhone closes PWAs fast)
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden' && state) set('state', state, stateDb)
    }
    document.addEventListener('visibilitychange', flush)
    return () => document.removeEventListener('visibilitychange', flush)
  }, [state])

  if (!state) return <div className="boot" />

  const update: Updater = (fn) => setState((s) => (s ? fn(s) : s))
  const replaceAll = (s: State) => setState(migrate(s))
  return <StoreCtx.Provider value={{ state, update, replaceAll }}>{children}</StoreCtx.Provider>
}

export function useStore() {
  const ctx = useContext(StoreCtx)
  if (!ctx) throw new Error('StoreProvider missing')
  return ctx
}
