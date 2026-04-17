import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import InitPage from './pages/InitPage.jsx'
import PrintPage from './pages/PrintPage.jsx'
import TimerPage from './pages/TimerPage.jsx'

function App() {
  return (
    <div className="app-shell">
      <Routes>
        <Route path="/" element={<TimerPage />} />
        <Route path="/timer" element={<TimerPage />} />
        <Route path="/init" element={<InitPage />} />
        <Route path="/print" element={<PrintPage />} />
        <Route path="*" element={<Navigate to="/timer" replace />} />
      </Routes>
    </div>
  )
}

export default App
