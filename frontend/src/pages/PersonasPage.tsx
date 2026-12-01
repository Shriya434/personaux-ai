import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Eye, Pencil, Trash2, Users, Search, X, CheckSquare, Square, PlayCircle } from 'lucide-react'
import { getPersonas, createPersona, updatePersona, deletePersona } from '../services/api'
import type { Persona, PersonaPayload, TechSavviness, DifficultyLevel } from '../types'
import { LoadingState, ErrorBanner, EmptyState } from '../components/common/StateViews'
import ConfirmDialog from '../components/common/ConfirmDialog'
import { useToast } from '../components/common/ToastContext'

const EMPTY_FORM: PersonaPayload = {
  name: '',
  age: 30,
  occupation: '',
  tech_savviness: 'medium',
  goals: '',
  frustrations: '',
  behaviour_traits: [],
  accessibility_needs: [],
  testing_focus: '',
  difficulty_level: 'medium',
  description: '',
  avatar_emoji: '👤',
}

const DIFFICULTY_BADGES: Record<DifficultyLevel, string> = {
  easy: 'badge-green',
  medium: 'badge-yellow',
  hard: 'badge-red',
}

export default function PersonasPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [personas, setPersonas] = useState<Persona[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<number[]>([])

  const [viewing, setViewing] = useState<Persona | null>(null)
  const [editing, setEditing] = useState<Persona | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<PersonaPayload>(EMPTY_FORM)
  const [traitsInput, setTraitsInput] = useState('')
  const [needsInput, setNeedsInput] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<Persona | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadPersonas = () => {
    setLoading(true)
    setError(null)
    getPersonas()
      .then(setPersonas)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadPersonas()
  }, [])

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const startTestWithSelected = () => {
    navigate('/new-test', { state: { personaIds: selectedIds } })
  }

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setTraitsInput('')
    setNeedsInput('')
    setFormOpen(true)
  }

  const openEdit = (p: Persona) => {
    setEditing(p)
    setForm({
      name: p.name,
      age: p.age ?? 30,
      occupation: p.occupation ?? '',
      tech_savviness: p.tech_savviness ?? 'medium',
      goals: p.goals ?? '',
      frustrations: p.frustrations ?? '',
      behaviour_traits: p.behaviour_traits ?? [],
      accessibility_needs: p.accessibility_needs ?? [],
      testing_focus: p.testing_focus ?? '',
      difficulty_level: p.difficulty_level ?? 'medium',
      description: p.description ?? '',
      avatar_emoji: p.avatar_emoji || '👤',
    })
    setTraitsInput((p.behaviour_traits ?? []).join(', '))
    setNeedsInput((p.accessibility_needs ?? []).join(', '))
    setFormOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      showToast('Persona name is required', 'error')
      return
    }
    setSaving(true)
    const payload: PersonaPayload = {
      ...form,
      behaviour_traits: traitsInput.split(',').map(s => s.trim()).filter(Boolean),
      accessibility_needs: needsInput.split(',').map(s => s.trim()).filter(Boolean),
    }

    try {
      if (editing) {
        await updatePersona(editing.id, payload)
        showToast(`Updated persona "${payload.name}"`, 'success')
      } else {
        await createPersona(payload)
        showToast(`Created persona "${payload.name}"`, 'success')
      }
      setFormOpen(false)
      loadPersonas()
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
      await deletePersona(deleteTarget.id)
      showToast(`Deleted persona "${deleteTarget.name}"`, 'success')
      setDeleteTarget(null)
      loadPersonas()
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  const filtered = personas.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.occupation ?? '').toLowerCase().includes(search.toLowerCase())
  )

  if (loading) return <LoadingState message="Loading AI personas…" />
  if (error) return <ErrorBanner message={error} onRetry={loadPersonas} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Personas</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage user personas used to simulate real-world UX & accessibility journeys.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.length > 0 && (
            <button onClick={startTestWithSelected} className="btn-secondary border-indigo-300 text-indigo-700 bg-indigo-50">
              <PlayCircle className="w-4 h-4" /> Test Selected ({selectedIds.length})
            </button>
          )}
          <button onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> New Persona
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search personas by name or occupation…"
          className="input-field pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No personas found"
          description="Create a custom AI persona or clear your search filter."
          action={<button onClick={openCreate} className="btn-primary">Create Persona</button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(p => {
            const isSelected = selectedIds.includes(p.id)
            return (
              <div
                key={p.id}
                className={`card flex flex-col justify-between gap-4 transition-colors ${
                  isSelected ? 'ring-2 ring-indigo-500 border-indigo-300' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleSelect(p.id)}
                        title={isSelected ? 'Deselect persona' : 'Select persona for testing'}
                        className="text-slate-400 hover:text-indigo-600 shrink-0"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-5 h-5 text-indigo-600" />
                        ) : (
                          <Square className="w-5 h-5" />
                        )}
                      </button>
                      <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center text-2xl">
                        {p.avatar_emoji || '👤'}
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900">{p.name}</h3>
                        <p className="text-xs text-slate-500">
                          {p.occupation || 'General User'} {p.age ? `• ${p.age} yrs` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={
                          p.tech_savviness === 'high'
                            ? 'badge-indigo'
                            : p.tech_savviness === 'low'
                            ? 'badge-yellow'
                            : 'badge-blue'
                        }
                      >
                        {p.tech_savviness} tech
                      </span>
                      <span className={DIFFICULTY_BADGES[p.difficulty_level || 'medium']}>
                        {p.difficulty_level || 'medium'} difficulty
                      </span>
                    </div>
                  </div>

                  {p.description && (
                    <p className="text-sm text-slate-600 mt-3 line-clamp-2">{p.description}</p>
                  )}

                  {p.testing_focus && (
                    <p className="text-xs text-slate-500 mt-2 line-clamp-1">
                      <span className="font-semibold text-slate-700">Focus:</span> {p.testing_focus}
                    </p>
                  )}

                  {p.accessibility_needs?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {p.accessibility_needs.slice(0, 3).map(need => (
                        <span key={need} className="badge-gray text-[11px]">{need}</span>
                      ))}
                    </div>
                  )}
                </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <span className="text-xs text-slate-400">
                  {p.is_default ? 'Default Persona' : 'Custom Persona'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setViewing(p)}
                    title="View details"
                    className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openEdit(p)}
                    title="Edit persona"
                    className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(p)}
                    title="Delete persona"
                    className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
            )
          })}
        </div>
      )}

      {/* View Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{viewing.avatar_emoji || '👤'}</span>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{viewing.name}</h2>
                  <p className="text-xs text-slate-500">{viewing.occupation} • {viewing.age ?? 'N/A'} yrs • {viewing.tech_savviness} tech • {viewing.difficulty_level || 'medium'} difficulty</p>
                </div>
              </div>
              <button onClick={() => setViewing(null)} aria-label="Close" className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            {viewing.description && <p className="text-sm text-slate-700">{viewing.description}</p>}
            {viewing.testing_focus && <div><h4 className="text-xs font-semibold uppercase text-slate-500">Testing Focus</h4><p className="text-sm text-slate-700 mt-1">{viewing.testing_focus}</p></div>}
            {viewing.goals && <div><h4 className="text-xs font-semibold uppercase text-slate-500">Goals</h4><p className="text-sm text-slate-700 mt-1">{viewing.goals}</p></div>}
            {viewing.frustrations && <div><h4 className="text-xs font-semibold uppercase text-slate-500">Frustrations</h4><p className="text-sm text-slate-700 mt-1">{viewing.frustrations}</p></div>}
            {viewing.behaviour_traits?.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500 mb-1.5">Behaviour Traits</h4>
                <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                  {viewing.behaviour_traits.map(t => <li key={t}>{t}</li>)}
                </ul>
              </div>
            )}
            {viewing.accessibility_needs?.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500 mb-1.5">Accessibility Needs</h4>
                <div className="flex flex-wrap gap-1.5">
                  {viewing.accessibility_needs.map(n => <span key={n} className="badge-indigo">{n}</span>)}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">{editing ? 'Edit Persona' : 'Create Persona'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Name *</label>
                <input className="input-field" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Mobile Shopper" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Avatar Emoji</label>
                <input className="input-field" value={form.avatar_emoji} onChange={e => setForm({ ...form, avatar_emoji: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Age</label>
                <input type="number" min={1} max={120} className="input-field" value={form.age ?? ''} onChange={e => setForm({ ...form, age: e.target.value ? Number(e.target.value) : undefined })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Occupation</label>
                <input className="input-field" value={form.occupation ?? ''} onChange={e => setForm({ ...form, occupation: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tech Savviness</label>
                <select className="input-field" value={form.tech_savviness} onChange={e => setForm({ ...form, tech_savviness: e.target.value as TechSavviness })}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty Level</label>
                <select className="input-field" value={form.difficulty_level} onChange={e => setForm({ ...form, difficulty_level: e.target.value as DifficultyLevel })}>
                  <option value="easy">Easy (Forgiving)</option>
                  <option value="medium">Medium (Balanced)</option>
                  <option value="hard">Hard (Strict / Critical)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Testing Focus</label>
                <input className="input-field" value={form.testing_focus ?? ''} onChange={e => setForm({ ...form, testing_focus: e.target.value })} placeholder="e.g. Form validation, contrast, checkout speed" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea rows={2} className="input-field" value={form.description ?? ''} onChange={e => setForm({ ...form, description: e.target.value })} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Goals</label>
              <textarea rows={2} className="input-field" value={form.goals ?? ''} onChange={e => setForm({ ...form, goals: e.target.value })} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Frustrations</label>
              <textarea rows={2} className="input-field" value={form.frustrations ?? ''} onChange={e => setForm({ ...form, frustrations: e.target.value })} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Behaviour Traits (comma-separated)</label>
              <input className="input-field" value={traitsInput} onChange={e => setTraitsInput(e.target.value)} placeholder="Reads headings first, Uses keyboard" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Accessibility Needs (comma-separated)</label>
              <input className="input-field" value={needsInput} onChange={e => setNeedsInput(e.target.value)} placeholder="High contrast, Clear labels" />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Persona'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Persona"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
