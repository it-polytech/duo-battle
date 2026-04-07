import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import TimerPage from './pages/TimerPage.jsx'

function App() {
  return (
    <div className="app-shell">
      <Routes>
        <Route path="/" element={<TimerPage />} />
        <Route path="/timer" element={<TimerPage />} />
        <Route path="*" element={<Navigate to="/timer" replace />} />
      </Routes>
    </div>
  )
}

export default App
