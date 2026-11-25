import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { VerifyPage } from './components/VerifyPage'
import { AdminPage } from './components/AdminPage'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {window.location.pathname.startsWith('/verify') ? <VerifyPage /> : window.location.pathname.startsWith('/admin') ? <AdminPage /> : <App />}
  </React.StrictMode>,
)
