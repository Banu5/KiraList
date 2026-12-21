import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/grenze-gotisch'
import '@fontsource-variable/manrope'
import '@fontsource-variable/caveat'
import '@fontsource-variable/cormorant-garamond'
import '@fontsource-variable/cormorant-garamond/wght-italic.css'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/shippori-mincho-b1/400.css'
import '@fontsource/shippori-mincho-b1/700.css'
import '@fontsource/special-elite'
import '@/styles/index.css'
import '@/lib/gsap'
import '@/cloud/invite' // reads an invite link before anything decides which screen to open
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
