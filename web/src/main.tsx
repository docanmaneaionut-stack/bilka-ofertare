import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { esteInstalata } from './lib/documente.ts'

// punctul 62.2: in aplicatia instalata, capul paginii lasa putin loc sub bara de stare a telefonului (index.css)
document.documentElement.classList.toggle('instalata', esteInstalata())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
