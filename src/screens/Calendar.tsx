import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import type { CalEvent } from '../lib/types'
import { addDays, DAYS_MON, fmtTime, MONTHS, monIndex, parseYmd, pickFile, textOn, todayYmd, uid, ymd } from '../lib/utils'
import { parseIcs } from '../lib/ics'
import { pullFromGoogle, removeEventFromGoogle, saveEventToGoogle } from '../lib/calendarSync'
import { Icon } from '../components/Icon'
import { ColorPicker, Field, Sheet, Toggle, toast } from '../components/ui'
import { StudyColorsSheet, StudyDayItem, studyOn, useOpenInStudy, useStudyColors } from '../components/StudyItems'
import { statusMeta } from '../lib/study'

export function eventsOn(events: CalEvent[], day: string) {
  return events
    .filter((e) => e.date <= day && (e.endDate ?? e.date) >= day)
    .sort((a, b) => (a.allDay === b.allDay ? (a.start ?? '').localeCompare(b.start ?? '') : a.allDay ? -1 : 1))
}

export default function Calendar() {
  const { state, update } = useStore()
  const [month, setMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [daySheet, setDaySheet] = useState<string | null>(null)
  const [eventSheet, setEventSheet] = useState<{ open: boolean; event?: CalEvent; date?: string }>({ open: false })
  const [syncing, setSyncing] = useState(false)
  const touch = useRef<{ x: number; y: number } | null>(null)

  const sundayFirst = state.settings.weekStartsSunday
  const lead = sundayFirst ? month.getDay() : monIndex(month)
  const gridStart = addDays(month, -lead)
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const dayNames = sundayFirst ? ['Sun', ...DAYS_MON.slice(0, 6)] : DAYS_MON
  const today = todayYmd()
  const showStudy = !state.settings.hideStudyInCalendar
  const { colorOf } = useStudyColors()
  const [coloursOpen, setColoursOpen] = useState(false)
  const toggleStudy = () => {
    update((s) => ({ ...s, settings: { ...s.settings, hideStudyInCalendar: showStudy } }))
    toast(showStudy ? 'Study plan hidden from the calendar' : 'Study plan rows with a date are on the calendar')
  }

  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))

  const sync = async () => {
    if (!state.settings.googleEnabled) return toast('Turn on Google Calendar in Settings first')
    setSyncing(true)
    try {
      const n = await pullFromGoogle(state, update, month)
      toast(`Synced · ${n} event${n === 1 ? '' : 's'} from Google`)
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setSyncing(false)
    }
  }

  // pull quietly when the month changes, if we already have a valid Google session
  useEffect(() => {
    if (!state.settings.googleEnabled || !localStorage.getItem('locker-google-token')) return
    pullFromGoogle(state, update, month).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, state.settings.googleEnabled])

  const importIcs = async () => {
    const [f] = await pickFile('.ics,text/calendar')
    if (!f) return
    const evs = parseIcs(await f.text(), '#BFDFFF')
    update((s) => ({ ...s, events: [...s.events, ...evs] }))
    toast(`Imported ${evs.length} event${evs.length === 1 ? '' : 's'}`)
    if (evs[0]) setMonth(new Date(parseYmd(evs[0].date).getFullYear(), parseYmd(evs[0].date).getMonth(), 1))
  }

  return (
    <div
      className="page cal-page"
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        if (!touch.current) return
        const dx = e.changedTouches[0].clientX - touch.current.x
        const dy = e.changedTouches[0].clientY - touch.current.y
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shift(dx < 0 ? 1 : -1)
        touch.current = null
      }}
    >
      <header className="cal-head">
        <button className="serif cal-month" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))} title="Go to today">
          {MONTHS[month.getMonth()]}
        </button>
        <div className="cal-nav">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month">
            <Icon name="left" size={22} stroke={2.2} />
          </button>
          <span className="serif cal-year">{month.getFullYear()}</span>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Next month">
            <Icon name="right" size={22} stroke={2.2} />
          </button>
        </div>
      </header>
      <div className="cal-dash" />
      <div className="cal-days">
        {dayNames.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="cal-grid">
        {days.map((d) => {
          const key = ymd(d)
          const inMonth = d.getMonth() === month.getMonth()
          const evs = eventsOn(state.events, key)
          const study = showStudy ? studyOn(state.study, key) : []
          const room = Math.max(0, 3 - evs.length)
          const hidden = evs.length + study.length - Math.min(3, evs.length) - Math.min(room, study.length)
          return (
            <button key={key} className={`cal-cell ${inMonth ? '' : 'out'}`} onClick={() => setDaySheet(key)}>
              <span className={`cal-num ${key === today ? 'today' : ''}`}>{d.getDate()}</span>
              <span className="cal-chips">
                {evs.slice(0, 3).map((e) => (
                  <span key={e.id} className="chip" style={{ background: e.color, color: textOn(e.color) }}>
                    {e.title}
                  </span>
                ))}
                {study.slice(0, room).map((i) => (
                  <span key={i.id} className={`chip study ${i.status === 'done' ? 'struck' : ''}`} style={{ background: colorOf(i), color: textOn(colorOf(i)) }} title={`${i.topic} · ${statusMeta(i.status).label}`}>
                    {i.topic}
                  </span>
                ))}
                {hidden > 0 && <span className="chip more">+{hidden}</span>}
              </span>
            </button>
          )
        })}
      </div>

      <div className="cal-actions">
        <button className="sq-btn" onClick={importIcs} title="Import .ics (Apple Calendar, Outlook…)" aria-label="Import calendar file">
          <Icon name="importCal" size={28} stroke={2} />
        </button>
        <button className={`sq-btn ${syncing ? 'spin' : ''}`} onClick={sync} title="Sync with Google Calendar" aria-label="Sync">
          <Icon name="sync" size={28} stroke={2} />
        </button>
        <button
          className={`sq-btn ${showStudy ? '' : 'off'}`}
          onClick={toggleStudy}
          title={showStudy ? 'Hide the study plan' : 'Show the study plan rows that have a date'}
          aria-label="Show study plan"
          aria-pressed={showStudy}
        >
          <Icon name="book" size={28} stroke={2} />
        </button>
        {showStudy && (
          <button className="sq-btn" onClick={() => setColoursOpen(true)} title="Study colours" aria-label="Study colours">
            <Icon name="palette" size={28} stroke={2} />
          </button>
        )}
        <span className="grow" />
        <button className="btn cal-add" onClick={() => setEventSheet({ open: true, date: today })}>
          <Icon name="plus" size={24} stroke={2.2} /> Event
        </button>
      </div>

      <DaySheet
        day={daySheet}
        onClose={() => setDaySheet(null)}
        onPick={(e) => setEventSheet({ open: true, event: e })}
        onAdd={(date) => setEventSheet({ open: true, date })}
      />
      <StudyColorsSheet open={coloursOpen} onClose={() => setColoursOpen(false)} />
      <EventSheet
        open={eventSheet.open}
        event={eventSheet.event}
        date={eventSheet.date}
        onClose={() => setEventSheet({ open: false })}
      />
    </div>
  )
}

function DaySheet({
  day,
  onClose,
  onPick,
  onAdd,
}: {
  day: string | null
  onClose: () => void
  onPick: (e: CalEvent) => void
  onAdd: (d: string) => void
}) {
  const { state } = useStore()
  const openInStudy = useOpenInStudy()
  if (!day) return null
  const d = parseYmd(day)
  const study = state.settings.hideStudyInCalendar ? [] : studyOn(state.study, day)
  const evs = eventsOn(state.events, day)
  const classes = state.schedule.filter((b) => b.day === monIndex(d)).sort((a, b) => a.start.localeCompare(b.start))
  const todos = state.todos.filter((t) => t.due === day)
  const course = (id?: string) => state.courses.find((c) => c.id === id)?.name
  return (
    <Sheet
      open
      onClose={onClose}
      title={d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
      footer={
        <button className="btn cal-add" onClick={() => (onClose(), onAdd(day))}>
          <Icon name="plus" size={20} stroke={2.2} /> Event
        </button>
      }
    >
      {evs.length === 0 && classes.length === 0 && todos.length === 0 && study.length === 0 && <p className="muted">Nothing planned. Free day ✨</p>}
      {evs.map((e) => (
        <button key={e.id} className="day-item" onClick={() => (onClose(), onPick(e))}>
          <span className="dot" style={{ background: e.color }} />
          <span className="grow">
            <strong>{e.title}</strong>
            <small>
              {e.allDay ? 'All day' : `${fmtTime(e.start)}${e.end ? ` – ${fmtTime(e.end)}` : ''}`}
              {course(e.courseId) && ` · ${course(e.courseId)}`}
              {e.googleId && ' · Google'}
            </small>
          </span>
        </button>
      ))}
      {study.length > 0 && <h4 className="day-sub">Study plan · {study.filter((i) => i.status === 'done').length}/{study.length} done</h4>}
      {study.map((i) => (
        <StudyDayItem key={i.id} item={i} onOpen={() => (onClose(), openInStudy(i))} />
      ))}
      {classes.length > 0 && <h4 className="day-sub">Classes</h4>}
      {classes.map((b) => (
        <div key={b.id} className="day-item">
          <span className="dot" style={{ background: b.color }} />
          <span className="grow">
            <strong>{b.title || course(b.courseId)}</strong>
            <small>
              {fmtTime(b.start)} – {fmtTime(b.end)}
              {b.room && ` · ${b.room}`}
            </small>
          </span>
        </div>
      ))}
      {todos.length > 0 && <h4 className="day-sub">Due</h4>}
      {todos.map((t) => (
        <div key={t.id} className="day-item">
          <span className="dot-emoji">{t.icon}</span>
          <span className="grow">
            <strong style={{ textDecoration: t.done ? 'line-through' : undefined }}>{t.title}</strong>
            <small>{course(t.courseId) ?? 'To-do'}</small>
          </span>
        </div>
      ))}
    </Sheet>
  )
}

export function EventSheet({
  open,
  event,
  date,
  onClose,
}: {
  open: boolean
  event?: CalEvent
  date?: string
  onClose: () => void
}) {
  const { state, update } = useStore()
  const blank = (): CalEvent => ({
    id: uid(),
    title: '',
    date: date ?? todayYmd(),
    allDay: false,
    start: '09:00',
    end: '10:00',
    color: '#F48FB8',
  })
  const [d, setD] = useState<CalEvent>(blank())
  const [toGoogle, setToGoogle] = useState(true)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) {
      setD(event ?? blank())
      setToGoogle(event ? !!event.googleId : state.settings.googleEnabled)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id, date])
  const set = (p: Partial<CalEvent>) => setD((x) => ({ ...x, ...p }))

  const setCourse = (id: string) => {
    const c = state.courses.find((x) => x.id === id)
    set({ courseId: id || undefined, ...(c ? { color: c.color } : {}) })
  }

  const save = async () => {
    if (!d.title.trim()) return
    let final: CalEvent = { ...d, title: d.title.trim() }
    if (final.endDate && final.endDate <= final.date) final.endDate = undefined
    setBusy(true)
    try {
      if (state.settings.googleEnabled && (toGoogle || final.fromGoogle)) {
        const gid = await saveEventToGoogle(state, final)
        final = { ...final, googleId: gid }
      } else if (!toGoogle && final.googleId && !final.fromGoogle) {
        await removeEventFromGoogle(state, final.googleId).catch(() => {})
        final = { ...final, googleId: undefined }
      }
    } catch (e) {
      toast(`Saved here only — ${(e as Error).message}`)
    }
    update((s) => ({
      ...s,
      events: s.events.some((x) => x.id === final.id) ? s.events.map((x) => (x.id === final.id ? final : x)) : [...s.events, final],
    }))
    setBusy(false)
    onClose()
  }

  const remove = async () => {
    if (d.googleId && state.settings.googleEnabled) {
      try {
        await removeEventFromGoogle(state, d.googleId)
      } catch (e) {
        toast(`Removed here only — ${(e as Error).message}`)
      }
    }
    update((s) => ({ ...s, events: s.events.filter((x) => x.id !== d.id) }))
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={event ? 'Edit event' : 'New event'}
      footer={
        <>
          {event && (
            <button className="btn ghost danger" onClick={remove}>
              <Icon name="trash" size={18} /> Delete
            </button>
          )}
          <button className="btn dark" onClick={save} disabled={!d.title.trim() || busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <input className="input title-input" placeholder="Event title" value={d.title} autoFocus={!event} onChange={(e) => set({ title: e.target.value })} />
      <div className="row-between">
        <span>All day</span>
        <Toggle on={d.allDay} onChange={(allDay) => set({ allDay })} />
      </div>
      <div className="two-col">
        <Field label="Starts">
          <input type="date" className="input" value={d.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label="Ends (optional)">
          <input type="date" className={`input ${d.endDate ? '' : 'no-date'}`} value={d.endDate ?? ''} min={d.date} onChange={(e) => set({ endDate: e.target.value || undefined })} />
        </Field>
      </div>
      {!d.allDay && (
        <div className="two-col">
          <Field label="From">
            <input type="time" className="input" value={d.start ?? ''} onChange={(e) => set({ start: e.target.value })} />
          </Field>
          <Field label="To">
            <input type="time" className="input" value={d.end ?? ''} onChange={(e) => set({ end: e.target.value })} />
          </Field>
        </div>
      )}
      <Field label="Course">
        <select className="input" value={d.courseId ?? ''} onChange={(e) => setCourse(e.target.value)}>
          <option value="">None</option>
          {state.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Colour">
        <ColorPicker value={d.color} onChange={(color) => set({ color })} />
      </Field>
      <Field label="Notes">
        <textarea className="input" rows={2} value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      {state.settings.googleEnabled && !d.fromGoogle && (
        <div className="row-between">
          <span className="row-gap">
            <Icon name="google" size={20} /> Also in Google Calendar
          </span>
          <Toggle on={toGoogle} onChange={setToGoogle} />
        </div>
      )}
      {d.fromGoogle && <p className="muted small">This event came from Google Calendar — changes go back there.</p>}
    </Sheet>
  )
}
