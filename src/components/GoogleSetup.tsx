// "Your Google sign-in": the guide to make your own Google Client ID, and the box to paste it.
import { useEffect, useState } from 'react'
import { isClientId, rememberClientId } from '../lib/google'
import { Icon } from './Icon'
import { Field, Sheet } from './ui'

export function GoogleSetupSheet({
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
  useEffect(() => {
    if (open) setId(initial)
  }, [open, initial])
  const origin = window.location.origin
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Your Google sign-in"
      footer={
        <button className="btn dark" disabled={!isClientId(id)} onClick={() => (rememberClientId(id), onConnect(id.trim()))}>
          <Icon name="google" size={18} /> Connect
        </button>
      }
    >
      <p className="small">
        Borafly has no server: your data is saved in <b>your own</b> Google Drive. For that, Google needs your own free “OAuth Client ID”.
        It takes about 5 minutes and you only do it once:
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
      <p className="muted tiny">
        On your other devices, paste the same Client ID again, or open <code>{origin + location.pathname}?client=</code> followed by your Client ID.
      </p>
      <Field label="Client ID">
        <input className="input" placeholder="xxxx.apps.googleusercontent.com" value={id} onChange={(e) => setId(e.target.value)} />
      </Field>
    </Sheet>
  )
}
