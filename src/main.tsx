import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/sora'
import './index.css'
import { applyAppearance, loadAppearance, prefersDark } from './theme/appearance'

applyAppearance(loadAppearance(), prefersDark())
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
