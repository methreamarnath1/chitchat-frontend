import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/geist'
import App from './App.jsx'
import ToastProvider from './components/Toast.jsx'
import AuthProvider from './context/AuthContext.jsx'
import { bootTheme } from './utils/theme.js'
import './index.css'

bootTheme()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)
