import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { delBlob, getBlob, putBlob, useBlobUrl, useStore } from '../lib/store'
import type { Card, FileItem, LinkItem, StudySet, Todo } from '../lib/types'
import { bytes, download, normalizeUrl, pickFile, shade, uid } from '../lib/utils'
import { Icon } from '../components/Icon'
import { Field, PillSelect, Sheet, toast } from '../components/ui'
import { EmptyTodos, filterTodos, TODO_FILTERS, TodoCard, TodoSheet, type TodoFilter } from '../components/Todos'
import { CourseSheet, deleteCourseEverywhere } from './Courses'

type Tab = 'todo' | 'files' | 'sets' | 'links'
const TABS: { id: Tab; label: string }[] = [
  { id: 'todo', label: 'To-do' },
  { id: 'files', label: 'Files' },
  { id: 'sets', label: 'Study Sets' },
  { id: 'links', label: 'Links' },
]

export default function CourseDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { state, update } = useStore()
  const course = state.courses.find((c) => c.id === id)
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem(`tab-${id}`) as Tab) || 'todo')
  const [editing, setEditing] = useState(false)
  const banner = useBlobUrl(course?.banner)
  const icon = useBlobUrl(course?.icon)

  useEffect(() => {
    sessionStorage.setItem(`tab-${id}`, tab)
  }, [id, tab])

  if (!course) {
    return (
      <div className="page">
        <p className="muted center pad">This course no longer exists.</p>
        <button className="btn dark" onClick={() => nav('/courses')}>Back to courses</button>
      </div>
    )
  }

  const setImage = async (field: 'banner' | 'icon') => {
    const [f] = await pickFile('image/*')
    if (!f) return
    const key = await putBlob(f)
    await delBlob(course[field])
    update((s) => ({ ...s, courses: s.courses.map((c) => (c.id === course.id ? { ...c, [field]: key } : c)) }))
  }

  return (
    <div className="page course-page">
      <div
        className="course-banner"
        style={
          banner
            ? { backgroundImage: `url(${banner})` }
            : { background: `linear-gradient(180deg, ${shade(course.color, 0.85)} 0%, ${course.color} 100%)` }
        }
      >
        <button className="round-back" onClick={() => nav('/courses')} aria-label="Back">
          <Icon name="back" size={26} stroke={2.2} />
        </button>
        <button className="banner-edit" onClick={() => setImage('banner')} aria-label="Change banner">
          <Icon name="imageUp" size={20} />
        </button>
      </div>

      <div className="course-id-row">
        <button className="course-icon" onClick={() => setImage('icon')} aria-label="Change course picture">
          {icon ? <img src={icon} alt="" /> : <Icon name="imageUp" size={44} stroke={1.6} />}
        </button>
        <button className="btn outline" onClick={() => setEditing(true)}>
          Edit Course
        </button>
      </div>

      <h1 className="serif big course-title">{course.name}</h1>

      <div className="seg">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'todo' && <CourseTodos courseId={course.id} />}
      {tab === 'files' && <CourseFiles courseId={course.id} />}
      {tab === 'sets' && <CourseSets courseId={course.id} />}
      {tab === 'links' && <CourseLinks courseId={course.id} />}

      <CourseSheet
        open={editing}
        course={course}
        onClose={() => setEditing(false)}
        onSaved={(c) => update((s) => ({ ...s, courses: s.courses.map((x) => (x.id === c.id ? c : x)) }))}
        onDelete={async () => {
          if (!confirm(`Delete “${course.name}” with its files, study sets and links?`)) return
          setEditing(false)
          nav('/courses')
          await deleteCourseEverywhere(course.id, update, state)
        }}
      />
    </div>
  )
}

// ---------------- To-do ----------------
function CourseTodos({ courseId }: { courseId: string }) {
  const { state } = useStore()
  const [filter, setFilter] = useState<TodoFilter>('ongoing')
  const [sheet, setSheet] = useState<{ open: boolean; todo?: Todo }>({ open: false })
  const todos = filterTodos(state.todos.filter((t) => t.courseId === courseId), filter)
  return (
    <>
      <div className="section-head">
        <PillSelect value={filter} options={TODO_FILTERS} onChange={setFilter} />
        <span className="grow" />
        {todos.length > 0 && (
          <button className="btn dark pill-plus" onClick={() => setSheet({ open: true })} aria-label="New to-do">
            <Icon name="plus" size={24} stroke={2.2} />
          </button>
        )}
      </div>
      <div className="todo-list">
        {todos.map((t) => (
          <TodoCard key={t.id} todo={t} onOpen={() => setSheet({ open: true, todo: t })} />
        ))}
      </div>
      {todos.length === 0 && <EmptyTodos onAdd={() => setSheet({ open: true })} />}
      <TodoSheet open={sheet.open} todo={sheet.todo} defaultCourseId={courseId} onClose={() => setSheet({ open: false })} />
    </>
  )
}

// ---------------- Files ----------------
function fileEmoji(f: FileItem) {
  if (f.type.startsWith('image/')) return '🖼️'
  if (f.type.includes('pdf')) return '📕'
  if (f.type.startsWith('video/')) return '🎬'
  if (f.type.startsWith('audio/')) return '🎧'
  if (/word|document/.test(f.type)) return '📘'
  if (/sheet|excel|csv/.test(f.type)) return '📗'
  if (/presentation|powerpoint/.test(f.type)) return '📙'
  return '📄'
}

function CourseFiles({ courseId }: { courseId: string }) {
  const { state, update } = useStore()
  const files = state.files.filter((f) => f.courseId === courseId).sort((a, b) => b.createdAt - a.createdAt)
  const add = async () => {
    const picked = await pickFile('*/*', true)
    if (!picked.length) return
    const items: FileItem[] = []
    for (const f of picked) {
      items.push({ id: uid(), courseId, name: f.name, type: f.type, size: f.size, blob: await putBlob(f), createdAt: Date.now() })
    }
    update((s) => ({ ...s, files: [...items, ...s.files] }))
    toast(`${items.length} file${items.length > 1 ? 's' : ''} added`)
  }
  const open = async (f: FileItem) => {
    const b = await getBlob(f.blob)
    if (!b) return toast('File not found on this device')
    const url = URL.createObjectURL(b)
    const w = window.open(url, '_blank')
    if (!w) download(b, f.name)
  }
  const save = async (f: FileItem) => {
    const b = await getBlob(f.blob)
    if (b) download(b, f.name)
  }
  const remove = async (f: FileItem) => {
    if (!confirm(`Delete ${f.name}?`)) return
    await delBlob(f.blob)
    update((s) => ({ ...s, files: s.files.filter((x) => x.id !== f.id) }))
  }
  return (
    <>
      <div className="list">
        {files.map((f) => (
          <div key={f.id} className="list-row" onClick={() => open(f)} role="button">
            <span className="list-emoji">{fileEmoji(f)}</span>
            <div className="list-text">
              <strong>{f.name}</strong>
              <span>
                {bytes(f.size)} · {new Date(f.createdAt).toLocaleDateString('en-GB')}
              </span>
            </div>
            <button className="icon-btn" onClick={(e) => (e.stopPropagation(), save(f))} aria-label="Download">
              <Icon name="download" size={20} />
            </button>
            <button className="icon-btn" onClick={(e) => (e.stopPropagation(), remove(f))} aria-label="Delete">
              <Icon name="trash" size={20} />
            </button>
          </div>
        ))}
      </div>
      {files.length === 0 ? (
        <Empty emoji="📂" text="No files yet. Add PDFs, slides, pictures…" label="File" onAdd={add} />
      ) : (
        <button className="btn yellow center-btn" onClick={add}>
          <Icon name="plus" size={20} stroke={2.4} /> File
        </button>
      )}
    </>
  )
}

// ---------------- Study sets (flashcards) ----------------
function CourseSets({ courseId }: { courseId: string }) {
  const { state, update } = useStore()
  const sets = state.studySets.filter((x) => x.courseId === courseId)
  const [edit, setEdit] = useState<{ open: boolean; set?: StudySet }>({ open: false })
  const [study, setStudy] = useState<StudySet | null>(null)
  return (
    <>
      <div className="list">
        {sets.map((x) => (
          <div key={x.id} className="list-row" onClick={() => x.cards.length && setStudy(x)} role="button">
            <span className="list-emoji">🃏</span>
            <div className="list-text">
              <strong>{x.title}</strong>
              <span>{x.cards.length} cards</span>
            </div>
            <button className="btn small yellow" onClick={(e) => (e.stopPropagation(), x.cards.length && setStudy(x))} disabled={!x.cards.length}>
              Study
            </button>
            <button className="icon-btn" onClick={(e) => (e.stopPropagation(), setEdit({ open: true, set: x }))} aria-label="Edit">
              <Icon name="edit" size={20} />
            </button>
          </div>
        ))}
      </div>
      {sets.length === 0 ? (
        <Empty emoji="🃏" text="No study sets. Make flashcards to review." label="Study Set" onAdd={() => setEdit({ open: true })} />
      ) : (
        <button className="btn yellow center-btn" onClick={() => setEdit({ open: true })}>
          <Icon name="plus" size={20} stroke={2.4} /> Study Set
        </button>
      )}
      <SetEditor
        open={edit.open}
        set={edit.set}
        onClose={() => setEdit({ open: false })}
        onSave={(x) =>
          update((s) => ({
            ...s,
            studySets: s.studySets.some((y) => y.id === x.id) ? s.studySets.map((y) => (y.id === x.id ? x : y)) : [...s.studySets, x],
          }))
        }
        onDelete={(x) => update((s) => ({ ...s, studySets: s.studySets.filter((y) => y.id !== x.id) }))}
        courseId={courseId}
      />
      {study && <StudyMode set={study} onClose={() => setStudy(null)} />}
    </>
  )
}

function SetEditor({
  open,
  set,
  onClose,
  onSave,
  onDelete,
  courseId,
}: {
  open: boolean
  set?: StudySet
  onClose: () => void
  onSave: (s: StudySet) => void
  onDelete: (s: StudySet) => void
  courseId: string
}) {
  const [title, setTitle] = useState('')
  const [cards, setCards] = useState<Card[]>([])
  useEffect(() => {
    if (open) {
      setTitle(set?.title ?? '')
      setCards(set?.cards.length ? set.cards : [{ id: uid(), front: '', back: '' }])
    }
  }, [open, set])
  const patch = (id: string, p: Partial<Card>) => setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)))
  const save = () => {
    if (!title.trim()) return
    onSave({
      id: set?.id ?? uid(),
      courseId,
      title: title.trim(),
      cards: cards.filter((c) => c.front.trim() || c.back.trim()),
      createdAt: set?.createdAt ?? Date.now(),
    })
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={set ? 'Edit study set' : 'New study set'}
      footer={
        <>
          {set && (
            <button className="btn ghost danger" onClick={() => (onDelete(set), onClose())}>
              <Icon name="trash" size={18} /> Delete
            </button>
          )}
          <button className="btn dark" onClick={save} disabled={!title.trim()}>
            Save
          </button>
        </>
      }
    >
      <Field label="Title">
        <input className="input" value={title} placeholder="e.g. Tags & attributes" onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="cards-edit">
        {cards.map((c, i) => (
          <div key={c.id} className="card-edit">
            <span className="card-num">{i + 1}</span>
            <textarea className="input" rows={2} placeholder="Term / question" value={c.front} onChange={(e) => patch(c.id, { front: e.target.value })} />
            <textarea className="input" rows={2} placeholder="Definition / answer" value={c.back} onChange={(e) => patch(c.id, { back: e.target.value })} />
            <button className="icon-btn" onClick={() => setCards((cs) => cs.filter((x) => x.id !== c.id))} aria-label="Remove card">
              <Icon name="x" size={18} />
            </button>
          </div>
        ))}
      </div>
      <button className="btn outline" onClick={() => setCards((cs) => [...cs, { id: uid(), front: '', back: '' }])}>
        <Icon name="plus" size={18} /> Add card
      </button>
    </Sheet>
  )
}

function StudyMode({ set, onClose }: { set: StudySet; onClose: () => void }) {
  const [order, setOrder] = useState(() => set.cards.map((_, i) => i))
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown] = useState<Set<string>>(new Set())
  const card = set.cards[order[i]]
  const go = (d: number) => {
    setFlipped(false)
    setI((x) => (x + d + order.length) % order.length)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === ' ') (e.preventDefault(), setFlipped((f) => !f))
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return (
    <div className="study-overlay">
      <div className="study-head">
        <button className="icon-btn" onClick={onClose} aria-label="Close">
          <Icon name="x" size={26} />
        </button>
        <span className="serif mid">{set.title}</span>
        <button
          className="icon-btn"
          onClick={() => {
            setOrder([...order].sort(() => Math.random() - 0.5))
            setI(0)
            setFlipped(false)
          }}
          aria-label="Shuffle"
        >
          <Icon name="shuffle" size={24} />
        </button>
      </div>
      <p className="study-count">
        {i + 1} / {order.length} · {known.size} known
      </p>
      <button className={`flashcard ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped(!flipped)}>
        <div className="face front">{card.front || '…'}</div>
        <div className="face back">{card.back || '…'}</div>
      </button>
      <p className="muted center">Tap the card to flip</p>
      <div className="study-actions">
        <button className="btn outline" onClick={() => go(-1)}>
          <Icon name="left" size={20} /> Back
        </button>
        <button
          className={`btn ${known.has(card.id) ? 'pink' : 'outline'}`}
          onClick={() =>
            setKnown((k) => {
              const n = new Set(k)
              if (n.has(card.id)) n.delete(card.id)
              else n.add(card.id)
              return n
            })
          }
        >
          {known.has(card.id) ? '✓ Known' : 'I know it'}
        </button>
        <button className="btn dark" onClick={() => go(1)}>
          Next <Icon name="right" size={20} />
        </button>
      </div>
    </div>
  )
}

// ---------------- Links ----------------
function CourseLinks({ courseId }: { courseId: string }) {
  const { state, update } = useStore()
  const links = state.links.filter((l) => l.courseId === courseId)
  const [sheet, setSheet] = useState<{ open: boolean; link?: LinkItem }>({ open: false })
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (sheet.open) {
      setTitle(sheet.link?.title ?? '')
      setUrl(sheet.link?.url ?? '')
    }
  }, [sheet])
  const save = () => {
    if (!url.trim()) return
    const u = normalizeUrl(url)
    let host = u
    try {
      host = new URL(u).hostname.replace(/^www\./, '')
    } catch {
      /* keep raw */
    }
    const item: LinkItem = {
      id: sheet.link?.id ?? uid(),
      courseId,
      title: title.trim() || host,
      url: u,
      createdAt: sheet.link?.createdAt ?? Date.now(),
    }
    update((s) => ({
      ...s,
      links: s.links.some((l) => l.id === item.id) ? s.links.map((l) => (l.id === item.id ? item : l)) : [...s.links, item],
    }))
    setSheet({ open: false })
  }
  return (
    <>
      <div className="list">
        {links.map((l) => (
          <a key={l.id} className="list-row" href={l.url} target="_blank" rel="noreferrer">
            <span className="list-emoji">🔗</span>
            <div className="list-text">
              <strong>{l.title}</strong>
              <span>{l.url.replace(/^https?:\/\//, '')}</span>
            </div>
            <button
              className="icon-btn"
              onClick={(e) => {
                e.preventDefault()
                setSheet({ open: true, link: l })
              }}
              aria-label="Edit"
            >
              <Icon name="edit" size={20} />
            </button>
          </a>
        ))}
      </div>
      {links.length === 0 ? (
        <Empty emoji="🔗" text="No links yet. Save class pages, videos, docs…" label="Link" onAdd={() => setSheet({ open: true })} />
      ) : (
        <button className="btn yellow center-btn" onClick={() => setSheet({ open: true })}>
          <Icon name="plus" size={20} stroke={2.4} /> Link
        </button>
      )}
      <Sheet
        open={sheet.open}
        onClose={() => setSheet({ open: false })}
        title={sheet.link ? 'Edit link' : 'New link'}
        footer={
          <>
            {sheet.link && (
              <button
                className="btn ghost danger"
                onClick={() => {
                  update((s) => ({ ...s, links: s.links.filter((l) => l.id !== sheet.link!.id) }))
                  setSheet({ open: false })
                }}
              >
                <Icon name="trash" size={18} /> Delete
              </button>
            )}
            <button className="btn dark" onClick={save} disabled={!url.trim()}>
              Save
            </button>
          </>
        }
      >
        <Field label="Link">
          <input className="input" inputMode="url" autoFocus placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
        </Field>
        <Field label="Name (optional)">
          <input className="input" placeholder="e.g. Class slides" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
        </Field>
      </Sheet>
    </>
  )
}

function Empty({ emoji, text, label, onAdd }: { emoji: string; text: string; label: string; onAdd: () => void }) {
  return (
    <div className="empty">
      <div className="empty-emoji">{emoji}</div>
      <p>{text}</p>
      <button className="btn yellow" onClick={onAdd}>
        <Icon name="plus" size={20} stroke={2.4} /> {label}
      </button>
    </div>
  )
}
