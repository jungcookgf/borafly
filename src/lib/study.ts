import type { Course, StudyItem, StudyStatus } from './types'
import { uid } from './utils'

export const STATUSES: { value: StudyStatus; label: string; color: string }[] = [
  { value: 'not_started', label: 'Not started', color: '#ECEAE4' },
  { value: 'in_progress', label: 'In progress', color: '#FFE14D' },
  { value: 'review', label: 'Review', color: '#BFDFFF' },
  { value: 'questions', label: 'Questions', color: '#F8B3CE' },
  { value: 'done', label: 'Done', color: '#C8F0D8' },
]
export const statusMeta = (s: StudyStatus) => STATUSES.find((x) => x.value === s) ?? STATUSES[0]

/** Understands what people type in a spreadsheet, in Portuguese or English. */
export function parseStatus(raw: string): StudyStatus {
  const t = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
  if (!t) return 'not_started'
  if (/conclu|feito|finaliz|done|complet|^ok$|✓|✅/.test(t)) return 'done'
  if (/revis|review/.test(t)) return 'review'
  if (/quest|exerc|lista|practice/.test(t)) return 'questions'
  if (/progress|andamento|fazendo|estudando|doing|started$/.test(t) && !/nao|not/.test(t)) return 'in_progress'
  return 'not_started'
}

function parseDate(raw: string): string | undefined {
  const t = raw.trim()
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/)
  if (m) {
    const y = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : String(new Date().getFullYear())
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  }
  return undefined
}

export const PASTE_COLUMNS = ['Subject', 'Discipline', 'Module', 'Topic', 'Material', 'Status', 'Due date']

/**
 * Rows copied from Google Sheets / Excel arrive as tab-separated text.
 * Columns, in order: Subject, Discipline, Module, Topic, Material, Status, Due date.
 * Subjects that don't exist yet become new course folders.
 */
export function parsePastedRows(text: string, courses: Course[]) {
  const newCourses: Course[] = []
  const items: StudyItem[] = []
  const findCourse = (name: string) => {
    const n = name.trim()
    if (!n) return undefined
    const all = [...courses, ...newCourses]
    let c = all.find((x) => x.name.toLowerCase() === n.toLowerCase())
    if (!c) {
      c = { id: uid(), name: n, color: '#FBD3E3', createdAt: Date.now() + newCourses.length }
      newCourses.push(c)
    }
    return c.id
  }
  const rows = text
    .split(/\r?\n/)
    .map((r) => (r.includes('\t') ? r.split('\t') : r.split(/;|,(?=(?:[^"]*"[^"]*")*[^"]*$)/)))
    .map((cols) => cols.map((c) => c.replace(/^"|"$/g, '').trim()))
    .filter((cols) => cols.some(Boolean))
  rows.forEach((cols, i) => {
    if (i === 0 && /subject|mat[eé]ria|disciplina|status/i.test(cols.join(' '))) return // header row
    const [subject = '', discipline = '', module = '', topic = '', material = '', status = '', due = ''] = cols
    items.push({
      id: uid(),
      courseId: findCourse(subject),
      discipline: discipline || undefined,
      module: module || undefined,
      topic: topic || material || module || '(no topic)',
      material: material || undefined,
      status: parseStatus(status),
      due: parseDate(due),
      createdAt: Date.now() + i,
    })
  })
  return { items, newCourses }
}

export function studyCsv(items: StudyItem[], courses: Course[]) {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const name = (id?: string) => courses.find((c) => c.id === id)?.name ?? ''
  const head = [...PASTE_COLUMNS, 'Questions', 'Correct', 'Notes']
  const lines = items.map((i) =>
    [name(i.courseId), i.discipline, i.module, i.topic, i.material, statusMeta(i.status).label, i.due, i.questions, i.correct, i.notes]
      .map(q)
      .join(','),
  )
  return '﻿' + [head.map(q).join(','), ...lines].join('\r\n')
}
