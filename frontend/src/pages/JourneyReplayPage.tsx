import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Globe,
  User,
  FileBarChart2,
} from 'lucide-react'
import { getTest, getPersonas } from '../services/api'
import type { TestRun, Persona, PersonaRun, JourneyStep } from '../types'
import { LoadingState, ErrorBanner, EmptyState } from '../components/common/StateViews'

const STATUS_BADGES: Record<string, string> = {
  pending: 'badge-gray',
  running: 'badge-indigo',
  completed: 'badge-green',
  partially_completed: 'badge-yellow',
  failed: 'badge-red',
  abandoned: 'badge-orange',
  cancelled: 'badge-gray',
}

export default function JourneyReplayPage() {
  const { id } = useParams<{ id: string }>()
  const testRunId = Number(id)

  const [testRun, setTestRun] = useState<TestRun | null>(null)
  const [personasMap, setPersonasMap] = useState<Record<number, Persona>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedPersonaRunId, setSelectedPersonaRunId] = useState<number | null>(null)
  const [selectedStepIdx, setSelectedStepIdx] = useState<number>(0)
  const [failedOnly, setFailedOnly] = useState(false)
  const [fullscreenShot, setFullscreenShot] = useState<string | null>(null)

  const loadReplay = () => {
    if (!testRunId) return
    setLoading(true)
    setError(null)
    Promise.all([getTest(testRunId), getPersonas()])
      .then(([tr, pList]) => {
        const pMap: Record<number, Persona> = {}
        pList.forEach(p => {
          pMap[p.id] = p
        })
        setPersonasMap(pMap)
        setTestRun(tr)
        if (tr.persona_runs && tr.persona_runs.length > 0) {
          setSelectedPersonaRunId(tr.persona_runs[0].id)
          setSelectedStepIdx(0)
        }
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadReplay()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testRunId])

  const activePersonaRun: PersonaRun | undefined = useMemo(() => {
    return testRun?.persona_runs?.find(pr => pr.id === selectedPersonaRunId) || testRun?.persona_runs?.[0]
  }, [testRun, selectedPersonaRunId])

  const activePersona: Persona | undefined = activePersonaRun
    ? personasMap[activePersonaRun.persona_id]
    : undefined

  const visibleSteps: JourneyStep[] = useMemo(() => {
    const steps = activePersonaRun?.journey_steps || []
    return failedOnly ? steps.filter(s => s.status === 'failed') : steps
  }, [activePersonaRun, failedOnly])

  const currentStep: JourneyStep | undefined = visibleSteps[selectedStepIdx] || visibleSteps[0]

  const handleSelectPersonaRun = (prId: number) => {
    setSelectedPersonaRunId(prId)
    setSelectedStepIdx(0)
  }

  const handleToggleFailedOnly = (checked: boolean) => {
    setFailedOnly(checked)
    setSelectedStepIdx(0)
  }

  if (loading) return <LoadingState message="Loading journey replay…" />
  if (error || !testRun) return <ErrorBanner message={error || 'Test run not found'} onRetry={loadReplay} />

  const totalFailedInRun = (activePersonaRun?.journey_steps || []).filter(s => s.status === 'failed').length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/test-runs" className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">Journey Replay: {testRun.name}</h1>
              <span className={`${STATUS_BADGES[testRun.status] || 'badge-gray'} uppercase`}>{testRun.status}</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Run #{testRun.id} • {testRun.target_url} • {testRun.completed_steps}/{testRun.total_steps} steps recorded
            </p>
          </div>
        </div>

        <Link to={`/findings?test_run_id=${testRun.id}`} className="btn-secondary">
          <FileBarChart2 className="w-4 h-4" /> View Findings Report
        </Link>
      </div>

      {/* Persona Switcher */}
      {testRun.persona_runs && testRun.persona_runs.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {testRun.persona_runs.map(pr => {
            const p = personasMap[pr.persona_id]
            const active = pr.id === activePersonaRun?.id
            return (
              <button
                key={pr.id}
                type="button"
                onClick={() => handleSelectPersonaRun(pr.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
                  active
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{p?.avatar_emoji || '👤'}</span>
                <span>{p?.name || `Persona #${pr.persona_id}`}</span>
                <span className={STATUS_BADGES[pr.status] || 'badge-gray'}>{pr.status}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Persona Details Card */}
      {activePersonaRun && (
        <div className="card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center text-2xl shrink-0">
              {activePersona?.avatar_emoji || '👤'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold text-slate-900">{activePersona?.name || `Persona #${activePersonaRun.persona_id}`}</h2>
                {activePersona?.tech_savviness && <span className="badge-indigo">{activePersona.tech_savviness} tech</span>}
                {activePersona?.difficulty_level && <span className="badge-blue">{activePersona.difficulty_level} difficulty</span>}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {activePersona?.occupation || 'User'} {activePersona?.age ? `• ${activePersona.age} yrs` : ''}
                {activePersona?.testing_focus ? ` • Focus: ${activePersona.testing_focus}` : ''}
              </p>
              {activePersona?.goals && (
                <p className="text-xs text-slate-600 mt-1"><strong>Goal:</strong> {activePersona.goals}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0 text-center">
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-[11px] text-slate-500">UX Score</p>
              <p className="text-base font-bold text-indigo-600">{activePersonaRun.ux_score ?? '—'}</p>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-[11px] text-slate-500">A11y Score</p>
              <p className="text-base font-bold text-emerald-600">{activePersonaRun.accessibility_score ?? '—'}</p>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-[11px] text-slate-500">Steps</p>
              <p className="text-base font-bold text-slate-900">{activePersonaRun.completed_steps}/{activePersonaRun.total_steps}</p>
            </div>
          </div>
        </div>
      )}

      {/* Main Replay Layout */}
      {visibleSteps.length === 0 ? (
        <EmptyState
          icon={<User className="w-6 h-6" />}
          title={failedOnly ? 'No failed steps in this persona run' : 'No journey steps recorded'}
          description={failedOnly ? 'All recorded steps passed for this persona.' : 'Run browser execution first to record steps and screenshots.'}
          action={
            failedOnly ? (
              <button onClick={() => handleToggleFailedOnly(false)} className="btn-secondary">
                Show All Steps
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Timeline */}
          <div className="lg:col-span-4 card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Step Timeline ({visibleSteps.length})</h3>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={failedOnly}
                  onChange={e => handleToggleFailedOnly(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Failed only ({totalFailedInRun})
              </label>
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {visibleSteps.map((s, idx) => {
                const isActive = idx === selectedStepIdx
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedStepIdx(idx)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      isActive
                        ? 'border-indigo-600 bg-indigo-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-600 uppercase">
                        Step {s.step_number} • {s.action}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {s.friction_detected ? (
                          <span title="UX friction detected">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                          </span>
                        ) : null}
                        {s.status === 'passed' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-600" />
                        )}
                      </div>
                    </div>
                    <p className="text-xs font-medium text-slate-900 mt-1 line-clamp-2">{s.description}</p>
                    <p className="text-[11px] text-slate-400 mt-1 truncate">{s.duration_ms ?? 0}ms • {s.url}</p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Right Step Inspector + Screenshot */}
          {currentStep && (
            <div className="lg:col-span-8 card space-y-5">
              {/* Navigation Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="badge-indigo uppercase">Step {currentStep.step_number}</span>
                    <span className="badge-blue uppercase">{currentStep.action}</span>
                    <span className={currentStep.status === 'passed' ? 'badge-green' : 'badge-red'}>
                      {currentStep.status}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-slate-900 mt-1">{currentStep.description}</h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedStepIdx(i => Math.max(0, i - 1))}
                    disabled={selectedStepIdx <= 0}
                    className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <span className="text-xs text-slate-500 font-medium">
                    {selectedStepIdx + 1} / {visibleSteps.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedStepIdx(i => Math.min(visibleSteps.length - 1, i + 1))}
                    disabled={selectedStepIdx >= visibleSteps.length - 1}
                    className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-40"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Screenshot Viewer */}
              {currentStep.screenshot_path ? (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group">
                  <img
                    src={currentStep.screenshot_path}
                    alt={`Step ${currentStep.step_number} screenshot`}
                    className="w-full max-h-[420px] object-contain bg-slate-900/5"
                  />
                  <button
                    type="button"
                    onClick={() => setFullscreenShot(currentStep.screenshot_path || null)}
                    className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-slate-900/75 text-white text-xs font-medium flex items-center gap-1.5 hover:bg-slate-900"
                  >
                    <Maximize2 className="w-3.5 h-3.5" /> Full Size
                  </button>
                </div>
              ) : (
                <div className="h-52 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
                  No screenshot captured for this step.
                </div>
              )}

              {/* Step Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-slate-500 flex items-center gap-1"><Globe className="w-3.5 h-3.5" /> Page URL</p>
                  <p className="font-mono text-indigo-600 mt-1 break-all">{currentStep.url || '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-slate-500 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Duration</p>
                  <p className="font-semibold text-slate-900 mt-1">{currentStep.duration_ms ?? 0} ms</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-slate-500">Target Selector</p>
                  <p className="font-mono text-slate-700 mt-1 break-all">{currentStep.target_selector || 'Auto / Page-level'}</p>
                </div>
              </div>

              {/* AI Observation */}
              {currentStep.ai_thought && (
                <div className={`rounded-xl p-4 border ${currentStep.friction_detected ? 'bg-amber-50 border-amber-200' : 'bg-indigo-50/60 border-indigo-200'}`}>
                  <h4 className={`text-xs font-semibold uppercase ${currentStep.friction_detected ? 'text-amber-800' : 'text-indigo-800'}`}>
                    AI Persona Observation
                  </h4>
                  <p className={`text-sm mt-1 ${currentStep.friction_detected ? 'text-amber-900' : 'text-indigo-950'}`}>
                    {currentStep.ai_thought}
                  </p>
                </div>
              )}

              {/* Error if present */}
              {currentStep.error_message && (
                <div className="rounded-xl p-4 bg-red-50 border border-red-200">
                  <h4 className="text-xs font-semibold uppercase text-red-800">Recorded Interaction Error</h4>
                  <p className="text-xs font-mono text-red-900 mt-1 break-all">{currentStep.error_message}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Full-Size Screenshot Lightbox */}
      {fullscreenShot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/85 backdrop-blur-sm p-4">
          <div className="relative max-w-6xl w-full max-h-[92vh] flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => setFullscreenShot(null)}
              aria-label="Close full size screenshot"
              className="p-2 rounded-lg bg-white/90 text-slate-800 hover:bg-white"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={fullscreenShot}
              alt="Full size step screenshot"
              className="w-full max-h-[85vh] object-contain rounded-xl border border-slate-700 bg-black"
            />
          </div>
        </div>
      )}
    </div>
  )
}
