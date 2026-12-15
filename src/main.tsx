import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { registerSW } from './lib/notify'
import { initClientId } from './lib/google'
import './styles.css'

initClientId()
registerSW()
// ask the browser not to clear our IndexedDB when space is low
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
