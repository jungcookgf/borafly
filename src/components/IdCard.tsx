import { forwardRef } from 'react'
import { useBlobUrl } from '../lib/store'
import type { IdCard as IdCardT } from '../lib/types'
import { textOn } from '../lib/utils'
import { Icon } from './Icon'

/** Bars come from the card text, so every card gets its own barcode. */
export function Barcode({ seed, color }: { seed: string; color: string }) {
  let h = 2166136261
  for (const ch of seed || 'borafly') h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const bars: { x: number; w: number }[] = []
  let x = 0
  while (x < 196) {
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    const w = 1 + (Math.abs(h) % 4)
    const gap = 1 + (Math.abs(h >> 8) % 3)
    bars.push({ x, w })
    x += w + gap
  }
  return (
    <svg viewBox="0 0 200 30" preserveAspectRatio="none" className="barcode">
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y="0" width={b.w} height="30" fill={color} />
      ))}
    </svg>
  )
}

export function cardColors(card: IdCardT) {
  const text = card.textColor && card.textColor !== 'auto' ? card.textColor : textOn(card.cardColor)
  const line = card.lineColor && card.lineColor !== 'auto' ? card.lineColor : text
  return { text, line, frame: card.frameColor || '#FFFFFF', barcode: card.barcodeColor || '#111114' }
}

function Photo({ card }: { card: IdCardT }) {
  const url = useBlobUrl(card.photo)
  const c = cardColors(card)
  return (
    <div className="id-photo" style={{ background: c.frame }}>
      {url ? <img src={url} alt="" /> : <div className="id-photo-empty"><Icon name="image" size={34} /></div>}
      <div className="id-barcode-wrap" style={{ background: c.frame }}>
        <Barcode seed={card.fields.map((f) => f.value).join('|')} color={c.barcode} />
      </div>
    </div>
  )
}

export const IdCard = forwardRef<HTMLDivElement, { card: IdCardT }>(function IdCard({ card }, ref) {
  const logo = useBlobUrl(card.logo)
  const nameImg = useBlobUrl(card.nameImage)
  const bg = useBlobUrl(card.bgImage)
  const c = cardColors(card)
  const [first, ...rest] = card.fields
  return (
    <div
      className="id-card"
      ref={ref}
      style={{
        backgroundColor: card.cardColor,
        backgroundImage: bg ? `url(${bg})` : undefined,
        color: c.text,
      }}
    >
      <div className="id-inner">
      <Photo card={card} />
      <div className="id-info">
        <div className="id-emblem">
          {logo ? <img src={logo} alt="" /> : <span>{card.emblem || 'BORAFLY'}</span>}
        </div>
        <div className="id-dash" style={{ borderColor: c.line }} />
        <dl className="id-fields">
          {first && (
            <div className={nameImg ? 'has-img' : ''}>
              <dt>{first.label}</dt>
              <dd>{nameImg ? <img className="id-name-img" src={nameImg} alt={first.value} /> : first.value || '—'}</dd>
            </div>
          )}
          {rest.map((f, i) => (
            <div key={i}>
              <dt>{f.label}</dt>
              <dd>{f.value || '—'}</dd>
            </div>
          ))}
        </dl>
      </div>
      </div>
    </div>
  )
})

export function MiniIdCard({ card }: { card: IdCardT }) {
  const bg = useBlobUrl(card.bgImage)
  return (
    <div className="mini-id" style={{ backgroundColor: card.cardColor, backgroundImage: bg ? `url(${bg})` : undefined }}>
      <Photo card={card} />
    </div>
  )
}
