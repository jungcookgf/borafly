// Study plan rows shown outside the Study page (Calendar day, Schedule week).
// They are the same rows as in the sheets: change the status here and it changes there.
import { useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store'
import type { StudyItem, StudyStatus } from '../lib/types'
import { statusMeta, STATUSES } from '../lib/study'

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
  const setStatus = (status: StudyStatus) =>
    update((s) => ({ ...s, study: s.study.map((x) => (x.id === item.id ? { ...x, status } : x)) }))
  return (
    <div className="day-item study-item" onClick={onOpen} role="button" tabIndex={0}>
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
