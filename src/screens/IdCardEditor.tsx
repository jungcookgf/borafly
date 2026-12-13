import { useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store'
import { IdCard } from '../components/IdCard'
import { CardEditor } from '../components/CardEditor'
import { Icon } from '../components/Icon'

export default function IdCardEditor() {
  const nav = useNavigate()
  const { state } = useStore()
  return (
    <div className="page card-edit-page">
      <header className="page-head">
        <button className="round-back static" onClick={() => nav(-1)} aria-label="Back">
          <Icon name="back" size={24} stroke={2.2} />
        </button>
        <h1 className="serif big grow" style={{ marginLeft: 12 }}>Edit card</h1>
      </header>
      <div className="card-edit-layout">
        <div className="card-preview">
          <IdCard card={state.idCard} />
        </div>
        <CardEditor />
      </div>
    </div>
  )
}
