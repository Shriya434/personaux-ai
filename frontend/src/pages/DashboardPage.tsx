import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  PlayCircle,
  Users,
  AlertTriangle,
  ShieldAlert,
  Accessibility,
  CheckCircle2,
  ArrowRight,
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
import { getTests, getPersonas, getFindings } from '../services/api'
import type { TestRun, Persona, Finding } from '../types'
import { LoadingState, ErrorBanner, EmptyState } from '../components/common/StateViews'

const SEVERITY_BAR_COLORS: Record<string, string> = {
  Critical: '#dc2626',
  High: '#ea580c',
  Medium: '#d97706',
  Low: '#2563eb',
  Info: '#64748b',
}

export default function DashboardPage() {
  const [tests, setTests] = useState<TestRun[]>([])
  const [personas, setPersonas] = useState<Persona[]>([])
  const [findings, setFindings] = useState<Finding[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = () => {
    setLoading(true)
    setError(null)
    Promise.all([getTests(), getPersonas(), getFindings()])
      .then(([t, p, f]) => {
        setTests(t)
        setPersonas(p)
        setFindings(f)
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadData()
  }, [])

  const stats = useMemo(() => {
    const testedPersonaIds = new Set<number>()
    tests.forEach(t => {
      if (t.persona_id) testedPersonaIds.add(t.persona_id)
      t.persona_runs?.forEach(pr => testedPersonaIds.add(pr.persona_id))
    })

    const critHigh = findings.filter(f => f.severity === 'critical' || f.severity === 'high').length
    const a11yCount = findings.filter(f => f.finding_type === 'accessibility').length
    const completedRuns = tests.filter(t => t.status === 'completed').length
    const completionRate = tests.length > 0 ? Math.round((completedRuns / tests.length) * 100) : 0

    return {
      totalRuns: tests.length,
      personasTested: testedPersonaIds.size,
      totalPersonas: personas.length,
      totalFindings: findings.length,
      critHigh,
      a11yCount,
      completionRate,
    }
  }, [tests, personas, findings])

  const severityData = useMemo(() => {
    const counts = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 }
    findings.forEach(f => {
      const s = (f.severity || 'info').toLowerCase()
      if (s === 'critical') counts.Critical++
      else if (s === 'high') counts.High++
      else if (s === 'medium') counts.Medium++
      else if (s === 'low') counts.Low++
      else counts.Info++
    })
    return Object.entries(counts).map(([name, count]) => ({ name, count }))
  }, [findings])

  const personaChartData = useMemo(() => {
    return personas.map(p => {
      let runCount = 0
      let findingCount = 0
      tests.forEach(t => {
        const matchingRuns = t.persona_runs?.filter(pr => pr.persona_id === p.id) || []
        runCount += matchingRuns.length
        const prIds = new Set(matchingRuns.map(pr => pr.id))
        findingCount += (t.findings || []).filter(f => f.persona_run_id && prIds.has(f.persona_run_id)).length
      })
      return {
        name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
        runs: runCount,
        findings: findingCount,
      }
    })
  }, [personas, tests])

  if (loading) return <LoadingState message="Loading dashboard metrics…" />
  if (error) return <ErrorBanner message={error} onRetry={loadData} />

  const kpiCards = [
    { label: 'Total Test Runs', value: stats.totalRuns, icon: PlayCircle, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Personas Tested', value: `${stats.personasTested} / ${stats.totalPersonas}`, icon: Users, color: 'text-violet-600 bg-violet-50' },
    { label: 'Total Findings', value: stats.totalFindings, icon: AlertTriangle, color: 'text-amber-600 bg-amber-50' },
    { label: 'Critical & High', value: stats.critHigh, icon: ShieldAlert, color: 'text-red-600 bg-red-50' },
    { label: 'Accessibility Issues', value: stats.a11yCount, icon: Accessibility, color: 'text-blue-600 bg-blue-50' },
    { label: 'Journey Completion', value: `${stats.completionRate}%`, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Overview of AI persona UX testing runs, accessibility findings, and journey completion.
          </p>
        </div>
        <Link to="/new-test" className="btn-primary">
          <PlayCircle className="w-4 h-4" /> Start New Test
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card p-5 flex items-center gap-4">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Severity Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">UX & accessibility findings grouped by severity</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {severityData.map(entry => (
                    <Cell key={entry.name} fill={SEVERITY_BAR_COLORS[entry.name] || '#4f46e5'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Persona Comparison</h2>
          <p className="text-xs text-slate-500 mb-4">Test runs & findings per configured persona</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={personaChartData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="runs" name="Persona Runs" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="findings" name="Findings" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Test Runs */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Test Runs</h2>
            <p className="text-xs text-slate-500">Latest test executions persisted in SQLite</p>
          </div>
          <Link to="/test-runs" className="text-sm font-medium text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {tests.length === 0 ? (
          <EmptyState
            icon={<PlayCircle className="w-6 h-6" />}
            title="No test runs yet"
            description="Launch your first UX test run against the ShopEasy demo app or any target URL."
            action={<Link to="/new-test" className="btn-primary">Create First Test Run</Link>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                  <th className="py-3 pr-4">Name</th>
                  <th className="py-3 pr-4">Target URL</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Personas</th>
                  <th className="py-3 pr-4">Findings</th>
                  <th className="py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tests.slice(0, 5).map(run => (
                  <tr key={run.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-medium text-slate-900">{run.name}</td>
                    <td className="py-3 pr-4 text-slate-500 truncate max-w-[200px]">{run.target_url}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={
                          run.status === 'completed'
                            ? 'badge-green'
                            : run.status === 'failed'
                            ? 'badge-red'
                            : run.status === 'running'
                            ? 'badge-indigo'
                            : 'badge-gray'
                        }
                      >
                        {run.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{run.persona_runs?.length ?? 0}</td>
                    <td className="py-3 pr-4 text-slate-600">{run.findings?.length ?? 0}</td>
                    <td className="py-3 text-slate-500 text-xs">
                      {new Date(run.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
