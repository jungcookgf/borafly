import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { delBlob, useStore } from '../lib/store'
import type { Course } from '../lib/types'
import { uid } from '../lib/utils'
import { FolderArt, FolderCard } from '../components/Folder'
import { Icon } from '../components/Icon'
import { ColorPicker, Field, Menu, Sheet } from '../components/ui'

type Sort = 'newest' | 'oldest' | 'az'

export default function Courses() {
  const { state, update } = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>(() => (localStorage.getItem('courses-sort') as Sort) || 'oldest')
  const [creating, setCreating] = useState(false)

  const changeSort = (s: Sort) => {
    setSort(s)
    localStorage.setItem('courses-sort', s)
  }

  const list = state.courses
    .filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) =>
      sort === 'az' ? a.name.localeCompare(b.name) : sort === 'newest' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt,
    )

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="serif big">Courses</h1>
        <Menu
          items={[
            { label: `${sort === 'oldest' ? '✓ ' : ''}Oldest first`, onClick: () => changeSort('oldest') },
            { label: `${sort === 'newest' ? '✓ ' : ''}Newest first`, onClick: () => changeSort('newest') },
            { label: `${sort === 'az' ? '✓ ' : ''}A → Z`, onClick: () => changeSort('az') },
          ]}
        />
      </header>

      <label className="search">
        <Icon name="search" size={26} />
        <input placeholder="Find a course" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      <div className="folder-grid">
        {list.map((c) => (
          <FolderCard key={c.id} course={c} onClick={() => nav(`/courses/${c.id}`)} />
        ))}
      </div>
      {state.courses.length === 0 && (
        <div className="empty">
          <div style={{ width: 150 }}>
            <FolderArt color="#FBD3E3" />
          </div>
          <p>No courses yet. Make a folder for each subject.</p>
          <button className="btn yellow" onClick={() => setCreating(true)}>
            <Icon name="plus" size={20} stroke={2.4} /> Course
          </button>
        </div>
      )}
      {state.courses.length > 0 && list.length === 0 && <p className="muted center pad">No course called “{q}”.</p>}

      <button className="fab" onClick={() => setCreating(true)} aria-label="New course">
        <Icon name="plus" size={34} stroke={2} />
      </button>

      <CourseSheet
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(c) => update((s) => ({ ...s, courses: [...s.courses, c] }))}
      />
    </div>
  )
}

export function CourseSheet({
  open,
  onClose,
  course,
  onSaved,
  onDelete,
}: {
  open: boolean
  onClose: () => void
  course?: Course
  onSaved: (c: Course) => void
  onDelete?: () => void
}) {
  const [name, setName] = useState('')
  const [color, setColor] = useState('#FBD3E3')
  useEffect(() => {
    if (open) {
      setName(course?.name ?? '')
      setColor(course?.color ?? '#FBD3E3')
    }
  }, [open, course])
  const save = () => {
    if (!name.trim()) return
    onSaved(course ? { ...course, name: name.trim(), color } : { id: uid(), name: name.trim(), color, createdAt: Date.now() })
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={course ? 'Edit course' : 'New course'}
      footer={
        <>
          {onDelete && (
            <button className="btn ghost danger" onClick={onDelete}>
              <Icon name="trash" size={18} /> Delete course
            </button>
          )}
          <button className="btn dark" onClick={save} disabled={!name.trim()}>
            Save
          </button>
        </>
      }
    >
      <div className="course-preview">
        <FolderCard course={{ id: 'p', name: name || 'Course', color, createdAt: 0 }} onClick={() => {}} />
      </div>
      <Field label="Name">
        <input
          className="input"
          value={name}
          autoFocus
          placeholder="e.g. HTML, Python, Biology"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
      </Field>
      <Field label="Folder colour">
        <ColorPicker value={color} onChange={setColor} />
      </Field>
    </Sheet>
  )
}

export async function deleteCourseEverywhere(
  courseId: string,
  update: ReturnType<typeof useStore>['update'],
  state: ReturnType<typeof useStore>['state'],
) {
  const course = state.courses.find((c) => c.id === courseId)
  const files = state.files.filter((f) => f.courseId === courseId)
  await Promise.all([delBlob(course?.banner), delBlob(course?.icon), ...files.map((f) => delBlob(f.blob))])
  update((s) => ({
    ...s,
    courses: s.courses.filter((c) => c.id !== courseId),
    files: s.files.filter((f) => f.courseId !== courseId),
    studySets: s.studySets.filter((x) => x.courseId !== courseId),
    links: s.links.filter((l) => l.courseId !== courseId),
    todos: s.todos.map((t) => (t.courseId === courseId ? { ...t, courseId: undefined } : t)),
    events: s.events.map((e) => (e.courseId === courseId ? { ...e, courseId: undefined } : e)),
    schedule: s.schedule.map((b) => (b.courseId === courseId ? { ...b, courseId: undefined } : b)),
  }))
}
