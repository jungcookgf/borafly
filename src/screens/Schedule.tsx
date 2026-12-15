import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import type { ScheduleBlock } from '../lib/types'
import { addDays, DAYS_LONG_MON, DAYS_MON, download, fmtTime, monIndex, textOn, toMinutes, uid, ymd } from '../lib/utils'
import { StudyColorsSheet, StudyDayItem, studyOn, useOpenInStudy, useStudyColors, useStudyInfo } from '../components/StudyItems'
import { statusMeta } from '../lib/study'
import { buildIcs } from '../lib/ics'
import { Icon } from '../components/Icon'
import { ColorPicker, Field, Menu, Sheet, toast } from '../components/ui'

const HOUR_PX = 56

function useWide() {
  const q = '(min-width: 820px)'
  const [wide, setWide] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

export default function Schedule() {
  const { state } = useStore()
  const wide = useWide()
  const [mode, setMode] = useState<'day' | 'week'>(wide ? 'week' : 'day')
  const [day, setDay] = useState(monIndex(new Date()))
  const [sheet, setSheet] = useState<{ open: boolean; block?: ScheduleBlock; day?: number; hour?: number }>({ open: false })
  const sundayFirst = state.settings.weekStartsSunday
  const order = sundayFirst ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6]
  const todayIdx = monIndex(new Date())

  const blocks = state.schedule
  const minH = Math.min(8, ...blocks.map((b) => Math.floor(toMinutes(b.start) / 60)))
  const maxH = Math.max(18, ...blocks.map((b) => Math.ceil(toMinutes(b.end) / 60)))
  const hours = Array.from({ length: maxH - minH }, (_, i) => minH + i)
  const cols = mode === 'week' ? order : [day]
  const courseName = (id?: string) => state.courses.find((c) => c.id === id)?.name

  // study plan rows with a date, on the matching day of the week you are looking at
  const [week, setWeek] = useState(0) // 0 = this week, 1 = next…
  const openInStudy = useOpenInStudy()
  const info = useStudyInfo()
  const { colorOf } = useStudyColors()
  const [coloursOpen, setColoursOpen] = useState(false)
  const monday = addDays(new Date(), -todayIdx + week * 7)
  const dateOf = (i: number) => (sundayFirst && i === 6 ? addDays(monday, -1) : addDays(monday, i))
  const showStudy = !state.settings.hideStudyInCalendar && state.study.some((i) => i.due)
  const studyCols = cols.map((i) => (showStudy ? studyOn(state.study, ymd(dateOf(i))) : []))
  const first = dateOf(order[0])
  const last = dateOf(order[6])
  const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

  const exportIcs = () => {
    const ics = buildIcs(state, { events: false, schedule: true })
    download(new Blob([ics], { type: 'text/calendar' }), 'borafly-schedule.ics')
    toast('Open the file to add your classes to Apple Calendar')
  }

  // red line for "now"
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()

  return (
    <div className="page sched-page">
      <header className="page-head">
        <h1 className="serif big">Schedule</h1>
        <div className="row-gap">
          <div className="mini-seg">
            <button className={mode === 'day' ? 'on' : ''} onClick={() => setMode('day')}>Day</button>
            <button className={mode === 'week' ? 'on' : ''} onClick={() => setMode('week')}>Week</button>
          </div>
          <Menu items={[{ label: 'Export to Apple Calendar (.ics)', onClick: exportIcs }]} />
        </div>
      </header>

      {showStudy && (
        <div className="week-nav">
          <button className="icon-btn" onClick={() => setWeek(week - 1)} aria-label="Previous week">
            <Icon name="left" size={20} stroke={2.2} />
          </button>
          <button className="week-label" onClick={() => setWeek(0)} title="Back to this week">
            {week === 0 ? 'This week' : week === 1 ? 'Next week' : week === -1 ? 'Last week' : 'Week'} · {fmt(first)} – {fmt(last)}
          </button>
          <button className="icon-btn" onClick={() => setWeek(week + 1)} aria-label="Next week">
            <Icon name="right" size={20} stroke={2.2} />
          </button>
          <button className="icon-btn colours-btn" onClick={() => setColoursOpen(true)} title="Study colours" aria-label="Study colours">
            <Icon name="palette" size={20} stroke={2} />
          </button>
        </div>
      )}

      {mode === 'day' && (
        <div className="day-pills">
          {order.map((i) => (
            <button key={i} className={`${day === i ? 'on' : ''} ${todayIdx === i ? 'today' : ''}`} onClick={() => setDay(i)}>
              {DAYS_MON[i]}
            </button>
          ))}
        </div>
      )}

      {mode === 'day' && studyCols[0].length > 0 && (
        <div className="sched-study">
          <h4 className="day-sub">📚 Study plan · {DAYS_LONG_MON[day]} {fmt(dateOf(day))}</h4>
          {studyCols[0].map((i) => (
            <StudyDayItem key={i.id} item={i} onOpen={() => openInStudy(i)} />
          ))}
        </div>
      )}

      <div className="timetable" style={{ ['--cols' as string]: cols.length }}>
        {mode === 'week' && (
          <div className="tt-head">
            <span />
            {cols.map((i) => (
              <span key={i} className={todayIdx === i && week === 0 ? 'today' : ''}>
                {DAYS_MON[i]}
                {showStudy && <small> {dateOf(i).getDate()}</small>}
              </span>
            ))}
          </div>
        )}
        {mode === 'week' && studyCols.some((c) => c.length) && (
          <div className="tt-study">
            <span title="Study plan">📚</span>
            {studyCols.map((list, n) => (
              <span key={cols[n]}>
                {list.map((i) => (
                  <button
                    key={i.id}
                    className={`chip study ${i.status === 'done' ? 'struck' : ''}`}
                    style={{ background: colorOf(i), color: textOn(colorOf(i)) }}
                    title={`${i.topic}\n${info(i)}\n${statusMeta(i.status).label}`}
                    onClick={() => openInStudy(i)}
                  >
                    {i.topic}
                  </button>
                ))}
              </span>
            ))}
          </div>
        )}
        <div className="tt-body" style={{ height: hours.length * HOUR_PX }}>
          <div className="tt-hours">
            {hours.map((h) => (
              <span key={h} style={{ top: (h - minH) * HOUR_PX }}>
                {fmtTime(`${h}:00`)}
              </span>
            ))}
          </div>
          {cols.map((i) => (
            <div
              key={i}
              className="tt-col"
              onClick={(e) => {
                if (e.target !== e.currentTarget) return
                const y = e.nativeEvent.offsetY
                const h = Math.floor(y / HOUR_PX) + minH
                setSheet({ open: true, day: i, hour: h })
              }}
            >
              {hours.map((h) => (
                <div key={h} className="tt-line" style={{ top: (h - minH) * HOUR_PX }} />
              ))}
              {i === todayIdx && nowMin >= minH * 60 && nowMin <= maxH * 60 && (
                <div className="tt-now" style={{ top: ((nowMin - minH * 60) / 60) * HOUR_PX }} />
              )}
              {blocks
                .filter((b) => b.day === i)
                .map((b) => {
                  const top = ((toMinutes(b.start) - minH * 60) / 60) * HOUR_PX
                  const h = Math.max(22, ((toMinutes(b.end) - toMinutes(b.start)) / 60) * HOUR_PX - 3)
                  return (
                    <button
                      key={b.id}
                      className="tt-block"
                      style={{ top, height: h, background: b.color, color: textOn(b.color) }}
                      onClick={() => setSheet({ open: true, block: b })}
                    >
                      <strong>{b.title || courseName(b.courseId) || 'Class'}</strong>
                      {h > 34 && (
                        <small>
                          {fmtTime(b.start)}–{fmtTime(b.end)}
                          {b.room && ` · ${b.room}`}
                        </small>
                      )}
                    </button>
                  )
                })}
            </div>
          ))}
        </div>
      </div>

      {blocks.length === 0 && <p className="muted center pad">Add your classes and study blocks — tap the grid or the + button.</p>}

      <button className="fab" onClick={() => setSheet({ open: true, day: mode === 'day' ? day : todayIdx })} aria-label="New block">
        <Icon name="plus" size={34} stroke={2} />
      </button>

      <StudyColorsSheet open={coloursOpen} onClose={() => setColoursOpen(false)} />
      <BlockSheet
        open={sheet.open}
        block={sheet.block}
        day={sheet.day}
        hour={sheet.hour}
        onClose={() => setSheet({ open: false })}
      />
    </div>
  )
}

function BlockSheet({
  open,
  block,
  day,
  hour,
  onClose,
}: {
  open: boolean
  block?: ScheduleBlock
  day?: number
  hour?: number
  onClose: () => void
}) {
  const { state, update } = useStore()
  const [title, setTitle] = useState('')
  const [courseId, setCourseId] = useState('')
  const [days, setDays] = useState<number[]>([])
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('10:00')
  const [room, setRoom] = useState('')
  const [color, setColor] = useState('#FBD3E3')
  useEffect(() => {
    if (!open) return
    const h = hour ?? 9
    setTitle(block?.title ?? '')
    setCourseId(block?.courseId ?? '')
    setDays(block ? [block.day] : [day ?? 0])
    setStart(block?.start ?? `${String(h).padStart(2, '0')}:00`)
    setEnd(block?.end ?? `${String(Math.min(h + 1, 23)).padStart(2, '0')}:00`)
    setRoom(block?.room ?? '')
    setColor(block?.color ?? '#FBD3E3')
  }, [open, block, day, hour])

  const pickCourse = (id: string) => {
    setCourseId(id)
    const c = state.courses.find((x) => x.id === id)
    if (c) setColor(c.color)
  }
  const valid = days.length > 0 && start < end && (title.trim() || courseId)
  const save = () => {
    if (!valid) return
    const base = { title: title.trim(), courseId: courseId || undefined, start, end, room: room.trim() || undefined, color }
    update((s) => {
      let schedule = s.schedule
      if (block) {
        const [first, ...rest] = days
        schedule = schedule.map((b) => (b.id === block.id ? { ...b, ...base, day: first } : b))
        schedule = [...schedule, ...rest.map((d) => ({ id: uid(), day: d, ...base }))]
      } else {
        schedule = [...schedule, ...days.map((d) => ({ id: uid(), day: d, ...base }))]
      }
      return { ...s, schedule }
    })
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={block ? 'Edit block' : 'New block'}
      footer={
        <>
          {block && (
            <button
              className="btn ghost danger"
              onClick={() => {
                update((s) => ({ ...s, schedule: s.schedule.filter((b) => b.id !== block.id) }))
                onClose()
              }}
            >
              <Icon name="trash" size={18} /> Delete
            </button>
          )}
          <button className="btn dark" onClick={save} disabled={!valid}>
            Save
          </button>
        </>
      }
    >
      <Field label="Course">
        <select className="input" value={courseId} onChange={(e) => pickCourse(e.target.value)}>
          <option value="">None</option>
          {state.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Title">
        <input className="input" placeholder={courseId ? 'Optional — uses the course name' : 'e.g. Study session, Gym'} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Days">
        <div className="day-pills compact">
          {DAYS_MON.map((d, i) => (
            <button
              type="button"
              key={d}
              className={days.includes(i) ? 'on' : ''}
              onClick={() => setDays((ds) => (ds.includes(i) ? ds.filter((x) => x !== i) : [...ds, i].sort()))}
              title={DAYS_LONG_MON[i]}
            >
              {d}
            </button>
          ))}
        </div>
      </Field>
      <div className="two-col">
        <Field label="From">
          <input type="time" className="input" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="To">
          <input type="time" className="input" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </div>
      <Field label="Room / place">
        <input className="input" placeholder="e.g. Lab 3, Online" value={room} onChange={(e) => setRoom(e.target.value)} />
      </Field>
      <Field label="Colour">
        <ColorPicker value={color} onChange={setColor} />
      </Field>
    </Sheet>
  )
}
