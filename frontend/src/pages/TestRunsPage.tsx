import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ListChecks, Eye, Trash2, PlayCircle, Activity, Film, X } from 'lucide-react'
import { getTests, deleteTest, runTest } from '../services/api'
import type { TestRun } from '../types'
import { LoadingState, ErrorBanner, EmptyState } from '../components/common/StateViews'
import ConfirmDialog from '../components/common/ConfirmDialog'
import { useToast } from '../components/common/ToastContext'

export default function TestRunsPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [runs, setRuns] = useState<TestRun[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [viewing, setViewing] = useState<TestRun | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<TestRun | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadRuns = () => {
    setLoading(true)
    setError(null)
    getTests()
      .then(setRuns)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadRuns()
  }, [])

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteTest(deleteTarget.id)
      showToast(`Deleted test run "${deleteTarget.name}"`, 'success')
      setDeleteTarget(null)
      loadRuns()
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <LoadingState message="Loading test runs…" />
  if (error) return <ErrorBanner message={error} onRetry={loadRuns} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Test Runs</h1>
          <p className="text-sm text-slate-500 mt-1">
            Inspect queued and completed UX test executions, logs, and persona runs.
          </p>
        </div>
        <Link to="/new-test" className="btn-primary">
          <PlayCircle className="w-4 h-4" /> New Test Run
        </Link>
      </div>

      {runs.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="w-6 h-6" />}
          title="No test runs found"
          description="Create a new test run to queue personas against your target website."
          action={<Link to="/new-test" className="btn-primary">New Test Run</Link>}
        />
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                  <th className="py-3.5 px-4">ID</th>
                  <th className="py-3.5 px-4">Name</th>
                  <th className="py-3.5 px-4">Target URL</th>
                  <th className="py-3.5 px-4">Mode</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Personas</th>
                  <th className="py-3.5 px-4">Findings</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {runs.map(run => (
                  <tr key={run.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500">#{run.id}</td>
                    <td className="py-3.5 px-4 font-medium text-slate-900">{run.name}</td>
                    <td className="py-3.5 px-4 text-slate-500 max-w-[200px] truncate">{run.target_url}</td>
                    <td className="py-3.5 px-4">
                      <span className={run.ux_issue_mode ? 'badge-red' : 'badge-green'}>
                        {run.ux_issue_mode ? 'Issue Mode ON' : 'Standard'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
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
                    <td className="py-3.5 px-4 text-slate-600">{run.persona_runs?.length ?? 0}</td>
                    <td className="py-3.5 px-4 text-slate-600">{run.findings?.length ?? 0}</td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={async () => {
                            if (run.status === 'pending') {
                              try {
                                await runTest(run.id)
                              } catch (err) {
                                showToast((err as Error).message, 'error')
                                return
                              }
                            }
                            navigate(`/test-runs/${run.id}/live`)
                          }}
                          title={run.status === 'pending' ? 'Start browser execution' : 'Open live execution view'}
                          className="p-2 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50"
                        >
                          <Activity className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => navigate(`/test-runs/${run.id}/replay`)}
                          title="Journey replay"
                          className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                        >
                          <Film className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setViewing(run)}
                          title="Inspect run"
                          className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(run)}
                          title="Delete run"
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inspect Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{viewing.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{viewing.target_url} • Status: {viewing.status}</p>
              </div>
              <button onClick={() => setViewing(null)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Persona Runs</p>
                <p className="text-lg font-bold text-slate-900">{viewing.persona_runs?.length ?? 0}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Steps Progress</p>
                <p className="text-lg font-bold text-slate-900">{viewing.completed_steps} / {viewing.total_steps}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Findings</p>
                <p className="text-lg font-bold text-slate-900">{viewing.findings?.length ?? 0}</p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase text-slate-500 mb-2">Execution Logs</h4>
              <div className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs font-mono space-y-1.5 max-h-48 overflow-y-auto">
                {(viewing.logs || []).length === 0 ? (
                  <p className="text-slate-400">No log entries recorded.</p>
                ) : (
                  viewing.logs.map((l, idx) => (
                    <div key={idx}>
                      <span className="text-slate-400">[{new Date(l.timestamp).toLocaleTimeString()}]</span>{' '}
                      <span className="text-indigo-400 uppercase">{l.level}:</span> {l.message}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Test Run"
        message={`Delete "${deleteTarget?.name}" and all associated persona runs and findings?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
