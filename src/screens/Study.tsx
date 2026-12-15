import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import type { StudyItem, StudySheet, StudyStatus } from '../lib/types'
import { download, pickFile, shortDate, todayYmd, uid } from '../lib/utils'
import { PASTE_COLUMNS, parsePastedRows, statusMeta, STATUSES, studyCsv } from '../lib/study'
import { Icon } from '../components/Icon'
import { Field, Menu, Sheet, toast } from '../components/ui'

type SortKey = 'manual' | 'subject' | 'discipline' | 'module' | 'topic' | 'material' | 'status' | 'due'
const COLS: { key: SortKey; label: string; cls: string }[] = [
  { key: 'subject', label: 'Subject', cls: 'c-subject' },
  { key: 'discipline', label: 'Discipline', cls: 'c-disc' },
  { key: 'module', label: 'Module', cls: 'c-mod' },
  { key: 'topic', label: 'Topic', cls: 'c-topic' },
  { key: 'material', label: 'Book / file', cls: 'c-mat' },
  { key: 'status', label: 'Status', cls: 'c-status' },
  { key: 'due', label: 'Date', cls: 'c-due' },
]

export function StatusSelect({ value, onChange }: { value: StudyStatus; onChange: (s: StudyStatus) => void }) {
  return (
    <select
      className="status-select"
      style={{ background: statusMeta(value).color }}
      value={value}
      onChange={(e) => onChange(e.target.value as StudyStatus)}
      onClick={(e) => e.stopPropagation()}
    >
      {STATUSES.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </select>
  )
}

export default function Study() {
  const { state, update } = useStore()
  const [statusFilter, setStatusFilter] = useState<StudyStatus | 'all'>('all')
  // coming from the Calendar / Schedule: show that row (filters off) and highlight it
  const [focusRow] = useState(() => sessionStorage.getItem('study-focus'))
  const [subject, setSubject] = useState<string>(() => (focusRow ? '' : sessionStorage.getItem('study-subject') ?? ''))
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'manual', dir: 1 })
  const [edit, setEdit] = useState<StudyItem | null>(null)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [nameDialog, setNameDialog] = useState<{ mode: 'new' | 'rename'; value: string } | null>(null)
  const focusId = useRef<string | null>(null)

  // ---- sheets (separate cronogramas) ----
  const sheets: StudySheet[] = state.studySheets?.length ? state.studySheets : [{ id: 'main', name: 'My plan', createdAt: 0 }]
  const [sheetId, setSheetId] = useState(() => localStorage.getItem('study-sheet') ?? '')
  const sheet = sheets.find((x) => x.id === sheetId) ?? sheets[0]
  const sheetOf = (i: StudyItem) => i.sheetId ?? sheets[0].id
  const openSheet = (id: string) => {
    setSheetId(id)
    localStorage.setItem('study-sheet', id)
    setSubject('')
    setStatusFilter('all')
    setQ('')
  }
  const newSheet = (name: string, items: StudyItem[] = []) => {
    const x: StudySheet = { id: uid(), name: name.trim() || 'New sheet', createdAt: Date.now() }
    update((s) => ({
      ...s,
      studySheets: [...(s.studySheets?.length ? s.studySheets : sheets), x],
      study: [...s.study, ...items.map((i) => ({ ...i, sheetId: x.id }))],
    }))
    openSheet(x.id)
    return x
  }
  // drag a tab onto another to change the order
  const dragId = useRef<string | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const moveSheet = (from: string, to: string) => {
    const list = [...sheets]
    const a = list.findIndex((x) => x.id === from)
    const b = list.findIndex((x) => x.id === to)
    if (a < 0 || b < 0) return
    const [moved] = list.splice(a, 1)
    list.splice(b, 0, moved)
    update((s) => ({ ...s, studySheets: list }))
  }

  // the mouse wheel / trackpad scrolls the tabs sideways when the pointer is over them
  const tabsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = tabsRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        el.scrollLeft += e.deltaY
        e.preventDefault()
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])
  // keep the open tab in view
  useEffect(() => {
    tabsRef.current?.querySelector<HTMLElement>('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [sheet.id])

  const renameSheet = (name: string) =>
    update((s) => ({ ...s, studySheets: sheets.map((x) => (x.id === sheet.id ? { ...x, name: name.trim() || x.name } : x)) }))
  const deleteSheet = () => {
    const n = state.study.filter((i) => sheetOf(i) === sheet.id).length
    if (!confirm(`Delete the sheet “${sheet.name}”${n ? ` and its ${n} rows` : ''}?`)) return
    const rest = sheets.filter((x) => x.id !== sheet.id)
    const left = rest.length ? rest : [{ id: uid(), name: 'My plan', createdAt: Date.now() }]
    update((s) => ({ ...s, studySheets: left, study: s.study.filter((i) => sheetOf(i) !== sheet.id) }))
    openSheet(left[0].id)
  }
  const importCsv = async () => {
    const [f] = await pickFile('.csv,.tsv,.txt,text/csv')
    if (!f) return
    const { items, newCourses } = parsePastedRows(await f.text(), state.courses)
    if (!items.length) return toast('No rows found in that file')
    if (newCourses.length) update((s) => ({ ...s, courses: [...s.courses, ...newCourses] }))
    const x = newSheet(f.name.replace(/\.[^.]+$/, ''), items)
    toast(`New sheet “${x.name}” · ${items.length} rows`)
  }

  useEffect(() => {
    sessionStorage.setItem('study-subject', subject)
  }, [subject])
  useEffect(() => {
    if (!focusRow) return
    sessionStorage.removeItem('study-focus')
    const tr = document.querySelector<HTMLElement>(`tr[data-id="${focusRow}"]`)
    if (!tr) return
    tr.scrollIntoView({ block: 'center', behavior: 'smooth' })
    tr.classList.add('flash')
    setTimeout(() => tr.classList.remove('flash'), 2200)
  }, [focusRow])

  const courseName = (id?: string) => state.courses.find((c) => c.id === id)?.name ?? ''
  const inSheet = state.study.filter((i) => sheetOf(i) === sheet.id)
  const scoped = inSheet.filter((i) => !subject || i.courseId === subject)

  // "my order": the order you dragged the rows into; rows never dragged go after, by date added
  const manual = (a: StudyItem, b: StudyItem) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.createdAt - b.createdAt
  const sortList = (list: StudyItem[], by = sort) => {
    const val = (i: StudyItem): string | number => {
      switch (by.key) {
        case 'subject': return courseName(i.courseId).toLowerCase()
        case 'status': return STATUSES.findIndex((s) => s.value === i.status)
        case 'due': return i.due ?? '9999'
        case 'manual': return 0
        default: return (i[by.key] ?? '').toLowerCase()
      }
    }
    return [...list].sort((a, b) => {
      const x = val(a)
      const y = val(b)
      return (x < y ? -1 : x > y ? 1 : manual(a, b)) * by.dir
    })
  }

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = scoped.filter(
      (i) =>
        (statusFilter === 'all' || i.status === statusFilter) &&
        (!needle ||
          [courseName(i.courseId), i.discipline, i.module, i.topic, i.material, i.notes].some((v) => v?.toLowerCase().includes(needle))),
    )
    return sortList(list)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.study, state.courses, statusFilter, subject, q, sort, sheet.id])

  // save a new order for the whole sheet (works with filters on: hidden rows keep their place)
  const saveOrder = (list: StudyItem[]) => {
    const pos = new Map(list.map((i, n) => [i.id, n]))
    update((s) => ({ ...s, study: s.study.map((i) => (pos.has(i.id) ? { ...i, order: pos.get(i.id) } : i)) }))
    setSort({ key: 'manual', dir: 1 })
  }
  const moveRow = (from: string, to: string, after: boolean) => {
    const list = sortList(inSheet) // start from what you see now (even if sorted by a column)
    const a = list.findIndex((i) => i.id === from)
    if (a < 0) return
    const [moved] = list.splice(a, 1)
    const b = list.findIndex((i) => i.id === to)
    if (b < 0) return
    list.splice(after ? b + 1 : b, 0, moved)
    saveOrder(list)
  }
  const orderByDate = () => {
    saveOrder(sortList(inSheet, { key: 'due', dir: 1 }))
    toast('Rows put in date order · drag ⋮⋮ to fine-tune')
  }

  // drag a row by its ⋮⋮ handle (mouse, trackpad or finger)
  const tbodyRef = useRef<HTMLTableSectionElement>(null)
  const [rowDrag, setRowDrag] = useState<{ id: string; over: string | null; after: boolean } | null>(null)
  const pointerY = useRef(0)
  const findTarget = (y: number) => {
    const trs = [...(tbodyRef.current?.querySelectorAll<HTMLTableRowElement>('tr[data-id]') ?? [])]
    for (const tr of trs) {
      const r = tr.getBoundingClientRect()
      if (y < r.top + r.height / 2) return { over: tr.dataset.id!, after: false }
    }
    const last = trs[trs.length - 1]
    return last ? { over: last.dataset.id!, after: true } : { over: null, after: false }
  }
  useEffect(() => {
    if (!rowDrag) return
    // scroll the page when you hold the row near the top or bottom of the window
    let raf = 0
    const tick = () => {
      const y = pointerY.current
      const edge = 70
      const speed = y < edge ? -(edge - y) / 4 : y > innerHeight - edge ? (y - (innerHeight - edge)) / 4 : 0
      if (speed) {
        scrollBy(0, speed)
        const t = findTarget(y)
        setRowDrag((d) => (d && (d.over !== t.over || d.after !== t.after) ? { ...d, ...t } : d))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [!!rowDrag])
  const gripProps = (id: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      pointerY.current = e.clientY
      setRowDrag({ id, over: null, after: false })
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!rowDrag) return
      pointerY.current = e.clientY
      const t = findTarget(e.clientY)
      if (t.over !== rowDrag.over || t.after !== rowDrag.after) setRowDrag({ ...rowDrag, ...t })
    },
    onPointerUp: () => {
      if (rowDrag?.over && rowDrag.over !== rowDrag.id) moveRow(rowDrag.id, rowDrag.over, rowDrag.after)
      setRowDrag(null)
    },
    onPointerCancel: () => setRowDrag(null),
  })

  // autocomplete lists, like a spreadsheet remembering what you typed
  const uniq = (vals: (string | undefined)[]) => [...new Set(vals.filter((v): v is string => !!v?.trim()))].sort()
  const disciplines = uniq(state.study.map((i) => i.discipline))
  const modules = uniq(state.study.map((i) => i.module))
  const materials = uniq([...state.study.map((i) => i.material), ...state.files.map((f) => f.name)])

  const patch = (id: string, p: Partial<StudyItem>) =>
    update((s) => ({ ...s, study: s.study.map((i) => (i.id === id ? { ...i, ...p } : i)) }))

  const addRow = () => {
    const last = rows[rows.length - 1]
    const item: StudyItem = {
      id: uid(),
      sheetId: sheet.id,
      courseId: subject || last?.courseId,
      discipline: last?.discipline,
      module: last?.module,
      topic: '',
      status: 'not_started',
      createdAt: Date.now(),
    }
    focusId.current = item.id
    if (statusFilter !== 'all' && statusFilter !== 'not_started') setStatusFilter('all')
    update((s) => ({ ...s, study: [...s.study, item] }))
  }
  useEffect(() => {
    if (!focusId.current) return
    const el = document.querySelector<HTMLInputElement>(`[data-topic="${focusId.current}"]`)
    if (el) {
      el.focus()
      focusId.current = null
    }
  })

  const remove = (id: string) => update((s) => ({ ...s, study: s.study.filter((i) => i.id !== id) }))

  const counts = Object.fromEntries(STATUSES.map((s) => [s.value, scoped.filter((i) => i.status === s.value).length])) as Record<StudyStatus, number>
  const total = scoped.length
  const pct = total ? Math.round((counts.done / total) * 100) : 0
  const qTotal = scoped.reduce((n, i) => n + (i.questions ?? 0), 0)
  const qRight = scoped.reduce((n, i) => n + (i.correct ?? 0), 0)

  const sortBy = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: 1 }))

  return (
    <div className="page study-page">
      <header className="page-head">
        <h1 className="serif big">Study plan</h1>
        <Menu
          items={[
            { label: '＋ New sheet', onClick: () => setNameDialog({ mode: 'new', value: '' }) },
            { label: 'Import a .csv file as a new sheet', onClick: importCsv },
            { label: 'Paste rows from Sheets / Excel', onClick: () => setPasteOpen(true) },
            {
              label: `Export “${sheet.name}” (.csv)`,
              onClick: () => download(new Blob([studyCsv(rows, state.courses)], { type: 'text/csv' }), `${sheet.name}.csv`),
            },
            { label: `Rename “${sheet.name}”`, onClick: () => setNameDialog({ mode: 'rename', value: sheet.name }) },
            { label: 'Put rows in date order', onClick: orderByDate },
            { label: 'Show my order (drag ⋮⋮ to move rows)', onClick: () => setSort({ key: 'manual', dir: 1 }) },
            { label: `Delete “${sheet.name}”`, onClick: deleteSheet, danger: true },
          ]}
        />
      </header>

      <div className="sheet-tabs" role="tablist" ref={tabsRef}>
        {sheets.map((x) => (
          <button
            key={x.id}
            role="tab"
            className={`${x.id === sheet.id ? 'on' : ''} ${dragOver === x.id ? 'drop' : ''}`}
            draggable
            onDragStart={(e) => {
              dragId.current = x.id
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(e) => {
              if (!dragId.current || dragId.current === x.id) return
              e.preventDefault()
              setDragOver(x.id)
            }}
            onDragLeave={() => setDragOver((d) => (d === x.id ? null : d))}
            onDrop={(e) => {
              e.preventDefault()
              if (dragId.current) moveSheet(dragId.current, x.id)
              dragId.current = null
              setDragOver(null)
            }}
            onDragEnd={() => {
              dragId.current = null
              setDragOver(null)
            }}
            onClick={() => openSheet(x.id)}
            onDoubleClick={() => x.id === sheet.id && setNameDialog({ mode: 'rename', value: x.name })}
            title={x.id === sheet.id ? 'Double-click to rename · drag to move' : `${x.name} · drag to move`}
          >
            {x.name}
            <b>{state.study.filter((i) => sheetOf(i) === x.id).length}</b>
          </button>
        ))}
        <button className="add-tab" onClick={() => setNameDialog({ mode: 'new', value: '' })} aria-label="New sheet">
          <Icon name="plus" size={16} stroke={2.4} /> New sheet
        </button>
      </div>

      <section className="study-summary">
        <div className="sum-top">
          <div>
            <strong className="sum-pct">{pct}%</strong>
            <span className="muted"> done · {counts.done} of {total} topics</span>
          </div>
          {qTotal > 0 && (
            <span className="sum-q">
              ✏️ {qRight}/{qTotal} right ({Math.round((qRight / qTotal) * 100)}%)
            </span>
          )}
        </div>
        <div className="stack-bar">
          {STATUSES.map((s) =>
            counts[s.value] ? <div key={s.value} style={{ flex: counts[s.value], background: s.color }} title={`${s.label}: ${counts[s.value]}`} /> : null,
          )}
          {total === 0 && <div style={{ flex: 1, background: '#f2f0ea' }} />}
        </div>
        <div className="status-chips">
          <button className={statusFilter === 'all' ? 'on' : ''} onClick={() => setStatusFilter('all')}>
            All <b>{total}</b>
          </button>
          {STATUSES.map((s) => (
            <button
              key={s.value}
              className={statusFilter === s.value ? 'on' : ''}
              style={{ ['--c' as string]: s.color }}
              onClick={() => setStatusFilter(statusFilter === s.value ? 'all' : s.value)}
            >
              <i /> {s.label} <b>{counts[s.value]}</b>
            </button>
          ))}
        </div>
      </section>

      <div className="study-filters">
        <select className="input subject-filter" value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">All subjects</option>
          {state.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="search slim">
          <Icon name="search" size={20} />
          <input placeholder="Search topic, book, module…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      <div className="sheet-wrap">
        <table className="study-table">
          <thead>
            <tr>
              <th className="c-grip" title="Drag ⋮⋮ to move a row" onClick={() => setSort({ key: 'manual', dir: 1 })} />
              {COLS.map((c) => (
                <th key={c.key} className={c.cls} onClick={() => sortBy(c.key)}>
                  {c.label}
                  {sort.key === c.key && <span className="sort">{sort.dir === 1 ? '↑' : '↓'}</span>}
                </th>
              ))}
              <th className="c-q">Questions</th>
              <th className="c-act" />
            </tr>
          </thead>
          <tbody ref={tbodyRef}>
            {rows.map((i) => {
              const late = i.due && i.status !== 'done' && i.due < todayYmd()
              return (
                <tr
                  key={i.id}
                  data-id={i.id}
                  className={[
                    i.status === 'done' && 'is-done',
                    rowDrag?.id === i.id && 'dragging',
                    rowDrag && rowDrag.over === i.id && rowDrag.over !== rowDrag.id && (rowDrag.after ? 'drop-after' : 'drop-before'),
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <td className="c-grip">
                    <button className="grip" aria-label="Drag to move this row" title="Drag to move" {...gripProps(i.id)}>
                      <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden>
                        {[3, 8, 13].map((y) => [3, 7].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.4" fill="currentColor" />))}
                      </svg>
                    </button>
                  </td>
                  <td className="c-subject">
                    <select className="cell" value={i.courseId ?? ''} onChange={(e) => patch(i.id, { courseId: e.target.value || undefined })}>
                      <option value="">—</option>
                      {state.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="c-disc">
                    <input className="cell" list="dl-disc" value={i.discipline ?? ''} onChange={(e) => patch(i.id, { discipline: e.target.value })} />
                  </td>
                  <td className="c-mod">
                    <input className="cell" list="dl-mod" value={i.module ?? ''} onChange={(e) => patch(i.id, { module: e.target.value })} />
                  </td>
                  <td className="c-topic">
                    <input className="cell strong" data-topic={i.id} placeholder="Topic" value={i.topic} onChange={(e) => patch(i.id, { topic: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && addRow()} />
                  </td>
                  <td className="c-mat">
                    <input className="cell" list="dl-mat" value={i.material ?? ''} onChange={(e) => patch(i.id, { material: e.target.value })} />
                  </td>
                  <td className="c-status">
                    <StatusSelect value={i.status} onChange={(status) => patch(i.id, { status })} />
                  </td>
                  <td className={`c-due ${late ? 'late' : ''} ${i.due ? '' : 'no-date'}`}>
                    <input type="date" className={`cell ${i.due ? '' : 'no-date'}`} value={i.due ?? ''} onChange={(e) => patch(i.id, { due: e.target.value || undefined })} />
                  </td>
                  <td className="c-q">
                    <span className="q-cell">
                      <input className="cell num" inputMode="numeric" placeholder="✓" value={i.correct ?? ''} onChange={(e) => patch(i.id, { correct: num(e.target.value) })} />
                      /
                      <input className="cell num" inputMode="numeric" placeholder="#" value={i.questions ?? ''} onChange={(e) => patch(i.id, { questions: num(e.target.value) })} />
                    </span>
                  </td>
                  <td className="c-act">
                    <button className="icon-btn" onClick={() => setEdit(i)} aria-label="Open">
                      <Icon name="edit" size={18} />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <button className="add-row" onClick={addRow}>
          <Icon name="plus" size={18} stroke={2.2} /> New row
        </button>
      </div>

      {inSheet.length === 0 && (
        <div className="empty">
          <div className="empty-emoji">📚</div>
          <p>
            Plan your vestibular studies like a spreadsheet:
            <br />
            subject, module, topic, book — and a status for each.
          </p>
          <div className="row-gap">
            <button className="btn yellow" onClick={addRow}>
              <Icon name="plus" size={20} stroke={2.4} /> First row
            </button>
            <button className="btn outline" onClick={() => setPasteOpen(true)}>
              Paste from Sheets
            </button>
          </div>
        </div>
      )}

      <datalist id="dl-disc">{disciplines.map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="dl-mod">{modules.map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="dl-mat">{materials.map((v) => <option key={v} value={v} />)}</datalist>

      <RowSheet item={edit} onClose={() => setEdit(null)} onDelete={(id) => (remove(id), setEdit(null))} />
      <PasteSheet open={pasteOpen} onClose={() => setPasteOpen(false)} sheet={sheet} onNewSheet={newSheet} />
      <Sheet
        open={!!nameDialog}
        onClose={() => setNameDialog(null)}
        title={nameDialog?.mode === 'rename' ? 'Rename sheet' : 'New sheet'}
        footer={
          <button
            className="btn dark"
            disabled={!nameDialog?.value.trim()}
            onClick={() => {
              if (!nameDialog) return
              if (nameDialog.mode === 'rename') renameSheet(nameDialog.value)
              else newSheet(nameDialog.value)
              setNameDialog(null)
            }}
          >
            {nameDialog?.mode === 'rename' ? 'Save' : 'Create'}
          </button>
        }
      >
        <Field label="Name">
          <input
            className="input"
            autoFocus
            placeholder="e.g. ENEM 2027, Inglês, Cronograma janeiro"
            value={nameDialog?.value ?? ''}
            onChange={(e) => setNameDialog((d) => (d ? { ...d, value: e.target.value } : d))}
          />
        </Field>
      </Sheet>
    </div>
  )
}

const num = (v: string) => {
  const n = parseInt(v.replace(/\D/g, ''), 10)
  return Number.isNaN(n) ? undefined : n
}

function RowSheet({ item, onClose, onDelete }: { item: StudyItem | null; onClose: () => void; onDelete: (id: string) => void }) {
  const { state, update } = useStore()
  const live = item ? state.study.find((i) => i.id === item.id) : undefined
  if (!live) return null
  const set = (p: Partial<StudyItem>) => update((s) => ({ ...s, study: s.study.map((i) => (i.id === live.id ? { ...i, ...p } : i)) }))
  return (
    <Sheet
      open
      onClose={onClose}
      title={live.topic || 'Topic'}
      footer={
        <>
          <button className="btn ghost danger" onClick={() => onDelete(live.id)}>
            <Icon name="trash" size={18} /> Delete row
          </button>
          <button className="btn dark" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <Field label="Topic">
        <input className="input" value={live.topic} onChange={(e) => set({ topic: e.target.value })} />
      </Field>
      <Field label="Status">
        <div className="status-chips pick">
          {STATUSES.map((s) => (
            <button key={s.value} className={live.status === s.value ? 'on' : ''} style={{ ['--c' as string]: s.color }} onClick={() => set({ status: s.value })}>
              <i /> {s.label}
            </button>
          ))}
        </div>
      </Field>
      <div className="two-col">
        <Field label="Subject">
          <select className="input" value={live.courseId ?? ''} onChange={(e) => set({ courseId: e.target.value || undefined })}>
            <option value="">—</option>
            {state.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Discipline">
          <input className="input" list="dl-disc" value={live.discipline ?? ''} onChange={(e) => set({ discipline: e.target.value })} />
        </Field>
        <Field label="Module">
          <input className="input" list="dl-mod" value={live.module ?? ''} onChange={(e) => set({ module: e.target.value })} />
        </Field>
        <Field label="Book / file">
          <input className="input" list="dl-mat" value={live.material ?? ''} onChange={(e) => set({ material: e.target.value })} />
        </Field>
        <Field label="Date">
          <input type="date" className={`input ${live.due ? '' : 'no-date'}`} value={live.due ?? ''} onChange={(e) => set({ due: e.target.value || undefined })} />
        </Field>
        <Field label="Questions (right / total)">
          <span className="row-gap">
            <input className="input" inputMode="numeric" value={live.correct ?? ''} onChange={(e) => set({ correct: num(e.target.value) })} />
            /
            <input className="input" inputMode="numeric" value={live.questions ?? ''} onChange={(e) => set({ questions: num(e.target.value) })} />
          </span>
        </Field>
      </div>
      <Field label="Notes">
        <textarea className="input" rows={3} value={live.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      {live.due && <p className="muted small">Planned for {shortDate(live.due)}</p>}
    </Sheet>
  )
}

function PasteSheet({
  open,
  onClose,
  sheet,
  onNewSheet,
}: {
  open: boolean
  onClose: () => void
  sheet: StudySheet
  onNewSheet: (name: string, items: StudyItem[]) => StudySheet
}) {
  const { state, update } = useStore()
  const [text, setText] = useState('')
  const [target, setTarget] = useState<'current' | 'new'>('new')
  const [newName, setNewName] = useState('')
  const preview = text.trim() ? parsePastedRows(text, state.courses) : null
  const add = () => {
    if (!preview?.items.length) return
    if (preview.newCourses.length) update((s) => ({ ...s, courses: [...s.courses, ...preview.newCourses] }))
    if (target === 'new') {
      const x = onNewSheet(newName || 'Imported sheet', preview.items)
      toast(`New sheet “${x.name}” · ${preview.items.length} rows`)
    } else {
      update((s) => ({ ...s, study: [...s.study, ...preview.items.map((i) => ({ ...i, sheetId: sheet.id }))] }))
      toast(`${preview.items.length} rows added to “${sheet.name}”`)
    }
    setText('')
    setNewName('')
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Paste from Sheets"
      footer={
        <button className="btn dark" disabled={!preview?.items.length} onClick={add}>
          Add {preview?.items.length || ''} rows
        </button>
      }
    >
      <p className="small">
        Select the rows in Google Sheets or Excel, copy, and paste here. Columns in this order (leave empty what you don’t use):
      </p>
      <div className="paste-cols">
        {PASTE_COLUMNS.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      <p className="muted small">Status can be in Portuguese: “não iniciado”, “em progresso”, “revisão”, “questões”, “concluído”.</p>
      <div className="status-chips pick">
        <button className={target === 'new' ? 'on' : ''} style={{ ['--c' as string]: '#FBD3E3' }} onClick={() => setTarget('new')}>
          <i /> Create a new sheet
        </button>
        <button className={target === 'current' ? 'on' : ''} style={{ ['--c' as string]: '#FBD3E3' }} onClick={() => setTarget('current')}>
          <i /> Add to “{sheet.name}”
        </button>
      </div>
      {target === 'new' && (
        <Field label="Name of the new sheet">
          <input className="input" placeholder="e.g. ENEM 2027" value={newName} onChange={(e) => setNewName(e.target.value)} />
        </Field>
      )}
      <textarea
        className="input mono"
        rows={8}
        placeholder={'Biologia\tCiências da Natureza\tMódulo 3\tGenética\tLivro 2 cap. 4\tEm progresso\t20/12'}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {preview && (
        <p className="small">
          {preview.items.length} rows found
          {preview.newCourses.length > 0 && ` · new subjects: ${preview.newCourses.map((c) => c.name).join(', ')}`}
        </p>
      )}
    </Sheet>
  )
}
