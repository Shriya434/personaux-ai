import { useEffect, useMemo, useState } from 'react'
import { GitCompare, ArrowUpDown, CheckCircle2, AlertCircle, PlusCircle, TrendingUp, TrendingDown } from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { getTests, compareRuns } from '../services/api'
import { SEVERITY_COLORS, type TestRun, type ComparisonResponse, type SeverityLevel } from '../types'
import { LoadingState, ErrorBanner, EmptyState } from '../components/common/StateViews'
import { useToast } from '../components/common/ToastContext'

export default function ComparisonPage() {
  const { showToast } = useToast()
  const [runs, setRuns] = useState<TestRun[]>([])
  const [baselineId, setBaselineId] = useState<number | ''>('')
  const [candidateId, setCandidateId] = useState<number | ''>('')
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [comparing, setComparing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadRuns = () => {
    setLoading(true)
    setError(null)
    getTests()
      .then(data => {
        setRuns(data)
        const completed = data.filter(r => r.status === 'completed')
        const pool = completed.length >= 2 ? completed : data
        if (pool.length >= 2) {
          setBaselineId(pool[1].id)
          setCandidateId(pool[0].id)
        }
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadRuns()
  }, [])

  const handleCompare = async () => {
    if (!baselineId || !candidateId) {
      showToast('Select both a baseline and candidate test run', 'error')
      return
    }
    setComparing(true)
    try {
      const res = await compareRuns(Number(baselineId), Number(candidateId))
      setComparison(res)
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setComparing(false)
    }
  }

  const personaChartData = useMemo(() => {
    if (!comparison) return []
    const map = new Map<string, { persona: string; Baseline: number; Candidate: number }>()
    comparison.baseline.persona_performance.forEach(p => {
      map.set(p.persona_name, { persona: p.persona_name, Baseline: p.findings_count, Candidate: 0 })
    })
    comparison.candidate.persona_performance.forEach(p => {
      const cur = map.get(p.persona_name) || { persona: p.persona_name, Baseline: 0, Candidate: 0 }
      cur.Candidate = p.findings_count
      map.set(p.persona_name, cur)
    })
    return Array.from(map.values())
  }, [comparison])

  if (loading) return <LoadingState message="Loading test runs for comparison…" />
  if (error) return <ErrorBanner message={error} onRetry={loadRuns} />

  const chartData = comparison
    ? ['critical', 'high', 'medium', 'low', 'info'].map(sev => ({
        severity: sev.charAt(0).toUpperCase() + sev.slice(1),
        Baseline: comparison.baseline.severity_counts[sev] ?? 0,
        Candidate: comparison.candidate.severity_counts[sev] ?? 0,
      }))
    : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Test Run Comparison</h1>
        <p className="text-sm text-slate-500 mt-1">
          Compare two completed test runs side-by-side (e.g., UX Issue Mode ON vs. OFF) to verify fixes and regressions.
        </p>
      </div>

      {runs.length < 2 ? (
        <EmptyState
          icon={<GitCompare className="w-6 h-6" />}
          title="Need at least 2 test runs to compare"
          description="Create and run at least two test runs to compare findings, completion rates, and persona performance."
        />
      ) : (
        <>
          <div className="card p-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Baseline Run (Before)</label>
              <select className="input-field" value={baselineId} onChange={e => setBaselineId(Number(e.target.value))}>
                {runs.map(r => (
                  <option key={r.id} value={r.id}>
                    #{r.id} — {r.name} ({r.status}, {r.ux_issue_mode ? 'Issue Mode ON' : 'Standard'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Candidate Run (After)</label>
              <select className="input-field" value={candidateId} onChange={e => setCandidateId(Number(e.target.value))}>
                {runs.map(r => (
                  <option key={r.id} value={r.id}>
                    #{r.id} — {r.name} ({r.status}, {r.ux_issue_mode ? 'Issue Mode ON' : 'Standard'})
                  </option>
                ))}
              </select>
            </div>
            <button onClick={handleCompare} disabled={comparing} className="btn-primary h-10">
              <ArrowUpDown className="w-4 h-4" />
              {comparing ? 'Comparing…' : 'Compare Runs'}
            </button>
          </div>

          {comparison && (
            <div className="space-y-6">
              {/* Delta KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                <div className="card p-4">
                  <p className="text-[11px] font-medium text-slate-500 uppercase">Findings Delta</p>
                  <p className={`text-2xl font-bold mt-1 ${comparison.findings_delta <= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {comparison.findings_delta > 0 ? `+${comparison.findings_delta}` : comparison.findings_delta}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {comparison.baseline.total_findings} → {comparison.candidate.total_findings}
                  </p>
                </div>

                <div className="card p-4">
                  <p className="text-[11px] font-medium text-slate-500 uppercase">Critical & High</p>
                  <p className={`text-2xl font-bold mt-1 ${comparison.critical_high_delta <= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {comparison.critical_high_delta > 0 ? `+${comparison.critical_high_delta}` : comparison.critical_high_delta}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {comparison.baseline.critical_high_count} → {comparison.candidate.critical_high_count}
                  </p>
                </div>

                <div className="card p-4">
                  <p className="text-[11px] font-medium text-slate-500 uppercase">Completion Rate</p>
                  <p className={`text-2xl font-bold mt-1 ${comparison.completion_rate_delta >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {comparison.completion_rate_delta > 0 ? `+${comparison.completion_rate_delta}%` : `${comparison.completion_rate_delta}%`}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {comparison.baseline.journey_completion_rate}% → {comparison.candidate.journey_completion_rate}%
                  </p>
                </div>

                <div className="card p-4">
                  <p className="text-[11px] font-medium text-slate-500 uppercase">Test Success Rate</p>
                  <p className={`text-2xl font-bold mt-1 ${comparison.success_rate_delta >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {comparison.success_rate_delta > 0 ? `+${comparison.success_rate_delta}%` : `${comparison.success_rate_delta}%`}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {comparison.baseline.test_success_rate}% → {comparison.candidate.test_success_rate}%
                  </p>
                </div>

                <div className="card p-4">
                  <p className="text-[11px] font-medium text-slate-500 uppercase">UX Score Delta</p>
                  <p className={`text-2xl font-bold mt-1 ${(comparison.ux_score_delta ?? 0) >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {comparison.ux_score_delta !== null && comparison.ux_score_delta !== undefined
                      ? `${comparison.ux_score_delta > 0 ? '+' : ''}${comparison.ux_score_delta}`
                      : 'N/A'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {comparison.baseline.ux_score ?? '—'} → {comparison.candidate.ux_score ?? '—'}
                  </p>
                </div>

                <div className="card p-4">
                  <p className="text-[11px] font-medium text-slate-500 uppercase">Resolved Issues</p>
                  <p className="text-2xl font-bold text-emerald-600 mt-1">{comparison.resolved_issues.length}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {comparison.new_issues.length} new • {comparison.remaining_issues.length} remaining
                  </p>
                </div>
              </div>

              {/* Side-by-Side Metrics Table */}
              <div className="card overflow-x-auto">
                <h2 className="text-base font-semibold text-slate-900 mb-3">Metrics Comparison</h2>
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2 pr-4">Metric</th>
                      <th className="py-2 px-4">Baseline (#{comparison.baseline.test_run_id})</th>
                      <th className="py-2 px-4">Candidate (#{comparison.candidate.test_run_id})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">UX Issue Mode</td>
                      <td className="py-2.5 px-4">{comparison.baseline.ux_issue_mode ? 'ON' : 'OFF'}</td>
                      <td className="py-2.5 px-4">{comparison.candidate.ux_issue_mode ? 'ON' : 'OFF'}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">Journey Completion Rate</td>
                      <td className="py-2.5 px-4">{comparison.baseline.journey_completion_rate}%</td>
                      <td className="py-2.5 px-4 font-semibold">{comparison.candidate.journey_completion_rate}%</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">Test Success Rate</td>
                      <td className="py-2.5 px-4">{comparison.baseline.test_success_rate}%</td>
                      <td className="py-2.5 px-4 font-semibold">{comparison.candidate.test_success_rate}%</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">Completion Time</td>
                      <td className="py-2.5 px-4">{comparison.baseline.duration_seconds?.toFixed(1) ?? '—'}s</td>
                      <td className="py-2.5 px-4">{comparison.candidate.duration_seconds?.toFixed(1) ?? '—'}s</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">Total Journey Steps</td>
                      <td className="py-2.5 px-4">{comparison.baseline.completed_steps} / {comparison.baseline.total_steps}</td>
                      <td className="py-2.5 px-4">{comparison.candidate.completed_steps} / {comparison.candidate.total_steps}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">Total Findings</td>
                      <td className="py-2.5 px-4">{comparison.baseline.total_findings}</td>
                      <td className="py-2.5 px-4 font-semibold">{comparison.candidate.total_findings}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">Critical Findings</td>
                      <td className="py-2.5 px-4 text-red-600 font-semibold">{comparison.baseline.critical_count}</td>
                      <td className="py-2.5 px-4 text-red-600 font-semibold">{comparison.candidate.critical_count}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">High Findings</td>
                      <td className="py-2.5 px-4 text-orange-600 font-semibold">{comparison.baseline.high_count}</td>
                      <td className="py-2.5 px-4 text-orange-600 font-semibold">{comparison.candidate.high_count}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">Accessibility Issues</td>
                      <td className="py-2.5 px-4 text-indigo-600 font-semibold">{comparison.baseline.accessibility_count}</td>
                      <td className="py-2.5 px-4 text-indigo-600 font-semibold">{comparison.candidate.accessibility_count}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card">
                  <h2 className="text-base font-semibold text-slate-900 mb-4">Severity Comparison</h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="severity" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="Baseline" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Candidate" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card">
                  <h2 className="text-base font-semibold text-slate-900 mb-4">Persona Findings Comparison</h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={personaChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="persona" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="Baseline" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Candidate" fill="#10b981" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Improved & Worsened Journeys */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="card p-5">
                  <h3 className="text-sm font-semibold text-emerald-800 flex items-center gap-2 mb-2">
                    <TrendingUp className="w-4 h-4" /> Improved Journeys ({comparison.improved_journeys.length})
                  </h3>
                  {comparison.improved_journeys.length === 0 ? (
                    <p className="text-xs text-slate-500">No journeys showed fewer findings.</p>
                  ) : (
                    <ul className="space-y-1 text-sm text-emerald-900">
                      {comparison.improved_journeys.map(j => (
                        <li key={j} className="font-medium">• {j}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="card p-5">
                  <h3 className="text-sm font-semibold text-red-800 flex items-center gap-2 mb-2">
                    <TrendingDown className="w-4 h-4" /> Worsened Journeys ({comparison.worsened_journeys.length})
                  </h3>
                  {comparison.worsened_journeys.length === 0 ? (
                    <p className="text-xs text-slate-500">No journeys showed increased findings.</p>
                  ) : (
                    <ul className="space-y-1 text-sm text-red-900">
                      {comparison.worsened_journeys.map(j => (
                        <li key={j} className="font-medium">• {j}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Issue Lists: Resolved, Remaining, New */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="card p-4 space-y-2.5">
                  <h3 className="text-sm font-semibold text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Resolved Issues ({comparison.resolved_issues.length})
                  </h3>
                  {comparison.resolved_issues.length === 0 ? (
                    <p className="text-xs text-slate-500">None detected.</p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {comparison.resolved_issues.map((item, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className={SEVERITY_COLORS[(item.severity as SeverityLevel) || 'medium']}>{item.severity}</span>
                            <span className="badge-gray">{item.category}</span>
                          </div>
                          <p className="font-semibold text-slate-900">{item.title}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card p-4 space-y-2.5">
                  <h3 className="text-sm font-semibold text-amber-700 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" /> Remaining Issues ({comparison.remaining_issues.length})
                  </h3>
                  {comparison.remaining_issues.length === 0 ? (
                    <p className="text-xs text-slate-500">None remaining.</p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {comparison.remaining_issues.map((item, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200 text-xs space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className={SEVERITY_COLORS[(item.severity as SeverityLevel) || 'medium']}>{item.severity}</span>
                            <span className="badge-gray">{item.category}</span>
                          </div>
                          <p className="font-semibold text-slate-900">{item.title}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card p-4 space-y-2.5">
                  <h3 className="text-sm font-semibold text-red-700 flex items-center gap-1.5">
                    <PlusCircle className="w-4 h-4" /> New Issues ({comparison.new_issues.length})
                  </h3>
                  {comparison.new_issues.length === 0 ? (
                    <p className="text-xs text-slate-500">No new issues introduced.</p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {comparison.new_issues.map((item, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-red-50/70 border border-red-200 text-xs space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className={SEVERITY_COLORS[(item.severity as SeverityLevel) || 'medium']}>{item.severity}</span>
                            <span className="badge-gray">{item.category}</span>
                          </div>
                          <p className="font-semibold text-slate-900">{item.title}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
