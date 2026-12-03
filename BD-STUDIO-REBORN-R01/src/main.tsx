import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import {StartupIntro} from './StartupIntro'
import './styles.css'
import './signature-workspace.css'
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /><StartupIntro /></React.StrictMode>
)