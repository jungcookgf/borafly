// Google Drive "appDataFolder": a hidden folder only Borafly can see, inside your own Drive.
// Free (uses your normal Drive space). One JSON file for the app data + one file per picture/file.

const FILES = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'
export const STATE_FILE = 'borafly-state.json'
const BLOB_PREFIX = 'blob-'

export interface DriveFile {
  id: string
  name: string
  modifiedTime?: string
  appProperties?: Record<string, string>
}

async function req(token: string, url: string, init: RequestInit = {}) {
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) } })
  if (res.status === 401) {
    localStorage.removeItem('locker-google-token')
    throw new Error('Google session expired — tap to sign in again')
  }
  if (!res.ok && res.status !== 404) throw new Error(`Google Drive error ${res.status}`)
  return res
}

export async function listAppFiles(token: string): Promise<DriveFile[]> {
  const out: DriveFile[] = []
  let pageToken = ''
  do {
    const q = new URLSearchParams({
      spaces: 'appDataFolder',
      fields: 'nextPageToken, files(id, name, modifiedTime, appProperties)',
      pageSize: '1000',
    })
    if (pageToken) q.set('pageToken', pageToken)
    const r = await (await req(token, `${FILES}?${q}`)).json()
    out.push(...(r.files ?? []))
    pageToken = r.nextPageToken ?? ''
  } while (pageToken)
  return out
}

function multipart(meta: object, body: Blob) {
  const b = `borafly${Math.random().toString(36).slice(2)}`
  const blob = new Blob([
    `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${body.type || 'application/octet-stream'}\r\n\r\n`,
    body,
    `\r\n--${b}--`,
  ])
  return { blob, type: `multipart/related; boundary=${b}` }
}

/** Creates or replaces the app-data JSON file. */
export async function writeState(token: string, fileId: string | undefined, json: string, updatedAt: number): Promise<string> {
  const body = new Blob([json], { type: 'application/json' })
  const meta: Record<string, unknown> = { appProperties: { updatedAt: String(updatedAt) } }
  if (!fileId) Object.assign(meta, { name: STATE_FILE, parents: ['appDataFolder'] })
  const m = multipart(meta, body)
  const url = fileId ? `${UPLOAD}/${fileId}?uploadType=multipart&fields=id` : `${UPLOAD}?uploadType=multipart&fields=id`
  const r = await req(token, url, { method: fileId ? 'PATCH' : 'POST', headers: { 'Content-Type': m.type }, body: m.blob })
  if (r.status === 404) return writeState(token, undefined, json, updatedAt) // file was removed on the Drive side
  return (await r.json()).id
}

export async function readFile(token: string, fileId: string): Promise<Blob | null> {
  const r = await req(token, `${FILES}/${fileId}?alt=media`)
  return r.status === 404 ? null : r.blob()
}

/** Small pictures go in one request; big files (over 5 MB) through a resumable upload. */
export async function uploadBlob(token: string, key: string, blob: Blob) {
  if (blob.size <= 5 * 1024 * 1024) {
    const m = multipart({ name: BLOB_PREFIX + key, parents: ['appDataFolder'] }, blob)
    await req(token, `${UPLOAD}?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': m.type }, body: m.blob })
    return
  }
  const start = await req(token, `${UPLOAD}?uploadType=resumable&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': blob.type || 'application/octet-stream' },
    body: JSON.stringify({ name: BLOB_PREFIX + key, parents: ['appDataFolder'] }),
  })
  const location = start.headers.get('Location')
  if (!location) throw new Error('Google Drive did not accept the upload')
  const put = await fetch(location, { method: 'PUT', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob })
  if (!put.ok) throw new Error(`Upload failed (${put.status})`)
}

export async function deleteFile(token: string, fileId: string) {
  await req(token, `${FILES}/${fileId}`, { method: 'DELETE' })
}

export const blobKeyOf = (f: DriveFile) => (f.name.startsWith(BLOB_PREFIX) ? f.name.slice(BLOB_PREFIX.length) : null)
