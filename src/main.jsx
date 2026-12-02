import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BRAND, IS_DEMO_MODE } from './config/brand'

// Sync document title with active white-label brand
document.title = BRAND.fullName

if (IS_DEMO_MODE) {
  // Unregister any previously installed service workers in demo mode
  // to prevent Workbox non-precached-url errors under /demo/restaurant-pos
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((reg) => reg.unregister())
    }).catch(() => {})
  }
} else if ('serviceWorker' in navigator) {
  // Automatically reload once when an updated PWA Service Worker takes control
  let refreshing = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return
    refreshing = true
    window.location.reload()
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
