import { allBlobKeys, getBlob, setBlob } from './store'
import type { State } from './types'

const toB64 = (b: Blob) =>
  new Promise<string>((res) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result).split(',')[1] ?? '')
    r.readAsDataURL(b)
  })

/** One JSON file with everything, pictures and files included. */
export async function makeBackup(state: State) {
  const blobs: Record<string, { type: string; data: string }> = {}
  for (const k of await allBlobKeys()) {
    const b = await getBlob(k)
    if (b) blobs[k] = { type: b.type, data: await toB64(b) }
  }
  return new Blob([JSON.stringify({ app: 'borafly', exportedAt: new Date().toISOString(), state, blobs })], {
    type: 'application/json',
  })
}

export async function readBackup(file: File): Promise<State> {
  const json = JSON.parse(await file.text())
  if (!['borafly', 'locker'].includes(json.app) || !json.state) throw new Error('This is not a Borafly backup')
  for (const [k, v] of Object.entries(json.blobs ?? {}) as [string, { type: string; data: string }][]) {
    const bin = Uint8Array.from(atob(v.data), (c) => c.charCodeAt(0))
    await setBlob(k, new Blob([bin], { type: v.type }))
  }
  return json.state as State
}
