import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle,
  XCircle,
  Wrench,
  Eye,
  X,
  Maximize2,
  ArrowUpDown,
  RotateCcw,
  Download,
  FileSpreadsheet,
  FileText,
  Clock,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts'
import { getFindings, getTests, getPersonas, getJourneys, reviewFinding, getCsvExportUrl, getPdfExportUrl } from '../services/api'
import { SEVERITY_COLORS, type Finding, type FindingStatus, type TestRun, type Persona, type Journey } from '../types'
import { LoadingState, ErrorBanner, EmptyState } from '../components/common/StateViews'
import { useToast } from '../components/common/ToastContext'

const SEVERITY_RANK: Record<string, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
  info: 0,
}

const SEVERITY_BAR_COLORS: Record<string, string> = {
  Critical: '#dc2626',
  High: '#ea580c',
  Medium: '#d97706',
  Low: '#2563eb',
}

const REVIEW_STATUS_LABELS: Record<string, string> = {
  open: 'Pending Review',
  accepted: 'Accepted',
  rejected: 'Rejected',
  fixed: 'Resolved',
}

const REVIEW_STATUS_BADGE: Record<string, string> = {
  open: 'badge-yellow',
  accepted: 'badge-green',
  rejected: 'badge-red',
  fixed: 'badge-indigo',
}

export default function FindingsPage() {
  const [searchParams] = useSearchParams()
  const { showToast } = useToast()

  const [findings, setFindings] = useState<Finding[]>([])
  const [tests, setTests] = useState<TestRun[]>([])
  const [personas, setPersonas] = useState<Persona[]>([])
  const [journeys, setJourneys] = useState<Journey[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters & Sorting
  const [testRunFilter, setTestRunFilter] = useState<string>(searchParams.get('test_run_id') || '')
  const [severityFilter, setSeverityFilter] = useState<string>('')
  const [categoryFilter, setCategoryFilter] = useState<string>('')
  const [personaFilter, setPersonaFilter] = useState<string>('')
  const [journeyFilter, setJourneyFilter] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [accessibilityOnly, setAccessibilityOnly] = useState(false)
  const [sortBy, setSortBy] = useState<string>('severity-desc')

  // Modals
  const [selected, setSelected] = useState<Finding | null>(null)
  const [fullscreenShot, setFullscreenShot] = useState<string | null>(null)
  const [comment, setComment] = useState('')
  const [reviewing, setReviewing] = useState(false)

  const loadData = () => {
    setLoading(true)
    setError(null)
    Promise.all([
      getFindings({ test_run_id: testRunFilter ? Number(testRunFilter) : undefined }),
      getTests(),
      getPersonas(),
      getJourneys(),
    ])
      .then(([f, t, p, j]) => {
        setFindings(f)
        setTests(t)
        setPersonas(p)
        setJourneys(j)
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testRunFilter])

  const uniqueCategories = useMemo(() => {
    const s = new Set<string>()
    findings.forEach(f => {
      if (f.category) s.add(f.category)
    })
    return Array.from(s).sort()
  }, [findings])

  const uniquePersonas = useMemo(() => {
    const s = new Set<string>()
    findings.forEach(f => {
      if (f.persona_name) s.add(f.persona_name)
    })
    return Array.from(s).sort()
  }, [findings])

  const uniqueJourneys = useMemo(() => {
    const s = new Set<string>()
    findings.forEach(f => {
      if (f.journey_name) s.add(f.journey_name)
    })
    return Array.from(s).sort()
  }, [findings])

  const filteredAndSorted = useMemo(() => {
    const filtered = findings.filter(f => {
      if (severityFilter && f.severity !== severityFilter) return false
      if (categoryFilter && f.category !== categoryFilter) return false
      if (personaFilter && f.persona_name !== personaFilter) return false
      if (journeyFilter && f.journey_name !== journeyFilter) return false
      if (statusFilter && f.status !== statusFilter) return false
      if (accessibilityOnly && f.finding_type !== 'accessibility' && f.category !== 'Accessibility') return false
      return true
    })

    return [...filtered].sort((a, b) => {
      if (sortBy === 'severity-desc') {
        return (SEVERITY_RANK[b.severity || 'info'] ?? 0) - (SEVERITY_RANK[a.severity || 'info'] ?? 0)
      }
      if (sortBy === 'severity-asc') {
        return (SEVERITY_RANK[a.severity || 'info'] ?? 0) - (SEVERITY_RANK[b.severity || 'info'] ?? 0)
      }
      if (sortBy === 'confidence-desc') {
        return (b.confidence_score ?? 0) - (a.confidence_score ?? 0)
      }
      return (a.confidence_score ?? 0) - (b.confidence_score ?? 0)
    })
  }, [findings, severityFilter, categoryFilter, personaFilter, journeyFilter, statusFilter, accessibilityOnly, sortBy])

  const summaryStats = useMemo(() => {
    const sevCounts = { critical: 0, high: 0, medium: 0, low: 0 }
    let a11yCount = 0
    const affectedPersonas = new Set<string>()
    const affectedJourneys = new Set<string>()

    findings.forEach(f => {
      const s = (f.severity || 'medium').toLowerCase()
      if (s in sevCounts) sevCounts[s as keyof typeof sevCounts]++
      if (f.finding_type === 'accessibility' || f.category === 'Accessibility') a11yCount++
      if (f.persona_name) affectedPersonas.add(f.persona_name)
      if (f.journey_name) affectedJourneys.add(f.journey_name)
    })

    const relevantTests = testRunFilter ? tests.filter(t => t.id === Number(testRunFilter)) : tests
    const completedRuns = relevantTests.filter(t => t.status === 'completed').length
    const completionRate = relevantTests.length > 0 ? Math.round((completedRuns / relevantTests.length) * 100) : 0

    const reviewCounts = { open: 0, accepted: 0, rejected: 0, fixed: 0 }
    findings.forEach(f => {
      const st = (f.status || 'open').toLowerCase()
      if (st in reviewCounts) reviewCounts[st as keyof typeof reviewCounts]++
    })

    return {
      total: findings.length,
      ...sevCounts,
      a11yCount,
      affectedPersonas: affectedPersonas.size,
      affectedJourneys: affectedJourneys.size,
      completionRate,
      reviewCounts,
    }
  }, [findings, tests, testRunFilter])

  const severityChartData = useMemo(() => [
    { name: 'Critical', count: summaryStats.critical },
    { name: 'High', count: summaryStats.high },
    { name: 'Medium', count: summaryStats.medium },
    { name: 'Low', count: summaryStats.low },
  ], [summaryStats])

  const categoryChartData = useMemo(() => {
    const counts: Record<string, number> = {}
    findings.forEach(f => {
      const c = f.category || 'Interaction'
      counts[c] = (counts[c] || 0) + 1
    })
    return Object.entries(counts).map(([name, count]) => ({ name, count }))
  }, [findings])

  const personaChartData = useMemo(() => {
    const counts: Record<string, number> = {}
    personas.forEach(p => {
      counts[p.name] = 0
    })
    findings.forEach(f => {
      const pName = f.persona_name || 'Unassigned'
      counts[pName] = (counts[pName] || 0) + 1
    })
    return Object.entries(counts).map(([name, count]) => ({
      name: name.length > 13 ? `${name.slice(0, 13)}…` : name,
      findings: count,
    }))
  }, [findings, personas])

  const journeySuccessData = useMemo(() => {
    return journeys.map(j => {
      const matching = tests.filter(t => t.journey_id === j.id || (t.journey_ids || []).includes(j.id))
      const passed = matching.filter(t => t.status === 'completed').length
      const rate = matching.length > 0 ? Math.round((passed / matching.length) * 100) : 0
      return {
        name: j.name.length > 15 ? `${j.name.slice(0, 15)}…` : j.name,
        rate,
      }
    })
  }, [journeys, tests])

  const handleReview = async (findingId: number, decision: FindingStatus) => {
    setReviewing(true)
    try {
      const updated = await reviewFinding(findingId, {
        decision,
        reviewer_name: 'UX Lead',
        comment: comment.trim() || undefined,
      })
      showToast(`Finding marked as "${REVIEW_STATUS_LABELS[decision] || decision}"`, 'success')
      setComment('')
      setSelected(updated)
      loadData()
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setReviewing(false)
    }
  }

  if (loading) return <LoadingState message="Loading UX findings report…" />
  if (error) return <ErrorBanner message={error} onRetry={loadData} />

  const summaryCards = [
    { label: 'Total Findings', value: summaryStats.total, color: 'text-slate-900' },
    { label: 'Critical', value: summaryStats.critical, color: 'text-red-600' },
    { label: 'High', value: summaryStats.high, color: 'text-orange-600' },
    { label: 'Medium', value: summaryStats.medium, color: 'text-amber-600' },
    { label: 'Low', value: summaryStats.low, color: 'text-blue-600' },
    { label: 'Accessibility', value: summaryStats.a11yCount, color: 'text-indigo-600' },
    { label: 'Affected Personas', value: summaryStats.affectedPersonas, color: 'text-violet-600' },
    { label: 'Affected Journeys', value: summaryStats.affectedJourneys, color: 'text-cyan-700' },
    { label: 'Journey Completion', value: `${summaryStats.completionRate}%`, color: 'text-emerald-600' },
  ]

  const pdfRunId = testRunFilter ? Number(testRunFilter) : tests[0]?.id

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">UX Findings Report & Review</h1>
          <p className="text-sm text-slate-500 mt-1">
            Evidence-backed usability and accessibility report across personas, journeys, and test runs.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={getCsvExportUrl(testRunFilter ? Number(testRunFilter) : undefined)}
            download
            className="btn-secondary"
          >
            <FileSpreadsheet className="w-4 h-4" /> Export CSV
          </a>
          {pdfRunId ? (
            <a href={getPdfExportUrl(pdfRunId)} download className="btn-primary">
              <FileText className="w-4 h-4" /> Export PDF {testRunFilter ? `(#${pdfRunId})` : `(Run #${pdfRunId})`}
            </a>
          ) : (
            <button disabled className="btn-primary opacity-50 cursor-not-allowed">
              <Download className="w-4 h-4" /> Export PDF
            </button>
          )}
        </div>
      </div>

      {/* Review Summary Bar */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-4 bg-slate-50/70">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Review Workflow Summary</h2>
          <p className="text-xs text-slate-500 mt-0.5">Click any finding to accept, reject, resolve, or reopen with comments.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'open' ? '' : 'open')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${statusFilter === 'open' ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
          >
            Pending Review: <span className="font-bold">{summaryStats.reviewCounts.open}</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'accepted' ? '' : 'accepted')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${statusFilter === 'accepted' ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
          >
            Accepted: <span className="font-bold text-emerald-700">{summaryStats.reviewCounts.accepted}</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'rejected' ? '' : 'rejected')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${statusFilter === 'rejected' ? 'border-red-500 bg-red-50 text-red-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
          >
            Rejected: <span className="font-bold text-red-700">{summaryStats.reviewCounts.rejected}</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'fixed' ? '' : 'fixed')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${statusFilter === 'fixed' ? 'border-indigo-500 bg-indigo-50 text-indigo-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
          >
            Resolved: <span className="font-bold text-indigo-700">{summaryStats.reviewCounts.fixed}</span>
          </button>
        </div>
      </div>

      {/* 9 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-3">
        {summaryCards.map(c => (
          <div key={c.label} className="card p-3.5 text-center">
            <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">{c.label}</p>
            <p className={`text-xl font-bold mt-1 ${c.color}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* 4 Report Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Severity Distribution</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityChartData} margin={{ top: 5, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {severityChartData.map(entry => (
                    <Cell key={entry.name} fill={SEVERITY_BAR_COLORS[entry.name] || '#4f46e5'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Finding Categories</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 5, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Persona Comparison (Findings)</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={personaChartData} margin={{ top: 5, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="findings" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Journey Success Rate (%)</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={journeySuccessData} margin={{ top: 5, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="rate" name="Completion %" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Filters & Sorting */}
      <div className="card p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <select className="input-field" value={testRunFilter} onChange={e => setTestRunFilter(e.target.value)}>
            <option value="">All Test Runs</option>
            {tests.map(t => (
              <option key={t.id} value={t.id}>#{t.id} — {t.name}</option>
            ))}
          </select>

          <select className="input-field" value={severityFilter} onChange={e => setSeverityFilter(e.target.value)}>
            <option value="">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select className="input-field" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
            <option value="">All Categories</option>
            {uniqueCategories.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select className="input-field" value={personaFilter} onChange={e => setPersonaFilter(e.target.value)}>
            <option value="">All Personas</option>
            {uniquePersonas.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select className="input-field" value={journeyFilter} onChange={e => setJourneyFilter(e.target.value)}>
            <option value="">All Journeys</option>
            {uniqueJourneys.map(j => (
              <option key={j} value={j}>{j}</option>
            ))}
          </select>

          <select className="input-field" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">All Review Statuses</option>
            <option value="open">Pending Review</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="fixed">Resolved</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={accessibilityOnly}
              onChange={e => setAccessibilityOnly(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            Accessibility issues only
          </label>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
            <select className="input-field py-1.5 text-xs w-48" value={sortBy} onChange={e => setSortBy(e.target.value)}>
              <option value="severity-desc">Sort: Severity (Highest first)</option>
              <option value="severity-asc">Sort: Severity (Lowest first)</option>
              <option value="confidence-desc">Sort: Confidence (Highest first)</option>
              <option value="confidence-asc">Sort: Confidence (Lowest first)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Detailed Finding Cards */}
      {filteredAndSorted.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="w-6 h-6" />}
          title="No findings match your filters"
          description="Run a browser test or adjust your filters to inspect UX and accessibility findings."
        />
      ) : (
        <div className="space-y-4">
          {filteredAndSorted.map(f => (
            <div key={f.id} className="card p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={SEVERITY_COLORS[f.severity || 'info']}>{f.severity || 'info'}</span>
                    {f.category && <span className="badge-indigo">{f.category}</span>}
                    {f.persona_name && <span className="badge-blue">{f.persona_name}</span>}
                    {f.journey_name && <span className="badge-gray">{f.journey_name}</span>}
                    <span className={REVIEW_STATUS_BADGE[f.status] || 'badge-gray'}>
                      {REVIEW_STATUS_LABELS[f.status] || f.status}
                    </span>
                    {f.step_number && <span className="text-xs text-slate-500">Step {f.step_number}</span>}
                    {typeof f.confidence_score === 'number' && (
                      <span className="text-xs text-slate-500">{Math.round(f.confidence_score * 100)}% conf</span>
                    )}
                    {f.wcag_criteria && <span className="text-xs text-slate-500 font-mono">{f.wcag_criteria}</span>}
                  </div>
                  <h3 className="font-bold text-slate-900">{f.title}</h3>
                  {f.description && <p className="text-sm text-slate-700">{f.description}</p>}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {f.screenshot_path && (
                    <button
                      type="button"
                      onClick={() => setFullscreenShot(f.screenshot_path || null)}
                      title="View full-size screenshot"
                      className="relative rounded-lg overflow-hidden border border-slate-200 hover:border-indigo-500"
                    >
                      <img src={f.screenshot_path} alt="Evidence" className="w-20 h-14 object-cover object-top" />
                    </button>
                  )}
                  <button onClick={() => setSelected(f)} className="btn-secondary">
                    <Eye className="w-4 h-4" /> Review
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <span className="font-semibold text-slate-500 uppercase">Evidence: </span>
                  <span className="font-mono text-slate-700 break-all">{f.evidence || f.page_url || '—'}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500 uppercase">User Impact: </span>
                  <span className="text-slate-700">{f.user_impact || '—'}</span>
                </div>
                <div>
                  <span className="font-semibold text-emerald-700 uppercase">Recommended Fix: </span>
                  <span className="text-emerald-900">{f.suggested_fix || '—'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Review Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className={SEVERITY_COLORS[selected.severity || 'info']}>{selected.severity}</span>
                  {selected.category && <span className="badge-indigo">{selected.category}</span>}
                  {selected.persona_name && <span className="badge-blue">{selected.persona_name}</span>}
                  <span className={REVIEW_STATUS_BADGE[selected.status] || 'badge-gray'}>
                    {REVIEW_STATUS_LABELS[selected.status] || selected.status}
                  </span>
                  {typeof selected.confidence_score === 'number' && (
                    <span className="text-xs text-slate-500">Confidence: {Math.round(selected.confidence_score * 100)}%</span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-slate-900">{selected.title}</h2>
                {(selected.journey_name || selected.step_number) && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selected.journey_name || 'Journey'} {selected.step_number ? `• Step ${selected.step_number}` : ''} {selected.wcag_criteria ? `• ${selected.wcag_criteria}` : ''}
                  </p>
                )}
              </div>
              <button onClick={() => setSelected(null)} aria-label="Close" className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            {selected.screenshot_path && (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img src={selected.screenshot_path} alt="Finding screenshot" className="w-full max-h-56 object-contain" />
                <button
                  type="button"
                  onClick={() => setFullscreenShot(selected.screenshot_path || null)}
                  className="absolute top-2 right-2 px-2 py-1 rounded bg-slate-900/75 text-white text-xs flex items-center gap-1"
                >
                  <Maximize2 className="w-3 h-3" /> Full Size
                </button>
              </div>
            )}

            {selected.description && (
              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500">Description</h4>
                <p className="text-sm text-slate-700 mt-1">{selected.description}</p>
              </div>
            )}

            {selected.evidence && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <h4 className="text-xs font-semibold uppercase text-slate-500">Collected Evidence</h4>
                <p className="text-xs font-mono text-slate-700 mt-1 break-all">{selected.evidence}</p>
              </div>
            )}

            {selected.user_impact && (
              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500">User Impact</h4>
                <p className="text-sm text-slate-700 mt-1">{selected.user_impact}</p>
              </div>
            )}

            {selected.explanation && (
              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500">Why the Problem Occurs</h4>
                <p className="text-sm text-slate-700 mt-1">{selected.explanation}</p>
              </div>
            )}

            {selected.suggested_fix && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
                <h4 className="text-xs font-semibold uppercase text-emerald-800">Recommended Fix</h4>
                <p className="text-sm text-emerald-900 mt-1">{selected.suggested_fix}</p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Review Comment (optional)</label>
              <textarea
                rows={2}
                className="input-field"
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Add rationale for accepting, rejecting, or marking fixed…"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button disabled={reviewing} onClick={() => handleReview(selected.id, 'accepted')} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
                <CheckCircle className="w-4 h-4" /> Accept
              </button>
              <button disabled={reviewing} onClick={() => handleReview(selected.id, 'fixed')} className="btn-primary">
                <Wrench className="w-4 h-4" /> Mark as Resolved
              </button>
              <button disabled={reviewing} onClick={() => handleReview(selected.id, 'rejected')} className="btn-danger">
                <XCircle className="w-4 h-4" /> Reject
              </button>
              {selected.status !== 'open' && (
                <button disabled={reviewing} onClick={() => handleReview(selected.id, 'open')} className="btn-secondary">
                  <RotateCcw className="w-4 h-4" /> Reopen
                </button>
              )}
            </div>

            {selected.reviews && selected.reviews.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <h4 className="text-xs font-semibold uppercase text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Review History ({selected.reviews.length})
                </h4>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {selected.reviews.map(r => (
                    <div key={r.id} className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800">{r.reviewer_name}</span>
                        <span className={REVIEW_STATUS_BADGE[r.decision] || 'badge-gray'}>
                          {REVIEW_STATUS_LABELS[r.decision] || r.decision}
                        </span>
                      </div>
                      {r.comment && <p className="text-slate-700 mt-1">{r.comment}</p>}
                      <p className="text-[11px] text-slate-400 mt-1">{new Date(r.created_at).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full-Size Screenshot Modal */}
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
              alt="Full size finding screenshot"
              className="w-full max-h-[85vh] object-contain rounded-xl border border-slate-700 bg-black"
            />
          </div>
        </div>
      )}
    </div>
  )
}
