// Study plan rows shown outside the Study page (Calendar day, Schedule week).
// They are the same rows as in the sheets: change the status here and it changes there.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store'
import type { Settings, StudyItem, StudyStatus } from '../lib/types'
import { statusMeta, STATUSES } from '../lib/study'
import { ColorPicker, Sheet } from './ui'

export type StudyColorBy = NonNullable<Settings['studyColorBy']>
const COLOR_BY: { value: StudyColorBy; label: string }[] = [
  { value: 'module', label: 'Module' },
  { value: 'subject', label: 'Subject' },
  { value: 'discipline', label: 'Discipline' },
  { value: 'status', label: 'Status' },
]
// soft colours handed out in order to each new name; you can change any of them
const AUTO = ['#FBD3E3', '#FFE98A', '#BFDFFF', '#C8F0D8', '#D9C8FF', '#FFD3B0', '#B8EDE6', '#FFC2C2', '#E6F5A3', '#F4C7F0', '#CFE3FF', '#F1DFC4']
// "Biologia (Peso 4)" and "biologia" are the same matéria
const keyOf = (v: string) => v.replace(/\([^)]*\)/g, '').trim().toLowerCase()

/** The colour of each study row on the Calendar / Schedule, and the list of names for the colours panel. */
export function useStudyColors() {
  const { state } = useStore()
  const by: StudyColorBy = state.settings.studyColorBy ?? 'module'
  const chosen = state.settings.studyColors ?? {}
  const course = (id?: string) => state.courses.find((c) => c.id === id)?.name ?? ''
  const nameOf = (i: StudyItem) =>
    by === 'subject' ? course(i.courseId) : by === 'discipline' ? i.discipline ?? '' : by === 'module' ? i.module || course(i.courseId) : ''
  const groups: { key: string; label: string; count: number; color: string }[] = []
  const seen = new Map<string, (typeof groups)[number]>()
  if (by === 'status') {
    for (const s of STATUSES) {
      const g = { key: s.value, label: s.label, count: 0, color: s.color }
      groups.push(g)
      seen.set(s.value, g)
    }
  }
  for (const i of [...state.study].filter((i) => i.due).sort((a, b) => a.createdAt - b.createdAt)) {
    const label = by === 'status' ? i.status : nameOf(i).replace(/\([^)]*\)/g, '').trim()
    const key = by === 'status' ? i.status : keyOf(label)
    if (!key) continue
    let g = seen.get(key)
    if (!g) {
      g = { key, label, count: 0, color: chosen[key] ?? AUTO[groups.length % AUTO.length] }
      groups.push(g)
      seen.set(key, g)
    }
    g.count++
  }
  const colorOf = (i: StudyItem) =>
    by === 'status' ? statusMeta(i.status).color : seen.get(keyOf(nameOf(i)))?.color ?? '#FFFFFF'
  return { by, groups: by === 'status' ? groups.filter((g) => g.count) : groups, colorOf }
}

/** Panel to pick what the colours follow, and the colour of each name. */
export function StudyColorsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { update } = useStore()
  const { by, groups } = useStudyColors()
  const [editing, setEditing] = useState<string | null>(null)
  const setBy = (v: StudyColorBy) => update((s) => ({ ...s, settings: { ...s.settings, studyColorBy: v } }))
  const setColor = (key: string, c: string) =>
    update((s) => ({ ...s, settings: { ...s.settings, studyColors: { ...s.settings.studyColors, [key]: c } } }))
  return (
    <Sheet open={open} onClose={onClose} title="Study colours">
      <div className="mini-seg colour-by">
        {COLOR_BY.map((o) => (
          <button key={o.value} className={by === o.value ? 'on' : ''} onClick={() => setBy(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="muted small">The colours of your study plan rows on the Calendar and the Schedule, by {COLOR_BY.find((o) => o.value === by)!.label.toLowerCase()}.</p>
      {groups.length === 0 && <p className="muted">No rows with a date yet.</p>}
      {groups.map((g) => (
        <div key={g.key} className="colour-row">
          <button className="day-item" onClick={() => by !== 'status' && setEditing(editing === g.key ? null : g.key)}>
            <span className="dot" style={{ background: g.color }} />
            <span className="grow">
              <strong>{g.label}</strong>
              <small>{g.count} row{g.count === 1 ? '' : 's'}</small>
            </span>
            {by !== 'status' && <small className="muted">{editing === g.key ? 'Done' : 'Change'}</small>}
          </button>
          {editing === g.key && <ColorPicker value={g.color} onChange={(c) => setColor(g.key, c)} />}
        </div>
      ))}
    </Sheet>
  )
}

/** Rows with this date, from every sheet, in the order of their sheet. */
export function studyOn(study: StudyItem[], day: string) {
  return study
    .filter((i) => i.due === day)
    .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.createdAt - b.createdAt)
}

/** Opens the Study page on the row's sheet and highlights the row. */
export function useOpenInStudy() {
  const navigate = useNavigate()
  const { state } = useStore()
  return (i: StudyItem) => {
    localStorage.setItem('study-sheet', i.sheetId ?? state.studySheets[0]?.id ?? '')
    sessionStorage.setItem('study-focus', i.id)
    navigate('/study')
  }
}

/** Second line under the topic: module · discipline · sheet. */
export function useStudyInfo() {
  const { state } = useStore()
  return (i: StudyItem) => {
    const course = state.courses.find((c) => c.id === i.courseId)?.name
    const sheet = state.studySheets.length > 1 ? state.studySheets.find((s) => s.id === i.sheetId)?.name : undefined
    return [i.module || course, i.discipline, sheet].filter(Boolean).join(' · ')
  }
}

export function StudyDayItem({ item, onOpen }: { item: StudyItem; onOpen: () => void }) {
  const { update } = useStore()
  const info = useStudyInfo()
  const { colorOf } = useStudyColors()
  const setStatus = (status: StudyStatus) =>
    update((s) => ({ ...s, study: s.study.map((x) => (x.id === item.id ? { ...x, status } : x)) }))
  return (
    <div className="day-item study-item" onClick={onOpen} role="button" tabIndex={0}>
      <span className="dot" style={{ background: colorOf(item) }} />
      <span className="grow">
        <strong className={item.status === 'done' ? 'struck' : ''}>{item.topic}</strong>
        <small>{info(item)}</small>
      </span>
      <select
        className="status-select"
        style={{ background: statusMeta(item.status).color }}
        value={item.status}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setStatus(e.target.value as StudyStatus)}
        aria-label="Status"
      >
        {STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </div>
  )
}
