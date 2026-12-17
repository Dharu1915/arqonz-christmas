import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource/ubuntu/400.css'
import '@fontsource/ubuntu/500.css'
import './styles/global.css'
import App from './App.tsx'

// Safari before 16 has no canvas roundRect; plain corners are fine there.
if (!('roundRect' in CanvasRenderingContext2D.prototype)) {
  ;(CanvasRenderingContext2D.prototype as CanvasRenderingContext2D).roundRect = function (x, y, w, h) {
    this.rect(x, y, w, h)
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
