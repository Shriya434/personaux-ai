import { useEffect, useState, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  PlayCircle,
  Square,
  ArrowLeft,
  Globe,
  User,
  Route as RouteIcon,
  Activity,
  Camera,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react'
import { getTest, getPersonas, runTest, cancelTest } from '../services/api'
import type { TestRun, Persona, TestLogEntry } from '../types'
import { LoadingState, ErrorBanner } from '../components/common/StateViews'
import { useToast } from '../components/common/ToastContext'

interface LiveStepItem {
  persona_run_id: number
  persona_name: string
  step_number: number
  action: string
  description: string
  url: string
  status: string
  screenshot_path?: string
  ai_thought?: string
  friction_detected: number
  duration_ms?: number
}

const STATUS_BADGES: Record<string, string> = {
  pending: 'badge-gray',
  running: 'badge-indigo',
  completed: 'badge-green',
  partially_completed: 'badge-yellow',
  failed: 'badge-red',
  abandoned: 'badge-orange',
  cancelled: 'badge-gray',
}

export default function LiveTestExecutionPage() {
  const { id } = useParams<{ id: string }>()
  const testRunId = Number(id)
  const { showToast } = useToast()

  const [testRun, setTestRun] = useState<TestRun | null>(null)
  const [personasMap, setPersonasMap] = useState<Record<number, Persona>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Live SSE state
  const [status, setStatus] = useState<string>('pending')
  const [progress, setProgress] = useState<number>(0)
  const [completedSteps, setCompletedSteps] = useState<number>(0)
  const [totalSteps, setTotalSteps] = useState<number>(0)
  const [currentPersona, setCurrentPersona] = useState<string>('—')
  const [currentJourney, setCurrentJourney] = useState<string>('—')
  const [currentUrl, setCurrentUrl] = useState<string>('')
  const [currentAction, setCurrentAction] = useState<string>('Waiting to start')
  const [currentStep, setCurrentStep] = useState<number>(0)
  const [logs, setLogs] = useState<TestLogEntry[]>([])
  const [liveSteps, setLiveSteps] = useState<LiveStepItem[]>([])
  const [latestScreenshot, setLatestScreenshot] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [streamKey, setStreamKey] = useState(0)

  const logsEndRef = useRef<HTMLDivElement | null>(null)

  const loadSnapshot = async () => {
    if (!testRunId) return
    try {
      const [tr, pList] = await Promise.all([getTest(testRunId), getPersonas()])
      const pMap: Record<number, Persona> = {}
      pList.forEach(p => {
        pMap[p.id] = p
      })
      setPersonasMap(pMap)
      setTestRun(tr)
      setStatus(tr.status)
      setCompletedSteps(tr.completed_steps)
      setTotalSteps(tr.total_steps)
      setProgress(tr.total_steps > 0 ? Math.round((tr.completed_steps / tr.total_steps) * 100) : 0)
      setCurrentUrl(tr.target_url)
      setLogs(tr.logs || [])

      const existingSteps: LiveStepItem[] = []
      tr.persona_runs?.forEach(pr => {
        const pName = pMap[pr.persona_id]?.name || `Persona #${pr.persona_id}`
        pr.journey_steps?.forEach(js => {
          existingSteps.push({
            persona_run_id: pr.id,
            persona_name: pName,
            step_number: js.step_number,
            action: js.action,
            description: js.description || '',
            url: js.url || tr.target_url,
            status: js.status,
            screenshot_path: js.screenshot_path,
            ai_thought: js.ai_thought,
            friction_detected: js.friction_detected,
            duration_ms: js.duration_ms,
          })
        })
      })
      if (existingSteps.length > 0) {
        setLiveSteps(existingSteps)
        const withShot = [...existingSteps].reverse().find(s => s.screenshot_path)
        if (withShot?.screenshot_path) setLatestScreenshot(withShot.screenshot_path)
      }
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSnapshot()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testRunId])

  // Subscribe to SSE live events
  useEffect(() => {
    if (!testRunId) return
    const es = new EventSource(`/api/tests/${testRunId}/events`)

    es.onmessage = ev => {
      try {
        const data = JSON.parse(ev.data)
        if (data.status) setStatus(data.status)
        if (typeof data.progress_percent === 'number') setProgress(data.progress_percent)
        if (typeof data.completed_steps === 'number') setCompletedSteps(data.completed_steps)
        if (typeof data.total_steps === 'number') setTotalSteps(data.total_steps)
        if (data.current_persona) setCurrentPersona(data.current_persona)
        if (data.current_journey) setCurrentJourney(data.current_journey)
        if (data.current_url) setCurrentUrl(data.current_url)
        if (data.current_action) setCurrentAction(data.current_action)
        if (typeof data.current_step === 'number') setCurrentStep(data.current_step)
        if (Array.isArray(data.logs)) setLogs(data.logs)
        if (data.latest_screenshot) setLatestScreenshot(data.latest_screenshot)

        if (data.event === 'step_completed' && data.step) {
          setLiveSteps(prev => [...prev, data.step as LiveStepItem])
        }
        if (data.event === 'persona_completed' || data.event === 'test_completed') {
          getTest(testRunId).then(setTestRun).catch(() => {})
        }
        if (data.event === 'test_completed') {
          es.close()
        }
      } catch {
        // ignore keep-alive or malformed chunk
      }
    }

    return () => {
      es.close()
    }
  }, [testRunId, streamKey])

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  const handleStart = async () => {
    setStarting(true)
    setLiveSteps([])
    try {
      await runTest(testRunId)
      setStatus('running')
      setStreamKey(k => k + 1)
      showToast('Playwright browser execution started', 'success')
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setStarting(false)
    }
  }

  const handleCancel = async () => {
    setCancelling(true)
    try {
      await cancelTest(testRunId)
      showToast('Cancellation signal sent', 'info')
      await loadSnapshot()
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setCancelling(false)
    }
  }

  if (loading) return <LoadingState message="Loading live execution console…" />
  if (error || !testRun) return <ErrorBanner message={error || 'Test run not found'} onRetry={loadSnapshot} />

  const screenshots = liveSteps.filter(s => s.screenshot_path)

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/test-runs" className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">{testRun.name}</h1>
              <span className={`${STATUS_BADGES[status] || 'badge-gray'} uppercase`}>{status}</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Run #{testRun.id} • Target: {testRun.target_url}
              {testRun.testing_goal ? ` • Goal: ${testRun.testing_goal}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {status === 'completed' && (
            <>
              <Link to={`/test-runs/${testRun.id}/replay`} className="btn-secondary">
                View Journey Replay
              </Link>
              <Link to={`/findings?test_run_id=${testRun.id}`} className="btn-secondary">
                View UX Report
              </Link>
            </>
          )}
          {(status === 'pending' || status === 'failed' || status === 'cancelled' || status === 'completed') && (
            <button onClick={handleStart} disabled={starting} className="btn-primary">
              <PlayCircle className="w-4 h-4" />
              {starting ? 'Starting…' : status === 'pending' ? 'Start Browser Execution' : 'Re-Run Test'}
            </button>
          )}
          {(status === 'running' || status === 'pending') && (
            <button onClick={handleCancel} disabled={cancelling} className="btn-danger">
              <Square className="w-4 h-4" />
              {cancelling ? 'Cancelling…' : 'Cancel Test'}
            </button>
          )}
        </div>
      </div>

      {/* Progress & Live Telemetry */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-slate-800">
            Overall Progress: {completedSteps} / {totalSteps} steps ({progress}%)
          </span>
          <span className="text-xs text-slate-500">
            Step #{currentStep || completedSteps}
          </span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              status === 'failed' ? 'bg-red-500' : status === 'cancelled' ? 'bg-slate-400' : 'bg-indigo-600'
            }`}
            style={{ width: `${Math.min(100, progress)}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500 flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> Current Persona</p>
            <p className="text-sm font-semibold text-slate-900 mt-1 truncate">{currentPersona}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500 flex items-center gap-1.5"><RouteIcon className="w-3.5 h-3.5" /> Current Journey</p>
            <p className="text-sm font-semibold text-slate-900 mt-1 truncate">{currentJourney}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500 flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" /> Current URL</p>
            <p className="text-xs font-mono text-indigo-600 mt-1 truncate">{currentUrl || testRun.target_url}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5" /> Current Action</p>
            <p className="text-xs font-medium text-slate-800 mt-1 truncate">{currentAction}</p>
          </div>
        </div>
      </div>

      {/* Persona Runs Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {testRun.persona_runs?.map(pr => {
          const p = personasMap[pr.persona_id]
          return (
            <div key={pr.id} className="card p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{p?.avatar_emoji || '👤'}</span>
                  <span className="font-semibold text-sm text-slate-900">{p?.name || `Persona #${pr.persona_id}`}</span>
                </div>
                <span className={STATUS_BADGES[pr.status] || 'badge-gray'}>{pr.status.replace('_', ' ')}</span>
              </div>
              <p className="text-xs text-slate-500">
                Steps: {pr.completed_steps} / {pr.total_steps} {pr.duration_seconds ? `• ${pr.duration_seconds}s` : ''}
              </p>
              {pr.summary && <p className="text-xs text-slate-700">{pr.summary}</p>}
            </div>
          )
        })}
      </div>

      {/* Live Screenshot Preview */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Camera className="w-4 h-4 text-indigo-600" /> Live Screenshot Preview
          </h2>
          <span className="text-xs text-slate-500">{screenshots.length} captured</span>
        </div>
        {latestScreenshot ? (
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            <img src={latestScreenshot} alt="Latest browser screenshot" className="w-full max-h-96 object-contain bg-slate-900/5" />
          </div>
        ) : (
          <div className="h-64 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
            Screenshots will appear here as Playwright executes each step.
          </div>
        )}

        {screenshots.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {screenshots.slice(-8).map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setLatestScreenshot(s.screenshot_path || null)}
                className={`shrink-0 rounded-lg overflow-hidden border-2 ${
                  latestScreenshot === s.screenshot_path ? 'border-indigo-600' : 'border-slate-200'
                }`}
              >
                <img src={s.screenshot_path} alt={`Step ${s.step_number}`} className="w-20 h-14 object-cover object-top" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Recorded Journey Steps (Structured & Grouped by Persona) */}
      {liveSteps.length > 0 && (() => {
        const ACTION_LABELS: Record<string, string> = {
          navigate: 'Open Page',
          click: 'Click Control',
          fill: 'Fill Input',
          verify: 'Verify Page',
        }
        const grouped = liveSteps.reduce<Record<string, LiveStepItem[]>>((acc, item) => {
          const key = item.persona_name || 'Tester'
          if (!acc[key]) acc[key] = []
          acc[key].push(item)
          return acc
        }, {})

        return (
          <div className="card space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">Recorded Journey Steps ({liveSteps.length})</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Structured step-by-step breakdown grouped by persona.
                </p>
              </div>
              <span className="badge-indigo">{Object.keys(grouped).length} Persona(s)</span>
            </div>

            <div className="space-y-5">
              {Object.entries(grouped).map(([personaName, steps]) => {
                const passed = steps.filter(s => s.status === 'passed').length
                const frictions = steps.filter(s => s.friction_detected).length
                return (
                  <div key={personaName} className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-indigo-600" />
                        <span className="text-sm font-semibold text-slate-900">{personaName}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="badge-green">{passed}/{steps.length} Passed</span>
                        {frictions > 0 && <span className="badge-yellow">{frictions} UX Friction</span>}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-white border-b border-slate-100 text-[11px] uppercase text-slate-500">
                          <tr>
                            <th className="py-2.5 px-4 w-16">Step</th>
                            <th className="py-2.5 px-3 w-32">Action</th>
                            <th className="py-2.5 px-3">Description &amp; Observation</th>
                            <th className="py-2.5 px-3 w-52">Visited Page</th>
                            <th className="py-2.5 px-4 w-36 text-right">Result</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {steps.map((s, idx) => {
                            const rawThought = (s.ai_thought || '').replace(/^\[[^\]]+\]\s*/, '')
                            const friendlyFailure = (() => {
                              const cleaned = rawThought
                                .replace(/Interaction failed:\s*/i, '')
                                .replace(/\s*\(Focus:[\s\S]*\)$/i, '')
                                .trim()
                              const lower = cleaned.toLowerCase()
                              if (!cleaned) return 'The step could not be completed on this page.'
                              if (lower.includes('timeout')) return 'The element took too long to respond or was not ready in time.'
                              if (lower.includes('not found')) return 'The expected button, link, or input could not be found on the page.'
                              if (lower.includes('captcha') || lower.includes('anti-bot')) return 'Blocked by a CAPTCHA or bot verification check.'
                              if (lower.includes('unsafe') || lower.includes('destructive')) return 'Skipped automatically because it looked like a payment or destructive action.'
                              if (lower.includes('empty')) return 'The page loaded with no visible content.'
                              return cleaned
                            })()
                            return (
                              <tr key={idx} className="hover:bg-slate-50/70 align-top">
                                <td className="py-3 px-4 font-semibold text-slate-700">#{s.step_number}</td>
                                <td className="py-3 px-3">
                                  <span className="badge-blue">{ACTION_LABELS[s.action] || s.action}</span>
                                </td>
                                <td className="py-3 px-3 space-y-1">
                                  <p className="font-medium text-slate-900 text-sm">{s.description}</p>
                                  {s.status !== 'passed' && (
                                    <p className="text-xs leading-relaxed text-red-700 bg-red-50 border border-red-200 rounded-md px-2 py-1">
                                      <AlertTriangle className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-red-600" />
                                      {friendlyFailure}
                                    </p>
                                  )}
                                </td>
                                <td className="py-3 px-3 font-mono text-[11px] text-indigo-600 break-all">
                                  {s.url}
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap space-y-1">
                                  <div>
                                    {s.status === 'passed' ? (
                                      <span className="badge-green inline-flex items-center gap-1">
                                        <CheckCircle2 className="w-3 h-3" /> Passed
                                      </span>
                                    ) : (
                                      <span className="badge-red inline-flex items-center gap-1">
                                        <XCircle className="w-3 h-3" /> Failed
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-400">
                                    {s.duration_ms && s.duration_ms >= 1000
                                      ? `${(s.duration_ms / 1000).toFixed(1)}s`
                                      : `${s.duration_ms ?? 0}ms`}
                                  </p>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })()}
    </div>
  )
}
