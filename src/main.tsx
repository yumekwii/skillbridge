import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { GlobalTopProgress } from './components/GlobalTopProgress'
import { AppProvider } from './context/AppContext'
import './styles.css'
import './styles/design-system.css'
import './styles/global-top-progress.css'
import { initializeTabLoadingIndicator } from './lib/tabLoading'

initializeTabLoadingIndicator()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <GlobalTopProgress />
      <AppProvider>
        <App />
      </AppProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
