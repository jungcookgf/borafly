export type ID = string

export interface Course {
  id: ID
  name: string
  color: string
  banner?: ID // blob key
  icon?: ID // blob key
  createdAt: number
}

export interface Subtask {
  id: ID
  title: string
  done: boolean
}

export interface Todo {
  id: ID
  title: string
  courseId?: ID
  icon: string
  subtasks: Subtask[]
  done: boolean
  due?: string // YYYY-MM-DD
  notes?: string
  createdAt: number
  completedAt?: number
}

export interface FileItem {
  id: ID
  courseId: ID
  name: string
  type: string
  size: number
  blob: ID
  createdAt: number
}

export interface Card {
  id: ID
  front: string
  back: string
}

export interface StudySet {
  id: ID
  courseId: ID
  title: string
  cards: Card[]
  createdAt: number
}

export interface LinkItem {
  id: ID
  courseId: ID
  title: string
  url: string
  createdAt: number
}

export interface CalEvent {
  id: ID
  title: string
  date: string // YYYY-MM-DD (first day)
  endDate?: string // YYYY-MM-DD (last day, inclusive)
  allDay: boolean
  start?: string // HH:MM
  end?: string // HH:MM
  color: string
  courseId?: ID
  notes?: string
  googleId?: string // set when the event lives in Google Calendar too
  fromGoogle?: boolean // pulled from Google, not created here
}

export interface ScheduleBlock {
  id: ID
  day: number // 0 = Monday … 6 = Sunday
  start: string // HH:MM
  end: string // HH:MM
  title: string
  courseId?: ID
  room?: string
  color: string
}

export type StudyStatus = 'not_started' | 'in_progress' | 'review' | 'questions' | 'done'

/** A separate study plan ("sheet" / cronograma) with its own rows. */
export interface StudySheet {
  id: ID
  name: string
  createdAt: number
}

/** One row of the study plan (the "spreadsheet"). */
export interface StudyItem {
  id: ID
  sheetId?: ID // which sheet it belongs to (filled in by the store for old rows)
  courseId?: ID // subject (matéria) = a course folder
  discipline?: string
  module?: string
  topic: string
  material?: string // book, PDF, video…
  status: StudyStatus
  due?: string // YYYY-MM-DD
  questions?: number // practice questions done
  correct?: number // …and how many were right
  notes?: string
  order?: number // position in the sheet when you drag rows (missing = after the ordered ones, by date added)
  createdAt: number
}

export interface CardField {
  label: string
  value: string
}

export interface IdCard {
  /** 4 info slots; the first one is the name */
  fields: CardField[]
  photo?: ID // blob key
  logo?: ID // blob key, replaces the emblem text
  nameImage?: ID // blob key, shown instead of the name text
  bgImage?: ID // blob key, card background picture
  emblem: string
  cardColor: string
  textColor: string // 'auto' = black or white depending on the card colour
  lineColor: string // 'auto' = same as text
  frameColor: string // behind the photo and barcode
  barcodeColor: string
  // old shape (before fields existed)
  name?: string
  birthday?: string
  school?: string
  yearLevel?: string
}

export type Purpose = 'vestibular' | 'school' | 'university' | 'concurso' | 'languages' | 'personal'

export interface Settings {
  userName: string
  weekStartsSunday: boolean
  pauseScheduleNotifications: boolean
  defaultTodoIcon: string
  palette: string[]
  googleClientId: string
  googleEnabled: boolean
  googleEmail?: string
  notifyMinutesBefore: number
  onboarded: boolean
  purpose?: Purpose
  examName?: string
  examDate?: string // YYYY-MM-DD
  hideStudyInCalendar?: boolean // study plan rows with a date show on Calendar + Schedule unless this is on
  studyColorBy?: 'subject' | 'discipline' | 'module' | 'status' // what gives a study chip its colour (default module)
  studyColors?: Record<string, string> // chosen colours, by name ("biologia" → "#C8F0D8")
}

export interface State {
  version: 1
  courses: Course[]
  todos: Todo[]
  files: FileItem[]
  studySets: StudySet[]
  links: LinkItem[]
  events: CalEvent[]
  schedule: ScheduleBlock[]
  study: StudyItem[]
  studySheets: StudySheet[]
  idCard: IdCard
  settings: Settings
}
