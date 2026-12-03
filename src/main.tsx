import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BRAND_NAME } from './config/brand'
import './index.css'
import App from './App.tsx'

document.title = BRAND_NAME

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
