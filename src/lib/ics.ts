// .ics files: the way Apple Calendar (and any other calendar) imports events.
import type { CalEvent, ScheduleBlock, State } from './types'
import { addDays, monIndex, pad, parseYmd, uid, ymd } from './utils'

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
const d8 = (s: string) => s.replace(/-/g, '')
const t6 = (hhmm: string) => hhmm.replace(':', '') + '00'
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
const DAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']

function fold(line: string) {
  const out: string[] = []
  let l = line
  while (l.length > 74) {
    out.push(l.slice(0, 74))
    l = ' ' + l.slice(74)
  }
  out.push(l)
  return out.join('\r\n')
}

function eventLines(e: CalEvent, courseName?: string) {
  const last = e.endDate ?? e.date
  const lines = ['BEGIN:VEVENT', `UID:${e.id}@borafly`, `DTSTAMP:${stamp()}`, `SUMMARY:${esc(e.title)}`]
  if (e.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${d8(e.date)}`, `DTEND;VALUE=DATE:${d8(ymd(addDays(parseYmd(last), 1)))}`)
  } else {
    lines.push(`DTSTART:${d8(e.date)}T${t6(e.start ?? '09:00')}`, `DTEND:${d8(last)}T${t6(e.end ?? e.start ?? '10:00')}`)
  }
  const desc = [courseName, e.notes].filter(Boolean).join('\n')
  if (desc) lines.push(`DESCRIPTION:${esc(desc)}`)
  lines.push('END:VEVENT')
  return lines
}

function blockLines(b: ScheduleBlock, courseName?: string) {
  // first occurrence: this week's day for that block
  const today = new Date()
  const monday = addDays(today, -monIndex(today))
  const first = ymd(addDays(monday, b.day))
  const lines = [
    'BEGIN:VEVENT',
    `UID:${b.id}@borafly-schedule`,
    `DTSTAMP:${stamp()}`,
    `SUMMARY:${esc(b.title || courseName || 'Class')}`,
    `DTSTART:${d8(first)}T${t6(b.start)}`,
    `DTEND:${d8(first)}T${t6(b.end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${DAY_CODES[b.day]}`,
  ]
  if (b.room) lines.push(`LOCATION:${esc(b.room)}`)
  lines.push('END:VEVENT')
  return lines
}

export function buildIcs(state: State, opts: { events: boolean; schedule: boolean }) {
  const name = (id?: string) => state.courses.find((c) => c.id === id)?.name
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Borafly//Study planner//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Borafly']
  if (opts.events) for (const e of state.events.filter((x) => !x.fromGoogle)) lines.push(...eventLines(e, name(e.courseId)))
  if (opts.schedule) for (const b of state.schedule) lines.push(...blockLines(b, name(b.courseId)))
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n')
}

// ---------- import ----------
function unesc(s: string) {
  return s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1')
}
function parseWhen(prop: string, value: string) {
  if (/VALUE=DATE/.test(prop) || /^\d{8}$/.test(value)) {
    return { date: `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`, time: undefined as string | undefined }
  }
  const m = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/)
  if (!m) return null
  if (value.endsWith('Z')) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]))
    return { date: ymd(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }
  }
  return { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}` }
}

export function parseIcs(text: string, color: string): CalEvent[] {
  const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/)
  const out: CalEvent[] = []
  let cur: Record<string, { prop: string; value: string }> | null = null
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') cur = {}
    else if (line === 'END:VEVENT' && cur) {
      const s = cur.DTSTART && parseWhen(cur.DTSTART.prop, cur.DTSTART.value)
      if (s) {
        const e = cur.DTEND && parseWhen(cur.DTEND.prop, cur.DTEND.value)
        let endDate = e?.date
        if (!s.time && endDate) endDate = ymd(addDays(parseYmd(endDate), -1)) // all-day end is exclusive
        out.push({
          id: uid(),
          title: cur.SUMMARY ? unesc(cur.SUMMARY.value) : '(no title)',
          date: s.date,
          endDate: endDate && endDate > s.date ? endDate : undefined,
          allDay: !s.time,
          start: s.time,
          end: e?.time,
          color,
          notes: cur.DESCRIPTION ? unesc(cur.DESCRIPTION.value) : undefined,
        })
      }
      cur = null
    } else if (cur) {
      const i = line.indexOf(':')
      if (i < 0) continue
      const prop = line.slice(0, i)
      const key = prop.split(';')[0].toUpperCase()
      if (!cur[key]) cur[key] = { prop, value: line.slice(i + 1) }
    }
  }
  return out
}
