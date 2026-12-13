import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toPng } from 'html-to-image'
import { defaultState, delBlob, useStore } from '../lib/store'
import { buildIcs } from '../lib/ics'
import { forgetGoogle, getToken, googleEmail, loadGoogleScript } from '../lib/google'
import { pullFromGoogle, pushAllToGoogle } from '../lib/calendarSync'
import { notificationsSupported, requestNotifications } from '../lib/notify'
import { makeBackup, readBackup } from '../lib/backup'
import { download, pickFile } from '../lib/utils'
import { GOOGLE_CLIENT_ID } from '../lib/config'
import { IdCard, MiniIdCard } from '../components/IdCard'
import { purposeLabel } from './Onboarding'
import { useSync } from '../lib/sync'
import { Icon } from '../components/Icon'
import { EmojiPicker, Field, Sheet, SettingsGroup, SettingsRow, Toggle, toast } from '../components/ui'
import { clear, createStore } from 'idb-keyval'

export default function Settings() {
  const { state, update, replaceAll } = useStore()
  const nav = useNavigate()
  const sync = useSync()
  const [googleFor, setGoogleFor] = useState<'calendar' | 'account'>('calendar')
  const signIn = async () => {
    if (!s.googleClientId && !hasBuiltInClientId) {
      setGoogleFor('account')
      setGoogleOpen(true)
      return
    }
    try {
      const r = await sync.signIn()
      toast(r === 'restored' ? 'Your Borafly was loaded from Google ✨' : 'Saved to your Google Drive ✨')
    } catch (e) {
      toast((e as Error).message)
    }
  }
  const s = state.settings
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [googleOpen, setGoogleOpen] = useState(false)
  const [nameOpen, setNameOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const setS = (p: Partial<typeof s>) => update((x) => ({ ...x, settings: { ...x.settings, ...p } }))

  const exportCard = async () => {
    setExporting(true)
    // wait one frame so the hidden full-size card is painted
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    try {
      const node = document.getElementById('export-card')
      if (!node) return
      const png = await toPng(node, { pixelRatio: 3, cacheBust: true })
      const blob = await (await fetch(png)).blob()
      const file = new File([blob], 'my-id-card.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {})
      else download(blob, 'my-id-card.png')
    } finally {
      setExporting(false)
    }
  }

  const toggleGoogle = async (on: boolean) => {
    if (!on) {
      forgetGoogle()
      setS({ googleEnabled: false, googleEmail: undefined })
      update((x) => ({ ...x, events: x.events.filter((e) => !e.fromGoogle) }))
      toast('Google Calendar disconnected')
      return
    }
    if (!s.googleClientId && !hasBuiltInClientId) {
      loadGoogleScript().catch(() => {})
      setGoogleFor('calendar')
      setGoogleOpen(true)
      return
    }
    await connectGoogle(s.googleClientId)
  }

  const connectGoogle = async (clientId: string) => {
    try {
      const token = await getToken(clientId)
      const email = await googleEmail(token).catch(() => undefined)
      const next = { ...state, settings: { ...state.settings, googleClientId: clientId, googleEnabled: true, googleEmail: email } }
      setS({ googleClientId: clientId, googleEnabled: true, googleEmail: email })
      const pushed = await pushAllToGoogle(next, update)
      const pulled = await pullFromGoogle(next, update, new Date())
      toast(`Google Calendar connected · ${pulled} in, ${pushed} out`)
    } catch (e) {
      toast((e as Error).message)
    }
  }

  const exportCalendar = () => {
    const ics = buildIcs(state, { events: true, schedule: true })
    download(new Blob([ics], { type: 'text/calendar' }), 'borafly.ics')
    toast('Open the file to add it to Apple Calendar')
  }

  const backup = async () => {
    const b = await makeBackup(state)
    download(b, `borafly-backup-${new Date().toISOString().slice(0, 10)}.json`)
  }
  const restore = async () => {
    const [f] = await pickFile('.json,application/json')
    if (!f) return
    if (!confirm('Replace everything on this device with this backup?')) return
    try {
      replaceAll(await readBackup(f))
      toast('Backup restored')
    } catch (e) {
      toast((e as Error).message)
    }
  }

  const resetCard = async () => {
    if (!confirm('Reset your ID card?')) return
    await delBlob(state.idCard.photo)
    await delBlob(state.idCard.logo)
    update((x) => ({ ...x, idCard: defaultState().idCard }))
  }
  const deleteAll = async () => {
    if (!confirm('Delete ALL courses, to-dos, files, events and settings on this device?')) return
    if (!confirm('Really? This cannot be undone (unless you have a backup).')) return
    forgetGoogle()
    await clear(createStore('locker-blobs', 'blobs'))
    replaceAll(defaultState())
    toast('Everything was deleted')
  }

  return (
    <div className="page settings-page">
      <header className="settings-head">
        <h1 className="serif big">Settings</h1>
        <p className="tiny muted">
          {sync.meta.enabled ? `Signed in as ${sync.meta.email ?? 'Google'}` : s.googleEmail ? `Calendar: ${s.googleEmail}` : 'Saved on this device only'}
        </p>
      </header>

      <button className="mini-id-btn" onClick={() => nav('/settings/id-card')} aria-label="Edit ID card">
        <MiniIdCard card={state.idCard} />
      </button>

      <button className="brand-banner" onClick={() => setNameOpen(true)}>
        <span className="lb-icon">
          <svg viewBox="0 0 48 40" width="44" aria-hidden>
            <path d="M3 8a4 4 0 0 1 4-4h11l4 4h19a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" fill="#FFFDF6" stroke="#17171C" strokeWidth="2.5" />
            <circle cx="17" cy="21" r="1.8" fill="#17171C" />
            <circle cx="31" cy="21" r="1.8" fill="#17171C" />
            <path d="M21 25q3 2.5 6 0" fill="none" stroke="#17171C" strokeWidth="2" strokeLinecap="round" />
            <path d="M38 13l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#17171C" />
          </svg>
        </span>
        <span className="lb-text">{s.userName ? `${s.userName}'s Borafly` : 'My Borafly'}</span>
      </button>

      <SettingsGroup title="Account">
        {sync.meta.enabled ? (
          <>
            <SettingsRow icon={<Icon name="google" />} label={sync.meta.email ?? 'Google account'} right={<span className="muted">Backed up</span>} />
            <SettingsRow
              icon={<Icon name="sync" className={sync.status === 'syncing' ? 'spin-ic' : ''} />}
              label="Sync now"
              right={<span className="muted small">{syncLabel(sync.status, sync.meta.lastSyncAt, sync.meta.dirty)}</span>}
              onClick={() => sync.syncNow(true)}
            />
          </>
        ) : (
          <SettingsRow
            icon={<Icon name="google" />}
            label="Sign in with Google"
            right={<span className="muted small">Back up & use on all devices</span>}
            onClick={signIn}
          />
        )}
      </SettingsGroup>

      <SettingsGroup title="General">
        <SettingsRow icon={<Icon name="smile" />} label="Your name" right={<span className="muted">{s.userName}</span>} onClick={() => setNameOpen(true)} />
        <SettingsRow
          icon={<Icon name="bell" />}
          label="Request notifications"
          right={notificationsSupported() && Notification.permission === 'granted' ? <span className="muted">On</span> : undefined}
          onClick={async () => {
            const r = await requestNotifications()
            toast(
              r === 'granted'
                ? 'Notifications on'
                : r === 'unsupported'
                  ? 'On iPhone/iPad: add Borafly to the Home Screen first'
                  : 'Notifications were blocked',
            )
          }}
        />
        <SettingsRow
          icon={<Icon name="book" />}
          label="What I'm studying for"
          right={<span className="muted">{purposeLabel(s.purpose) ?? 'Choose'}</span>}
          onClick={() => setS({ onboarded: false })}
        />
        <SettingsRow icon={<Icon name="palette" />} label="My colours" onClick={() => setPaletteOpen(true)} right={<PaletteDots colors={s.palette} />} />
      </SettingsGroup>

      <SettingsGroup title="Integrations">
        <SettingsRow
          icon={<AppleCalIcon />}
          label="Apple Calendar"
          right={<span className="muted">Export</span>}
          onClick={exportCalendar}
        />
        <SettingsRow
          icon={<GoogleCalIcon />}
          label="Google Calendar"
          right={<Toggle on={s.googleEnabled} onChange={toggleGoogle} />}
        />
        {s.googleEnabled && (
          <SettingsRow icon={<Icon name="sync" />} label="Send my events to Google" onClick={async () => {
            try {
              const n = await pushAllToGoogle(state, update)
              toast(n ? `${n} event${n > 1 ? 's' : ''} sent to Google` : 'Everything is already in Google')
            } catch (e) {
              toast((e as Error).message)
            }
          }} />
        )}
        <SettingsRow icon={<Icon name="settings" />} label="Google Client ID" right={<span className="muted">{s.googleClientId ? 'Set' : 'Not set'}</span>} onClick={() => setGoogleOpen(true)} />
      </SettingsGroup>

      <SettingsGroup title="ID Card">
        <SettingsRow icon={<Icon name="idcard" />} label="Edit ID Card" onClick={() => nav('/settings/id-card')} />
        <SettingsRow icon={<Icon name="exportArrow" />} label={exporting ? 'Exporting…' : 'Export ID Card'} onClick={exportCard} />
      </SettingsGroup>

      <SettingsGroup title="To-do">
        <SettingsRow
          icon={<Icon name="smile" />}
          label="Default to-do icon"
          right={<span className="emoji-box">{s.defaultTodoIcon}</span>}
          onClick={() => setEmojiOpen(true)}
        />
      </SettingsGroup>

      <SettingsGroup title="Schedule">
        <SettingsRow icon={<Icon name="calOne" />} label="Week starts on a Sunday" right={<Toggle on={s.weekStartsSunday} onChange={(v) => setS({ weekStartsSunday: v })} />} />
        <SettingsRow
          icon={<Icon name="bellOff" />}
          label="Pause schedule notifications"
          right={<Toggle on={s.pauseScheduleNotifications} onChange={(v) => setS({ pauseScheduleNotifications: v })} />}
        />
        <SettingsRow
          icon={<Icon name="clock" />}
          label="Remind me before class"
          right={
            <select className="input mini" value={s.notifyMinutesBefore} onChange={(e) => setS({ notifyMinutesBefore: Number(e.target.value) })}>
              {[0, 5, 10, 15, 30].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
          }
        />
      </SettingsGroup>

      <SettingsGroup title="Data">
        <SettingsRow icon={<Icon name="download" />} label="Back up everything" onClick={backup} />
        <SettingsRow icon={<Icon name="database" />} label="Restore a backup" onClick={restore} />
      </SettingsGroup>

      <SettingsGroup title="Danger">
        {(sync.meta.enabled || s.googleEnabled) && (
          <SettingsRow
            icon={<Icon name="exportArrow" />}
            label="Sign out of Google"
            onClick={() => {
              if (!confirm('Sign out? Your data stays on this device, but stops saving to Google.')) return
              sync.signOut()
              toggleGoogle(false)
            }}
          />
        )}
        <SettingsRow icon={<Icon name="card" />} label="Reset Identification Card" onClick={resetCard} />
        <SettingsRow icon={<Icon name="warning" />} label="Delete all data" onClick={deleteAll} danger />
      </SettingsGroup>

      <p className="version">1.0.0</p>

      {/* full-size card, off screen, used for the PNG export */}
      {exporting && (
        <div className="export-stage">
          <div id="export-card">
            <IdCard card={state.idCard} />
          </div>
        </div>
      )}

      <Sheet open={emojiOpen} onClose={() => setEmojiOpen(false)} title="Default to-do icon">
        <EmojiPicker value={s.defaultTodoIcon} onChange={(e) => (setS({ defaultTodoIcon: e }), setEmojiOpen(false))} />
      </Sheet>

      <NameSheet open={nameOpen} onClose={() => setNameOpen(false)} />
      <PaletteSheet open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <GoogleSheet
        open={googleOpen}
        onClose={() => setGoogleOpen(false)}
        initial={s.googleClientId}
        onConnect={async (id) => {
          setGoogleOpen(false)
          setS({ googleClientId: id })
          if (googleFor === 'account') {
            // settings update is async; sign in with the new id directly
            try {
              const r = await sync.signIn(id)
              toast(r === 'restored' ? 'Your Borafly was loaded from Google ✨' : 'Saved to your Google Drive ✨')
            } catch (e) {
              toast((e as Error).message)
            }
          } else await connectGoogle(id)
        }}
      />
    </div>
  )
}

const hasBuiltInClientId = !!GOOGLE_CLIENT_ID

function syncLabel(status: string, last?: number, dirty?: boolean) {
  if (status === 'syncing') return 'Syncing…'
  if (status === 'error') return 'Failed — tap to retry'
  if (status === 'needs-tap' && dirty) return 'Tap to save'
  if (!last) return ''
  const mins = Math.round((Date.now() - last) / 60000)
  return mins < 1 ? 'Just now' : mins < 60 ? `${mins} min ago` : new Date(last).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function PaletteDots({ colors }: { colors: string[] }) {
  return (
    <span className="palette-dots">
      {colors.slice(0, 5).map((c) => (
        <i key={c} style={{ background: c }} />
      ))}
    </span>
  )
}

function NameSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update } = useStore()
  const [name, setName] = useState(state.settings.userName)
  const save = () => {
    update((x) => ({ ...x, settings: { ...x.settings, userName: name.trim() } }))
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Your name" footer={<button className="btn dark" onClick={save}>Save</button>}>
      <Field label="Shown as “Hello, …” on Home">
        <input className="input" value={name} autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </Field>
    </Sheet>
  )
}

function PaletteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update } = useStore()
  const palette = state.settings.palette
  const [pick, setPick] = useState('#A0E7E5')
  const setPalette = (p: string[]) => update((x) => ({ ...x, settings: { ...x.settings, palette: p } }))
  return (
    <Sheet open={open} onClose={onClose} title="My colours">
      <p className="muted small">These colours show up for folders, events and schedule blocks. Tap × to remove one.</p>
      <div className="palette-edit">
        {palette.map((c) => (
          <div key={c} className="pal-item">
            <span style={{ background: c }} />
            <code>{c.toUpperCase()}</code>
            <button className="icon-btn" onClick={() => setPalette(palette.filter((x) => x !== c))} aria-label="Remove" disabled={palette.length <= 1}>
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
      </div>
      <div className="row-gap">
        <input type="color" className="color-input" value={pick} onChange={(e) => setPick(e.target.value)} />
        <input className="input grow" value={pick} onChange={(e) => setPick(e.target.value)} />
        <button className="btn dark" onClick={() => /^#[0-9a-f]{6}$/i.test(pick) && !palette.includes(pick) && setPalette([...palette, pick])}>
          Add
        </button>
      </div>
    </Sheet>
  )
}

function GoogleSheet({
  open,
  onClose,
  initial,
  onConnect,
}: {
  open: boolean
  onClose: () => void
  initial: string
  onConnect: (id: string) => void
}) {
  const [id, setId] = useState(initial)
  const origin = window.location.origin
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Google Calendar"
      footer={
        <button className="btn dark" disabled={!id.trim().endsWith('.apps.googleusercontent.com')} onClick={() => onConnect(id.trim())}>
          <Icon name="google" size={18} /> Connect
        </button>
      }
    >
      <p className="small">
        Google needs a free “OAuth Client ID” so Borafly can use your Google sign-in, Drive backup and calendar. You only do this once:
      </p>
      <ol className="steps small">
        <li>
          Create a project in <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noreferrer">Google Cloud</a>, then press <b>Enable</b> on the{' '}
          <a href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noreferrer">Calendar API</a> and the{' '}
          <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noreferrer">Drive API</a>.
        </li>
        <li>
          In <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noreferrer">Google Auth Platform</a>, set it up as <b>External</b> and add your own Gmail under <b>Audience → Test users</b>.
        </li>
        <li>
          <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noreferrer">Clients → Create client</a> → <b>Web application</b>. Under
          <b> Authorized JavaScript origins</b> add <code>{origin}</code>.
        </li>
        <li>Copy the Client ID and paste it here.</li>
      </ol>
      <Field label="Client ID">
        <input className="input" placeholder="xxxx.apps.googleusercontent.com" value={id} onChange={(e) => setId(e.target.value)} />
      </Field>
    </Sheet>
  )
}

function GoogleCalIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" aria-hidden>
      <rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#fff" stroke="#4285F4" strokeWidth="1.4" />
      <path d="M2.5 7.5h19" stroke="#4285F4" strokeWidth="1.4" />
      <rect x="2.5" y="17" width="5" height="4.5" fill="#34A853" />
      <path d="M16.5 21.5 21.5 16.5V21.5z" fill="#EA4335" />
      <text x="12" y="16.2" fontSize="7.5" fontWeight="700" textAnchor="middle" fill="#4285F4" fontFamily="Poppins, sans-serif">31</text>
    </svg>
  )
}
function AppleCalIcon() {
  const d = new Date()
  return (
    <svg viewBox="0 0 24 24" width="26" aria-hidden>
      <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#fff" stroke="#E5E5EA" />
      <text x="12" y="8.4" fontSize="4" fontWeight="600" textAnchor="middle" fill="#FF3B30" fontFamily="Poppins, sans-serif">
        {d.toLocaleDateString('en-GB', { weekday: 'short' })}
      </text>
      <text x="12" y="17.8" fontSize="9" textAnchor="middle" fill="#17171C" fontFamily="Poppins, sans-serif">
        {d.getDate()}
      </text>
    </svg>
  )
}
