import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-ext-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-ext-500.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-ext-600.css'
import '@fontsource/poppins/latin-700.css'
import '@fontsource/poppins/latin-ext-700.css'
import App from './App.tsx'
import './index.css'

/**
 * Earlier builds persisted simulated companies, supporters and events in
 * localStorage. Everything is served by the API now, so drop the stale keys
 * once per browser to avoid mixing demo records into real data.
 */
const legacyStorageKeys = [
  'ebilet-super-admin-v1',
  'ebilet-super-admin-active-company',
  'ebilet-company-session-v1',
  'ebilet-supporter-session-v1',
  'ebilet-company-operations-v1',
  'ebilet-platform-settings-v1',
]

function clearLegacyStorage() {
  try {
    if (window.localStorage.getItem('temas-storage-migrated') === '1') return
    legacyStorageKeys.forEach((key) => window.localStorage.removeItem(key))
    window.localStorage.setItem('temas-storage-migrated', '1')
  } catch {
    // Storage can be unavailable in private mode; ignore.
  }
}

clearLegacyStorage()

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Root element was not found')
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
