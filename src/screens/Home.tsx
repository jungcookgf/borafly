import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store'
import { monIndex, niceDate, parseYmd, todayYmd } from '../lib/utils'
import type { Todo } from '../lib/types'
import { IdCard } from '../components/IdCard'
import { Icon } from '../components/Icon'
import { PillSelect, toast } from '../components/ui'
import { EmptyTodos, filterTodos, TODO_FILTERS, TodoCard, TodoSheet, type TodoFilter } from '../components/Todos'

const TIPS = [
  'Study in 25-minute blocks, then take a 5-minute break.',
  'Explain the topic out loud as if you were teaching someone.',
  'Start with the hardest task while your head is fresh.',
  'Turn your notes into flashcards in Study Sets.',
  'Review today’s class for 10 minutes tonight: it sticks way better.',
  'Break big tasks into small steps — every tick counts.',
  'Put your phone in another room for the next block.',
  'Drink some water and stretch before the next session.',
]

export default function Home() {
  const { state } = useStore()
  const nav = useNavigate()
  const [filter, setFilter] = useState<TodoFilter>('ongoing')
  const [sheet, setSheet] = useState<{ open: boolean; todo?: Todo }>({ open: false })
  const todos = filterTodos(state.todos, filter)
  const now = new Date()
  const today = todayYmd()
  const countdown = state.settings.examDate && state.settings.examDate >= today
    ? Math.round((parseYmd(state.settings.examDate).getTime() - parseYmd(today).getTime()) / 86_400_000)
    : null
  const todayCount =
    state.schedule.filter((b) => b.day === monIndex(now)).length +
    state.events.filter((e) => e.date <= today && (e.endDate ?? e.date) >= today).length

  return (
    <div className="page">
      <header className="home-head">
        <div>
          <h1 className="serif big">Hello, {state.settings.userName || 'there'}</h1>
          <p className="date-line">{niceDate(now)}</p>
          {countdown !== null && (
            <p className="countdown">
              🎯 {state.settings.examName || 'Exam'} {countdown === 0 ? 'is today!' : `in ${countdown} day${countdown === 1 ? '' : 's'}`}
            </p>
          )}
        </div>
        <button className="today-pill" onClick={() => nav('/schedule')} title="Classes and events today">
          <span className="num">{todayCount}</span>
          <Icon name="calendar" size={30} stroke={2} />
        </button>
      </header>

      <button className="id-card-btn" onClick={() => nav('/settings/id-card')} aria-label="Edit ID card">
        <IdCard card={state.idCard} />
        <span className="card-edit-badge">
          <Icon name="edit" size={16} stroke={2} /> Edit
        </span>
      </button>

      <div className="section-head">
        <h2 className="serif mid">To-do</h2>
        <PillSelect value={filter} options={TODO_FILTERS} onChange={setFilter} />
        <button
          className="bulb"
          onClick={() => toast(TIPS[Math.floor(Math.random() * TIPS.length)])}
          aria-label="Study tip"
        >
          <Icon name="bulb" size={24} />
        </button>
        <span className="grow" />
        <button className="btn dark pill-plus" onClick={() => setSheet({ open: true })} aria-label="New to-do">
          <Icon name="plus" size={24} stroke={2.2} />
        </button>
      </div>

      <div className="todo-list">
        {todos.map((t) => (
          <TodoCard key={t.id} todo={t} onOpen={() => setSheet({ open: true, todo: t })} />
        ))}
        {todos.length === 0 &&
          (filter === 'completed' ? (
            <p className="muted center pad">Nothing completed yet.</p>
          ) : (
            <EmptyTodos onAdd={() => setSheet({ open: true })} />
          ))}
      </div>

      <TodoSheet open={sheet.open} todo={sheet.todo} onClose={() => setSheet({ open: false })} />
    </div>
  )
}
