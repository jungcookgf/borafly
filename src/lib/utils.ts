export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

// ---------- dates (always local time, stored as YYYY-MM-DD) ----------
export const pad = (n: number) => String(n).padStart(2, '0')
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseYmd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const todayYmd = () => ymd(new Date())
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const DAYS_MON = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const DAYS_LONG_MON = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** Monday = 0 … Sunday = 6 */
export const monIndex = (d: Date) => (d.getDay() + 6) % 7

export function niceDate(d: Date) {
  const wd = d.toLocaleDateString('en-GB', { weekday: 'long' })
  return `${wd}, ${d.getDate()} ${MONTHS[d.getMonth()]}`
}
export function shortDate(s: string) {
  return parseYmd(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
export function fmtTime(hhmm?: string) {
  if (!hhmm) return ''
  const [h, m] = hhmm.split(':').map(Number)
  const ap = h >= 12 ? 'pm' : 'am'
  const h12 = h % 12 || 12
  return m ? `${h12}:${pad(m)}${ap}` : `${h12}${ap}`
}

// ---------- colors ----------
function rgb(hex: string) {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export function isDark(hex: string) {
  const [r, g, b] = rgb(hex)
  return 0.299 * r + 0.587 * g + 0.114 * b < 140
}
/** amount -1..1: negative darkens, positive lightens */
export function shade(hex: string, amount: number) {
  const [r, g, b] = rgb(hex)
  const f = (c: number) =>
    Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)
  return '#' + [f(r), f(g), f(b)].map((c) => c.toString(16).padStart(2, '0')).join('')
}
/** folder look: dark colours get a grey back panel, light ones a deeper tone */
export function folderTones(color: string) {
  if (isDark(color)) return { body: color, back: shade(color, 0.35), chip: shade(color, 0.3), chipText: '#FFFFFF', line: color }
  return { body: color, back: shade(color, -0.12), chip: shade(color, -0.12), chipText: '#17171C', line: '#17171C' }
}
export const textOn = (hex: string) => (isDark(hex) ? '#FFFFFF' : '#17171C')

// ---------- misc ----------
export function bytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 ** 2).toFixed(1)} MB`
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
export function pickFile(accept: string, multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.multiple = multiple
    input.onchange = () => resolve(Array.from(input.files ?? []))
    input.click()
  })
}
export function normalizeUrl(u: string) {
  const t = u.trim()
  if (!t) return t
  return /^[a-z]+:\/\//i.test(t) ? t : `https://${t}`
}
