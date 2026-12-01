import { useEffect, useState } from 'react'
import { Server, Cpu, Globe, RefreshCw } from 'lucide-react'
import { healthCheck, getDemoAppStatus, resetDemoApp, type HealthStatus } from '../services/api'
import type { DemoStatusResponse } from '../types'
import { LoadingState, ErrorBanner } from '../components/common/StateViews'
import ConfirmDialog from '../components/common/ConfirmDialog'
import { useToast } from '../components/common/ToastContext'

export default function SettingsPage() {
  const { showToast } = useToast()
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [demoStatus, setDemoStatus] = useState<DemoStatusResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetting, setResetting] = useState(false)

  const loadSettings = () => {
    setLoading(true)
    setError(null)
    Promise.all([healthCheck(), getDemoAppStatus()])
      .then(([h, d]) => {
        setHealth(h)
        setDemoStatus(d)
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const handleResetDemo = async () => {
    setResetting(true)
    try {
      const res = await resetDemoApp(false)
      showToast(res.message, 'success')
      setConfirmReset(false)
      loadSettings()
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setResetting(false)
    }
  }

  if (loading) return <LoadingState message="Loading system settings…" />
  if (error) return <ErrorBanner message={error} onRetry={loadSettings} />

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings & System Status</h1>
        <p className="text-sm text-slate-500 mt-1">
          Inspect backend configuration, Gemini AI readiness, and Demo Target App status.
        </p>
      </div>

      {/* Backend Info */}
      {health && (
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Server className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">Backend & Database</h2>
            </div>
            <span className="badge-green">Online • v{health.version}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Database URL</p>
              <p className="font-mono text-xs text-slate-800 mt-1">{health.database}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Python Runtime</p>
              <p className="font-mono text-xs text-slate-800 mt-1">{health.python_version.split(' ')[0]}</p>
            </div>
          </div>
        </div>
      )}

      {/* Gemini AI */}
      {health && (
        <div className="card space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">Gemini AI & Rule-Based Analysis</h2>
                <p className="text-xs text-slate-500">
                  Configured via <code className="bg-slate-100 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> in <code className="bg-slate-100 px-1.5 py-0.5 rounded">backend/.env</code> (never exposed to the frontend).
                </p>
              </div>
            </div>
            <span className={health.gemini_configured ? 'badge-green' : 'badge-yellow'}>
              {health.gemini_configured ? 'API Key Configured' : 'Rule-Based Fallback Active'}
            </span>
          </div>
          {!health.gemini_configured && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-700">How to enable Gemini AI analysis:</p>
              <p>1. Open <code className="bg-slate-200/70 px-1 rounded">backend/.env</code> and set <code className="bg-slate-200/70 px-1 rounded">GEMINI_API_KEY=your_key_here</code>.</p>
              <p>2. Restart the FastAPI backend. Playwright automation, axe-core accessibility audits, and rule-based UX detection continue working even without a key.</p>
            </div>
          )}
        </div>
      )}

      {/* Demo App Controls */}
      {demoStatus && (
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Globe className="w-5 h-5 text-indigo-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">ShopEasy Demo Target App</h2>
                <p className="text-xs text-slate-500">{demoStatus.url}</p>
              </div>
            </div>
            <span className={demoStatus.reachable ? 'badge-green' : 'badge-red'}>
              {demoStatus.reachable ? `Reachable (HTTP ${demoStatus.status_code})` : 'Unreachable'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100">
            <p className="text-xs text-slate-500">
              {demoStatus.last_reset_at
                ? `Last reset: ${new Date(demoStatus.last_reset_at).toLocaleString()}`
                : 'Demo state has not been reset yet.'}
            </p>
            <button onClick={() => setConfirmReset(true)} className="btn-secondary">
              <RefreshCw className="w-4 h-4" /> Reset Demo State
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmReset}
        title="Reset Demo App State"
        message="Reset the backend demo target state and UX Issue Mode tracking flag to default?"
        confirmLabel="Reset State"
        danger={false}
        loading={resetting}
        onConfirm={handleResetDemo}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  )
}
