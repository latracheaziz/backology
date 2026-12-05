import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'lenis/dist/lenis.css'
import './styles/fonts'
import './styles/globals.css'
import { i18nReady } from './i18n'
import App from './App'
import { hasWebGL } from './lib/device'
import { requestTextures } from './three/textureWorker'

// The home hero is a 3D scene: start fetching its code (and three.js with it) and drawing its textures right
// away, in parallel, instead of after the first React render. Later imports and requests pick these up.
if (location.pathname === '/' && hasWebGL()) {
  void import('./three/StageCanvas')
  void import('./three/CanvasHost')
  requestTextures(['grain', 'crumb', 'strands-color', 'strands-bump'])
}

// French is bundled, so this resolves at once; English or Arabic visitors wait for one small chunk (the boot
// screen in index.html is already showing)
const start = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  )
void i18nReady.then(start, start)
