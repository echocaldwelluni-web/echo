import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import './upgrade.css'
import './settings.css'
import './polish.css'
import './clarity.css'
import './button-polish.css'
import './welcome.css'
import './discovery.css'
import './sidebar-toggle.css'
import './interactions.css'
import './backend.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
