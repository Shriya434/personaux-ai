import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle, Loader2, Server, Database, Cpu, Globe } from 'lucide-react'
import { healthCheck, type HealthStatus } from '../services/api'

type StatusState = 'loading' | 'ok' | 'error'

interface StatusCardProps {
  icon: React.ReactNode
  title: string
  value: string
  sub?: string
  status?: StatusState
}

function StatusCard({ icon, title, value, sub, status }: StatusCardProps) {
  return (
    <div className="card flex items-start gap-4">
      <div className="p-2 bg-brand-600/10 rounded-lg text-brand-400">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-gray-500 uppercase tracking-wide">{title}</p>
        <p className="text-sm font-semibold text-white mt-0.5 truncate">{value}</p>
        {sub && <p className="text-xs text-gray-500 mt-0.5 truncate">{sub}</p>}
      </div>
      {status === 'loading' && <Loader2 className="w-4 h-4 text-gray-500 animate-spin shrink-0 mt-1" />}
      {status === 'ok'      && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />}
      {status === 'error'   && <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-1" />}
    </div>
  )
}

export default function HomePage() {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [apiStatus, setApiStatus] = useState<StatusState>('loading')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    healthCheck()
      .then((data) => {
        setHealth(data)
        setApiStatus('ok')
      })
      .catch((err) => {
        setApiStatus('error')
        setError(err?.message ?? 'Could not connect to backend')
      })
  }, [])

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Hero */}
      <div className="text-center py-8">
        <div className="inline-flex items-center gap-2 bg-brand-600/10 border border-brand-600/30 rounded-full px-4 py-1.5 mb-4">
          <span className="w-2 h-2 rounded-full bg-brand-400 animate-pulse" />
          <span className="text-sm text-brand-300 font-medium">Stage 1 – Infrastructure Ready</span>
        </div>
        <h1 className="text-4xl font-bold text-white mb-3">
          PersonaUX <span className="text-brand-400">AI</span>
        </h1>
        <p className="text-gray-400 text-lg">
          Test your website through the eyes of real users
        </p>
      </div>

      {/* API Connection Status */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-white">Backend Connection</h2>
          {apiStatus === 'loading' && (
            <span className="badge badge-gray">Connecting…</span>
          )}
          {apiStatus === 'ok' && (
            <span className="badge badge-green">✓ Connected</span>
          )}
          {apiStatus === 'error' && (
            <span className="badge badge-red">✗ Disconnected</span>
          )}
        </div>

        {apiStatus === 'error' && (
          <div className="bg-red-900/20 border border-red-800 rounded-lg p-4 mb-4">
            <p className="text-red-300 text-sm font-medium">Connection Failed</p>
            <p className="text-red-400 text-xs mt-1">{error}</p>
            <p className="text-gray-500 text-xs mt-2">
              Make sure the backend is running: <code className="bg-gray-800 px-1 py-0.5 rounded">cd backend && python run.py</code>
            </p>
          </div>
        )}

        {apiStatus === 'loading' && (
          <div className="flex items-center gap-3 text-gray-400 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            Connecting to http://localhost:8000/api/health…
          </div>
        )}

        {health && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <StatusCard
              icon={<Server className="w-4 h-4" />}
              title="API Status"
              value={health.status.toUpperCase()}
              sub={`${health.app_name} v${health.version}`}
              status="ok"
            />
            <StatusCard
              icon={<Database className="w-4 h-4" />}
              title="Database"
              value="SQLite"
              sub={health.database}
              status="ok"
            />
            <StatusCard
              icon={<Cpu className="w-4 h-4" />}
              title="Python Runtime"
              value={health.python_version.split(' ')[0]}
              sub={health.platform.split('-').slice(0, 2).join(' ')}
              status="ok"
            />
            <StatusCard
              icon={<Globe className="w-4 h-4" />}
              title="Gemini AI"
              value={health.gemini_configured ? 'API Key Set' : 'Not Configured'}
              sub={health.gemini_configured ? 'Ready for Stage 3' : 'Set GEMINI_API_KEY in .env'}
              status={health.gemini_configured ? 'ok' : 'error'}
            />
          </div>
        )}
      </div>

      {/* Roadmap */}
      <div className="card">
        <h2 className="text-base font-semibold text-white mb-4">Build Roadmap</h2>
        <div className="space-y-3">
          {[
            { stage: 1, title: 'Project Setup & Architecture',          status: 'done'    },
            { stage: 2, title: 'AI Personas & Management UI',           status: 'next'    },
            { stage: 3, title: 'Browser Automation & Journey Testing',  status: 'pending' },
            { stage: 4, title: 'UX & Accessibility Analysis',           status: 'pending' },
            { stage: 5, title: 'Reports, Findings & Recommendations',   status: 'pending' },
            { stage: 6, title: 'Journey Replay & Comparison',           status: 'pending' },
          ].map(({ stage, title, status }) => (
            <div key={stage} className="flex items-center gap-4">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0
                  ${status === 'done'    ? 'bg-emerald-600 text-white'
                  : status === 'next'   ? 'bg-brand-600 text-white animate-pulse'
                  : 'bg-gray-800 text-gray-500'}`}
              >
                {stage}
              </div>
              <div className="flex-1">
                <p className={`text-sm font-medium ${status === 'done' ? 'text-emerald-300' : status === 'next' ? 'text-white' : 'text-gray-500'}`}>
                  {title}
                </p>
              </div>
              <span className={`text-xs ${status === 'done' ? 'text-emerald-400' : status === 'next' ? 'text-brand-400' : 'text-gray-600'}`}>
                {status === 'done' ? '✓ Complete' : status === 'next' ? '→ Next' : 'Upcoming'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Timestamp */}
      {health && (
        <p className="text-center text-xs text-gray-600">
          Last checked: {new Date(health.timestamp).toLocaleTimeString()}
        </p>
      )}
    </div>
  )
}
