// DEV ONLY: sample data for screenshots (open http://localhost:5190/?seed)
import type { State, StudyItem } from './types'
import { defaultState } from './store'
import { addDays, monIndex, ymd } from './utils'

export function demoState(): State {
  const s = defaultState()
  const t = new Date()
  const mon = addDays(t, -monIndex(t))
  s.idCard = {
    ...s.idCard,
    fields: [
      { label: 'NAME', value: 'BORA' },
      { label: 'BIRTHDAY', value: '01-01-2000' },
      { label: 'SCHOOL', value: 'MY SCHOOL' },
      { label: 'YEAR LEVEL', value: '1ST YEAR' },
    ],
  }
  s.settings = { ...s.settings, userName: 'Bora', onboarded: true, purpose: 'vestibular', examName: 'ENEM', examDate: ymd(addDays(t, 320)) }
  s.courses = [
    { id: 'html', name: 'HTML', color: '#FBD3E3', createdAt: 1 },
    { id: 'java', name: 'Java', color: '#111114', createdAt: 2 },
    { id: 'py', name: 'Python', color: '#FBD3E3', createdAt: 3 },
    { id: 'js', name: 'Script.js', color: '#111114', createdAt: 4 },
    { id: 'des', name: 'Design', color: '#FFE14D', createdAt: 5 },
  ]
  s.todos = [
    { id: 'a', title: 'CSS', courseId: 'html', icon: '🖤', subtasks: [{ id: '1', title: 'Flexbox', done: true }, { id: '2', title: 'Grid', done: false }], done: false, createdAt: 2, due: ymd(addDays(t, 2)) },
    { id: 'b', title: 'python', courseId: 'py', icon: '🖤', subtasks: [{ id: '1', title: 'Loops', done: false }, { id: '2', title: 'Lists', done: false }], done: false, createdAt: 1 },
  ]
  s.events = [
    { id: 'e1', title: 'HTML test', date: ymd(addDays(t, 3)), allDay: true, color: '#F48FB8' },
    { id: 'e2', title: 'Study group', date: ymd(addDays(t, 1)), allDay: false, start: '18:00', end: '19:30', color: '#111114' },
    { id: 'e3', title: 'Python project', date: ymd(addDays(t, 8)), endDate: ymd(addDays(t, 10)), allDay: true, color: '#FFE14D' },
  ]
  s.schedule = [
    { id: 's1', day: 0, start: '08:00', end: '10:00', title: '', courseId: 'html', room: 'Lab 2', color: '#FBD3E3' },
    { id: 's2', day: 2, start: '10:00', end: '12:00', title: '', courseId: 'java', room: 'Room 5', color: '#111114' },
    { id: 's3', day: 4, start: '14:00', end: '16:00', title: '', courseId: 'py', color: '#F48FB8' },
    { id: 's4', day: monIndex(t), start: '19:00', end: '20:30', title: 'Study session', color: '#FFE14D' },
  ]
  s.links = [{ id: 'l1', courseId: 'html', title: 'MDN HTML docs', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML', createdAt: 1 }]
  s.studySets = [{ id: 'ss', courseId: 'html', title: 'Tags', cards: [{ id: 'c', front: '<ul>', back: 'Unordered list' }], createdAt: 1 }]
  s.courses.push(
    { id: 'bio', name: 'Biologia', color: '#C8F0D8', createdAt: 6 },
    { id: 'mat', name: 'Matemática', color: '#111114', createdAt: 7 },
  )
  const row = (courseId: string, discipline: string, module: string, topic: string, material: string, status: StudyItem['status'], d?: number, q?: number, c?: number): StudyItem => ({
    id: topic, courseId, discipline, module, topic, material, status, due: d === undefined ? undefined : ymd(addDays(t, d)), questions: q, correct: c, createdAt: Date.now() + (d ?? 0),
  })
  s.studySheets = [{ id: 'main', name: 'My plan', createdAt: 0 }, { id: 'eng', name: 'Inglês', createdAt: 1 }]
  s.study = [
    row('bio', 'Ciências da Natureza', 'Módulo 1', 'Citologia', 'Livro 1 — cap. 2', 'done', -6, 30, 26),
    row('bio', 'Ciências da Natureza', 'Módulo 1', 'Genética', 'Livro 1 — cap. 5', 'questions', -1, 20, 14),
    row('bio', 'Ciências da Natureza', 'Módulo 2', 'Ecologia', 'resumo-ecologia.pdf', 'review', 2),
    row('mat', 'Matemática', 'Módulo 1', 'Funções do 1º grau', 'Livro 2 — cap. 1', 'in_progress', 1),
    row('mat', 'Matemática', 'Módulo 1', 'Funções do 2º grau', 'Livro 2 — cap. 2', 'not_started', 4),
    row('mat', 'Matemática', 'Módulo 2', 'Probabilidade', 'Aula 12 (vídeo)', 'not_started', 9),
  ]
  void mon
  return s
}
