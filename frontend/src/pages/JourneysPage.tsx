import { useEffect, useState } from 'react'
import { Plus, Eye, Pencil, Trash2, Route as RouteIcon, X } from 'lucide-react'
import { getJourneys, createJourney, updateJourney, deleteJourney } from '../services/api'
import type { Journey, JourneyPayload, JourneyStepDef } from '../types'
import { LoadingState, ErrorBanner, EmptyState } from '../components/common/StateViews'
import ConfirmDialog from '../components/common/ConfirmDialog'
import { useToast } from '../components/common/ToastContext'

const EMPTY_JOURNEY: JourneyPayload = {
  name: '',
  description: '',
  start_url: 'http://localhost:3001/',
  optional_url: '',
  steps: [{ step: 1, action: 'navigate', description: 'Open target page', selector: '', url: '', hint: '' }],
  expected_outcome: '',
  interaction_hints: '',
}

export default function JourneysPage() {
  const { showToast } = useToast()
  const [journeys, setJourneys] = useState<Journey[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [viewing, setViewing] = useState<Journey | null>(null)
  const [editing, setEditing] = useState<Journey | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<JourneyPayload>(EMPTY_JOURNEY)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<Journey | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadJourneys = () => {
    setLoading(true)
    setError(null)
    getJourneys()
      .then(setJourneys)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadJourneys()
  }, [])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_JOURNEY)
    setFormOpen(true)
  }

  const openEdit = (j: Journey) => {
    setEditing(j)
    setForm({
      name: j.name,
      description: j.description ?? '',
      start_url: j.start_url,
      optional_url: j.optional_url ?? '',
      steps: j.steps?.length ? j.steps : [{ step: 1, action: 'navigate', description: '', selector: '', url: '', hint: '' }],
      expected_outcome: j.expected_outcome ?? '',
      interaction_hints: j.interaction_hints ?? '',
    })
    setFormOpen(true)
  }

  const updateStep = (idx: number, patch: Partial<JourneyStepDef>) => {
    setForm(prev => ({
      ...prev,
      steps: prev.steps.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }))
  }

  const addStep = () => {
    setForm(prev => ({
      ...prev,
      steps: [...prev.steps, { step: prev.steps.length + 1, action: 'click', description: '', selector: '' }],
    }))
  }

  const removeStep = (idx: number) => {
    setForm(prev => ({
      ...prev,
      steps: prev.steps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, step: i + 1 })),
    }))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.start_url.trim()) {
      showToast('Journey name and start URL are required', 'error')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await updateJourney(editing.id, form)
        showToast(`Updated journey "${form.name}"`, 'success')
      } else {
        await createJourney(form)
        showToast(`Created journey "${form.name}"`, 'success')
      }
      setFormOpen(false)
      loadJourneys()
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteJourney(deleteTarget.id)
      showToast(`Deleted journey "${deleteTarget.name}"`, 'success')
      setDeleteTarget(null)
      loadJourneys()
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <LoadingState message="Loading user journeys…" />
  if (error) return <ErrorBanner message={error} onRetry={loadJourneys} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User Journeys</h1>
          <p className="text-sm text-slate-500 mt-1">
            Define multi-step website flows for AI personas to navigate and evaluate.
          </p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="w-4 h-4" /> New Journey
        </button>
      </div>

      {journeys.length === 0 ? (
        <EmptyState
          icon={<RouteIcon className="w-6 h-6" />}
          title="No journeys configured"
          description="Create your first user journey to define what pages and flows personas should test."
          action={<button onClick={openCreate} className="btn-primary">Create Journey</button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {journeys.map(j => (
            <div key={j.id} className="card flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">{j.name}</h3>
                  <span className="badge-indigo shrink-0">{j.steps?.length ?? 0} steps</span>
                </div>
                <p className="text-xs text-indigo-600 mt-1 truncate">{j.start_url}</p>
                {j.description && <p className="text-sm text-slate-600 mt-3 line-clamp-2">{j.description}</p>}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <span className="text-xs text-slate-400">
                  {j.is_default ? 'Predefined Journey' : 'Custom Journey'}
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setViewing(j)} title="View steps" className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50">
                    <Eye className="w-4 h-4" />
                  </button>
                  <button onClick={() => openEdit(j)} title="Edit journey" className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => setDeleteTarget(j)} title="Delete journey" className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* View Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{viewing.name}</h2>
                <p className="text-xs text-indigo-600 mt-0.5">{viewing.start_url}</p>
                {viewing.optional_url && (
                  <p className="text-xs text-slate-500 mt-0.5">Optional URL: {viewing.optional_url}</p>
                )}
              </div>
              <button onClick={() => setViewing(null)} aria-label="Close" className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            {viewing.description && <p className="text-sm text-slate-600">{viewing.description}</p>}
            <div>
              <h4 className="text-xs font-semibold uppercase text-slate-500 mb-2">Journey Steps</h4>
              <div className="space-y-2">
                {(viewing.steps || []).map((s, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {s.step ?? idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        <span className="uppercase text-xs text-indigo-600 mr-1.5">[{s.action}]</span>
                        {s.description}
                      </p>
                      {s.selector && <code className="text-xs text-slate-500 block mt-0.5 truncate">{s.selector}</code>}
                      {s.url && <p className="text-xs text-indigo-500 mt-0.5 truncate">URL: {s.url}</p>}
                      {s.hint && <p className="text-xs text-slate-500 mt-0.5">Hint: {s.hint}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {viewing.expected_outcome && (
              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500">Expected Results</h4>
                <p className="text-sm text-slate-700 mt-1">{viewing.expected_outcome}</p>
              </div>
            )}
            {viewing.interaction_hints && (
              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500">Interaction Hints</h4>
                <p className="text-sm text-slate-700 mt-1">{viewing.interaction_hints}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">{editing ? 'Edit Journey' : 'Create Journey'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Journey Name *</label>
                <input className="input-field" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Newsletter Signup" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Website URL *</label>
                <input className="input-field" required value={form.start_url} onChange={e => setForm({ ...form, start_url: e.target.value })} placeholder="http://localhost:3001/" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Optional URL (Fallback / Alternate Entry)</label>
              <input className="input-field" value={form.optional_url ?? ''} onChange={e => setForm({ ...form, optional_url: e.target.value })} placeholder="http://localhost:3001/products (optional)" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea rows={2} className="input-field" value={form.description ?? ''} onChange={e => setForm({ ...form, description: e.target.value })} />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-700">Steps ({form.steps.length})</label>
                <button type="button" onClick={addStep} className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
                  + Add Step
                </button>
              </div>
              <div className="space-y-2">
                {form.steps.map((s, idx) => (
                  <div key={idx} className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <select
                        value={s.action}
                        onChange={e => updateStep(idx, { action: e.target.value })}
                        className="input-field sm:col-span-3 py-1.5 text-xs"
                      >
                        <option value="navigate">navigate</option>
                        <option value="click">click</option>
                        <option value="fill">fill</option>
                        <option value="verify">verify</option>
                      </select>
                      <input
                        value={s.description}
                        onChange={e => updateStep(idx, { description: e.target.value })}
                        placeholder="Step description"
                        className="input-field sm:col-span-5 py-1.5 text-xs"
                      />
                      <input
                        value={s.selector ?? ''}
                        onChange={e => updateStep(idx, { selector: e.target.value })}
                        placeholder="CSS / testid selector"
                        className="input-field sm:col-span-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => removeStep(idx)}
                        disabled={form.steps.length <= 1}
                        aria-label="Remove step"
                        className="sm:col-span-1 text-slate-400 hover:text-red-600 disabled:opacity-30 flex justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        value={s.url ?? ''}
                        onChange={e => updateStep(idx, { url: e.target.value })}
                        placeholder="Optional step URL"
                        className="input-field py-1 text-xs"
                      />
                      <input
                        value={s.hint ?? ''}
                        onChange={e => updateStep(idx, { hint: e.target.value })}
                        placeholder="Optional interaction hint"
                        className="input-field py-1 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Results</label>
                <input className="input-field" value={form.expected_outcome ?? ''} onChange={e => setForm({ ...form, expected_outcome: e.target.value })} placeholder="What successful completion looks like" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Optional Interaction Hints</label>
                <textarea rows={2} className="input-field" value={form.interaction_hints ?? ''} onChange={e => setForm({ ...form, interaction_hints: e.target.value })} placeholder="Tips for the AI persona (e.g. test empty form validation before filling)" />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Journey'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Journey"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
