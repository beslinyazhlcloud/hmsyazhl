import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'bootstrap-icons/font/bootstrap-icons.css'
import './index.css'
import App from './DemoApp.tsx'
import AuthGate from './AuthGate'
import { BrowserRouter } from 'react-router-dom'
import './large-text.css'
import './styles/healthcare.css'
import './styles/personalization.css'
import './styles/workspacePages.css'
import './styles/dashboard-theme.css'
import { ThemeProvider } from './theme/ThemeProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider><BrowserRouter><AuthGate><App /></AuthGate></BrowserRouter></ThemeProvider>
  </StrictMode>,
)

