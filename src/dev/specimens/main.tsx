/** Entry of the specimen studio (specimens.html, development only). */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Studio } from './Studio'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Studio />
  </StrictMode>,
)
