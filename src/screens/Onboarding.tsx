import { useEffect, useState } from 'react'
import { deviceClientId, loadGoogleScript } from '../lib/google'
import { GoogleSetupSheet } from '../components/GoogleSetup'
import { useStore } from '../lib/store'
import type { Purpose } from '../lib/types'
import { IdCard } from '../components/IdCard'
import { CardColors, CardPictures, useCardActions } from '../components/CardEditor'
import { Icon } from '../components/Icon'
import { Field, toast } from '../components/ui'
import { useSync } from '../lib/sync'

export const PURPOSES: { value: Purpose; emoji: string; label: string; hint: string; labels: [string, string] }[] = [
  { value: 'vestibular', emoji: '🎯', label: 'Vestibular / ENEM', hint: 'Getting into university', labels: ['DREAM COURSE', 'EXAM'] },
  { value: 'school', emoji: '🎒', label: 'School', hint: 'Classes, homework, tests', labels: ['SCHOOL', 'GRADE'] },
  { value: 'university', emoji: '🎓', label: 'University', hint: 'Semesters and subjects', labels: ['UNIVERSITY', 'COURSE'] },
  { value: 'concurso', emoji: '📜', label: 'Public exams', hint: 'Concursos', labels: ['GOAL', 'EXAM'] },
  { value: 'languages', emoji: '🗣️', label: 'Languages', hint: 'Learning a new language', labels: ['LANGUAGE', 'LEVEL'] },
  { value: 'personal', emoji: '✨', label: 'Personal projects', hint: 'Courses, skills, hobbies', labels: ['FOCUS', 'SINCE'] },
]
export const purposeLabel = (p?: Purpose) => PURPOSES.find((x) => x.value === p)?.label

function Mascot() {
  return (
    <svg viewBox="0 0 512 512" width="120" aria-hidden>
      <path d="M96 176c0-17.7 14.3-32 32-32h88c10 0 19.4 4.7 25.4 12.6L262 184h124c17.7 0 32 14.3 32 32v152c0 17.7-14.3 32-32 32H128c-17.7 0-32-14.3-32-32V176z" fill="#17171C" />
      <rect x="132" y="168" width="248" height="120" rx="10" fill="#FFFDF6" stroke="#17171C" strokeWidth="12" />
      <path d="M96 236c0-15.5 12.5-28 28-28h264c15.5 0 28 12.5 28 28v132c0 17.7-14.3 32-32 32H128c-17.7 0-32-14.3-32-32V236z" fill="#F8A9C8" stroke="#17171C" strokeWidth="14" />
      <circle cx="212" cy="300" r="12" fill="#17171C" />
      <circle cx="300" cy="300" r="12" fill="#17171C" />
      <path d="M236 326q20 18 40 0" fill="none" stroke="#17171C" strokeWidth="12" strokeLinecap="round" />
      <path d="M404 120l10 22 22 10-22 10-10 22-10-22-22-10 22-10z" fill="#FFE14D" stroke="#17171C" strokeWidth="6" />
    </svg>
  )
}

export default function Onboarding() {
  const { state, update } = useStore()
  const { card, setField, set: setCard } = useCardActions()
  const s = state.settings
  const [step, setStep] = useState(0)
  const [name, setName] = useState(s.userName)
  const [purpose, setPurpose] = useState<Purpose | undefined>(s.purpose)
  const [examName, setExamName] = useState(s.examName ?? 'ENEM')
  const [examDate, setExamDate] = useState(s.examDate ?? '')
  const hasExam = purpose === 'vestibular' || purpose === 'concurso'
  const sync = useSync()
  useEffect(() => {
    loadGoogleScript().catch(() => {})
  }, [])
  const [googleBusy, setGoogleBusy] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  const continueWithGoogle = async (clientId?: string) => {
    // first time on this device: make (or paste) your own Google Client ID
    if (!clientId && !s.googleClientId && !deviceClientId()) return setSetupOpen(true)
    setGoogleBusy(true)
    try {
      const r = await sync.signIn(clientId)
      if (r === 'restored') toast('Welcome back! Your Borafly is restored ✨')
      else {
        toast('Signed in — your Borafly will be saved to Google')
        setStep(0)
      }
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setGoogleBusy(false)
    }
  }

  const saveName = () => {
    const n = name.trim()
    if (!n) return
    update((x) => ({ ...x, settings: { ...x.settings, userName: n } }))
    setField(0, { value: n.toUpperCase() })
    setStep(1)
  }

  const savePurpose = () => {
    if (!purpose) return
    const p = PURPOSES.find((x) => x.value === purpose)!
    update((x) => ({
      ...x,
      settings: {
        ...x.settings,
        purpose,
        examName: hasExam ? examName.trim() || undefined : undefined,
        examDate: hasExam ? examDate || undefined : undefined,
      },
    }))
    // card labels that fit the purpose, only where nothing is written yet
    const fields = card.fields.map((f, i) => {
      if (i < 2 || f.value) return f
      const label = p.labels[i - 2]
      const value = i === 3 && hasExam && examName ? `${examName.toUpperCase()}${examDate ? ` ${examDate.slice(0, 4)}` : ''}` : ''
      return { label, value }
    })
    setCard({ fields })
    setStep(2)
  }

  const finish = () => update((x) => ({ ...x, settings: { ...x.settings, onboarded: true } }))

  return (
    <div className="onboard">
      <div className="ob-top">
        {step > 0 ? (
          <button className="icon-btn" onClick={() => setStep(step - 1)} aria-label="Back">
            <Icon name="back" size={24} stroke={2.2} />
          </button>
        ) : (
          <span style={{ width: 38 }} />
        )}
        <div className="ob-dots">
          {[0, 1, 2].map((i) => (
            <i key={i} className={i === step ? 'on' : i < step ? 'done' : ''} />
          ))}
        </div>
        <span style={{ width: 38 }} />
      </div>

      {step === 0 && (
        <div className="ob-step ob-welcome">
          <Mascot />
          <h1 className="serif ob-title">Borafly</h1>
          <p className="ob-sub">Your folders, your schedule, your study plan — all in one cute place.</p>
          <div className="ob-card">
            <Field label="What should we call you?">
              <input
                className="input big-input"
                value={name}
                autoFocus
                placeholder="Your name"
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && saveName()}
              />
            </Field>
            <button className="btn dark wide" onClick={saveName} disabled={!name.trim()}>
              Continue
            </button>
          </div>
          <div className="or-line">
            <span>or</span>
          </div>
          {sync.meta.enabled ? (
            <p className="small center">✓ Signed in as {sync.meta.email ?? 'Google'} — your data is backed up.</p>
          ) : (
            <>
              <button className="btn outline wide google-btn" onClick={() => continueWithGoogle()} disabled={googleBusy}>
                <Icon name="google" size={20} /> {googleBusy ? 'Connecting…' : 'Continue with Google'}
              </button>
              {googleBusy && (
                // if the Google window was closed, it never tells us: let people start over
                <button className="btn ghost small" onClick={() => setGoogleBusy(false)}>
                  Cancel
                </button>
              )}
            </>
          )}
          <p className="muted tiny center">With Google, your Borafly is saved to your own Drive and comes back on any device.</p>
          <GoogleSetupSheet
            open={setupOpen}
            onClose={() => setSetupOpen(false)}
            initial=""
            onConnect={(id) => {
              setSetupOpen(false)
              update((x) => ({ ...x, settings: { ...x.settings, googleClientId: id } }))
              continueWithGoogle(id)
            }}
          />
        </div>
      )}

      {step === 1 && (
        <div className="ob-step">
          <h1 className="serif ob-h">What are you studying for?</h1>
          <div className="purpose-grid">
            {PURPOSES.map((p) => (
              <button key={p.value} className={`purpose ${purpose === p.value ? 'on' : ''}`} onClick={() => setPurpose(p.value)}>
                <span className="purpose-emoji">{p.emoji}</span>
                <strong>{p.label}</strong>
                <small>{p.hint}</small>
              </button>
            ))}
          </div>
          {hasExam && (
            <div className="ob-card two-col">
              <Field label="Which exam?">
                <input className="input" value={examName} placeholder="ENEM, FUVEST…" onChange={(e) => setExamName(e.target.value)} />
              </Field>
              <Field label="Exam date (for the countdown)">
                <input type="date" className="input" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
              </Field>
            </div>
          )}
          <button className="btn dark wide" onClick={savePurpose} disabled={!purpose}>
            Continue
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="ob-step">
          <h1 className="serif ob-h">Make your ID card</h1>
          <IdCard card={card} />
          <CardPictures compact />
          <div className="card-fields">
            {card.fields.slice(1).map((f, i) => (
              <Field key={i} label={f.label}>
                <input
                  className="input"
                  value={f.value}
                  placeholder={i === 0 ? 'DD-MM-YYYY' : ''}
                  onChange={(e) => setField(i + 1, { value: e.target.value.toUpperCase() })}
                />
              </Field>
            ))}
          </div>
          <CardColors compact />
          <p className="muted small center">You can change everything later in Settings → Edit ID Card.</p>
          <button className="btn yellow wide" onClick={finish}>
            Open my Borafly ✨
          </button>
        </div>
      )}
    </div>
  )
}
