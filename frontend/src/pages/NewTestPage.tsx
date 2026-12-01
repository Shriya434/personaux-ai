import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  PlayCircle,
  Globe,
  CheckSquare,
  Square,
  Info,
  Camera,
  ShieldCheck,
  Sparkles,
  Clock,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  Wand2,
  Plus,
  Trash2,
  ShieldAlert,
} from 'lucide-react'
import { getJourneys, getPersonas, createTest, runTest, getDemoAppStatus, planJourney } from '../services/api'
import type { Journey, Persona, DemoStatusResponse, TargetMode, TestRun, PlannedStep, PlanJourneyResponse } from '../types'
import { LoadingState, ErrorBanner } from '../components/common/StateViews'
import { useToast } from '../components/common/ToastContext'

const DEMO_DEFAULT_URL = 'http://localhost:3001/'
const TIME_PRESETS = [60, 120, 300, 600]

export default function NewTestPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { showToast } = useToast()

  const [journeys, setJourneys] = useState<Journey[]>([])
  const [personas, setPersonas] = useState<Persona[]>([])
  const [demoStatus, setDemoStatus] = useState<DemoStatusResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [targetMode, setTargetMode] = useState<TargetMode>('demo')
  const [targetUrl, setTargetUrl] = useState(DEMO_DEFAULT_URL)
  const [selectedJourneyIds, setSelectedJourneyIds] = useState<number[]>([])
  const [selectedPersonaIds, setSelectedPersonaIds] = useState<number[]>([])
  const [uxIssueMode, setUxIssueMode] = useState(false)
  const [captureScreenshots, setCaptureScreenshots] = useState(true)
  const [runAccessibility, setRunAccessibility] = useState(true)
  const [runAiAnalysis, setRunAiAnalysis] = useState(true)
  const [maxExecutionSeconds, setMaxExecutionSeconds] = useState(120)
  const [maxSteps, setMaxSteps] = useState(10)
  const [testingGoal, setTestingGoal] = useState('')
  const [journeyDescription, setJourneyDescription] = useState('')
  const [plannedSteps, setPlannedSteps] = useState<PlannedStep[]>([])
  const [planResult, setPlanResult] = useState<PlanJourneyResponse | null>(null)
  const [planning, setPlanning] = useState(false)

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [createdRun, setCreatedRun] = useState<TestRun | null>(null)

  const loadFormOptions = () => {
    setLoading(true)
    setError(null)
    Promise.all([getJourneys(), getPersonas(), getDemoAppStatus().catch(() => null)])
      .then(([j, p, d]) => {
        setJourneys(j)
        setPersonas(p)
        setDemoStatus(d)
        if (j.length > 0) {
          setSelectedJourneyIds([j[0].id])
          setTargetUrl(j[0].start_url)
          setName(`${j[0].name} — UX Audit`)
        }
        const preselected = (location.state as { personaIds?: number[] } | null)?.personaIds
        if (preselected && preselected.length > 0) {
          setSelectedPersonaIds(preselected.filter(id => p.some(item => item.id === id)))
        } else if (p.length > 0) {
          setSelectedPersonaIds([p[0].id])
        }
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadFormOptions()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleModeChange = (mode: TargetMode) => {
    setTargetMode(mode)
    if (mode === 'demo') {
      const firstJourney = journeys.find(j => selectedJourneyIds.includes(j.id))
      setTargetUrl(firstJourney?.start_url || DEMO_DEFAULT_URL)
    } else {
      setUxIssueMode(false)
      if (targetUrl.startsWith('http://localhost:3001')) {
        setTargetUrl('https://')
      }
    }
  }

  const toggleJourney = (id: number) => {
    setSelectedJourneyIds(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
      if (targetMode === 'demo' && next.length > 0) {
        const first = journeys.find(j => j.id === next[0])
        if (first) setTargetUrl(first.start_url)
      }
      return next
    })
  }

  const togglePersona = (id: number) => {
    setSelectedPersonaIds(prev =>
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    )
  }

  const selectedJourneys = useMemo(
    () => journeys.filter(j => selectedJourneyIds.includes(j.id)),
    [journeys, selectedJourneyIds]
  )

  const selectedPersonas = useMemo(
    () => personas.filter(p => selectedPersonaIds.includes(p.id)),
    [personas, selectedPersonaIds]
  )

  const totalStepsEstimate = useMemo(() => {
    if (targetMode === 'custom') {
      const stepsCount = plannedSteps.length > 0 ? plannedSteps.length : Math.min(5, maxSteps)
      return stepsCount * selectedPersonas.length
    }
    const stepsPerPersona = selectedJourneys.reduce((acc, j) => acc + (j.steps?.length || 0), 0)
    return stepsPerPersona * selectedPersonas.length
  }, [targetMode, plannedSteps, maxSteps, selectedJourneys, selectedPersonas])

  const handleInspectAndPlan = async () => {
    try {
      const parsed = new URL(targetUrl.trim())
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        showToast('Enter a valid http:// or https:// URL first', 'error')
        return
      }
    } catch {
      showToast('Enter a valid website URL first (e.g. https://example.com)', 'error')
      return
    }
    setPlanning(true)
    try {
      const res = await planJourney({
        target_url: targetUrl.trim(),
        target_mode: targetMode,
        testing_goal: testingGoal.trim() || undefined,
        journey_description: journeyDescription.trim() || undefined,
        max_steps: Math.min(maxSteps, 20),
      })
      setPlanResult(res)
      setPlannedSteps(res.planned_steps || [])
      if (!name.trim() || name.endsWith('— UX Audit')) {
        setName(`${res.website_title.slice(0, 50)} — UX Audit`)
      }
      showToast(`Inspected "${res.website_title}" (${res.planned_steps.length} steps planned)`, 'success')
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setPlanning(false)
    }
  }

  const validate = (): boolean => {
    const errs: Record<string, string> = {}
    if (!name.trim()) {
      errs.name = 'Test run name is required.'
    } else if (name.trim().length > 200) {
      errs.name = 'Test name must be 200 characters or fewer.'
    }

    try {
      const parsed = new URL(targetUrl.trim())
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        errs.targetUrl = 'URL must start with http:// or https://'
      }
    } catch {
      errs.targetUrl = 'Enter a valid URL (e.g. http://localhost:3001/ or https://example.com).'
    }

    if (targetMode === 'demo' && selectedJourneys.length === 0) {
      errs.journeys = 'Select at least one user journey.'
    }
    if (selectedPersonas.length === 0) {
      errs.personas = 'Select at least one AI persona.'
    }
    if (!Number.isFinite(maxExecutionSeconds) || maxExecutionSeconds < 15 || maxExecutionSeconds > 1800) {
      errs.maxTime = 'Maximum execution time must be between 15 and 1800 seconds.'
    }

    setValidationErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) {
      showToast('Please fix the highlighted configuration errors', 'error')
      return
    }
    setSubmitting(true)
    try {
      const created = await createTest({
        name: name.trim(),
        target_url: targetUrl.trim(),
        journey_id: targetMode === 'demo' ? selectedJourneyIds[0] : undefined,
        journey_ids: targetMode === 'demo' ? selectedJourneyIds : [],
        persona_ids: selectedPersonaIds,
        target_mode: targetMode,
        ux_issue_mode: targetMode === 'demo' ? uxIssueMode : false,
        capture_screenshots: captureScreenshots,
        run_accessibility: runAccessibility,
        run_ai_analysis: runAiAnalysis,
        max_execution_seconds: maxExecutionSeconds,
        max_steps: maxSteps,
        testing_goal: testingGoal.trim() || undefined,
        journey_description: journeyDescription.trim() || undefined,
        journey_steps: targetMode === 'custom' && plannedSteps.length > 0 ? JSON.stringify(plannedSteps) : undefined,
      })
      setCreatedRun(created)
      showToast(`Test run "${created.name}" created with status: ${created.status}`, 'success')
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <LoadingState message="Loading journeys and personas…" />
  if (error) return <ErrorBanner message={error} onRetry={loadFormOptions} />

  if (createdRun) {
    return (
      <div className="max-w-3xl space-y-6">
        <div className="card border-emerald-200 bg-emerald-50/50 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h1 className="text-xl font-bold text-slate-900">Test Run Created</h1>
              <p className="text-sm text-slate-600 mt-1">
                Your test configuration has been stored in SQLite and is queued with initial status{' '}
                <span className="badge-gray uppercase">{createdRun.status}</span>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm bg-white p-4 rounded-xl border border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Run ID</p>
              <p className="font-mono font-semibold text-slate-900">#{createdRun.id}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Initial Status</p>
              <p className="font-semibold text-indigo-600 uppercase">{createdRun.status}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Persona Runs</p>
              <p className="font-semibold text-slate-900">{createdRun.persona_runs?.length ?? 0}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Planned Steps</p>
              <p className="font-semibold text-slate-900">{createdRun.total_steps}</p>
            </div>
          </div>

          <div className="text-xs text-slate-600 space-y-1">
            <p><strong>Test Name:</strong> {createdRun.name}</p>
            <p><strong>Target URL:</strong> {createdRun.target_url} ({createdRun.target_mode || targetMode} mode)</p>
            <p>
              <strong>Options:</strong>{' '}
              Screenshots {createdRun.capture_screenshots ? 'ON' : 'OFF'} •{' '}
              Accessibility {createdRun.run_accessibility ? 'ON' : 'OFF'} •{' '}
              AI Analysis {createdRun.run_ai_analysis ? 'ON' : 'OFF'} •{' '}
              Max Time {createdRun.max_execution_seconds ?? maxExecutionSeconds}s
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={async () => {
                try {
                  await runTest(createdRun.id)
                  navigate(`/test-runs/${createdRun.id}/live`)
                } catch (err) {
                  showToast((err as Error).message, 'error')
                }
              }}
              className="btn-primary"
            >
              <PlayCircle className="w-4 h-4" /> Launch Browser Execution
            </button>
            <button onClick={() => navigate('/test-runs')} className="btn-secondary">
              View All Test Runs <ArrowRight className="w-4 h-4" />
            </button>
            <button onClick={() => setCreatedRun(null)} className="btn-secondary">
              Configure Another Test
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Configure New Test Run</h1>
        <p className="text-sm text-slate-500 mt-1">
          Select target mode, journeys, AI personas, and execution options before starting.
        </p>
      </div>

      {demoStatus && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Globe className="w-5 h-5 text-indigo-600 shrink-0" />
            <div className="text-sm">
              <p className="font-medium text-slate-900">
                ShopEasy Demo App: {demoStatus.reachable ? 'Online' : 'Offline'}
              </p>
              <p className="text-xs text-slate-600">{demoStatus.url}</p>
            </div>
          </div>
          <span className={demoStatus.reachable ? 'badge-green' : 'badge-red'}>
            {demoStatus.reachable ? `HTTP ${demoStatus.status_code}` : 'Unreachable'}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 columns: Configuration controls */}
        <div className="lg:col-span-2 card space-y-6">
          {/* Target Mode Switch */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">Target Mode</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleModeChange('demo')}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  targetMode === 'demo'
                    ? 'border-indigo-600 bg-indigo-50/70'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">Demo Website</p>
                <p className="text-xs text-slate-500">Test ShopEasy with optional UX Issue Mode</p>
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('custom')}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  targetMode === 'custom'
                    ? 'border-indigo-600 bg-indigo-50/70'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">Test My Website</p>
                <p className="text-xs text-slate-500">Test any permitted HTTP/HTTPS website</p>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Test Name *</label>
              <input
                type="text"
                className="input-field"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Checkout Flow Audit"
              />
              {validationErrors.name && (
                <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.name}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Website URL *</label>
              <input
                type="text"
                className="input-field"
                value={targetUrl}
                onChange={e => {
                  const val = e.target.value
                  setTargetUrl(val)
                  const lower = val.trim().toLowerCase()
                  if (lower && !lower.includes('localhost:3001') && !lower.includes('127.0.0.1:3001')) {
                    if (targetMode !== 'custom') {
                      setTargetMode('custom')
                      setUxIssueMode(false)
                      if (name.endsWith('— UX Audit')) {
                        setName('External Website — UX Audit')
                      }
                    }
                  }
                }}
                placeholder="https://example.com or http://localhost:3001/"
              />
              {validationErrors.targetUrl && (
                <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.targetUrl}
                </p>
              )}
            </div>
          </div>

          {targetMode === 'demo' ? (
            /* Multi-Journey Selection (Demo Mode) */
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-700">
                  Select Journeys ({selectedJourneyIds.length} selected) *
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedJourneyIds(
                      selectedJourneyIds.length === journeys.length ? [] : journeys.map(j => j.id)
                    )
                  }
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  {selectedJourneyIds.length === journeys.length ? 'Deselect All' : 'Select All'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {journeys.map(j => {
                  const checked = selectedJourneyIds.includes(j.id)
                  return (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => toggleJourney(j.id)}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors ${
                        checked
                          ? 'border-indigo-600 bg-indigo-50/60'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{j.name}</p>
                        <p className="text-xs text-slate-500">{j.steps?.length ?? 0} steps</p>
                      </div>
                    </button>
                  )
                })}
              </div>
              {validationErrors.journeys && (
                <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.journeys}
                </p>
              )}
            </div>
          ) : (
            /* Universal Website Goal & Editable AI Journey Plan (Test My Website) */
            <div className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/30 p-4">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 flex items-start gap-2 text-xs text-slate-700">
                <ShieldAlert className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  Enter any HTTP/HTTPS website (external or local). The agent checks whether the site is <strong>Testable</strong> or <strong>Not Testable</strong> (e.g., CAPTCHA/bot-blocked) and never performs real payments, destructive actions, or CAPTCHA bypasses.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Testing Goal (Optional — Natural Language)</label>
                <input
                  type="text"
                  className="input-field"
                  value={testingGoal}
                  onChange={e => setTestingGoal(e.target.value)}
                  placeholder="Leave blank to auto-suggest from website, or e.g. 'Search for a product'"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Journey Description (Optional)</label>
                <textarea
                  rows={2}
                  className="input-field"
                  value={journeyDescription}
                  onChange={e => setJourneyDescription(e.target.value)}
                  placeholder="Describe any specific path, sections, or edge cases to evaluate…"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleInspectAndPlan}
                  disabled={planning}
                  className="btn-secondary"
                >
                  <Wand2 className="w-4 h-4 text-indigo-600" />
                  {planning ? 'Inspecting Website…' : 'Inspect Website & Generate Plan'}
                </button>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span>Max Steps:</span>
                  <input
                    type="number"
                    min={3}
                    max={30}
                    value={maxSteps}
                    onChange={e => setMaxSteps(Number(e.target.value))}
                    className="input-field w-20 py-1 text-xs"
                  />
                </div>
              </div>

              {planResult && (
                <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{planResult.website_title}</span>
                      <span className="badge-indigo">{planResult.detected_purpose}</span>
                      <span className={planResult.testable ? 'badge-green' : 'badge-red'}>
                        {planResult.testable ? 'Testable' : 'Not Testable'}
                      </span>
                    </div>
                    <span className="text-slate-400">Planner: {planResult.planner_engine}</span>
                  </div>
                  {planResult.testability_reason && (
                    <p className={`text-xs ${planResult.testable ? 'text-emerald-700' : 'text-red-700 font-medium'}`}>
                      {planResult.testability_reason}
                    </p>
                  )}

                  {planResult.suggested_goals.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {planResult.suggested_goals.map((g, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setTestingGoal(g)}
                          className="text-[11px] px-2.5 py-1 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">Editable Journey Plan ({plannedSteps.length} steps)</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPlannedSteps(prev => [
                            ...prev,
                            { step: prev.length + 1, action: 'verify', description: 'Verify page state', target_text: '' },
                          ])
                        }
                        className="text-xs text-indigo-600 font-medium flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Step
                      </button>
                    </div>
                    {plannedSteps.map((st, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <span className="col-span-1 text-xs font-mono text-slate-500 text-center">#{idx + 1}</span>
                        <select
                          className="col-span-3 input-field py-1 text-xs"
                          value={st.action}
                          onChange={e =>
                            setPlannedSteps(prev =>
                              prev.map((item, i) => (i === idx ? { ...item, action: e.target.value as PlannedStep['action'] } : item))
                            )
                          }
                        >
                          <option value="navigate">navigate</option>
                          <option value="fill">fill</option>
                          <option value="click">click</option>
                          <option value="verify">verify</option>
                        </select>
                        <input
                          type="text"
                          className="col-span-7 input-field py-1 text-xs"
                          value={st.description}
                          onChange={e =>
                            setPlannedSteps(prev =>
                              prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item))
                            )
                          }
                        />
                        <button
                          type="button"
                          onClick={() => setPlannedSteps(prev => prev.filter((_, i) => i !== idx))}
                          className="col-span-1 text-slate-400 hover:text-red-600 flex justify-center"
                          title="Remove step"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Multi-Persona Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">
                Select Personas ({selectedPersonaIds.length} selected) *
              </label>
              <button
                type="button"
                onClick={() =>
                  setSelectedPersonaIds(
                    selectedPersonaIds.length === personas.length ? [] : personas.map(p => p.id)
                  )
                }
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                {selectedPersonaIds.length === personas.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {personas.map(p => {
                const checked = selectedPersonaIds.includes(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePersona(p.id)}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors ${
                      checked
                        ? 'border-indigo-600 bg-indigo-50/60'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        {p.avatar_emoji} {p.name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {p.tech_savviness} tech • {p.difficulty_level || 'medium'} difficulty
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
            {validationErrors.personas && (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.personas}
              </p>
            )}
          </div>

          {/* Testing Toggles */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">Execution Options</label>

            {targetMode === 'demo' && (
              <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Demo App UX Issue Mode</p>
                  <p className="text-xs text-slate-500">Test ShopEasy with intentional usability & contrast bugs enabled.</p>
                </div>
                <input
                  type="checkbox"
                  checked={uxIssueMode}
                  onChange={e => setUxIssueMode(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </label>
            )}

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <Camera className="w-4 h-4 text-indigo-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Screenshot Capture</p>
                  <p className="text-xs text-slate-500">Capture step-by-step screenshots for visual journey replay.</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={captureScreenshots}
                onChange={e => setCaptureScreenshots(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Accessibility Testing (axe-core)</p>
                  <p className="text-xs text-slate-500">Run WCAG accessibility audits on visited pages.</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={runAccessibility}
                onChange={e => setRunAccessibility(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">AI Analysis (Gemini)</p>
                  <p className="text-xs text-slate-500">Generate persona-specific friction explanations and suggested fixes.</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={runAiAnalysis}
                onChange={e => setRunAiAnalysis(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
            </label>
          </div>

          {/* Max Execution Time */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" /> Maximum Execution Time (seconds) *
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={15}
                max={1800}
                value={maxExecutionSeconds}
                onChange={e => setMaxExecutionSeconds(Number(e.target.value))}
                className="input-field w-32"
              />
              {TIME_PRESETS.map(sec => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setMaxExecutionSeconds(sec)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                    maxExecutionSeconds === sec
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
            {validationErrors.maxTime && (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.maxTime}
              </p>
            )}
          </div>
        </div>

        {/* Right column: Configuration Summary & Start Test */}
        <div className="card space-y-4 lg:sticky lg:top-6">
          <h2 className="text-base font-bold text-slate-900">Configuration Summary</h2>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Test Name</span>
              <span className="font-medium text-slate-900 text-right truncate max-w-[160px]">
                {name.trim() || '—'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Mode</span>
              <span className="badge-indigo uppercase">{targetMode}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Target URL</span>
              <span className="text-xs text-indigo-600 truncate max-w-[170px]">{targetUrl || '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Journeys</span>
              <span className="font-medium text-slate-900">{selectedJourneys.length}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Personas</span>
              <span className="font-medium text-slate-900">{selectedPersonas.length}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Estimated Steps</span>
              <span className="font-medium text-slate-900">{totalStepsEstimate}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Max Time</span>
              <span className="font-medium text-slate-900">{maxExecutionSeconds}s</span>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3 flex flex-wrap gap-1.5">
            <span className={captureScreenshots ? 'badge-green' : 'badge-gray'}>
              Screenshots: {captureScreenshots ? 'ON' : 'OFF'}
            </span>
            <span className={runAccessibility ? 'badge-green' : 'badge-gray'}>
              A11y: {runAccessibility ? 'ON' : 'OFF'}
            </span>
            <span className={runAiAnalysis ? 'badge-green' : 'badge-gray'}>
              AI: {runAiAnalysis ? 'ON' : 'OFF'}
            </span>
            {targetMode === 'demo' && (
              <span className={uxIssueMode ? 'badge-red' : 'badge-blue'}>
                Issue Mode: {uxIssueMode ? 'ON' : 'OFF'}
              </span>
            )}
          </div>

          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 flex items-start gap-2 text-xs text-amber-800">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Clicking <strong>Start Test</strong> stores this configuration in SQLite with initial status{' '}
              <strong>pending</strong>.
            </span>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full justify-center">
            <PlayCircle className="w-4 h-4" />
            {submitting ? 'Starting Test…' : 'Start Test'}
          </button>
          <button type="button" onClick={() => navigate('/test-runs')} className="btn-secondary w-full justify-center">
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
