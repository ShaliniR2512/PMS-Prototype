/* =====================================================================
   PMS domain model. Mirrors the BRD (PMS Goal Setting Blueprint) and the
   High-Level UI Design document. Plain serialisable data only, because
   everything is persisted to localStorage.
   ===================================================================== */

export type ID = string
/** ISO date string, yyyy-mm-dd */
export type ISODate = string
/** ISO date-time string */
export type ISODateTime = string

/* ---------------- Mock Core HR ---------------- */
export interface Employee {
  id: ID
  code: string
  name: string
  designation: string
  department: string
  businessUnit: string
  legalEntity: string
  location: string
  grade: string
  gradeBand: string
  jobFamily: string
  employeeType: 'Permanent' | 'Contract' | 'Intern'
  doj: ISODate
  managerId: ID | null
  email: string
  onNotice?: boolean
  /** Core HR / payroll data used by compensation (BRD Part 2) */
  fixedPay?: number
  gradeSince?: ISODate
  onLongLeave?: boolean
  separatedOn?: ISODate
  /** previous manager in this cycle (mid-year transfer, R24) */
  previousManagerId?: ID
}

export type PersonaKey = 'PMS_ADMIN' | 'HRBP' | 'CB' | 'FINANCE' | 'EMPLOYEE' | 'MANAGER' | 'L2_APPROVER'

export interface HrbpMapping {
  employeeId: ID
  departments: string[]
}

export interface L2Rule {
  id: ID
  grades: string[]
  departments: string[]
  approver: 'SKIP_LEVEL' | 'HOD' | 'NAMED'
  namedApproverId?: ID
}

/* ---------------- Masters ---------------- */
export type UomDataType =
  | 'NUMBER' | 'PERCENT' | 'CURRENCY' | 'DURATION' | 'DATE' | 'MILESTONE' | 'SCALE' | 'BOOLEAN'

export interface Uom {
  id: ID
  name: string
  dataType: UomDataType
  allowedDirectionIds: ID[]
  decimals: number
  symbol?: string
  scaleMin?: number
  scaleMax?: number
  exampleKpi?: string
  exampleTarget?: string
  active: boolean
  system?: boolean
}

export type DirectionFormula = 'HIGHER' | 'LOWER' | 'EXACT' | 'DATE' | 'MILESTONE' | 'BOOLEAN'

export interface DelaySlab { upToDays: number; pct: number }

export interface TargetDirection {
  id: ID
  name: string
  formula: DirectionFormula
  tolerancePct?: number
  delaySlabs?: DelaySlab[]
  milestoneScoring?: 'STEPS' | 'PERCENT_DONE'
  capPct: number
  description: string
  active: boolean
  system?: boolean
}

export interface GoalCategory {
  id: ID
  name: string
  code: string
  description: string
  color: string
  minWeight?: number
  maxWeight?: number
  mandatory: boolean
  order: number
  active: boolean
}

export interface RatingLevel {
  value: number
  label: string
  description: string
  minPct: number
  maxPct: number
  color: string
}

export interface RatingScale {
  id: ID
  name: string
  points: number
  appliesTo: 'GOAL' | 'OVERALL' | 'BOTH'
  levels: RatingLevel[]
  commentMandatoryExtremes: boolean
  allowDecimal: boolean
  active: boolean
}

/* ---------------- Admin configuration ---------------- */
export type GoalSource =
  | 'LIBRARY' | 'CUSTOM' | 'ASSIGNED' | 'SUGGESTED' | 'SHARED' | 'COPIED' | 'ORGANISATION'

export type LockableField = 'title' | 'description' | 'category' | 'kpi' | 'uom' | 'direction' | 'target'

export interface GoalRules {
  minGoals: number
  maxGoals: number
  weightageEnabled: boolean
  totalWeight: number
  minWeight: number
  maxWeight: number
  targetMandatory: boolean
  /** goal cascading: employees may break each goal into sub-goals */
  allowCascading: boolean
  /** most sub-goals one goal may have (1 or more) */
  maxSubGoals: number
  categoryWeightLimits: boolean
  allowedSources: { library: boolean; custom: boolean; copy: boolean; shared: boolean; suggested: boolean }
  /** fields an employee may edit on a library goal */
  libraryEditable: LockableField[]
  copyWeightHandling: 'KEEP' | 'RESET'
  alignment: 'HIDDEN' | 'OPTIONAL' | 'MANDATORY'
  visibility: 'CHAIN' | 'DEPARTMENT'
}

export interface ApprovalSettings {
  approvalRequired: boolean
  levels: 1 | 2
  managerCanEdit: boolean
  managerCanAdd: boolean
  managerCanDelete: 'NONE' | 'ASSIGNED' | 'ALL'
  sendBackCommentMandatory: boolean
  acknowledgeAfterEdit: boolean
  allowWithdraw: boolean
  bulkApprove: boolean
  autoApproveDays: number | null
  noManagerRouting: 'HRBP' | 'PMS_ADMIN'
  allowChangeRequests: boolean
}

/* ---- Part 2: check-ins, review template, calibration & release, compensation ---- */
export interface CheckinSettings {
  frequency: 'MONTHLY' | 'QUARTERLY' | 'ADHOC'
  managerResponseRequired: boolean
  continuousFeedback: boolean
  feedbackVisibility: 'MANAGER' | 'SHARED'
  midYearFields: { actual: boolean; status: boolean; comment: boolean; summary: boolean; changeRequest: boolean }
  indicativeRating: boolean
}

export interface ReviewTemplate {
  goalsWeight: number
  competencyWeight: number
  ratingScaleId: ID
  halfRatings: boolean
  ratingMethod: 'CALCULATED' | 'HYBRID' | 'MANUAL'
  /** max distance of the manager goal rating from the calculated one; 0 = no limit */
  overrideLimit: number
  achievementCap: number
  /** overall score -> final rating: rating applies from `from` upwards */
  rounding: { from: number; rating: number }[]
  justificationRatings: number[]
  steps: {
    selfAssessment: boolean
    feedback360: boolean
    feedbackMin: number
    feedbackMax: number
    anonymousMin: number
    secondLevel: boolean
    secondLevelGrades: string[]
    potential: boolean
    promotion: boolean
    flightRisk: boolean
    selfVisibleToManager: boolean
  }
  visibility: 'AFTER_RELEASE' | 'AFTER_DISCUSSION'
}

export type CompExclusion = 'NOTICE' | 'SEPARATED' | 'LONG_LEAVE'
export interface CalibrationSettings {
  enabled: boolean
  poolBy: 'BU_BAND' | 'BU' | 'DEPARTMENT'
  minPoolSize: number
  guideline: { rating: number; min: number; max: number }[]
  enforcement: 'WARN' | 'BLOCK'
  reasonMandatory: boolean
  release: {
    managersFirst: boolean
    discussionRequired: boolean
    ackRequired: boolean
    appealsEnabled: boolean
    appealWindowDays: number
    appealReviewers: 'HRBP_HOD' | 'HRBP' | 'HOD'
  }
  eligibility: {
    /** MM-DD in the cycle's first year: employees joined after it are not rated */
    ratingCutoff: string
    proration: boolean
    compExclusions: CompExclusion[]
    transferRule: 'PREVIOUS_INPUT' | 'CURRENT_ONLY'
  }
}

export interface MeritBand { crFrom: number; label: string; pct: number[] }
export interface SalaryBand { grade: string; min: number; mid: number; max: number; targetBonusPct: number }
export interface CompSettings {
  ratingSource: 'FINAL_RELEASED'
  meritMatrix: MeritBand[]
  meritRange: number
  budgetPct: number
  budgetTolerancePct: number
  companyFactor: number
  bonusMultipliers: number[]
  promotion: { minRating: number; minYearsInGrade: number; minIncrease: number; maxIncrease: number }
  approvalChain: { hod: boolean; cb: boolean; financeForExceptions: boolean }
  effectiveMonthDay: string
  lowRatingRule: boolean
  bands: SalaryBand[]
  letters: { increment: string; bonus: string; promotion: string }
}

export interface NotificationSettings {
  channels: { email: boolean; inApp: boolean; push: boolean; teams: boolean }
  employeeReminderDays: number[]
  managerReminderDays: number[]
  escalationDays: number
  templates: NotificationTemplate[]
}

export interface NotificationTemplate {
  code: string
  event: string
  recipient: string
  channel: string
  subject: string
  body: string
  active: boolean
}

export interface InstructionSettings {
  goals: string
  team: string
  checkin: string
  yearEnd: string
  links: { label: string; url: string }[]
  walkthrough: boolean
}

export interface AdminConfig {
  goalRules: GoalRules
  approval: ApprovalSettings
  checkins: CheckinSettings
  reviewTemplate: ReviewTemplate
  calibration: CalibrationSettings
  compensation: CompSettings
  notifications: NotificationSettings
  instructions: InstructionSettings
}

/* ---------------- Goal library ---------------- */
export interface LibraryGoal {
  id: ID
  code: string
  title: string
  description: string
  categoryId: ID
  kpi: string
  uomId: ID
  directionId: ID
  suggestedTarget: string
  baseline?: string
  jobFamilies: string[]
  gradeBands: string[]
  departments: string[]
  /** fields editable by employee; falls back to rule default when undefined */
  editable?: LockableField[]
  active: boolean
}

/* ---------------- Cycle ---------------- */
export type PhaseKey = 'GOAL_SETTING' | 'MID_YEAR' | 'YEAR_END'
export type PhaseStatus = 'NOT_STARTED' | 'ACTIVE' | 'CLOSED'

export interface Phase {
  key: PhaseKey
  enabled: boolean
  start: ISODate | null
  end: ISODate | null
  approvalTill?: ISODate | null
  status: PhaseStatus
  launchedOn?: ISODateTime
  launchedBy?: ID
  closedOn?: ISODateTime
  /** Year-End step deadlines (R20) */
  selfEnd?: ISODate | null
  managerEnd?: ISODate | null
  calibrationEnd?: ISODate | null
}

export interface Eligibility {
  legalEntities: string[]
  businessUnits: string[]
  departments: string[]
  locations: string[]
  grades: string[]
  employeeTypes: string[]
  dojCutoff: ISODate | null
  excludeOnNotice: boolean
  excludedIds: ID[]
  /** added regardless of the criteria above (optional: older saved data has no list) */
  includedIds?: ID[]
}

/** template used for organisation goals pushed at launch */
export interface GoalTemplate {
  title: string
  description: string
  categoryId: ID
  kpi: string
  uomId: ID
  directionId: ID
  target: string
  weight: number
}

/** FY = Apr-Mar, CY = Jan-Dec, CUSTOM = admin-chosen start and end dates */
export type PeriodType = 'FY' | 'CY' | 'CUSTOM'

/** Goal-setting model: OKR, TQM-based MPCP or Balanced Scorecard */
export type PmsModel = 'OKR' | 'MPCP' | 'BSC'

export interface Cycle {
  id: ID
  name: string
  /** model this cycle runs under: copied from the company model at creation, kept once launched */
  model: PmsModel
  reviewPeriod: string
  periodType: PeriodType
  startDate: ISODate
  endDate: ISODate
  goalPlanName: string
  status: 'DRAFT' | 'ACTIVE' | 'CLOSED' | 'ARCHIVED'
  eligibility: Eligibility
  rules: GoalRules
  approval: ApprovalSettings
  checkins: CheckinSettings
  reviewTemplate: ReviewTemplate
  calibration: CalibrationSettings
  instructions: InstructionSettings
  libraryMode: 'ALL' | 'SELECTED'
  libraryGoalIds: ID[]
  orgGoals: GoalTemplate[]
  /** OKR: organisation objectives employees pick from */
  orgObjectives: Objective[]
  phases: Record<PhaseKey, Phase>
  createdOn: ISODateTime
}

/* ---------------- Goal sheet & goals ---------------- */
export type SheetStatus =
  | 'NOT_STARTED'
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PENDING_L2'
  | 'SENT_BACK'
  | 'APPROVED'
  | 'APPROVED_EDITED'
  | 'CHANGE_REQUESTED'

export interface HistoryEntry {
  at: ISODateTime
  by: ID
  action: string
  comment?: string
  from?: SheetStatus
  to?: SheetStatus
}

export interface GoalSheet {
  id: ID
  cycleId: ID
  employeeId: ID
  status: SheetStatus
  approverId: ID | null
  l2ApproverId: ID | null
  submittedOn?: ISODateTime
  submissionComment?: string
  approvedOn?: ISODateTime
  approvedBy?: ID
  managerComment?: string
  acknowledgedOn?: ISODateTime
  changeRequestReason?: string
  history: HistoryEntry[]
}

export interface FieldChange { field: string; from: string; to: string }

/** A step under a goal (goal cascading). Sub-goals carry no weight or rating of their own. */
export interface SubGoal {
  id: ID
  title: string
  target?: string
  dueDate?: ISODate
  /** OKR: who does it. Unset or the KPI owner = self; anyone else gets it as a KPI on their own sheet. */
  assigneeId?: ID
  /** OKR: the KPI created on the assignee's sheet for this sub-goal */
  linkedGoalId?: ID
}

/** OKR objective. Organisation objectives live on the cycle; employees' own objectives live in db.objectives. */
export interface Objective {
  id: ID
  title: string
  description?: string
}
export interface EmployeeObjective extends Objective {
  cycleId: ID
  ownerId: ID
  createdOn: ISODateTime
}

export interface Goal {
  id: ID
  sheetId: ID
  title: string
  description: string
  categoryId: ID
  kpi: string
  uomId: ID
  directionId: ID
  baseline?: string
  target: string
  threshold?: string
  stretch?: string
  weight: number
  startDate: ISODate
  endDate: ISODate
  alignedToGoalId?: ID
  source: GoalSource
  libraryGoalId?: ID
  sourceById?: ID
  sourceLabel?: string
  parentGoalId?: ID
  mandatory: boolean
  /** fields the employee may edit. undefined = all */
  editable?: LockableField[]
  /** weight / target confirmation pending (copied, multi-added from library) */
  needsConfirmation?: boolean
  notes?: string
  /** OKR: the objective this KPI belongs to */
  objectiveId?: ID
  subGoals?: SubGoal[]
  review?: { decision: 'OK' | 'REVISE' | null; comment?: string; reply?: string }
  changes?: FieldChange[]
  createdOn: ISODateTime
}

/* ---------------- Suggestions, notifications ---------------- */
export interface Suggestion {
  id: ID
  cycleId: ID
  toEmployeeId: ID
  fromEmployeeId: ID
  kind: 'SHARED' | 'SUGGESTED'
  goal: Omit<Goal, 'id' | 'sheetId' | 'createdOn' | 'source' | 'mandatory'>
  message?: string
  status: 'PENDING' | 'ADDED' | 'DISMISSED'
  dismissReason?: string
  createdOn: ISODateTime
}

export interface AppNotification {
  id: ID
  code: string
  toEmployeeId: ID
  title: string
  message: string
  link?: string
  read: boolean
  createdOn: ISODateTime
}

/* ---------------- Part 2: competencies ---------------- */
export interface Competency {
  id: ID
  name: string
  description: string
  behaviours: string[]
  /** blank = every job family */
  jobFamilies: string[]
  leadersOnly: boolean
  order: number
  active: boolean
}

/* ---------------- Part 2: check-ins & feedback (G1-G3, H2-H3) ---------------- */
export type ProgressStatus = 'ON_TRACK' | 'AT_RISK' | 'BEHIND' | 'COMPLETED'
export interface CheckinEntry {
  goalId: ID
  actual?: string
  /** OKR: progress % of the KPI owner's own sub-goals, by sub-goal id */
  subProgress?: Record<ID, number>
  status?: ProgressStatus
  comment?: string
  blockers?: string
  support?: string
  managerComment?: string
}
export interface Checkin {
  id: ID
  cycleId: ID
  sheetId: ID
  employeeId: ID
  /** e.g. 'Q3' or 'MID_YEAR' */
  period: string
  kind: 'REGULAR' | 'MID_YEAR'
  status: 'DRAFT' | 'SUBMITTED' | 'REVIEWED'
  entries: CheckinEntry[]
  summary?: string
  managerOverall?: string
  conversationDate?: ISODate
  devActions?: string
  indicativeRating?: number
  submittedOn?: ISODateTime
  reviewedOn?: ISODateTime
  reviewedBy?: ID
}
export interface FeedbackNote {
  id: ID
  cycleId: ID
  aboutId: ID
  fromId: ID
  kind: 'NOTE' | 'REQUEST'
  goalId?: ID
  competencyId?: ID
  text: string
  visibility: 'MANAGER' | 'SHARED'
  /** for REQUEST: has the person answered */
  answered?: boolean
  createdOn: ISODateTime
}

/* ---------------- Part 2: year-end review form (I1-P2) ---------------- */
export type ReviewStatus =
  | 'NOT_STARTED' | 'SELF_IN_PROGRESS' | 'SELF_SUBMITTED' | 'MANAGER_IN_PROGRESS' | 'MANAGER_SUBMITTED'
  | 'PENDING_L2' | 'IN_CALIBRATION' | 'CALIBRATED' | 'RELEASED' | 'DISCUSSED' | 'ACKNOWLEDGED'
  | 'APPEALED' | 'APPEAL_RESOLVED' | 'CLOSED'
export type Level3 = 'LOW' | 'MEDIUM' | 'HIGH'
export interface ReviewGoal {
  goalId: ID
  actual?: string
  evidence?: string[]
  selfRating?: number
  selfComment?: string
  managerRating?: number
  overrideReason?: string
  managerComment?: string
}
export interface ReviewCompetency {
  competencyId: ID
  selfRating?: number
  example?: string
  managerRating?: number
  managerComment?: string
}
export interface Nomination {
  employeeId: ID
  relationship: 'PEER' | 'INTERNAL_CUSTOMER' | 'DIRECT_REPORT'
  status: 'PROPOSED' | 'APPROVED' | 'REJECTED'
}
export interface CalibrationChange {
  at: ISODateTime
  by: ID
  from?: number
  to?: number
  fromPotential?: Level3
  toPotential?: Level3
  reason: string
  poolId: ID
}
export interface ReviewHistory { at: ISODateTime; by: ID; action: string; comment?: string; to?: ReviewStatus }
export interface ReviewForm {
  id: ID
  cycleId: ID
  employeeId: ID
  sheetId: ID
  managerId: ID | null
  l2ReviewerId: ID | null
  status: ReviewStatus
  rated: boolean
  notRatedReason?: string
  prorationMonths: number
  goals: ReviewGoal[]
  competencies: ReviewCompetency[]
  self: { achievements?: string; challenges?: string; devNeeds?: string; aspiration?: string; submittedOn?: ISODateTime }
  nominations: Nomination[]
  nominationsStatus: 'NONE' | 'PROPOSED' | 'APPROVED'
  manager: {
    proposedRating?: number
    justification?: string
    strengths?: string
    devAreas?: string
    potential?: Level3
    promotion?: { recommended: boolean; grade?: string; designation?: string; reason?: string }
    flightRisk?: Level3
    sentBackReason?: string
    submittedOn?: ISODateTime
  }
  previousManagerInput?: { managerId: ID; comment: string; at: ISODateTime }
  l2?: { decision: 'APPROVED' | 'SENT_BACK'; comment?: string; at: ISODateTime }
  calibration: { poolId?: ID; preRating?: number; rating?: number; potential?: Level3; changes: CalibrationChange[] }
  finalRating?: number
  releasedToManagerOn?: ISODateTime
  releasedOn?: ISODateTime
  discussion: { date?: ISODate; notes?: string; plan: string[] }
  ack?: { on: ISODateTime; comment?: string }
  appeal?: {
    raisedOn: ISODateTime
    reason: string
    evidence?: string
    status: 'OPEN' | 'RESOLVED'
    decision?: 'UPHELD' | 'CHANGED'
    revisedRating?: number
    note?: string
    resolvedOn?: ISODateTime
    resolvedBy?: ID
  }
  history: ReviewHistory[]
}

/** 360 feedback (K1) */
export interface FeedbackResponse {
  id: ID
  reviewId: ID
  providerId: ID
  relationship: Nomination['relationship']
  status: 'REQUESTED' | 'SUBMITTED'
  ratings: { competencyId: ID; rating: number }[]
  continueDoing?: string
  startDoing?: string
  stopDoing?: string
  requestedOn: ISODateTime
  submittedOn?: ISODateTime
}

/** Calibration pool (N1-N4) */
export interface CalibrationPool {
  id: ID
  cycleId: ID
  name: string
  memberIds: ID[]
  facilitatorId: ID
  participantIds: ID[]
  sessionDate: ISODate | null
  status: 'DRAFT' | 'OPEN' | 'LOCKED'
  lockedOn?: ISODateTime
  lockedBy?: ID
}

/* ---------------- Part 2: compensation (Q1-S3) ---------------- */
export type CompStatus =
  | 'NOT_STARTED' | 'MANAGER_IN_PROGRESS' | 'MANAGER_SUBMITTED' | 'PENDING_APPROVAL' | 'SENT_BACK'
  | 'APPROVED' | 'FINALISED' | 'LETTER_ISSUED' | 'SENT_TO_PAYROLL'
export type ApprovalLevel = 'HOD' | 'CB' | 'FINANCE'
export interface CompCycle {
  id: ID
  name: string
  perfCycleId: ID | null
  effectiveDate: ISODate
  status: 'DRAFT' | 'OPEN' | 'FINALISED' | 'CLOSED'
  settings: CompSettings
  budgetPools: { businessUnit: string; pct: number }[]
  windowEnd: ISODate | null
  openedOn?: ISODateTime
  finalisedOn?: ISODateTime
  finalisedBy?: ID
  createdOn: ISODateTime
}
export interface CompRecord {
  id: ID
  compCycleId: ID
  employeeId: ID
  managerId: ID | null
  status: CompStatus
  eligible: boolean
  ineligibleReason?: string
  prorationMonths: number
  finalRating: number
  currentFixed: number
  recMeritPct?: number
  recBonus?: number
  promotion: { flag: boolean; newGrade?: string; newDesignation?: string; increasePct?: number }
  justification?: string
  /** remaining approval levels in order; first = current */
  pendingLevels: ApprovalLevel[]
  approvals: { level: ApprovalLevel; by: ID; decision: 'APPROVED' | 'SENT_BACK' | 'EDITED'; comment?: string; at: ISODateTime }[]
  payroll?: { status: 'SENT' | 'ACCEPTED' | 'ERROR'; at: ISODateTime; message?: string }
  history: { at: ISODateTime; by: ID; action: string; comment?: string }[]
}
export interface Letter {
  id: ID
  compCycleId: ID
  employeeId: ID
  type: 'INCREMENT' | 'BONUS' | 'PROMOTION'
  title: string
  html: string
  issuedOn: ISODateTime
  effectiveDate: ISODate
  viewedOn?: ISODateTime
}

/* ---------------- ERP access & audit ---------------- */
/** ERP features controlled by the permission matrix (UI Design §5.3) */
export type PermFeature =
  | 'CYCLE' | 'TRACKER' | 'LIBRARY' | 'MASTERS' | 'CONFIG' | 'PERSONAS' | 'REOPEN' | 'CHANGE_APPROVER' | 'REMIND' | 'EXPORT'
  | 'REVIEW' | 'RELEASE' | 'CALIBRATION' | 'APPEALS' | 'COMP_SETUP' | 'COMP_APPROVE' | 'COMP_LETTERS'
export type PermAction = 'view' | 'create' | 'edit' | 'delete' | 'approve'
export type ErpPersona = 'PMS_ADMIN' | 'HRBP' | 'CB' | 'FINANCE'
export type PermissionMatrix = Record<ErpPersona, Record<PermFeature, PermAction[]>>

export interface AuditEntry {
  id: ID
  at: ISODateTime
  by: ID
  /** e.g. 'UOM', 'Goal Library', 'Cycle', 'Admin Configuration' */
  area: string
  action: string
  detail?: string
}

/* ---------------- Root persisted DB ---------------- */
export interface Db {
  schemaVersion: number
  /** company-level goal-setting model, set by the Product Owner only */
  pmsModel: { model: PmsModel; updatedOn: ISODateTime | null; updatedBy: ID | null }
  /** simulated "today" (yyyy-mm-dd); null = real date */
  simToday: ISODate | null
  employees: Employee[]
  pmsAdmins: ID[]
  hrbps: HrbpMapping[]
  cbTeam: ID[]
  financeApprovers: ID[]
  l2Rules: L2Rule[]
  permissions: PermissionMatrix
  audit: AuditEntry[]
  uoms: Uom[]
  directions: TargetDirection[]
  categories: GoalCategory[]
  ratingScales: RatingScale[]
  config: AdminConfig
  library: LibraryGoal[]
  cycles: Cycle[]
  sheets: GoalSheet[]
  goals: Goal[]
  /** OKR: objectives employees created for themselves */
  objectives: EmployeeObjective[]
  suggestions: Suggestion[]
  notifications: AppNotification[]
  competencies: Competency[]
  checkins: Checkin[]
  feedback: FeedbackNote[]
  reviews: ReviewForm[]
  feedback360: FeedbackResponse[]
  pools: CalibrationPool[]
  compCycles: CompCycle[]
  compRecords: CompRecord[]
  letters: Letter[]
}
