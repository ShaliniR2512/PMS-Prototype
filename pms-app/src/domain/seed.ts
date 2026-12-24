/* =====================================================================
   Seed data: mock Core HR org, masters, admin defaults (BRD values),
   goal library, a closed previous cycle and the active current cycle
   with goal sheets in every status so all flows can be tried at once.
   ===================================================================== */
import type {
  AdminConfig, Competency, Cycle, Db, Employee, Goal, GoalCategory, GoalSheet, LibraryGoal, NotificationTemplate,
  RatingScale, SheetStatus, TargetDirection, Uom,
} from './types'
import { launchPhase } from './workflow'
import { defaultPermissions } from './admin'
import { seedPart2 } from './seedReview'
import { seedOkr } from './seedOkr'

export const SCHEMA_VERSION = 6
/** model of the seeded company (OKR is built first) */
export const SEED_MODEL = 'OKR' as const
const T0 = '2026-12-01T09:30:00.000Z'

/* ---------------- Employees (mock Core HR) ---------------- */
const E = (
  id: string, name: string, designation: string, department: string, grade: string, jobFamily: string,
  managerId: string | null, extra: Partial<Employee> = {},
): Employee => {
  const g = Number(grade.slice(1))
  return {
    id, code: id.replace('E', 'EMP-'), name, designation, department, grade,
    gradeBand: g <= 3 ? 'Junior (G1-G3)' : g <= 5 ? 'Middle (G4-G5)' : 'Senior (G6-G8)',
    jobFamily, businessUnit: department === 'Sales' ? 'Commercial' : department === 'Technology' ? 'Digital' : 'Corporate',
    legalEntity: 'Revantha Services Ltd', location: ['Chennai', 'Mumbai', 'Bengaluru', 'Pune'][id.charCodeAt(3) % 4]!,
    employeeType: 'Permanent', doj: '2022-06-01', managerId,
    email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com', ...extra,
  }
}

const employees: Employee[] = [
  E('E001', 'Vikram Rao', 'Chief Executive Officer', 'Leadership', 'G8', 'Leadership', null, { doj: '2015-04-01' }),
  E('E002', 'Anita Kulkarni', 'HR Manager', 'Human Resources', 'G6', 'Human Resources', 'E001', { doj: '2018-01-15' }),
  E('E003', 'Rahul Mehta', 'Head - Sales', 'Sales', 'G7', 'Sales', 'E001', { doj: '2017-07-01' }),
  E('E004', 'Priya Sharma', 'Regional Sales Manager', 'Sales', 'G5', 'Sales', 'E003', { doj: '2019-03-11' }),
  E('E005', 'Arjun Nair', 'Sales Executive', 'Sales', 'G3', 'Sales', 'E004', { doj: '2021-08-02' }),
  E('E006', 'Sneha Iyer', 'Sales Executive', 'Sales', 'G3', 'Sales', 'E004', { doj: '2022-01-10' }),
  E('E007', 'Karan Malhotra', 'Senior Sales Executive', 'Sales', 'G4', 'Sales', 'E004', { doj: '2020-05-18' }),
  E('E008', 'Meera Nair', 'Head - Finance', 'Finance', 'G7', 'Finance', 'E001', { doj: '2016-09-01' }),
  E('E009', 'Rohit Verma', 'Finance Manager', 'Finance', 'G5', 'Finance', 'E008', { doj: '2019-11-04' }),
  E('E010', 'Divya Menon', 'Accountant', 'Finance', 'G3', 'Finance', 'E009', { doj: '2023-02-01' }),
  E('E011', 'Sanjay Gupta', 'Accountant', 'Finance', 'G3', 'Finance', 'E009', { doj: '2021-12-06' }),
  E('E012', 'Ravi Shankar', 'Head - Technology', 'Technology', 'G7', 'Technology', 'E001', { doj: '2017-02-20' }),
  E('E013', 'Neha Joshi', 'Engineering Manager', 'Technology', 'G5', 'Technology', 'E012', { doj: '2019-06-17' }),
  E('E014', 'Aditya Kumar', 'Software Engineer', 'Technology', 'G3', 'Technology', 'E013', { doj: '2022-07-25' }),
  E('E015', 'Pooja Reddy', 'Software Engineer', 'Technology', 'G3', 'Technology', 'E013', { doj: '2021-04-12' }),
  E('E016', 'Farhan Ali', 'QA Engineer', 'Technology', 'G2', 'Technology', 'E013', { doj: '2023-09-04' }),
  E('E017', 'Kavya Pillai', 'HR Business Partner', 'Human Resources', 'G5', 'Human Resources', 'E002', { doj: '2020-10-01' }),
  E('E018', 'Ishaan Das', 'HR Executive', 'Human Resources', 'G2', 'Human Resources', 'E002', { doj: '2024-01-08' }),
  E('E019', 'Tanvi Shah', 'Engineering Intern', 'Technology', 'G1', 'Technology', 'E013', { doj: '2026-07-01', employeeType: 'Intern' }),
  E('E020', 'Manoj Patil', 'Sales Executive', 'Sales', 'G3', 'Sales', 'E004', { doj: '2020-02-03', onNotice: true }),
  E('E021', 'Rekha Menon', 'C&B Lead', 'Human Resources', 'G5', 'Human Resources', 'E002', { doj: '2026-02-01' }),
]

/* ---- pay data from Core HR / payroll (BRD Part 2): fixed pay as a share of the band midpoint ---- */
export const BAND_MID: Record<string, number> = { G1: 350000, G2: 500000, G3: 750000, G4: 1000000, G5: 1500000, G6: 2000000, G7: 2800000, G8: 4500000 }
const PAY_FACTOR: Record<string, number> = {
  E001: 1.05, E002: 0.97, E003: 1.08, E004: 0.92, E005: 0.86, E006: 0.95, E007: 1.12, E008: 1.02, E009: 0.98, E010: 0.88,
  E011: 1.0, E012: 1.1, E013: 0.94, E014: 0.9, E015: 1.04, E016: 0.85, E017: 1.01, E018: 0.93, E019: 0.8, E020: 0.96, E021: 1.0,
}
const GRADE_SINCE: Record<string, string> = {
  E002: '2022-04-01', E003: '2021-04-01', E004: '2023-04-01', E007: '2023-04-01', E008: '2019-04-01', E009: '2023-04-01',
  E012: '2020-04-01', E013: '2022-04-01', E017: '2025-04-01',
}
employees.forEach((e) => {
  e.fixedPay = Math.round((BAND_MID[e.grade]! * (PAY_FACTOR[e.id] ?? 1)) / 1000) * 1000
  e.gradeSince = GRADE_SINCE[e.id] ?? e.doj
})
// R24 demo: Divya moved from Meera's team to Rohit's during FY 2025-26
employees.find((e) => e.id === 'E010')!.previousManagerId = 'E008'

/* ---------------- Masters ---------------- */
const directions: TargetDirection[] = [
  { id: 'dir-higher', name: 'Higher is better', formula: 'HIGHER', capPct: 150, description: 'Bigger result is better. Achievement % = actual / target x 100. e.g. Revenue, NPS.', active: true, system: true },
  { id: 'dir-lower', name: 'Lower is better', formula: 'LOWER', capPct: 150, description: 'Smaller result is better. Achievement % = target / actual x 100. e.g. Cost, turnaround time, defects.', active: true, system: true },
  { id: 'dir-exact', name: 'Meet exact', formula: 'EXACT', tolerancePct: 5, capPct: 100, description: 'Hit a specific value. 100% if within the tolerance band. e.g. Budget utilisation 100% +/- 5%.', active: true, system: true },
  { id: 'dir-date', name: 'Achieve by date', formula: 'DATE', capPct: 100, delaySlabs: [{ upToDays: 15, pct: 90 }, { upToDays: 30, pct: 75 }, { upToDays: 60, pct: 50 }], description: 'Deliver by a deadline. 100% on or before the date; reduced per delay slab.', active: true, system: true },
  { id: 'dir-milestone', name: 'Milestone', formula: 'MILESTONE', milestoneScoring: 'PERCENT_DONE', capPct: 100, description: 'Staged completion. Achievement = % of milestones completed.', active: true, system: true },
]

const uoms: Uom[] = [
  { id: 'uom-number', name: 'Number', dataType: 'NUMBER', allowedDirectionIds: ['dir-higher', 'dir-lower', 'dir-exact'], decimals: 0, exampleKpi: 'New clients onboarded', exampleTarget: '12', active: true, system: true },
  { id: 'uom-percent', name: 'Percentage (%)', dataType: 'PERCENT', allowedDirectionIds: ['dir-higher', 'dir-lower', 'dir-exact'], decimals: 1, symbol: '%', exampleKpi: 'Customer satisfaction %', exampleTarget: '95', active: true, system: true },
  { id: 'uom-currency', name: 'Currency (₹)', dataType: 'CURRENCY', allowedDirectionIds: ['dir-higher', 'dir-lower'], decimals: 2, symbol: '₹', exampleKpi: 'Revenue (₹ lakh)', exampleTarget: '250', active: true, system: true },
  { id: 'uom-time', name: 'Time (days / hours)', dataType: 'DURATION', allowedDirectionIds: ['dir-lower'], decimals: 0, exampleKpi: 'Month-end closing days', exampleTarget: '5', active: true, system: true },
  { id: 'uom-date', name: 'Date (deadline)', dataType: 'DATE', allowedDirectionIds: ['dir-date'], decimals: 0, exampleKpi: 'Launch new payroll system', exampleTarget: '31/12/2026', active: true, system: true },
  { id: 'uom-milestone', name: 'Milestone', dataType: 'MILESTONE', allowedDirectionIds: ['dir-milestone'], decimals: 0, exampleKpi: 'Policy drafted / approved / launched', exampleTarget: '3', active: true, system: true },
  { id: 'uom-rating', name: 'Rating (1-5)', dataType: 'SCALE', allowedDirectionIds: ['dir-higher'], decimals: 1, scaleMin: 1, scaleMax: 5, exampleKpi: 'Stakeholder feedback score', exampleTarget: '4.0', active: true, system: true },
  { id: 'uom-yesno', name: 'Yes / No', dataType: 'BOOLEAN', allowedDirectionIds: ['dir-exact'], decimals: 0, exampleKpi: 'Mandatory certification completed', exampleTarget: 'Yes', active: true, system: true },
]

const categories: GoalCategory[] = [
  { id: 'cat-business', name: 'Business / Financial', code: 'BUS', description: 'Revenue, profitability and cost outcomes', color: '#008B8B', mandatory: false, order: 1, active: true },
  { id: 'cat-customer', name: 'Customer', code: 'CUS', description: 'Customer satisfaction, retention and growth', color: '#3398FF', mandatory: false, order: 2, active: true },
  { id: 'cat-process', name: 'Operational / Process', code: 'OPS', description: 'Efficiency, quality and delivery', color: '#FF9A2E', mandatory: false, order: 3, active: true },
  { id: 'cat-people', name: 'People', code: 'PPL', description: 'Team, culture and compliance', color: '#8b5cf6', mandatory: false, order: 4, active: true },
  { id: 'cat-learning', name: 'Learning & Development', code: 'L&D', description: 'Skills, certifications and growth', color: '#25C685', maxWeight: 10, mandatory: false, order: 5, active: true },
]

const ratingScales: RatingScale[] = [
  {
    id: 'rs-5', name: '5-point performance scale', points: 5, appliesTo: 'BOTH', commentMandatoryExtremes: true, allowDecimal: false, active: true,
    levels: [
      { value: 5, label: 'Outstanding', description: 'Consistently and significantly exceeds goals; role model on competencies; impact well beyond the role.', minPct: 120, maxPct: 999, color: '#12B76A' },
      { value: 4, label: 'Exceeds expectations', description: 'Exceeds most goals; strong behaviours; recognised contribution beyond own targets.', minPct: 105, maxPct: 119.9, color: '#25C685' },
      { value: 3, label: 'Meets expectations', description: 'Achieves goals as agreed; solid, reliable performance. The expected rating for most employees.', minPct: 95, maxPct: 104.9, color: '#3398FF' },
      { value: 2, label: 'Partly meets expectations', description: 'Achieves some goals; gaps in results or behaviours that need a development plan.', minPct: 80, maxPct: 94.9, color: '#F79009' },
      { value: 1, label: 'Does not meet expectations', description: 'Misses most goals; significant gaps; needs a performance improvement plan.', minPct: 0, maxPct: 79.9, color: '#F04438' },
    ],
  },
]

/* ---------------- Competencies (BRD Part 2 worked example + people leadership) ---------------- */
const K = (id: string, name: string, description: string, behaviours: string[], order: number, leadersOnly = false): Competency =>
  ({ id, name, description, behaviours, jobFamilies: [], leadersOnly, order, active: true })
export const competencies: Competency[] = [
  K('comp-customer', 'Customer Focus', 'Understands and anticipates customer needs and delivers value.', ['Seeks customer feedback and acts on it', 'Resolves issues end to end', 'Balances customer and business needs'], 1),
  K('comp-ownership', 'Ownership', 'Takes responsibility for outcomes and follows through.', ['Delivers on commitments without reminders', 'Raises risks early, with options', 'Learns from mistakes'], 2),
  K('comp-collab', 'Collaboration', 'Works effectively across teams to reach shared goals.', ['Shares information openly', 'Supports colleagues in other teams', 'Handles disagreement constructively'], 3),
  K('comp-problem', 'Problem Solving & Innovation', 'Analyses problems and finds better ways of working.', ['Uses data to find root causes', 'Suggests and tests improvements', 'Simplifies processes'], 4),
  K('comp-leader', 'People Leadership', 'Builds, develops and engages the team.', ['Sets clear expectations', 'Gives regular feedback and coaching', 'Develops successors'], 5, true),
]

/* ---------------- Notification templates (BRD N1-N13 Part 1, N14-N34 Part 2) ---------------- */
const tpl = (code: string, event: string, recipient: string, channel: string, subject: string, body: string): NotificationTemplate =>
  ({ code, event, recipient, channel, subject, body, active: true })
const templates: NotificationTemplate[] = [
  tpl('N1', 'Goal setting launched', 'All eligible employees', 'Email + in-app', 'Goal setting is open', 'Goal setting for {cycle} is open. Set your goals by {deadline}.'),
  tpl('N2', 'Goal assigned to you', 'Recipient employees', 'In-app (+ email digest)', 'New goal assigned', "{manager} assigned the goal '{goal}' to you. It is on your goal sheet."),
  tpl('N3', 'Goal shared with you', 'Selected colleagues', 'In-app', 'Goal shared with you', "{colleague} shared '{goal}' with you. See Suggestions to add it."),
  tpl('N4', 'Goal suggested to you', 'Recipient employees', 'In-app', 'Goal suggested', "{manager} suggested '{goal}'. See Suggestions to add it."),
  tpl('N5', 'Goals submitted / resubmitted', 'Manager', 'Email + in-app', 'Goals awaiting your approval', '{employee} submitted goals for your approval.'),
  tpl('N6', 'Goals approved', 'Employee', 'Email + in-app', 'Goals approved', 'Your goals for {cycle} are approved by {manager}.'),
  tpl('N7', 'Goals sent back for revision', 'Employee', 'Email + in-app', 'Goals sent back', '{manager} sent your goals back with comments on {n} goal(s). Please revise by {date}.'),
  tpl('N8', 'Goals updated by manager & approved', 'Employee', 'Email + in-app', 'Goals updated & approved', '{manager} updated and approved your goals. Changes: {changes}.'),
  tpl('N9', 'Goal change requested / approved', 'Manager / Employee', 'In-app', 'Goal sheet update', "{employee}: update on '{goal}'."),
  tpl('N10', 'Reminders', 'Employees / Managers', 'Email', 'Reminder', 'Reminder: goal setting closes on {deadline}.'),
  tpl('N11', 'Window closing / closed; escalation', 'Employees, managers, HRBP', 'Email', 'Goal setting closed', 'Goal setting for {cycle} is closed. {n} sheet(s) pending.'),
  tpl('N12', 'Mid-year check-in open', 'Employees, managers', 'Email + in-app', 'Mid-year check-in is open', 'Mid-year check-in is open till {date}. Update progress on your goals.'),
  tpl('N13', 'Year-end review open', 'Employees, managers', 'Email + in-app', 'Year-end review is open', 'Year-end review is open. Record your actuals and self-assessment by {date}.'),
  tpl('N14', 'Check-in due', 'Employees', 'In-app + email', 'Check-in due', 'Time for your {period} check-in. Update progress on your goals.'),
  tpl('N15', 'Manager commented on check-in', 'Employee', 'In-app', 'Comment on your check-in', '{manager} commented on your check-in.'),
  tpl('N16', 'Feedback received', 'Recipient (and manager if shared)', 'In-app', 'Feedback received', 'You received feedback from {name}.'),
  tpl('N17', 'Mid-year update submitted', 'Manager', 'Email + in-app', 'Check-in submitted', '{employee} submitted the {period} update. Schedule your conversation.'),
  tpl('N18', 'Mid-year review completed', 'Employee', 'In-app', 'Mid-year review completed', '{manager} completed your mid-year review.'),
  tpl('N19', 'Year-end review open', 'Eligible employees, managers', 'Email + in-app', 'Year-end review is open', 'Year-end review is open. Complete your self-assessment by {date}.'),
  tpl('N20', 'Feedback requested', 'Feedback providers', 'Email', '360 feedback requested', '{employee} has asked for your feedback by {date}.'),
  tpl('N21', 'Self-assessment submitted', 'Manager', 'Email + in-app', 'Self-assessment submitted', '{employee} submitted the self-assessment. Complete your review by {date}.'),
  tpl('N22', 'Reminders (self, feedback, manager)', 'Pending employees, providers, managers', 'Email', 'Reminder', 'Reminder: {step} is due on {date}.'),
  tpl('N23', 'Manager assessment submitted', 'Second-level reviewer / HRBP', 'In-app', 'Review submitted', '{manager} submitted the review for {employee}.'),
  tpl('N24', 'Sent back to manager', 'Manager', 'Email + in-app', 'Review returned', '{reviewer} returned the review for {employee}: {comment}.'),
  tpl('N25', 'Calibration session scheduled', 'Calibration participants', 'Email + calendar', 'Calibration session scheduled', 'Calibration for {pool} on {date}. Pack available in the system.'),
  tpl('N26', 'Calibration outcome', 'Managers', 'In-app', 'Calibration complete', "Calibration is complete. {n} rating(s) in your team changed. See reasons before your discussions."),
  tpl('N27', 'Review released', 'Managers, then employees', 'Email + in-app', 'Your review is available', 'Your performance review for {cycle} is available.'),
  tpl('N28', 'Review acknowledged', 'Manager, HRBP', 'In-app', 'Review acknowledged', '{employee} acknowledged the review.'),
  tpl('N29', 'Appeal raised', 'HRBP, HOD', 'Email', 'Appeal raised', '{employee} raised an appeal on the {cycle} rating.'),
  tpl('N30', 'Appeal decision', 'Employee, manager', 'Email + in-app', 'Appeal decision', 'Your appeal has been reviewed: {decision}.'),
  tpl('N31', 'Compensation worksheet open', 'Managers', 'Email + in-app', 'Compensation worksheet open', 'Recommend merit, bonus and promotions for your team by {date}.'),
  tpl('N32', 'Compensation approval pending / decision', 'Approvers / manager', 'Email + in-app', 'Compensation approval pending', '{n} recommendations await your approval.'),
  tpl('N33', 'Letter available', 'Employee', 'Email + in-app', 'Letter available', 'Your {type} is available in My Letters.'),
  tpl('N34', 'Payroll update confirmation', 'C&B', 'In-app', 'Payroll update', '{n} records sent to payroll; {e} errors to resolve.'),
]

const LETTER_FOOT = '<p>Regards,<br/>Human Resources</p>'
const letters = {
  increment: `<p>Dear {name},</p><p>Following the <b>{cycle}</b> review, your final performance rating is <b>{rating} · {ratingLabel}</b>.</p><p>We are pleased to revise your annual fixed pay from <b>{oldCtc}</b> to <b>{newCtc}</b>, a merit increase of <b>{meritPct}</b> ({increment} a year, prorated for {months} month(s)), effective <b>{effectiveDate}</b>.</p><p>Thank you for your contribution this year.</p>${LETTER_FOOT}`,
  bonus: `<p>Dear {name},</p><p>In recognition of your performance in <b>{cycle}</b> (rating {rating} · {ratingLabel}), you will receive a performance bonus of <b>{bonus}</b>, calculated for {months} month(s) of service.</p><p>The bonus is paid with the salary following {effectiveDate}.</p>${LETTER_FOOT}`,
  promotion: `<p>Dear {name},</p><p>Congratulations! You are promoted to <b>{newDesignation}</b> (grade {newGrade}) effective <b>{effectiveDate}</b>, with a promotion increase of <b>{promotionPct}</b>.</p><p>Your revised annual fixed pay is <b>{newCtc}</b>.</p>${LETTER_FOOT}`,
}

/* ---------------- Admin configuration defaults (BRD "Admin Configuration") ---------------- */
export const defaultConfig = (): AdminConfig => ({
  goalRules: {
    minGoals: 3, maxGoals: 8, weightageEnabled: true, totalWeight: 100, minWeight: 10, maxWeight: 30,
    targetMandatory: true, allowCascading: false, maxSubGoals: 3, categoryWeightLimits: false,
    allowedSources: { library: true, custom: true, copy: true, shared: true, suggested: true },
    libraryEditable: ['title', 'description', 'target'], copyWeightHandling: 'RESET', alignment: 'OPTIONAL', visibility: 'CHAIN',
  },
  approval: {
    approvalRequired: true, levels: 1, managerCanEdit: true, managerCanAdd: true, managerCanDelete: 'ASSIGNED',
    sendBackCommentMandatory: true, acknowledgeAfterEdit: false, allowWithdraw: true, bulkApprove: true,
    autoApproveDays: null, noManagerRouting: 'HRBP', allowChangeRequests: true,
  },
  checkins: {
    frequency: 'QUARTERLY', managerResponseRequired: true, continuousFeedback: true, feedbackVisibility: 'MANAGER',
    midYearFields: { actual: true, status: true, comment: true, summary: true, changeRequest: true }, indicativeRating: false,
  },
  reviewTemplate: {
    goalsWeight: 70, competencyWeight: 30, ratingScaleId: 'rs-5', halfRatings: false, ratingMethod: 'HYBRID', overrideLimit: 1,
    achievementCap: 150, rounding: [{ from: 0, rating: 1 }, { from: 1.5, rating: 2 }, { from: 2.5, rating: 3 }, { from: 3.5, rating: 4 }, { from: 4.5, rating: 5 }],
    justificationRatings: [1, 2, 5],
    steps: {
      selfAssessment: true, feedback360: false, feedbackMin: 3, feedbackMax: 5, anonymousMin: 3, secondLevel: true,
      secondLevelGrades: ['G5', 'G6', 'G7', 'G8'], potential: true, promotion: true, flightRisk: true, selfVisibleToManager: true,
    },
    visibility: 'AFTER_DISCUSSION',
  },
  calibration: {
    enabled: true, poolBy: 'BU_BAND', minPoolSize: 15,
    guideline: [{ rating: 1, min: 2, max: 5 }, { rating: 2, min: 10, max: 15 }, { rating: 3, min: 50, max: 60 }, { rating: 4, min: 20, max: 30 }, { rating: 5, min: 5, max: 10 }],
    enforcement: 'WARN', reasonMandatory: true,
    release: { managersFirst: true, discussionRequired: true, ackRequired: true, appealsEnabled: true, appealWindowDays: 7, appealReviewers: 'HRBP_HOD' },
    eligibility: { ratingCutoff: '12-31', proration: true, compExclusions: ['NOTICE', 'SEPARATED', 'LONG_LEAVE'], transferRule: 'PREVIOUS_INPUT' },
  },
  compensation: {
    ratingSource: 'FINAL_RELEASED',
    meritMatrix: [
      { crFrom: 0, label: 'Below 0.90', pct: [0, 6, 10, 14, 18] },
      { crFrom: 0.9, label: '0.90 - 0.99', pct: [0, 5, 9, 12, 15] },
      { crFrom: 1.0, label: '1.00 - 1.09', pct: [0, 4, 7.5, 10, 13] },
      { crFrom: 1.1, label: '1.10 and above', pct: [0, 2, 5, 7, 9] },
    ],
    meritRange: 2, budgetPct: 9, budgetTolerancePct: 0, companyFactor: 1, bonusMultipliers: [0, 0.5, 1, 1.25, 1.5],
    promotion: { minRating: 4, minYearsInGrade: 2, minIncrease: 8, maxIncrease: 12 },
    approvalChain: { hod: true, cb: true, financeForExceptions: true }, effectiveMonthDay: '04-01', lowRatingRule: true,
    bands: Object.entries(BAND_MID).map(([grade, mid]) => {
      const g = Number(grade.slice(1))
      return { grade, min: Math.round(mid * 0.8), mid, max: Math.round(mid * 1.2), targetBonusPct: g <= 3 ? 8 : g <= 5 ? 10 : g === 6 ? 15 : g === 7 ? 20 : 25 }
    }),
    letters,
  },
  notifications: {
    channels: { email: true, inApp: true, push: false, teams: false },
    employeeReminderDays: [7, 2], managerReminderDays: [3, 6], escalationDays: 7, templates,
  },
  instructions: {
    goals:
      '<p><b>Set 4 to 6 SMART goals</b> (Specific, Measurable, Achievable, Relevant, Time-bound).</p><ul><li>Start from the <b>Goal Library</b>: details are filled in for you; you only set weight and target.</li><li>Every goal needs <b>one KPI, one unit and one target</b>.</li><li>Weights must add up to <b>100%</b> (10% to 30% per goal).</li><li>Submit before the deadline so your manager has time to review.</li></ul>',
    team: '<p>Review sheets waiting for you first. You can <b>approve</b>, <b>send back</b> with a comment per goal, or <b>edit and approve</b>. Use <b>Assign Goal</b> to cascade your own goals to the team.</p>',
    checkin: '<p>Update the <b>actual to date</b> on each goal. The status is suggested from your progress against the time elapsed; change it if you know better. Note blockers and the support you need. At <b>mid-year</b>, add an overall summary and submit it so your manager can schedule the conversation.</p>',
    yearEnd: '<p>Enter the <b>final result</b> for every goal: achievement % and a suggested rating appear as you type. Rate yourself on each goal and competency with a short example, then summarise your achievements. Ratings stay confidential until HR releases them after calibration.</p>',
    links: [{ label: 'Goal setting guide (PDF)', url: '#' }, { label: 'How to write SMART goals (video)', url: '#' }],
    walkthrough: true,
  },
})

/* ---------------- Goal library ---------------- */
const L = (
  code: string, title: string, description: string, categoryId: string, kpi: string, uomId: string, directionId: string,
  suggestedTarget: string, jobFamilies: string[], baseline?: string,
): LibraryGoal => ({
  id: 'lib-' + code.toLowerCase(), code, title, description, categoryId, kpi, uomId, directionId, suggestedTarget, baseline,
  jobFamilies, gradeBands: [], departments: [], active: true,
})
const library: LibraryGoal[] = [
  L('S01', 'Achieve annual sales revenue', 'Deliver the assigned annual revenue target for the territory through new and existing accounts.', 'cat-business', 'Revenue (₹ lakh)', 'uom-currency', 'dir-higher', '60', ['Sales']),
  L('S02', 'Onboard new clients', 'Acquire and onboard new client accounts in the assigned territory.', 'cat-customer', 'New clients onboarded', 'uom-number', 'dir-higher', '6', ['Sales']),
  L('S03', 'Improve customer satisfaction', 'Raise the customer satisfaction score across key accounts through regular reviews.', 'cat-customer', 'Customer satisfaction %', 'uom-percent', 'dir-higher', '90', ['Sales'], '84'),
  L('S04', 'Reduce days sales outstanding', 'Improve collections so that receivables are realised faster.', 'cat-business', 'DSO (days)', 'uom-time', 'dir-lower', '45', ['Sales', 'Finance'], '58'),
  L('F01', 'Reduce month-end closing days', 'Shorten the monthly book-closing cycle through automation and checklists.', 'cat-process', 'Month-end closing days', 'uom-time', 'dir-lower', '5', ['Finance'], '8'),
  L('F02', 'Keep budget utilisation on plan', 'Manage departmental spend to stay within the approved budget.', 'cat-business', 'Budget utilisation %', 'uom-percent', 'dir-exact', '100', ['Finance', 'Leadership']),
  L('F03', 'Reduce audit findings', 'Strengthen controls so that internal audit raises fewer findings.', 'cat-process', 'Audit findings (count)', 'uom-number', 'dir-lower', '2', ['Finance'], '5'),
  L('F04', 'Deliver cost savings', 'Identify and realise cost-saving initiatives across vendors and processes.', 'cat-business', 'Cost savings (₹ lakh)', 'uom-currency', 'dir-higher', '50', ['Finance', 'Leadership']),
  L('T01', 'Deliver the platform release on time', 'Ship the planned platform release with all committed features.', 'cat-process', 'Release go-live date', 'uom-date', 'dir-date', '2027-02-28', ['Technology']),
  L('T02', 'Reduce production defects', 'Lower the number of defects found in production through better testing.', 'cat-process', 'Production defects (count)', 'uom-number', 'dir-lower', '10', ['Technology'], '14'),
  L('T03', 'Improve automated test coverage', 'Increase unit and integration test coverage for owned services.', 'cat-process', 'Code coverage %', 'uom-percent', 'dir-higher', '80', ['Technology'], '68'),
  L('T04', 'Reduce ticket resolution time', 'Resolve support tickets faster without loss of quality.', 'cat-customer', 'Average resolution time (hours)', 'uom-time', 'dir-lower', '24', ['Technology'], '36'),
  L('H01', 'Reduce voluntary attrition', 'Lower voluntary attrition through engagement and career conversations.', 'cat-people', 'Voluntary attrition %', 'uom-percent', 'dir-lower', '12', ['Human Resources', 'Leadership'], '16'),
  L('H02', 'Roll out the hybrid work policy', 'Draft, approve and launch the hybrid work policy across locations.', 'cat-people', 'Policy milestones completed', 'uom-milestone', 'dir-milestone', '3', ['Human Resources']),
  L('C01', 'Complete a professional certification', 'Earn one role-relevant professional certification this year.', 'cat-learning', 'Certification completed', 'uom-yesno', 'dir-exact', 'Yes', []),
  L('C02', 'Complete learning hours', 'Complete structured learning hours on the learning platform.', 'cat-learning', 'Learning hours', 'uom-number', 'dir-higher', '40', []),
  L('C03', 'Improve stakeholder feedback', 'Raise the average stakeholder feedback score from internal customers.', 'cat-customer', 'Stakeholder feedback score', 'uom-rating', 'dir-higher', '4', [], '3.6'),
]

/* ---------------- Cycles ---------------- */
const phase = (key: Cycle['phases']['GOAL_SETTING']['key'], start: string | null, end: string | null, status: 'NOT_STARTED' | 'ACTIVE' | 'CLOSED', approvalTill?: string) =>
  ({ key, enabled: status !== 'NOT_STARTED', start, end, status, approvalTill: approvalTill ?? null })

function makeCycle(id: string, name: string, period: string, start: string, end: string, status: Cycle['status'], cfg: AdminConfig, phases: Cycle['phases']): Cycle {
  return {
    id, name, model: SEED_MODEL, reviewPeriod: period, periodType: 'FY', startDate: start, endDate: end, goalPlanName: `Goal Setting ${period}`, status,
    eligibility: { legalEntities: [], businessUnits: [], departments: [], locations: [], grades: [], employeeTypes: ['Permanent', 'Contract'], dojCutoff: null, excludeOnNotice: true, excludedIds: [], includedIds: [] },
    rules: structuredClone(cfg.goalRules), approval: structuredClone(cfg.approval), checkins: structuredClone(cfg.checkins),
    reviewTemplate: structuredClone(cfg.reviewTemplate), calibration: structuredClone(cfg.calibration),
    instructions: structuredClone(cfg.instructions), libraryMode: 'ALL', libraryGoalIds: [],
    orgGoals: [], orgObjectives: [], phases, createdOn: T0,
  }
}

/* ---------------- Build ---------------- */
export type GoalFromLib = (sheet: GoalSheet, code: string, weight: number, c: Cycle, over?: Partial<Goal>) => Goal

export function buildSeed(): Db {
  const config = defaultConfig()
  const prev = makeCycle('cyc-2526', 'Performance Cycle FY 2025-26', 'FY 2025-26', '2025-04-01', '2026-03-31', 'CLOSED', config, {
    GOAL_SETTING: phase('GOAL_SETTING', '2025-04-01', '2025-04-30', 'CLOSED', '2025-05-15'),
    MID_YEAR: phase('MID_YEAR', '2025-10-01', '2025-10-31', 'CLOSED'),
    YEAR_END: phase('YEAR_END', '2026-03-01', '2026-03-31', 'CLOSED'),
  })
  const cur = makeCycle('cyc-2627', 'Performance Cycle FY 2026-27', 'FY 2026-27', '2026-04-01', '2027-03-31', 'DRAFT', config, {
    GOAL_SETTING: phase('GOAL_SETTING', '2026-12-01', '2026-12-31', 'NOT_STARTED', '2027-01-10'),
    MID_YEAR: phase('MID_YEAR', null, null, 'NOT_STARTED'),
    YEAR_END: phase('YEAR_END', null, null, 'NOT_STARTED'),
  })
  cur.orgGoals = [{
    title: 'Complete Code of Conduct & POSH compliance', description: 'Complete the annual Code of Conduct, information security and POSH e-learning modules.',
    categoryId: 'cat-people', kpi: 'Compliance modules completed', uomId: 'uom-yesno', directionId: 'dir-exact', target: 'Yes', weight: 10,
  }]

  const db: Db = {
    schemaVersion: SCHEMA_VERSION, pmsModel: { model: SEED_MODEL, updatedOn: null, updatedBy: null }, simToday: null, employees: structuredClone(employees), pmsAdmins: ['E002'],
    hrbps: [{ employeeId: 'E017', departments: ['Sales', 'Finance'] }],
    l2Rules: [{ id: 'l2-1', grades: ['G5', 'G6'], departments: [], approver: 'SKIP_LEVEL' }],
    permissions: defaultPermissions(),
    audit: [
      { id: 'au-seed-1', at: '2026-11-20T09:00:00.000Z', by: 'E002', area: 'Cycle', action: 'Created cycle', detail: 'Performance Cycle FY 2026-27 (copied settings from FY 2025-26)' },
      { id: 'au-seed-2', at: '2026-11-25T09:00:00.000Z', by: 'E002', area: 'Goal Library', action: 'Imported goals', detail: '17 goals' },
      { id: 'au-seed-3', at: T0, by: 'E002', area: 'Cycle', action: 'Launched Goal Setting', detail: 'Performance Cycle FY 2026-27' },
    ],
    cbTeam: ['E021'], financeApprovers: ['E008'],
    uoms: structuredClone(uoms), directions: structuredClone(directions), categories: structuredClone(categories),
    ratingScales: structuredClone(ratingScales), config, library: structuredClone(library),
    cycles: [prev, cur], sheets: [], goals: [], objectives: [], suggestions: [], notifications: [],
    competencies: structuredClone(competencies), checkins: [], feedback: [], reviews: [], feedback360: [], pools: [],
    compCycles: [], compRecords: [], letters: [],
  }

  const lib = (code: string) => library.find((l) => l.code === code)!
  let gseq = 0
  const goalFromLib = (sheet: GoalSheet, code: string, weight: number, c: Cycle, over: Partial<Goal> = {}): Goal => {
    const l = lib(code)
    return {
      id: `g-seed-${++gseq}`, sheetId: sheet.id, title: l.title, description: l.description, categoryId: l.categoryId, kpi: l.kpi,
      uomId: l.uomId, directionId: l.directionId, baseline: l.baseline, target: l.suggestedTarget, weight,
      startDate: c.startDate, endDate: c.endDate, source: 'LIBRARY', libraryGoalId: l.id, sourceLabel: 'Library',
      mandatory: false, editable: config.goalRules.libraryEditable, createdOn: T0, ...over,
    }
  }
  const hist = (s: GoalSheet, by: string, action: string, to: SheetStatus, at: string, comment?: string) => {
    s.history.push({ at, by, action, from: s.status, to, comment }); s.status = to
  }

  /* ---- current cycle: launch goal setting (creates sheets + org goal) ---- */
  launchPhase(db, cur.id, 'GOAL_SETTING', 'E002')
  db.notifications = [] // start with a clean inbox; seeded notifications are added below
  const sheetOf = (eid: string) => db.sheets.find((s) => s.cycleId === cur.id && s.employeeId === eid)!
  const add = (eid: string, items: [string, number, Partial<Goal>?][]) => {
    const s = sheetOf(eid)
    items.forEach(([code, w, over]) => db.goals.push(goalFromLib(s, code, w, cur, over)))
    return s
  }

  // Priya - approved by Rahul (can cascade her own goals)
  let s = add('E004', [['S01', 30, { target: '250' }], ['S02', 20, { target: '20' }], ['S03', 20], ['C03', 20]])
  hist(s, 'E004', 'Submitted for approval', 'PENDING_APPROVAL', '2026-12-03T06:00:00.000Z'); s.submittedOn = '2026-12-03T06:00:00.000Z'
  hist(s, 'E003', 'Approved', 'APPROVED', '2026-12-04T09:00:00.000Z'); s.approvedOn = '2026-12-04T09:00:00.000Z'; s.approvedBy = 'E003'

  // Arjun - pending Priya's approval
  s = add('E005', [['S01', 30], ['S02', 20], ['S03', 20, { target: '88' }], ['C02', 20]])
  hist(s, 'E005', 'Started goal sheet', 'DRAFT', '2026-12-05T05:00:00.000Z')
  hist(s, 'E005', 'Submitted for approval', 'PENDING_APPROVAL', '2026-12-09T07:30:00.000Z', 'Targets aligned with last year actuals.')
  s.submittedOn = '2026-12-09T07:30:00.000Z'; s.submissionComment = 'Targets aligned with last year actuals.'

  // Sneha - draft, 35% so far
  s = add('E006', [['S01', 25, { target: '48' }]])
  hist(s, 'E006', 'Started goal sheet', 'DRAFT', '2026-12-10T05:00:00.000Z')

  // Karan - not started; Priya suggested a goal, and Karan shared one with Sneha
  db.suggestions.push({
    id: 'sg-seed-1', cycleId: cur.id, toEmployeeId: 'E007', fromEmployeeId: 'E004', kind: 'SUGGESTED', status: 'PENDING', createdOn: '2026-12-06T08:00:00.000Z',
    message: 'Collections are a focus area for the region this year.',
    goal: { ...stripGoal(goalFromLib(sheetOf('E007'), 'S04', 20, cur)), editable: ['target'] },
  })
  db.suggestions.push({
    id: 'sg-seed-2', cycleId: cur.id, toEmployeeId: 'E006', fromEmployeeId: 'E007', kind: 'SHARED', status: 'PENDING', createdOn: '2026-12-08T11:00:00.000Z',
    message: 'We are both covering the West accounts - sharing my goal in case it helps.',
    goal: {
      title: 'Grow wallet share in West key accounts', description: 'Increase cross-sell of the services portfolio in the top 10 West region accounts.',
      categoryId: 'cat-business', kpi: 'Cross-sell revenue (₹ lakh)', uomId: 'uom-currency', directionId: 'dir-higher', target: '15', weight: 20,
      startDate: cur.startDate, endDate: cur.endDate,
    },
  })

  // Neha - approved by Ravi
  s = add('E013', [['T01', 30], ['T02', 20], ['T03', 20], ['C03', 20]])
  hist(s, 'E013', 'Submitted for approval', 'PENDING_APPROVAL', '2026-12-02T06:00:00.000Z')
  hist(s, 'E012', 'Approved', 'APPROVED', '2026-12-03T06:00:00.000Z'); s.approvedOn = '2026-12-03T06:00:00.000Z'; s.approvedBy = 'E012'

  // Aditya - sent back by Neha with per-goal comments
  s = add('E014', [
    ['T02', 30, { target: '15', review: { decision: 'REVISE', comment: 'Last year you reached 14. Please set 10 or lower.' } }],
    ['T03', 20, { review: { decision: 'OK' } }],
    ['T04', 20, { target: '48', review: { decision: 'REVISE', comment: 'Use the team target of 24 hours.' } }],
    ['C02', 20, { review: { decision: 'OK' } }],
  ])
  hist(s, 'E014', 'Submitted for approval', 'PENDING_APPROVAL', '2026-12-07T06:00:00.000Z'); s.submittedOn = '2026-12-07T06:00:00.000Z'
  hist(s, 'E013', 'Sent back for revision', 'SENT_BACK', '2026-12-08T10:15:00.000Z', 'Two targets are below last year. Please revise and resubmit.')
  s.managerComment = 'Two targets are below last year. Please revise and resubmit.'

  // Pooja - approved with manager edits
  s = add('E015', [['T02', 30], ['T03', 20, { target: '80', changes: [{ field: 'target', from: '75', to: '80' }] }], ['T04', 20], ['C01', 20]])
  hist(s, 'E015', 'Submitted for approval', 'PENDING_APPROVAL', '2026-12-05T06:00:00.000Z'); s.submittedOn = '2026-12-05T06:00:00.000Z'
  hist(s, 'E013', 'Edited and approved', 'APPROVED_EDITED', '2026-12-06T12:00:00.000Z', 'Raised the coverage target to match the team goal.')
  s.approvedOn = '2026-12-06T12:00:00.000Z'; s.approvedBy = 'E013'; s.managerComment = 'Raised the coverage target to match the team goal.'

  // Farhan - pending Neha's approval
  s = add('E016', [['T02', 30], ['T03', 30], ['C02', 30]])
  hist(s, 'E016', 'Submitted for approval', 'PENDING_APPROVAL', '2026-12-11T06:00:00.000Z'); s.submittedOn = '2026-12-11T06:00:00.000Z'

  // Rohit - draft; Sanjay - pending Rohit
  s = add('E009', [['F01', 30], ['F02', 20]])
  hist(s, 'E009', 'Started goal sheet', 'DRAFT', '2026-12-10T06:00:00.000Z')
  s = add('E011', [['F01', 30, { target: '6' }], ['F03', 30], ['C02', 30]])
  hist(s, 'E011', 'Submitted for approval', 'PENDING_APPROVAL', '2026-12-12T06:00:00.000Z'); s.submittedOn = '2026-12-12T06:00:00.000Z'

  /* ---- a few inbox items so the bell is not empty ---- */
  const n = (to: string, code: string, title: string, message: string, link: string, at: string) =>
    db.notifications.push({ id: `n-seed-${db.notifications.length}`, code, toEmployeeId: to, title, message, link, read: false, createdOn: at })
  n('E004', 'N5', 'Goals awaiting your approval', 'Arjun Nair submitted goals for your approval.', '/ess/team', '2026-12-09T07:30:00.000Z')
  n('E013', 'N5', 'Goals awaiting your approval', 'Farhan Ali submitted goals for your approval.', '/ess/team', '2026-12-11T06:00:00.000Z')
  n('E014', 'N7', 'Goals sent back', 'Neha Joshi sent your goals back with comments on 2 goal(s). Please revise by 31/12/2026.', '/ess/my-goals', '2026-12-08T10:15:00.000Z')
  n('E015', 'N8', 'Goals updated & approved', 'Neha Joshi updated and approved your goals. Changes: 1 change(s).', '/ess/my-goals', '2026-12-06T12:00:00.000Z')
  n('E006', 'N3', 'Goal shared with you', "Karan Malhotra shared 'Grow wallet share in West key accounts' with you. See Suggestions to add it.", '/ess/my-goals?suggestions=1', '2026-12-08T11:00:00.000Z')
  n('E007', 'N4', 'Goal suggested', "Priya Sharma suggested 'Reduce days sales outstanding'. See Suggestions to add it.", '/ess/my-goals?suggestions=1', '2026-12-06T08:00:00.000Z')
  db.employees.forEach((e) => {
    if (db.sheets.some((x) => x.cycleId === cur.id && x.employeeId === e.id))
      n(e.id, 'N1', 'Goal setting is open', 'Goal setting for Performance Cycle FY 2026-27 is open. Set your goals by 31/12/2026.', '/ess/my-goals', T0)
  })
  /* ---- Part 2: year-end review of FY 2025-26, compensation, mid-year check-ins of FY 2026-27 ---- */
  seedPart2(db, prev, cur, goalFromLib)
  seedOkr(db)
  db.notifications.sort((a, b) => b.createdOn.localeCompare(a.createdOn))
  return db
}

function stripGoal(g: Goal) {
  const { id: _i, sheetId: _s, createdOn: _c, source: _so, mandatory: _m, ...rest } = g
  return rest
}
