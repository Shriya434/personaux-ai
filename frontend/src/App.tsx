import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ToastProvider } from './components/common/ToastContext'
import MainLayout from './components/layout/MainLayout'
import DashboardPage from './pages/DashboardPage'
import PersonasPage from './pages/PersonasPage'
import JourneysPage from './pages/JourneysPage'
import NewTestPage from './pages/NewTestPage'
import TestRunsPage from './pages/TestRunsPage'
import LiveTestExecutionPage from './pages/LiveTestExecutionPage'
import JourneyReplayPage from './pages/JourneyReplayPage'
import FindingsPage from './pages/FindingsPage'
import ComparisonPage from './pages/ComparisonPage'
import SettingsPage from './pages/SettingsPage'
import NotFound from './pages/NotFound'

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MainLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="personas" element={<PersonasPage />} />
            <Route path="journeys" element={<JourneysPage />} />
            <Route path="new-test" element={<NewTestPage />} />
            <Route path="test-runs" element={<TestRunsPage />} />
            <Route path="test-runs/:id/live" element={<LiveTestExecutionPage />} />
            <Route path="test-runs/:id/replay" element={<JourneyReplayPage />} />
            <Route path="findings" element={<FindingsPage />} />
            <Route path="comparison" element={<ComparisonPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}

export default App
