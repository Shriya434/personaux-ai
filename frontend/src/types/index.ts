// ── Shared TypeScript types for PersonaUX AI ──────────────────────────────

export type TechSavviness = 'low' | 'medium' | 'high'
export type DifficultyLevel = 'easy' | 'medium' | 'hard'
export type TargetMode = 'demo' | 'custom'
export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low' | 'info'
export type FindingStatus = 'open' | 'accepted' | 'rejected' | 'fixed'
export type TestStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
export type PersonaRunStatus = 'pending' | 'running' | 'completed' | 'partially_completed' | 'failed' | 'abandoned' | 'cancelled'

export interface Persona {
  id: number
  name: string
  age?: number
  occupation?: string
  tech_savviness: TechSavviness
  goals?: string
  frustrations?: string
  behaviour_traits: string[]
  accessibility_needs: string[]
  testing_focus?: string
  difficulty_level: DifficultyLevel
  description?: string
  avatar_emoji: string
  is_default: number
  created_at: string
  updated_at?: string
}

export interface PersonaPayload {
  name: string
  age?: number
  occupation?: string
  tech_savviness: TechSavviness
  goals?: string
  frustrations?: string
  behaviour_traits: string[]
  accessibility_needs: string[]
  testing_focus?: string
  difficulty_level: DifficultyLevel
  description?: string
  avatar_emoji: string
}

export interface JourneyStepDef {
  step: number
  action: string
  description: string
  selector?: string
  url?: string
  hint?: string
}

export interface Journey {
  id: number
  name: string
  description?: string
  start_url: string
  optional_url?: string
  steps: JourneyStepDef[]
  expected_outcome?: string
  interaction_hints?: string
  is_default: number
  created_at: string
  updated_at?: string
}

export interface JourneyPayload {
  name: string
  description?: string
  start_url: string
  optional_url?: string
  steps: JourneyStepDef[]
  expected_outcome?: string
  interaction_hints?: string
}

export interface JourneyStep {
  id: number
  persona_run_id: number
  step_number: number
  action: string
  description?: string
  target_selector?: string
  url?: string
  status: string
  screenshot_path?: string
  duration_ms?: number
  ai_thought?: string
  friction_detected: number
  error_message?: string
  created_at: string
}

export interface PersonaRun {
  id: number
  test_run_id: number
  persona_id: number
  status: string
  ux_score?: number
  accessibility_score?: number
  total_steps: number
  completed_steps: number
  duration_seconds?: number
  summary?: string
  error_message?: string
  started_at?: string
  completed_at?: string
  created_at: string
  journey_steps: JourneyStep[]
}

export interface ReviewRecord {
  id: number
  finding_id: number
  decision: FindingStatus
  reviewer_name: string
  comment?: string
  created_at: string
}

export interface Finding {
  id: number
  test_run_id: number
  persona_run_id?: number
  step_number?: number
  finding_type?: string
  category?: string
  severity?: SeverityLevel
  title: string
  persona_name?: string
  journey_name?: string
  description?: string
  evidence?: string
  user_impact?: string
  explanation?: string
  suggested_fix?: string
  confidence_score?: number
  screenshot_path?: string
  element_selector?: string
  page_url?: string
  wcag_criteria?: string
  axe_rule_id?: string
  impact_score?: number
  status: FindingStatus
  reviewed_at?: string
  created_at: string
  reviews: ReviewRecord[]
}

export interface TestLogEntry {
  timestamp: string
  level: string
  message: string
}

export interface TestRun {
  id: number
  name: string
  target_url: string
  journey_id?: number
  journey_ids?: number[]
  persona_id?: number
  status: TestStatus
  target_mode?: TargetMode
  ux_issue_mode: number
  capture_screenshots?: number
  run_accessibility?: number
  run_ai_analysis?: number
  max_execution_seconds?: number
  max_steps?: number
  testing_goal?: string
  journey_description?: string
  journey_steps?: string
  total_steps: number
  completed_steps: number
  ux_score?: number
  accessibility_score?: number
  summary?: string
  logs: TestLogEntry[]
  duration_seconds?: number
  error_message?: string
  started_at?: string
  completed_at?: string
  created_at: string
  persona_runs: PersonaRun[]
  findings: Finding[]
}

export interface TestRunCreatePayload {
  name: string
  target_url: string
  journey_id?: number
  journey_ids?: number[]
  persona_ids: number[]
  target_mode: TargetMode
  ux_issue_mode: boolean
  capture_screenshots: boolean
  run_accessibility: boolean
  run_ai_analysis: boolean
  max_execution_seconds: number
  max_steps?: number
  testing_goal?: string
  journey_description?: string
  journey_steps?: string
}

export interface PlannedStep {
  step: number
  action: 'navigate' | 'fill' | 'click' | 'verify'
  description: string
  target_text?: string
  selector?: string
  url?: string
  hint?: string
}

export interface PlanJourneyResponse {
  target_url: string
  website_title: string
  detected_purpose: string
  testable: boolean
  testability_reason?: string
  auth_required: boolean
  captcha_detected: boolean
  suggested_goals: string[]
  planned_steps: PlannedStep[]
  planner_engine: string
}

export interface ReportSummary {
  test_run_id: number
  name: string
  target_url: string
  status: string
  ux_issue_mode: number
  ux_score?: number
  accessibility_score?: number
  duration_seconds?: number
  total_findings: number
  severity_counts: Record<string, number>
  type_counts: Record<string, number>
  status_counts: Record<string, number>
  persona_count: number
  summary?: string
  created_at: string
  completed_at?: string
  findings: Finding[]
}

export interface PersonaPerformanceItem {
  persona_id: number
  persona_name: string
  status: string
  ux_score?: number
  accessibility_score?: number
  completed_steps: number
  total_steps: number
  findings_count: number
}

export interface ComparisonIssueItem {
  title: string
  severity: string
  category: string
  persona_name?: string
  journey_name?: string
}

export interface RunComparisonItem {
  test_run_id: number
  name: string
  target_url: string
  ux_issue_mode: number
  status: string
  ux_score?: number
  accessibility_score?: number
  journey_completion_rate: number
  test_success_rate: number
  total_steps: number
  completed_steps: number
  total_findings: number
  critical_count: number
  high_count: number
  critical_high_count: number
  accessibility_count: number
  severity_counts: Record<string, number>
  duration_seconds?: number
  persona_performance: PersonaPerformanceItem[]
  created_at: string
}

export interface ComparisonResponse {
  baseline: RunComparisonItem
  candidate: RunComparisonItem
  ux_score_delta?: number
  accessibility_score_delta?: number
  findings_delta: number
  critical_high_delta: number
  completion_rate_delta: number
  success_rate_delta: number
  resolved_issues: ComparisonIssueItem[]
  remaining_issues: ComparisonIssueItem[]
  new_issues: ComparisonIssueItem[]
  improved_journeys: string[]
  worsened_journeys: string[]
}

export interface DemoStatusResponse {
  url: string
  reachable: boolean
  status_code?: number
  ux_issue_mode: boolean
  last_reset_at?: string
  checked_at: string
  error?: string
}

export const SEVERITY_COLORS: Record<SeverityLevel, string> = {
  critical: 'badge-red',
  high:     'badge-orange',
  medium:   'badge-yellow',
  low:      'badge-blue',
  info:     'badge-gray',
}
