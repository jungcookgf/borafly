import type { ReactNode } from 'react'
import { delBlob, putBlob, useBlobUrl, useStore } from '../lib/store'
import type { IdCard as IdCardT } from '../lib/types'
import { pickFile } from '../lib/utils'
import { Icon } from './Icon'
import { ColorPicker, Field } from './ui'

type ImgField = 'photo' | 'logo' | 'nameImage' | 'bgImage'

const PRESETS: { name: string; card: Partial<IdCardT> }[] = [
  { name: 'Classic', card: { cardColor: '#111114', textColor: 'auto', lineColor: 'auto', frameColor: '#FFFFFF', barcodeColor: '#111114' } },
  { name: 'Pink', card: { cardColor: '#FBD3E3', textColor: '#17171C', lineColor: '#EC6FA4', frameColor: '#FFFFFF', barcodeColor: '#17171C' } },
  { name: 'Hot pink', card: { cardColor: '#EC6FA4', textColor: '#FFFFFF', lineColor: '#FFFFFF', frameColor: '#FFFDF6', barcodeColor: '#17171C' } },
  { name: 'Butter', card: { cardColor: '#FAF98F', textColor: '#17171C', lineColor: '#17171C', frameColor: '#FFFFFF', barcodeColor: '#17171C' } },
  { name: 'Paper', card: { cardColor: '#FFFDF6', textColor: '#17171C', lineColor: '#EC6FA4', frameColor: '#FBD3E3', barcodeColor: '#17171C' } },
  { name: 'Night', card: { cardColor: '#17171C', textColor: '#FBD3E3', lineColor: '#FBD3E3', frameColor: '#FBD3E3', barcodeColor: '#17171C' } },
]

export function useCardActions() {
  const { state, update } = useStore()
  const card = state.idCard
  const set = (p: Partial<IdCardT>) => update((s) => ({ ...s, idCard: { ...s.idCard, ...p } }))
  const setImage = async (field: ImgField) => {
    const [f] = await pickFile('image/*')
    if (!f) return
    const key = await putBlob(f)
    await delBlob(card[field])
    set({ [field]: key })
  }
  const clearImage = async (field: ImgField) => {
    await delBlob(card[field])
    set({ [field]: undefined })
  }
  const setField = (i: number, p: { label?: string; value?: string }) =>
    set({ fields: card.fields.map((f, j) => (j === i ? { ...f, ...p } : f)) })
  return { card, set, setImage, clearImage, setField }
}

function ImageSlot({ field, label, hint }: { field: ImgField; label: string; hint: string }) {
  const { card, setImage, clearImage } = useCardActions()
  const url = useBlobUrl(card[field])
  return (
    <div className="img-slot">
      <button className="img-thumb" onClick={() => setImage(field)} aria-label={`Choose ${label}`}>
        {url ? <img src={url} alt="" /> : <Icon name="imageUp" size={26} />}
      </button>
      <div className="img-text">
        <strong>{label}</strong>
        <span>{hint}</span>
        <div className="row-gap">
          <button className="btn small outline" onClick={() => setImage(field)}>
            {url ? 'Change' : 'Choose'}
          </button>
          {url && (
            <button className="btn small ghost" onClick={() => clearImage(field)}>
              Remove
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function AutoColor({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="auto-color">
      <button type="button" className={`auto-chip ${value === 'auto' ? 'on' : ''}`} onClick={() => onChange('auto')}>
        Auto
      </button>
      <ColorPicker value={value === 'auto' ? '' : value} onChange={onChange} />
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="ce-section">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

export function CardPictures({ compact = false }: { compact?: boolean }) {
  return (
    <div className="img-slots">
      <ImageSlot field="photo" label="Photo" hint="Any picture, PNG too" />
      <ImageSlot field="logo" label="Logo" hint="Replaces the BORAFLY text" />
      {!compact && <ImageSlot field="nameImage" label="Name picture" hint="Shown where your name is" />}
      {!compact && <ImageSlot field="bgImage" label="Card background" hint="A picture behind everything" />}
    </div>
  )
}

export function CardInfo() {
  const { card, set, setField } = useCardActions()
  return (
    <>
      <div className="card-fields">
        {card.fields.map((f, i) => (
          <div key={i} className="card-field-row">
            <input
              className="input label-in"
              value={f.label}
              aria-label="Label"
              onChange={(e) => setField(i, { label: e.target.value.toUpperCase() })}
            />
            <input
              className="input"
              value={f.value}
              placeholder={i === 0 ? 'Your name' : i === 1 ? 'DD-MM-YYYY' : ''}
              aria-label={f.label}
              onChange={(e) => setField(i, { value: e.target.value.toUpperCase() })}
            />
          </div>
        ))}
      </div>
      <p className="muted small">Tip: the grey boxes are the labels — rename them (e.g. GOAL, EXAM, COURSE).</p>
      {!card.logo && (
        <Field label="Card title">
          <input className="input" maxLength={14} value={card.emblem} onChange={(e) => set({ emblem: e.target.value.toUpperCase() })} />
        </Field>
      )}
    </>
  )
}

export function CardColors({ compact = false }: { compact?: boolean }) {
  const { card, set } = useCardActions()
  return (
    <>
      <div className="presets">
        {PRESETS.map((p) => (
          <button
            key={p.name}
            className="preset"
            style={{ background: p.card.cardColor, color: p.card.textColor === 'auto' ? '#fff' : p.card.textColor, borderColor: '#17171C' }}
            onClick={() => set(p.card)}
          >
            <span className="preset-photo" style={{ background: p.card.frameColor }} />
            <span>{p.name}</span>
          </button>
        ))}
      </div>
      <Field label="Card colour">
        <ColorPicker value={card.cardColor} onChange={(cardColor) => set({ cardColor })} />
      </Field>
      {!compact && (
        <>
          <Field label="Text colour">
            <AutoColor value={card.textColor} onChange={(textColor) => set({ textColor })} />
          </Field>
          <Field label="Dashed line colour">
            <AutoColor value={card.lineColor} onChange={(lineColor) => set({ lineColor })} />
          </Field>
          <Field label="Photo frame colour">
            <ColorPicker value={card.frameColor} onChange={(frameColor) => set({ frameColor })} />
          </Field>
          <Field label="Barcode colour">
            <ColorPicker value={card.barcodeColor} onChange={(barcodeColor) => set({ barcodeColor })} />
          </Field>
        </>
      )}
    </>
  )
}

export function CardEditor() {
  return (
    <div className="card-editor">
      <Section title="Pictures">
        <CardPictures />
      </Section>
      <Section title="Info">
        <CardInfo />
      </Section>
      <Section title="Colours">
        <CardColors />
      </Section>
    </div>
  )
}
