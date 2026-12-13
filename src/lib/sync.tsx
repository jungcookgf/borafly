// Keeps this device and your Google Drive copy in step.
// Rule: whichever side changed last wins; pictures/files are copied both ways as needed.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { allBlobKeys, getBlob, setBlob, useStore } from './store'
import { forgetGoogle, getToken, googleEmail, validToken } from './google'
import { blobKeyOf, deleteFile, listAppFiles, readFile, STATE_FILE, uploadBlob, writeState, type DriveFile } from './drive'
import type { State } from './types'

interface SyncMeta {
  enabled: boolean
  email?: string
  fileId?: string
  remoteVersion?: number // remote updatedAt we last saw/wrote
  dirty: boolean // this device has changes not on Google yet
  localUpdatedAt?: number
  lastSyncAt?: number
}
export type SyncStatus = 'off' | 'idle' | 'syncing' | 'needs-tap' | 'error'

const META_KEY = 'borafly-sync'
const loadMeta = (): SyncMeta => {
  try {
    return { enabled: false, dirty: false, ...JSON.parse(localStorage.getItem(META_KEY) || '{}') }
  } catch {
    return { enabled: false, dirty: false }
  }
}

/** Every picture/file key the app data points to. */
export function referencedBlobs(s: State) {
  const keys = [
    ...s.courses.flatMap((c) => [c.banner, c.icon]),
    ...s.files.map((f) => f.blob),
    s.idCard.photo,
    s.idCard.logo,
    s.idCard.nameImage,
    s.idCard.bgImage,
  ]
  return new Set(keys.filter((k): k is string => !!k))
}

const isEmpty = (s: State) =>
  !s.courses.length && !s.todos.length && !s.study.length && !s.events.length && !s.schedule.length && !s.files.length

interface Ctx {
  meta: SyncMeta
  status: SyncStatus
  error?: string
  signIn: (clientId?: string) => Promise<'restored' | 'saved'>
  signOut: () => void
  syncNow: (interactive?: boolean) => Promise<void>
}
const SyncCtx = createContext<Ctx | null>(null)

export function SyncProvider({ children }: { children: ReactNode }) {
  const { state, replaceAll } = useStore()
  const [meta, setMetaState] = useState<SyncMeta>(loadMeta)
  const [status, setStatus] = useState<SyncStatus>(meta.enabled ? 'idle' : 'off')
  const [error, setError] = useState<string>()
  const metaRef = useRef(meta)
  const stateRef = useRef(state)
  stateRef.current = state
  const busy = useRef(false)
  const firstState = useRef(true)
  const applyingRemote = useRef(false)

  const setMeta = useCallback((fn: (m: SyncMeta) => SyncMeta) => {
    const next = fn(metaRef.current)
    metaRef.current = next
    localStorage.setItem(META_KEY, JSON.stringify(next))
    setMetaState(next)
  }, [])

  // any change made on this device = something to send to Google
  useEffect(() => {
    if (firstState.current) {
      firstState.current = false
      return
    }
    if (applyingRemote.current) {
      applyingRemote.current = false
      return
    }
    setMeta((m) => ({ ...m, dirty: true, localUpdatedAt: Date.now() }))
  }, [state, setMeta])

  const pull = async (token: string, remote: DriveFile, files: DriveFile[]) => {
    const blob = await readFile(token, remote.id)
    if (!blob) throw new Error('Could not read your Borafly copy on Google Drive')
    const json = JSON.parse(await blob.text()) as { state: State }
    const have = new Set(await allBlobKeys())
    const byKey = new Map(files.map((f) => [blobKeyOf(f), f]))
    for (const key of referencedBlobs(json.state)) {
      const f = byKey.get(key)
      if (have.has(key) || !f) continue
      const b = await readFile(token, f.id)
      if (b) await setBlob(key, b)
    }
    applyingRemote.current = true
    replaceAll(json.state)
    const v = Number(remote.appProperties?.updatedAt ?? Date.now())
    setMeta((m) => ({ ...m, fileId: remote.id, remoteVersion: v, dirty: false, lastSyncAt: Date.now() }))
  }

  const push = async (token: string, files: DriveFile[], remote?: DriveFile) => {
    const startedAt = Date.now()
    const s = stateRef.current
    const wanted = referencedBlobs(s)
    const remoteBlobs = new Map(files.filter((f) => blobKeyOf(f)).map((f) => [blobKeyOf(f)!, f]))
    for (const key of wanted) {
      if (remoteBlobs.has(key)) continue
      const b = await getBlob(key)
      if (b) await uploadBlob(token, key, b)
    }
    // pictures you removed here are removed from Drive too
    for (const [key, f] of remoteBlobs) if (!wanted.has(key)) await deleteFile(token, f.id).catch(() => {})
    const json = JSON.stringify({ app: 'borafly', savedAt: new Date().toISOString(), state: s })
    const fileId = await writeState(token, remote?.id ?? metaRef.current.fileId, json, startedAt)
    setMeta((m) => ({
      ...m,
      fileId,
      remoteVersion: startedAt,
      // still dirty if something changed while we were uploading
      dirty: (m.localUpdatedAt ?? 0) > startedAt,
      lastSyncAt: Date.now(),
    }))
  }

  const run = async (token: string, firstTime = false): Promise<'restored' | 'saved' | 'nothing'> => {
    const files = await listAppFiles(token)
    const remote = files.find((f) => f.name === STATE_FILE)
    const remoteV = Number(remote?.appProperties?.updatedAt ?? 0)
    const m = metaRef.current

    if (firstTime) {
      if (!remote) return (await push(token, files), 'saved')
      const when = new Date(remoteV).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
      const useRemote =
        isEmpty(stateRef.current) ||
        confirm(
          `Your Google account already has Borafly data (saved ${when}).\n\nOK = load it on this device (replaces what is here)\nCancel = keep this device's data and save it to Google`,
        )
      if (useRemote) return (await pull(token, remote, files), 'restored')
      return (await push(token, files, remote), 'saved')
    }

    const remoteChanged = !!remote && remoteV > (m.remoteVersion ?? 0)
    if (remoteChanged && remote) {
      // both sides changed: the newest one wins
      if (m.dirty && (m.localUpdatedAt ?? 0) > remoteV) return (await push(token, files, remote), 'saved')
      return (await pull(token, remote, files), 'restored')
    }
    if (m.dirty || !remote) return (await push(token, files, remote), 'saved')
    setMeta((x) => ({ ...x, lastSyncAt: Date.now() }))
    return 'nothing'
  }

  const syncNow = useCallback(
    async (interactive = false) => {
      if (!metaRef.current.enabled || busy.current) return
      let token = validToken()
      if (!token && interactive) token = await getToken(stateRef.current.settings.googleClientId).catch(() => null)
      if (!token) {
        setStatus('needs-tap')
        return
      }
      busy.current = true
      setStatus('syncing')
      try {
        await run(token)
        setStatus('idle')
        setError(undefined)
      } catch (e) {
        setStatus(validToken() ? 'error' : 'needs-tap')
        setError((e as Error).message)
      } finally {
        busy.current = false
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const signIn = async (clientId?: string) => {
    const token = await getToken(clientId || stateRef.current.settings.googleClientId)
    const email = await googleEmail(token).catch(() => undefined)
    busy.current = true
    setStatus('syncing')
    try {
      setMeta((m) => ({ ...m, enabled: true, email, remoteVersion: undefined }))
      const r = await run(token, true)
      setStatus('idle')
      setError(undefined)
      return r === 'restored' ? 'restored' : 'saved'
    } catch (e) {
      setStatus('error')
      setError((e as Error).message)
      throw e
    } finally {
      busy.current = false
    }
  }

  const signOut = () => {
    forgetGoogle()
    setMeta(() => ({ enabled: false, dirty: false }))
    setStatus('off')
  }

  // save to Google a few seconds after you stop changing things
  useEffect(() => {
    if (!meta.enabled || !meta.dirty) return
    const t = window.setTimeout(() => syncNow(false), 4000)
    return () => window.clearTimeout(t)
  }, [state, meta.enabled, meta.dirty, syncNow])

  // check for changes from your other devices when the app opens / comes back
  useEffect(() => {
    if (!meta.enabled) return
    syncNow(false)
    const onVis = () => document.visibilityState === 'visible' && syncNow(false)
    document.addEventListener('visibilitychange', onVis)
    const t = window.setInterval(() => syncNow(false), 5 * 60_000)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.clearInterval(t)
    }
  }, [meta.enabled, syncNow])

  return <SyncCtx.Provider value={{ meta, status, error, signIn, signOut, syncNow }}>{children}</SyncCtx.Provider>
}

export function useSync() {
  const ctx = useContext(SyncCtx)
  if (!ctx) throw new Error('SyncProvider missing')
  return ctx
}
