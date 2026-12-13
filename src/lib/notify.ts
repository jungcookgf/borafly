import type { State } from './types'
import { monIndex, toMinutes } from './utils'

export function registerSW() {
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  }
}

export const notificationsSupported = () => 'Notification' in window

export async function requestNotifications() {
  if (!notificationsSupported()) return 'unsupported' as const
  return Notification.requestPermission()
}

async function show(title: string, body: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg) reg.showNotification(title, { body, icon: './icon-192.png', tag: title + body })
  else new Notification(title, { body, icon: './icon-192.png' })
}

/** While the app is open: remind N minutes before each class/study block of today. */
export function checkScheduleReminders(state: State) {
  const { pauseScheduleNotifications, notifyMinutesBefore } = state.settings
  if (pauseScheduleNotifications) return
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const today = monIndex(now)
  const firedKey = `fired-${now.toDateString()}`
  const fired: string[] = JSON.parse(sessionStorage.getItem(firedKey) || '[]')
  for (const b of state.schedule) {
    if (b.day !== today || fired.includes(b.id)) continue
    const diff = toMinutes(b.start) - nowMin
    if (diff >= 0 && diff <= notifyMinutesBefore) {
      const name = b.title || state.courses.find((c) => c.id === b.courseId)?.name || 'Class'
      show(`${name} ${diff === 0 ? 'starts now' : `in ${diff} min`}`, [b.start, b.room].filter(Boolean).join(' · '))
      fired.push(b.id)
    }
  }
  sessionStorage.setItem(firedKey, JSON.stringify(fired))
}
