import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import { useStore } from '../lib/store'

// ---------- bottom sheet / modal ----------
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal>
        <div className="sheet-head">
          <h2 className="serif">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      className={`toggle ${on ? 'on' : ''}`}
      onClick={() => onChange(!on)}
      aria-pressed={on}
    >
      <span />
    </button>
  )
}

// ---------- colours ----------
export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const { state, update } = useStore()
  const palette = state.settings.palette
  const inputRef = useRef<HTMLInputElement>(null)
  const addColor = (c: string) => {
    if (!palette.includes(c))
      update((s) => ({ ...s, settings: { ...s.settings, palette: [...s.settings.palette, c] } }))
    onChange(c)
  }
  return (
    <div className="swatches">
      {palette.map((c) => (
        <button
          type="button"
          key={c}
          className={`swatch ${c.toLowerCase() === value.toLowerCase() ? 'sel' : ''}`}
          style={{ background: c }}
          onClick={() => onChange(c)}
          aria-label={c}
        />
      ))}
      <button type="button" className="swatch add" onClick={() => inputRef.current?.click()} aria-label="New colour">
        <Icon name="plus" size={16} />
        <input
          ref={inputRef}
          type="color"
          defaultValue={value || "#F48FB8"}
          onChange={(e) => addColor(e.target.value)}
        />
      </button>
    </div>
  )
}

// ---------- emoji ----------
const EMOJIS = '🖤🩷💛🤍💙💜🤎🧡💚❤️📝📚📖✏️🖊️📎📌📐🧮🔬🧪💻⌨️🖥️🎨🎵🎧📷🌸🌷🌼⭐️✨🌙☀️🔥🍓🍒🍰☕️🧋🐰🐱🐻🎀💌🗓️⏰✅🏆🎯💡🧠🌍🗣️'
export const EMOJI_LIST = Array.from(new Intl.Segmenter().segment(EMOJIS), (s) => s.segment)

export function EmojiPicker({ value, onChange }: { value: string; onChange: (e: string) => void }) {
  return (
    <div className="emoji-grid">
      {EMOJI_LIST.map((e) => (
        <button type="button" key={e} className={e === value ? 'sel' : ''} onClick={() => onChange(e)}>
          {e}
        </button>
      ))}
    </div>
  )
}

// ---------- dropdown pill (Ongoing / Completed / All) ----------
export function PillSelect<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  return (
    <div className="pill-select" ref={ref}>
      <button type="button" onClick={() => setOpen(!open)}>
        {options.find((o) => o.value === value)?.label}
        <Icon name="down" size={18} stroke={2.2} />
      </button>
      {open && (
        <div className="menu">
          {options.map((o) => (
            <button
              type="button"
              key={o.value}
              className={o.value === value ? 'sel' : ''}
              onClick={() => {
                onChange(o.value)
                setOpen(false)
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Menu({ items }: { items: { label: string; onClick: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  return (
    <div className="dots-menu" ref={ref}>
      <button className="icon-btn" onClick={() => setOpen(!open)} aria-label="More">
        <Icon name="more" size={26} stroke={3} />
      </button>
      {open && (
        <div className="menu right">
          {items.map((i) => (
            <button
              key={i.label}
              className={i.danger ? 'danger' : ''}
              onClick={() => {
                i.onClick()
                setOpen(false)
              }}
            >
              {i.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------- toast ----------
let pushToast: (msg: string) => void = () => {}
export const toast = (msg: string) => pushToast(msg)
export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  pushToast = (m) => {
    setMsg(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 3200)
  }
  return msg ? <div className="toast">{msg}</div> : null
}

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="set-group">
      <h3>{title}</h3>
      <div className="set-box">{children}</div>
    </section>
  )
}

export function SettingsRow({
  icon,
  label,
  onClick,
  right,
  danger,
}: {
  icon: ReactNode
  label: ReactNode
  onClick?: () => void
  right?: ReactNode
  danger?: boolean
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className={`set-row ${danger ? 'danger' : ''}`} onClick={onClick}>
      <span className="set-ic">{icon}</span>
      <span className="set-label">{label}</span>
      {right && <span className="set-right">{right}</span>}
    </Tag>
  )
}
