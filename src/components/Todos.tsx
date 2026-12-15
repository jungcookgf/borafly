import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import type { Subtask, Todo } from '../lib/types'
import { shortDate, todayYmd, uid } from '../lib/utils'
import { Icon } from './Icon'
import { EmojiPicker, Field, Sheet } from './ui'

export type TodoFilter = 'ongoing' | 'completed' | 'all'
export const TODO_FILTERS: { value: TodoFilter; label: string }[] = [
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
  { value: 'all', label: 'All' },
]

export function filterTodos(todos: Todo[], f: TodoFilter) {
  const list = f === 'all' ? todos : todos.filter((t) => (f === 'completed' ? t.done : !t.done))
  return [...list].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    if (a.due && b.due) return a.due.localeCompare(b.due)
    if (a.due) return -1
    if (b.due) return 1
    return b.createdAt - a.createdAt
  })
}

export function TodoCard({ todo, onOpen }: { todo: Todo; onOpen: () => void }) {
  const { state, update } = useStore()
  const course = state.courses.find((c) => c.id === todo.courseId)
  const total = todo.subtasks.length
  const done = todo.subtasks.filter((s) => s.done).length
  const late = !todo.done && todo.due && todo.due < todayYmd()
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation()
    update((s) => ({
      ...s,
      todos: s.todos.map((t) =>
        t.id === todo.id ? { ...t, done: !t.done, completedAt: !t.done ? Date.now() : undefined } : t,
      ),
    }))
  }
  return (
    <div className={`todo-card ${todo.done ? 'is-done' : ''}`} onClick={onOpen} role="button" tabIndex={0}>
      <div className="todo-top">
        <span className="todo-icon">{todo.icon}</span>
        <div className="todo-text">
          <strong>{todo.title}</strong>
          <span>
            {course?.name ?? 'No course'}
            {todo.due && <em className={late ? 'late' : ''}> · {shortDate(todo.due)}</em>}
          </span>
        </div>
        <button className={`check ${todo.done ? 'on' : ''}`} onClick={toggle} aria-label="Done">
          {todo.done && <Icon name="check" size={26} stroke={2.6} />}
        </button>
      </div>
      <div className="todo-progress">
        <div className="bar">
          <div style={{ width: `${total ? (done / total) * 100 : todo.done ? 100 : 0}%` }} />
        </div>
        <span>
          {total ? done : todo.done ? 1 : 0}/{total || 1}
        </span>
      </div>
    </div>
  )
}

export function EmptyTodos({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="empty">
      <svg viewBox="0 0 120 130" width="110" aria-hidden>
        <rect x="18" y="14" width="84" height="108" rx="8" fill="#FFFDF6" stroke="#17171C" strokeWidth="3" />
        <rect x="18" y="14" width="16" height="108" rx="6" fill="#FBD3E3" stroke="#17171C" strokeWidth="3" />
        {[34, 52, 70, 88].map((y) => (
          <g key={y}>
            <rect x="44" y={y} width="9" height="9" rx="2" fill="none" stroke="#17171C" strokeWidth="2.4" />
            <path d={`M60 ${y + 4.5}h30`} stroke="#E3D7DC" strokeWidth="5" strokeLinecap="round" />
          </g>
        ))}
        <path d="M92 6c-4-5-12-2-11 4 1 5 11 10 11 10s10-5 11-10c1-6-7-9-11-4z" fill="#F48FB8" stroke="#17171C" strokeWidth="2.4" />
      </svg>
      <p>No tasks to accomplish.</p>
      <button className="btn yellow" onClick={onAdd}>
        <Icon name="plus" size={20} stroke={2.4} /> To-do
      </button>
    </div>
  )
}

export function TodoSheet({
  open,
  onClose,
  todo,
  defaultCourseId,
}: {
  open: boolean
  onClose: () => void
  todo?: Todo
  defaultCourseId?: string
}) {
  const { state, update } = useStore()
  const blank = (): Todo => ({
    id: uid(),
    title: '',
    courseId: defaultCourseId,
    icon: state.settings.defaultTodoIcon,
    subtasks: [],
    done: false,
    createdAt: Date.now(),
  })
  const [draft, setDraft] = useState<Todo>(todo ?? blank())
  const [newSub, setNewSub] = useState('')
  const [pickIcon, setPickIcon] = useState(false)

  useEffect(() => {
    if (open) {
      setDraft(todo ?? blank())
      setNewSub('')
      setPickIcon(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, todo?.id])

  const set = (patch: Partial<Todo>) => setDraft((d) => ({ ...d, ...patch }))
  const setSub = (id: string, patch: Partial<Subtask>) =>
    set({ subtasks: draft.subtasks.map((s) => (s.id === id ? { ...s, ...patch } : s)) })
  const addSub = () => {
    if (!newSub.trim()) return
    set({ subtasks: [...draft.subtasks, { id: uid(), title: newSub.trim(), done: false }] })
    setNewSub('')
  }

  const save = () => {
    if (!draft.title.trim()) return
    const final = { ...draft, title: draft.title.trim() }
    if (newSub.trim()) final.subtasks = [...final.subtasks, { id: uid(), title: newSub.trim(), done: false }]
    update((s) => ({
      ...s,
      todos: s.todos.some((t) => t.id === final.id)
        ? s.todos.map((t) => (t.id === final.id ? final : t))
        : [final, ...s.todos],
    }))
    onClose()
  }
  const remove = () => {
    update((s) => ({ ...s, todos: s.todos.filter((t) => t.id !== draft.id) }))
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={todo ? 'Edit to-do' : 'New to-do'}
      footer={
        <>
          {todo && (
            <button className="btn ghost danger" onClick={remove}>
              <Icon name="trash" size={18} /> Delete
            </button>
          )}
          <button className="btn dark" onClick={save} disabled={!draft.title.trim()}>
            Save
          </button>
        </>
      }
    >
      <div className="row-gap">
        <button type="button" className="icon-pick" onClick={() => setPickIcon(!pickIcon)}>
          {draft.icon}
        </button>
        <input
          className="input grow"
          placeholder="What do you need to do?"
          value={draft.title}
          autoFocus={!todo}
          onChange={(e) => set({ title: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
      </div>
      {pickIcon && <EmojiPicker value={draft.icon} onChange={(icon) => (set({ icon }), setPickIcon(false))} />}

      <div className="two-col">
        <Field label="Course">
          <select className="input" value={draft.courseId ?? ''} onChange={(e) => set({ courseId: e.target.value || undefined })}>
            <option value="">No course</option>
            {state.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Due date">
          <input type="date" className={`input ${draft.due ? '' : 'no-date'}`} value={draft.due ?? ''} onChange={(e) => set({ due: e.target.value || undefined })} />
        </Field>
      </div>

      <Field label="Steps">
        <div className="subtasks">
          {draft.subtasks.map((s) => (
            <div key={s.id} className="subtask">
              <button type="button" className={`check sm ${s.done ? 'on' : ''}`} onClick={() => setSub(s.id, { done: !s.done })}>
                {s.done && <Icon name="check" size={16} stroke={2.6} />}
              </button>
              <input className="input bare" value={s.title} onChange={(e) => setSub(s.id, { title: e.target.value })} />
              <button type="button" className="icon-btn" onClick={() => set({ subtasks: draft.subtasks.filter((x) => x.id !== s.id) })}>
                <Icon name="x" size={18} />
              </button>
            </div>
          ))}
          <div className="subtask">
            <span className="check sm ghost" />
            <input
              className="input bare"
              placeholder="Add a step"
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addSub()
                }
              }}
            />
            <button type="button" className="icon-btn" onClick={addSub}>
              <Icon name="plus" size={18} />
            </button>
          </div>
        </div>
      </Field>

      <Field label="Notes">
        <textarea className="input" rows={3} value={draft.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </Sheet>
  )
}
