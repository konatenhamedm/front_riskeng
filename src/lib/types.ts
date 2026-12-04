export type Role = 'ADMIN' | 'REVIEWER' | 'ENGINEER' | 'HR' | 'EMPLOYEE'
/** Profils du cabinet (les profils RH et Employé relèvent des entreprises assurées). */
export type CabinetRole = 'ADMIN' | 'REVIEWER' | 'ENGINEER'

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Administrateur du cabinet',
  REVIEWER: 'Responsable de mission / relecteur',
  ENGINEER: 'Ingénieur terrain',
  HR: 'Responsable RH',
  EMPLOYEE: 'Employé',
}

export interface User {
  id: number
  email: string
  first_name: string
  last_name: string
  full_name: string
  phone: string
  role: Role
  can_sign_technical_opinion: boolean
  signature_name: string
  mfa_enabled: boolean
  mfa_setup_required: boolean
  is_active: boolean
  last_login: string | null
  organizations: { id: string; name: string }[]
}

export interface Invitation {
  id: number
  email: string
  role: Role
  can_sign_technical_opinion: boolean
  expires_at: string
  accepted_at: string | null
  created_at: string
  status: 'pending' | 'accepted' | 'expired'
  dev_link?: string
}

export interface AuditEntry {
  id: number
  occurred_at: string
  actor: number | null
  actor_email: string
  action: string
  object_type: string
  object_id: string
  before: unknown
  after: unknown
  ip: string | null
}

export const AUDIT_LABEL: Record<string, string> = {
  LOGIN: 'Connexion', LOGIN_FAILED: 'Échec de connexion', LOGOUT: 'Déconnexion', USER_CREATE: 'Création de compte',
  USER_INVITE: 'Invitation', INVITE_ACCEPT: 'Invitation acceptée', ROLE_CHANGE: 'Changement de rôle',
  USER_DEACTIVATE: 'Désactivation', PASSWORD_CHANGE: 'Changement de mot de passe', PASSWORD_RESET: 'Réinitialisation de mot de passe',
  MFA_ENABLE: '2FA activée', MFA_DISABLE: '2FA désactivée', VALIDATE: 'Validation', VALUE_EDIT: 'Édition de valeur',
  PUBLISH: 'Publication', DOWNLOAD_SENSITIVE: 'Téléchargement sensible',
  EMPLOYEE_CREATE: 'Employé créé', EMPLOYEE_UPDATE: 'Employé modifié', EMPLOYEE_DEACTIVATE: 'Employé : départ / retour', EMPLOYEE_IMPORT: 'Import d’employés',
  HR_ACCESS_GRANT: 'Accès RH accordé', HR_ACCESS_REVOKE: 'Accès RH terminé',
}

// ───────── Annuaire ─────────
export interface Organization {
  id: string; name: string; legal_form: string; registration_no: string; address: string; country: string
  notes: string; is_active: boolean; site_count?: number
}
export interface Site {
  id: string; permanent_code: string; name: string; address: string; city: string; country: string
  latitude: string | null; longitude: string | null; activity: string
  operating_company: string | null; operating_company_name: string | null; is_active: boolean
}
export interface SiteBrief { id: string; permanent_code: string; name: string; address: string; city: string; activity: string; operating_company_name: string | null }

// ───────── Missions ─────────
export type OrgRole = 'MANDANT' | 'INSURER' | 'BROKER' | 'INSURED_GROUP' | 'OPERATING_COMPANY'
export const ORG_ROLE_LABEL: Record<OrgRole, string> = {
  MANDANT: 'Mandant', INSURER: 'Assureur', BROKER: 'Courtier', INSURED_GROUP: 'Groupe assuré', OPERATING_COMPANY: 'Société exploitante',
}
export type MissionStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED'
export type SiteStatus = 'PREPARATION' | 'IN_PROGRESS' | 'SUBMITTED' | 'TO_COMPLETE' | 'VALIDATED' | 'PUBLISHED'

export interface MissionOrg { organization: string; organization_name?: string; role: OrgRole; role_label?: string }
export interface Mission {
  id: string; reference: string; object: string; mandant: string; mandant_name: string; insured: string; insured_name: string
  start_date: string; end_date: string; manager: number; manager_name: string; status: MissionStatus
  priority_scale: string | null; parent_mission: string | null; cutoff_date: string | null
  organizations: MissionOrg[]; site_count: number; validated_count: number; is_multi_site: boolean; can_manage: boolean
}
export interface MissionSite {
  id: string; mission: string; mission_reference: string; mission_object: string; site: SiteBrief
  engineer: number | null; engineer_name: string | null; status: SiteStatus; selected_in_scope: boolean
  questionnaire_version: string | null; questionnaire_label: string | null; activity_modules: string[]; question_count: number
  submitted_at: string | null; validated_at: string | null; visit_count: number; allowed_transitions: SiteStatus[]
}
export interface VisitParticipant { id?: string; name: string; function: string; organization: string }
export interface Visit { id: string; visited_on: string; restrictions: string; is_follow_up: boolean; participants: VisitParticipant[] }
export interface SiteDependency {
  id: string; from_site: string; from_site_name: string; to_site: string; to_site_name: string
  kind: string; description: string; assumptions: string; delay_days: number | null; fallback_capacity: string
}

// ───────── Catalogue ─────────
export interface Theme { id: string; code: string; label: string; order: number }
export interface ActivityModule { id: string; code: string; label: string }
export type VersionStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export interface QuestionnaireVersion { id: string; name: string; version_no: number; status: VersionStatus; published_at: string | null; notes: string; question_count: number }
export type VerificationMode = 'MAINTENANCE_DECLARATION' | 'DIRECT_OBSERVATION' | 'DOCUMENTED_TEST'
export const MODE_LABEL: Record<VerificationMode, string> = {
  MAINTENANCE_DECLARATION: 'Déclaration d’entretien', DIRECT_OBSERVATION: 'Observation directe', DOCUMENTED_TEST: 'Essai documenté',
}
export interface Question {
  id: string; version: string; code: string; theme: string; theme_label: string; module: string | null; module_label: string | null
  label: string; guidance: string; expected_checks: string; allowed_modes: VerificationMode[]; order: number; is_required: boolean
}

// ───────── Import ─────────
export interface ImportError { level: 'error' | 'warning'; sheet: string; row: number | null; field: string; message: string }
export interface ImportJob {
  id: string; kind: 'CATALOGUE' | 'SITES'; kind_label: string; filename: string; sha256: string; status: 'PREVIEW' | 'APPLIED' | 'FAILED'
  stats: { sheet?: string; rows_read?: number; blank_ignored?: number; to_create?: number; to_update?: number; unchanged?: number; errors?: number; warnings?: number; created?: number; updated?: number }
  created_at: string; applied_at: string | null; errors: ImportError[]; error_total: number
}

// ───────── Saisie terrain ─────────
export type Rating = 'NOT_VERIFIED' | 'SATISFACTORY' | 'TO_IMPROVE' | 'INSUFFICIENT' | 'NOT_APPLICABLE'
export type CompletenessStatus = 'PENDING' | 'NA_JUSTIFIED' | 'NA_ANOMALY' | 'DOCUMENTED' | 'INCOMPLETE'
export type PriorityCode = 'P1' | 'P2' | 'P3' | 'P4'
export interface Missing { code: string; label: string }
export interface Measurement { id: string; control: string; label: string; required_value: string | null; measured_value: string | null; unit: string; instrument_ref: string }
export interface Control {
  id: string; mission_site: string; question: string; code: string; question_label: string; guidance: string; expected_checks: string
  allowed_modes: VerificationMode[]; theme: string; theme_label: string; module_label: string | null; visit: string | null
  zone: string | null; zone_name: string | null; asset_ref: string; verification_mode: VerificationMode | ''; rating: Rating; na_reason: string
  finding: string; priority: PriorityCode | ''; assessed_on: string | null; engineer: number | null; engineer_name: string | null; version: number
  measurements: Measurement[]; evidence_ids: string[]; actions: { id: string; code: string; priority: PriorityCode; status: ActionStatus }[]; completeness: { status: CompletenessStatus; missing: Missing[] }
}
export interface Zone { id: string; mission_site: string; name: string; kind: 'ZONE' | 'ASSET' }
export interface Evidence {
  id: string; mission_site: string; kind: VerificationMode; caption: string; zone: string | null; zone_name: string | null; author: number | null
  author_name: string | null; taken_at: string | null; is_restricted: boolean; mime: string; size: number; original_name: string
  scan_status: string; controls: string[]; client_uuid: string | null; created_at: string; is_image: boolean
}
export interface Summary { total: number; applicable: number; documented: number; pending: number; incomplete: number; na_justified: number; na_anomaly: number; rate: number | null }
export interface SummaryResponse { overall: Summary; themes: (Summary & { theme: string; label: string })[] }
export interface SubmissionIssue { control: string; code: string; question: string; theme: string; status: CompletenessStatus; missing: Missing[] }
export interface SubmissionCheck { ready: boolean; pending: number; issues: SubmissionIssue[]; summary: Summary }

// ───────── Actions ─────────
export type ActionStatus = 'OPEN' | 'IN_PROGRESS' | 'BLOCKED' | 'CLOSED_VERIFIED' | 'CANCELLED'
export interface Action {
  id: string; code: string; mission_site: string; site_name: string; mission: string; mission_reference: string
  expected_result: string; responsible: string; priority: PriorityCode; issued_on: string; target_due: string; agreed_due: string | null
  due_date: string; due_basis: 'AGREED' | 'TARGET'; is_overdue: boolean; days_late: number; budget_fcfa: string | null; obstacle: string
  status: ActionStatus; controls: { id: string; code: string; priority: PriorityCode | ''; rating: Rating }[]
  p1_alert: boolean; p1_missing: string[]; p1_measure: string; p1_recipient: string; p1_notified_at: string | null
  proposed_priority: PriorityCode | null; priority_conflict: boolean; closure_evidence: string | null; closed_on: string | null
  verified_by_name: string | null; closed_after_visit: boolean; cancel_reason: string; reviewed_on: string | null
  postponements: { id: string; old_due: string; new_due: string; reason: string; author_name: string | null; created_at: string }[]
  decisions: { id: string; proposed_priority: PriorityCode; retained_priority: PriorityCode; reason: string; decided_by_name: string | null; created_at: string }[]
  can_manage: boolean; can_edit: boolean; created_at: string
}
export interface ActionSummary {
  as_of: string; total: number; by_status: Partial<Record<ActionStatus, number>>; active_by_priority: Partial<Record<PriorityCode, number>>
  overdue: number; overdue_on_target_basis: number; p1_active: number; budget_fcfa: string | null; budget_missing: number
}

// ───────── Formules paramétrables ─────────
export type CalcStatus = 'OK' | 'INCOMPLETE' | 'BLOCKED' | 'ERROR'
export interface Calc {
  value: string | null; display: string | null; status: CalcStatus; missing: string[]; missing_labels: string[]; message: string
  formula: string; version: number; unit: string
}
export interface FormulaVariable { name: string; label: string; unit: string; kind: 'number' | 'percent' | 'flag'; required: boolean }
export interface TestCase { name?: string; inputs: Record<string, string | number | null>; expected?: string | null; expected_status?: string | null }
export interface FormulaVersion {
  id: string; version_no: number; expression: string; variables: FormulaVariable[]; validations: { expr: string; message: string }[]
  test_cases: TestCase[]; comment: string; author_name: string | null; created_at: string
}
export interface Formula {
  id: string; code: string; label: string; description: string; category: string; category_label: string; unit: string; decimals: number
  is_builtin: boolean; current: FormulaVersion; version_count: number
}
export interface Parameter { id: string; code: string; label: string; value: string; unit: string; description: string }
export interface EvalResult { status: CalcStatus | 'SYNTAX'; value: string | null; missing: string[]; message: string; variables: string[]; parameters_used: string[]; kind?: string }
export interface PriorityScale {
  id: string; name: string; is_default: boolean
  levels: { priority: PriorityCode; label: string; color: string; target_days: number; requires_same_day_alert: boolean }[]
}

// ───────── Capitaux ─────────
export type Category = 'BUILDING' | 'EQUIPMENT' | 'STOCK_OWN' | 'STOCK_THIRD'
export interface InventoryBase { id: string; mission_site: string; zone: string | null; zone_name: string | null; name: string; ownership: 'OWN' | 'THIRD_PARTY'; included_in_capital: boolean; source: string; price_date: string | null; assumptions: string; category: Category }
export interface BuildingLine extends InventoryBase { retained_surface_m2: string | null; unit_rebuild_cost: string | null; ancillary_costs: string | null; basis: string; vat_included: boolean | null; exclusions: string; calc: Calc }
export interface EquipmentLine extends InventoryBase { quantity: string | null; unit_price_fx: string | null; currency: string; fx_rate: string | null; fx_source: string; fx_date: string | null; ancillary_fcfa: string | null; calc: Calc }
export interface StockLine extends InventoryBase { quantity: string | null; unit_cost_visit: string | null; unit_cost_peak: string | null; retained_basis: 'VISIT_DAY' | 'PEAK'; calc: Calc & { visit_day: Calc; peak: Calc } }
export interface CapitalCategory {
  category: Category; label: string; line_count: number; included_count: number; incomplete_count: number; evaluation_status: 'COMPLETE' | 'INCOMPLETE' | 'EMPTY'
  subtotal_available: string; evaluated: string | null; declared: string | null; gap: Calc | null; gap_pct: Calc | null; is_reviewed: boolean
  bases_comparable: boolean | null; comparability_note: string; validated_value: string | null; validated_at: string | null; validated_formulas: Record<string, number>
  stale: boolean; can_validate: boolean; blockers: string[]
}
export interface CapitalsResponse {
  categories: CapitalCategory[]
  totals: { subtotal_available: string; evaluated: string | null; declared: string | null; validated: string; incomplete_categories: Category[]; empty_categories: Category[]; gap: Calc | null; gap_pct: Calc | null; is_complete: boolean }
}

// ───────── Interruption d'exploitation ─────────
export interface Margin {
  id?: string; mission_site: string; ca_reference?: string | null; charges_deductibles?: string | null; adjustments?: string | null; adjustments_doc?: string; base_validated?: boolean
  indemnity_period_months?: number | null; seasonality?: string; source?: string; validated_by_name?: string | null; report: { margin: Calc | null; rate: Calc | null }
}
export interface Period {
  id: string; scenario: string; label: string; start_date: string | null; end_date: string | null; expected_revenue: string | null; residual_revenue: string | null
  margin_rate: string | null; fixed_charge_savings: string | null; extra_costs: string | null; source: string; rate_validated: boolean
}
export interface ScenarioReport {
  periods: { id: string; calc: Calc; issues: string[]; complete: boolean; months: number | null }[]; complete_periods: number; total_periods: number; pe_total: string
  dm_nets: Calc; total: Calc | null; partial: boolean; months_covered: number; gaps: string[][]; blockers: string[]; can_validate: boolean
}
export interface Scenario {
  id: string; mission: string; mission_site: string | null; kind: 'MAIN' | 'ALTERNATIVE' | 'COMMON'; name: string; event: string; hypotheses: string; dependency_assumptions: string
  recovery_horizon_months: number | null; damage_buildings: string | null; damage_equipment: string | null; damage_stock_own: string | null; third_party_goods: string | null
  extra_costs: string | null; salvage: string | null; is_validated: boolean; validated_total: string | null; validated_by_name: string | null; validated_at: string | null
  validated_formulas: Record<string, number>; sites: string[]; periods: Period[]; report: ScenarioReport
}
export interface WaterCheck { id: string; mission_site: string; measure_point: string; usable_volume_m3: string | null; flow_m3h: string | null; limits: string; instrument_ref: string; measured_on: string | null; calc: Calc & { measure_point: string; limits: string } }

export interface ProtectionCheck { id: string; mission_site: string; kind: string; kind_label: string; criterion: string; compare: 'GTE' | 'LTE' | 'EQ'; required_value: string | null; measured_value: string | null; unit: string; instrument_ref: string; measured_on: string | null; result: 'CONFORM' | 'NON_CONFORM' | 'NOT_ASSESSED'; result_label: string; derived: boolean; comment: string }
export interface Claim { id: string; occurred_on: string | null; cause: string; amount_fcfa: string | null; consequences: string; follow_up: string; source: string; to_confirm: boolean }
export interface Interview { id: string; interviewee: string; function: string; held_on: string | null; statement: string; corroboration: 'CORROBORATED' | 'UNCORROBORATED' | 'CONTRADICTED'; corroboration_label: string }

// ───────── Rapports ─────────
export type ReportKind = 'SITE' | 'GROUP'
export type ReportStatus = 'DRAFT' | 'PUBLISHED' | 'SUPERSEDED'
export interface ReportFile { id: string; format: 'DOCX' | 'PDF' | 'DOCX_RETURNED'; size: number; sha256: string; note: string; author_name: string | null; created_at: string }
export interface Report {
  id: string; kind: ReportKind; mission: string; mission_reference: string; mission_site: string | null; site_name: string | null; template: string | null; template_name: string | null
  title: string; cutoff_date: string; language: string; options: { photos?: boolean; controls?: boolean; charts?: boolean }; status: ReportStatus; version_no: number | null
  is_partial: boolean; editorial: Record<string, string>; author_name: string | null; validator_name: string | null; published_at: string | null; created_at: string
  files: ReportFile[]; report_sites: { mission_site: string; site_name: string; state: 'INCLUDED' | 'PENDING'; retained_version: number | null }[]
  summary: { incomplete?: string[]; photos?: number; restricted_excluded?: number; included?: string[]; pending?: string[]; note?: string; summary?: { documented: number; applicable: number; rate: number | null } }
  can_edit: boolean; can_publish: boolean; is_manager: boolean
}
export interface ReportTemplate { id: string; kind: ReportKind; name: string; cover_title: string; footer_text: string; sections: string[]; is_active: boolean; is_default: boolean; has_base_docx: boolean }
export interface Stamp { id: string; kind: 'FIRM' | 'PERSONAL'; user: number | null; user_name: string | null; label: string; is_active: boolean }
export interface Perimeter { sites: { mission_site: string; site: string; status: SiteStatus; state: 'INCLUDED' | 'PENDING'; retained_version: number | null }[]; included: string[]; pending: string[]; is_partial: boolean; can_generate: boolean }
export interface AcceptedLimit { id: string; mission_site: string; scope: string; reference: string; description: string; reason: string; accepted_by_name: string | null; created_at: string }

// ───────── Tableaux de bord et qualité ─────────
export interface Ratio { numerator: number; denominator: number; rate: number | null }
export interface ControlsSummary { total: number; applicable: number; documented: number; pending: number; incomplete: number; na_justified: number; na_anomaly: number; rate: number | null; numerator: number; denominator: number; ratings: Record<Rating, number>; rating_labels: Record<Rating, string> }
export interface ActionsSummary { total: number; active: number; by_status: Partial<Record<ActionStatus, number>>; active_by_priority: Partial<Record<PriorityCode, number>>; overdue: number; overdue_on_target_basis: number; p1_active: number; budget: string | number; budget_missing: number; closed_at_visit: number; closed_after_visit: number }
export interface Dashboard {
  scope: { scope: string; sites: number; as_of: string }
  controls: ControlsSummary
  group_rate: Ratio & { method: string }
  by_theme: ({ theme_id: string; theme: string } & Ratio & { applicable: number; documented: number })[]
  by_engineer: ({ engineer_id: number | null; engineer: string; sites: number } & Ratio)[]
  by_site: ({ site_id: string; site: string; mission: string; status: SiteStatus; status_label: string; engineer: string; actions_active: number } & Ratio)[]
  actions: ActionsSummary
  visit_vs_closure: { findings_at_visit: number; closures_at_visit: number; closures_after_visit: number }
  capitals: { categories: { category: Category; label: string; declared: string; evaluated: string; subtotal: string; sites_complete: number; sites_total: number; sites_incomplete: string[]; complete: boolean; gap: Calc | null; gap_pct: Calc | null }[] }
  scenarios: { id: string; site_id: string; site: string; name: string; kind: string; dm_nets: string | null; pe_total: string; total: string | null; validated: boolean; partial: boolean; blockers: string[] }[]
}
export interface DrillResult { kind: 'controls' | 'actions' | 'capitals' | 'scenarios'; label: string; count: number; rows: Record<string, any>[] }
export interface AnomalyRow { site_id: string; site: string; mission: string; ref: string; message: string; link: { type: 'control' | 'action' | 'calcs' | 'dossier'; id: string; site_id: string } }
export interface AnomalyType { code: string; label: string; severity: 'high' | 'medium' | 'low'; count: number; rows: AnomalyRow[] }
export interface Anomalies { scope: { sites: number; as_of: string }; total: number; by_severity: Record<'high' | 'medium' | 'low', number>; types: AnomalyType[] }

// ───────── Ressources humaines (employés des entreprises assurées) ─────────
export type EmployeeAccount = 'none' | 'invited' | 'active' | 'disabled'
export interface Employee {
  id: string; organization: string; organization_name: string; matricule: string; last_name: string; first_name: string; full_name: string
  email: string; phone: string; job_title: string; department: string; site: string | null; site_name: string | null
  hire_date: string | null; is_active: boolean; account: EmployeeAccount
}
export interface HrOrganization { id: string; name: string; employee_count: number }
export interface HrAccess { id: string; user: number; user_name: string; user_email: string; organization: string; organization_name: string; starts_on: string; ends_on: string | null; is_current: boolean }
export interface HrInvitation { id: number; email: string; organization: string; organization_name: string; expires_at: string }
export interface EmployeeImportPreview {
  stats: { rows_read: number; to_create: number; to_update: number; unchanged: number; errors: number; accounts_eligible: number; without_email: number }
  rows: { row: number; action: 'create' | 'update' | 'unchanged' | 'error'; matricule: string; name: string; email: string; warning: string | null }[]
  errors: { row: number; field: string; message: string }[]
  error_total: number
}
export interface InviteResult { invited: number; skipped: { matricule: string; name: string; reason: string }[] }
export interface EmployeeImportResult { created: number; updated: number; unchanged: number; skipped_errors: number; accounts: InviteResult | null }

// Vues RH en lecture seule (périmètre de l'entreprise)
export interface HrDashboard {
  employees: { active: number; left: number; hired_last_12_months: number; with_account: number; without_account: number; without_email: number }
  by_site: { label: string; count: number }[]
  by_department: { label: string; count: number }[]
  sites: number; reports_published: number
  actions: { open: number; overdue: number; p1_open: number; closed: number }
}
export interface HrSite { id: string; permanent_code: string; name: string; address: string; city: string; activity: string; organization_name: string; employee_count: number }
export interface HrReport { id: string; title: string; site_name: string; site_code: string; mission_reference: string; version_no: number; cutoff_date: string; published_at: string; formats: ('PDF' | 'DOCX')[] }
export interface HrAction { id: string; code: string; site_name: string; priority: string; expected_result: string; responsible: string; status: string; status_label: string; issued_on: string; due: string; is_overdue: boolean; closed_on: string | null }
