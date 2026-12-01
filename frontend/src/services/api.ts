/**
 * Axios-based API service for communicating with the PersonaUX AI backend.
 * The Vite dev server proxy forwards /api requests to http://localhost:8000
 */
import axios from 'axios'
import type {
  Persona,
  PersonaPayload,
  Journey,
  JourneyPayload,
  TestRun,
  TestRunCreatePayload,
  PlanJourneyResponse,
  PersonaRun,
  JourneyStep,
  Finding,
  FindingStatus,
  ReportSummary,
  ComparisonResponse,
  DemoStatusResponse,
} from '../types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30_000,
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const detail = error?.response?.data?.detail
    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
        ? detail.map((d: { msg?: string }) => d.msg).join(', ')
        : error?.response?.data?.message ?? error?.message ?? 'An unexpected error occurred'
    return Promise.reject(new Error(message))
  },
)

// ── Health ──────────────────────────────────────────────────────────────────
export interface HealthStatus {
  status: string
  app_name: string
  version: string
  timestamp: string
  python_version: string
  platform: string
  database: string
  gemini_configured: boolean
}

export async function healthCheck(): Promise<HealthStatus> {
  const { data } = await api.get<HealthStatus>('/health')
  return data
}

// ── Personas ────────────────────────────────────────────────────────────────
export async function getPersonas(): Promise<Persona[]> {
  const { data } = await api.get<Persona[]>('/personas/')
  return data
}

export async function getPersona(id: number): Promise<Persona> {
  const { data } = await api.get<Persona>(`/personas/${id}`)
  return data
}

export async function createPersona(payload: PersonaPayload): Promise<Persona> {
  const { data } = await api.post<Persona>('/personas/', payload)
  return data
}

export async function updatePersona(id: number, payload: Partial<PersonaPayload>): Promise<Persona> {
  const { data } = await api.put<Persona>(`/personas/${id}`, payload)
  return data
}

export async function deletePersona(id: number): Promise<void> {
  await api.delete(`/personas/${id}`)
}

// ── Journeys ────────────────────────────────────────────────────────────────
export async function getJourneys(): Promise<Journey[]> {
  const { data } = await api.get<Journey[]>('/journeys/')
  return data
}

export async function getJourney(id: number): Promise<Journey> {
  const { data } = await api.get<Journey>(`/journeys/${id}`)
  return data
}

export async function createJourney(payload: JourneyPayload): Promise<Journey> {
  const { data } = await api.post<Journey>('/journeys/', payload)
  return data
}

export async function updateJourney(id: number, payload: Partial<JourneyPayload>): Promise<Journey> {
  const { data } = await api.put<Journey>(`/journeys/${id}`, payload)
  return data
}

export async function deleteJourney(id: number): Promise<void> {
  await api.delete(`/journeys/${id}`)
}

// ── Test Runs ───────────────────────────────────────────────────────────────
export async function getTests(): Promise<TestRun[]> {
  const { data } = await api.get<TestRun[]>('/tests/')
  return data
}

export async function getTest(id: number): Promise<TestRun> {
  const { data } = await api.get<TestRun>(`/tests/${id}`)
  return data
}

export async function createTest(payload: TestRunCreatePayload): Promise<TestRun> {
  const { data } = await api.post<TestRun>('/tests/', payload)
  return data
}

export async function planJourney(payload: {
  target_url: string
  target_mode: 'demo' | 'custom'
  testing_goal?: string
  journey_description?: string
  max_steps?: number
}): Promise<PlanJourneyResponse> {
  const { data } = await api.post<PlanJourneyResponse>('/tests/plan-journey', payload)
  return data
}

export async function runTest(id: number): Promise<{ started: boolean; test_run_id: number; status: string }> {
  const { data } = await api.post<{ started: boolean; test_run_id: number; status: string }>(`/tests/${id}/run`)
  return data
}

export async function cancelTest(id: number): Promise<{ cancelled: boolean; test_run_id: number }> {
  const { data } = await api.post<{ cancelled: boolean; test_run_id: number }>(`/tests/${id}/cancel`)
  return data
}

export async function deleteTest(id: number): Promise<void> {
  await api.delete(`/tests/${id}`)
}

export async function getPersonaRuns(testRunId: number): Promise<PersonaRun[]> {
  const { data } = await api.get<PersonaRun[]>(`/tests/${testRunId}/persona-runs`)
  return data
}

export async function getJourneySteps(personaRunId: number): Promise<JourneyStep[]> {
  const { data } = await api.get<JourneyStep[]>(`/tests/persona-runs/${personaRunId}/steps`)
  return data
}

// ── Findings ────────────────────────────────────────────────────────────────
export async function getFindings(params?: {
  test_run_id?: number
  severity?: string
  finding_type?: string
  status?: string
}): Promise<Finding[]> {
  const { data } = await api.get<Finding[]>('/findings/', { params })
  return data
}

export async function reviewFinding(
  findingId: number,
  payload: { decision: FindingStatus; reviewer_name?: string; comment?: string },
): Promise<Finding> {
  const { data } = await api.post<Finding>(`/findings/${findingId}/review`, payload)
  return data
}

// ── Reports & Comparison ────────────────────────────────────────────────────
export async function getReports(): Promise<ReportSummary[]> {
  const { data } = await api.get<ReportSummary[]>('/reports/')
  return data
}

export async function compareRuns(baselineId: number, candidateId: number): Promise<ComparisonResponse> {
  const { data } = await api.get<ComparisonResponse>('/reports/compare', {
    params: { baseline_id: baselineId, candidate_id: candidateId },
  })
  return data
}

export function getCsvExportUrl(testRunId?: number): string {
  return testRunId ? `${API_BASE_URL}/reports/export/csv?test_run_id=${testRunId}` : `${API_BASE_URL}/reports/export/csv`
}

export function getPdfExportUrl(testRunId: number): string {
  return `${API_BASE_URL}/reports/${testRunId}/export/pdf`
}

// ── Demo App ────────────────────────────────────────────────────────────────
export async function getDemoAppStatus(): Promise<DemoStatusResponse> {
  const { data } = await api.get<DemoStatusResponse>('/demo-app/status')
  return data
}

export async function resetDemoApp(uxIssueMode = false): Promise<{ reset: boolean; message: string }> {
  const { data } = await api.post('/demo-app/reset', { ux_issue_mode: uxIssueMode })
  return data
}

export default api
