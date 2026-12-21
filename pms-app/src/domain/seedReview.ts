/* =====================================================================
   Part 2 seed: drives the real domain functions through simulated dates
   so every record is consistent with the workflow rules.
   - FY 2025-26: year-end review, each business unit at a different step
       Commercial  released (acknowledged / discussed / released), compensation open
       Digital     in calibration (pool open)
       Corporate   self-assessment, manager assessment, second level, 360
   - "Annual Increment 2025": a closed compensation cycle with letters
   - FY 2026-27: mid-year check-in open (Priya submitted, Neha draft, Pooja reviewed)
   ===================================================================== */
import type { Cycle, Db, GoalSheet, ID, Level3, Nomination } from './types'
import type { GoalFromLib } from './seed'
import { eligibleEmployees, emp, launchPhase, type Result } from './workflow'
import * as R from './review'
import * as C from './comp'
import { round } from './utils'

const GOALSET: Record<string, [string, number][]> = {
  Sales: [['S01', 40], ['S02', 20], ['S03', 20], ['C02', 20]],
  Finance: [['F01', 30], ['F03', 25], ['F04', 25], ['C02', 20]],
  Technology: [['T02', 30], ['T03', 25], ['T04', 25], ['C02', 20]],
  'Human Resources': [['H01', 40], ['C03', 30], ['C02', 30]],
}
/** achievement multiplier that lands in the BRD band for each rating */
const MULT: Record<number, number> = { 1: 0.7, 2: 0.88, 3: 1.0, 4: 1.1, 5: 1.26 }
const WIGGLE = [0, 0.03, -0.02, 0.01]

const SELF_TEXT: Record<number, string> = {
  5: 'Delivered well above target through new accounts and process changes I led.',
  4: 'Exceeded the target; the second half was especially strong.',
  3: 'Achieved the target as agreed despite a slow first quarter.',
  2: 'Fell short of the target; two large deals slipped to next year.',
  1: 'Missed the target.',
}
const MGR_TEXT: Record<number, string> = {
  5: 'Outstanding result, well beyond the target, with lasting impact.',
  4: 'Exceeded the target with consistent effort through the year.',
  3: 'Met the target as agreed; solid and reliable delivery.',
  2: 'Below target; we agreed a plan to close the gaps.',
  1: 'Well below target.',
}
const EXAMPLE: Record<string, string> = {
  'comp-customer': 'Ran quarterly reviews with key customers and fixed two recurring complaints.',
  'comp-ownership': 'Took over the stalled project in Q2 and delivered it on time.',
  'comp-collab': 'Worked with Finance and Technology to simplify the monthly reporting.',
  'comp-problem': 'Used data to find the root cause of delays and proposed a new checklist.',
  'comp-leader': 'Held monthly one-to-ones and helped two team members take on bigger roles.',
}
const STRENGTHS: Record<number, string> = {
  5: 'Drive, customer insight and the ability to bring others along.',
  4: 'Reliable delivery, strong customer relationships and ownership.',
  3: 'Dependable, organised and a good team player.',
  2: 'Committed and willing to learn.',
}
const DEV: Record<number, string> = {
  5: 'Delegate more and coach the next layer.',
  4: 'Build strategic planning skills and influence across functions.',
  3: 'Take more initiative on improvements; strengthen data analysis.',
  2: 'Plan the pipeline earlier and ask for help sooner.',
}
const JUST: Record<number, string> = {
  5: 'Achievement well above target on every goal, recognised by customers and peers.',
  4: 'Exceeded most goals; competencies consistently strong.',
  3: 'Goals met as agreed; behaviours in line with expectations.',
  2: 'Two of four goals missed; a development plan is agreed for the next two quarters.',
}

export function seedPart2(db: Db, prev: Cycle, cur: Cycle, goalFromLib: GoalFromLib) {
  const issues: string[] = []
  const must = (res: Result, what: string) => { if (!res.ok) issues.push(`${what}: ${res.message}`); return res }
  const at = (d: string) => { db.simToday = d }

  /* ================= FY 2025-26: approved goal sheets for every eligible employee ================= */
  prev.status = 'ACTIVE'
  prev.eligibility.excludeOnNotice = false // Manoj resigned after the cycle ended
  prev.eligibility.excludedIds = ['E001']
  prev.reviewTemplate.steps.feedback360 = true
  prev.calibration.poolBy = 'BU'
  Object.assign(prev.phases.YEAR_END, {
    enabled: true, status: 'NOT_STARTED', start: '2026-11-16', end: '2027-01-31',
    selfEnd: '2026-12-31', managerEnd: '2027-01-10', calibrationEnd: '2027-01-20',
  })
  eligibleEmployees(db, prev).forEach((e) => {
    const late = e.doj > '2025-04-30'
    const sub = late ? '2026-02-15T10:00:00.000Z' : '2025-04-20T10:00:00.000Z'
    const app = late ? '2026-02-20T10:00:00.000Z' : '2025-04-28T10:00:00.000Z'
    const by = e.managerId ?? 'E002'
    const s: GoalSheet = {
      id: `s-2526-${e.id}`, cycleId: prev.id, employeeId: e.id, status: 'APPROVED', approverId: e.managerId, l2ApproverId: null,
      submittedOn: sub, approvedOn: app, approvedBy: by,
      history: [
        { at: sub, by: e.id, action: 'Submitted for approval', from: 'DRAFT', to: 'PENDING_APPROVAL' },
        { at: app, by, action: 'Approved', from: 'PENDING_APPROVAL', to: 'APPROVED' },
      ],
    }
    db.sheets.push(s)
    ;(GOALSET[e.jobFamily] ?? GOALSET.Sales!).forEach(([code, w]) => db.goals.push(goalFromLib(s, code, w, prev)))
  })

  /* ---- launch Year-End: creates the review forms (I1) ---- */
  at('2026-11-16')
  must(launchPhase(db, prev.id, 'YEAR_END', 'E002'), 'launch year-end')
  const form = (eid: ID) => R.reviewOf(db, prev.id, eid)!

  const actualFor = (goalId: ID, rating: number, i: number) => {
    const g = db.goals.find((x) => x.id === goalId)!
    const dir = db.directions.find((d) => d.id === g.directionId)!
    const t = Number(g.target)
    const m = MULT[rating]! + WIGGLE[i % WIGGLE.length]!
    const v = dir.formula === 'LOWER' ? t / m : t * m
    return String(Number.isInteger(t) && t >= 10 ? Math.round(v) : round(v, 1))
  }

  /* ---- self-assessment (J1-J4) ---- */
  const fillSelf = (eid: ID, rating: number, partial = false) => {
    const f = form(eid)
    const goals = f.goals.map((rg, i) => (partial && i > 1 ? { ...rg } : { ...rg, actual: actualFor(rg.goalId, rating, i) }))
    must(R.saveSelf(db, f.id, { goals }, eid), `self ${eid}`)
    if (partial) {
      must(R.saveSelf(db, f.id, { self: { achievements: 'Led the hybrid work policy roll-out across all four locations.' } }, eid), `self ${eid}`)
      return
    }
    const sc = R.reviewScores(db, f, 'self')
    must(R.saveSelf(db, f.id, {
      goals: f.goals.map((rg) => ({ ...rg, selfRating: sc.goals.find((x) => x.goalId === rg.goalId)?.calc ?? rating, selfComment: SELF_TEXT[rating] })),
      competencies: f.competencies.map((k, i) => ({ ...k, selfRating: i === f.competencies.length - 1 ? Math.max(1, rating - 1) : rating, example: EXAMPLE[k.competencyId] })),
      self: {
        achievements: SELF_TEXT[rating], challenges: 'Longer approval cycles at two large customers in Q3.',
        devNeeds: 'Negotiation and data analysis.', aspiration: rating >= 4 ? 'Lead a larger team or territory in the next two years.' : 'Deepen expertise in my current role.',
      },
    }, eid), `self ${eid}`)
  }

  const relOf = (eid: ID, p: ID): Nomination['relationship'] =>
    emp(db, p)?.managerId === eid ? 'DIRECT_REPORT' : emp(db, p)?.department === emp(db, eid)?.department ? 'PEER' : 'INTERNAL_CUSTOMER'
  const nominateFor = (eid: ID, providers?: ID[]) => {
    const e = emp(db, eid)!
    const others = db.reviews.filter((r) => r.cycleId === prev.id && r.employeeId !== eid && r.employeeId !== e.managerId && r.rated)
    const list = providers ?? [
      ...others.filter((r) => emp(db, r.employeeId)!.businessUnit === e.businessUnit),
      ...others.filter((r) => emp(db, r.employeeId)!.businessUnit !== e.businessUnit),
    ].slice(0, 3).map((r) => r.employeeId)
    must(R.nominate(db, form(eid).id, list.map((p) => ({ employeeId: p, relationship: relOf(eid, p) })), eid), `nominate ${eid}`)
  }
  const submitSelf = (eid: ID, rating: number, providers?: ID[]) => {
    fillSelf(eid, rating)
    nominateFor(eid, providers)
    must(R.submitSelf(db, form(eid).id, eid), `submit self ${eid}`)
  }

  const PLAN: Record<ID, number> = {
    E003: 4, E004: 4, E005: 5, E006: 3, E007: 3, E020: 2, // Commercial
    E012: 4, E013: 4, E014: 5, E015: 4, E016: 3, // Digital
    E008: 4, E009: 4, E011: 3, E017: 4, // Corporate
  }
  at('2026-11-20'); ['E003', 'E004', 'E005', 'E006', 'E007', 'E020'].forEach((e) => submitSelf(e, PLAN[e]!))
  at('2026-11-24'); ['E012', 'E013', 'E014', 'E015', 'E016'].forEach((e) => submitSelf(e, PLAN[e]!))
  at('2026-11-27')
  submitSelf('E008', 4); submitSelf('E009', 4); submitSelf('E011', 3, ['E010', 'E007', 'E017']); submitSelf('E017', 4)
  fillSelf('E002', 4, true) // Anita: in progress

  /* ---- 360: managers approve the lists (Kavya's still waiting for Anita), providers respond ---- */
  at('2026-11-28')
  db.reviews.filter((r) => r.cycleId === prev.id && r.nominationsStatus === 'PROPOSED' && r.employeeId !== 'E017').forEach((r) =>
    must(R.decideNominations(db, r.id, r.nominations.map((n) => n.employeeId), r.managerId!), `nominations ${r.employeeId}`))
  at('2026-11-30')
  db.feedback360.slice().forEach((q, i) => {
    const f = db.reviews.find((r) => r.id === q.reviewId)!
    if (f.employeeId === 'E011' && q.providerId === 'E010') return // Sanjay: Divya has not answered (2 of 3, below the anonymity minimum)
    const base = PLAN[f.employeeId] ?? 3
    must(R.submit360(db, q.id, {
      ratings: f.competencies.map((k, j) => ({ competencyId: k.competencyId, rating: Math.max(1, Math.min(5, base + ((i + j) % 3 === 0 ? -1 : 0))) })),
      continueDoing: 'Clear communication and follow-through.', startDoing: 'Sharing plans earlier with other teams.', stopDoing: 'Taking on too much alone.',
    }, q.providerId), `360 ${q.providerId}`)
  })

  /* ---- calibration pools (S-A6): auto-build by BU, schedule, open Commercial and Digital ---- */
  must(R.autoBuildPools(db, prev.id, 'E002'), 'pools')
  const pool = (name: string) => db.pools.find((p) => p.cycleId === prev.id && p.name === name)!
  must(R.schedulePool(db, pool('Commercial').id, '2026-12-10', 'E002'), 'schedule')
  must(R.schedulePool(db, pool('Digital').id, '2026-12-22', 'E002'), 'schedule')
  must(R.schedulePool(db, pool('Corporate').id, '2027-01-15', 'E002'), 'schedule')
  at('2026-12-01')
  must(R.openPool(db, pool('Commercial').id, 'E017'), 'open pool')
  must(R.openPool(db, pool('Digital').id, 'E002'), 'open pool')

  /* ---- manager assessments (L1-L4) and second level (M1) ---- */
  const assess = (eid: ID, rating: number, potential: Level3, submit = true, promotion?: { grade: string; designation: string; reason: string }) => {
    const f = form(eid)
    const mgr = f.managerId!
    const sc = R.reviewScores(db, f, 'self')
    must(R.saveManager(db, f.id, {
      goals: f.goals.map((rg) => ({ ...rg, managerRating: sc.goals.find((x) => x.goalId === rg.goalId)?.calc, managerComment: MGR_TEXT[rating] })),
      competencies: f.competencies.map((k) => ({ ...k, managerRating: rating, managerComment: EXAMPLE[k.competencyId]!.replace(/^\w+/, (w) => `Observed: ${w.toLowerCase()}`) })),
      manager: submit ? {
        proposedRating: rating, justification: JUST[rating], strengths: STRENGTHS[rating], devAreas: DEV[rating], potential,
        promotion: promotion ? { recommended: true, ...promotion } : { recommended: false }, flightRisk: rating >= 4 ? 'MEDIUM' : 'LOW',
      } : { strengths: STRENGTHS[rating] },
    }, mgr), `assess ${eid}`)
    if (submit) must(R.submitManager(db, f.id, mgr), `submit assess ${eid}`)
  }
  at('2026-12-03')
  assess('E005', 5, 'HIGH', true, { grade: 'G4', designation: 'Senior Sales Executive', reason: 'Consistently above target for two years; ready for a larger territory.' })
  assess('E006', 3, 'MEDIUM'); assess('E007', 3, 'MEDIUM'); assess('E020', 2, 'LOW')
  assess('E004', 4, 'HIGH'); assess('E003', 4, 'MEDIUM')
  assess('E014', 5, 'HIGH'); assess('E015', 4, 'MEDIUM'); assess('E016', 3, 'MEDIUM')
  assess('E013', 4, 'HIGH'); assess('E012', 4, 'MEDIUM')
  assess('E009', 4, 'MEDIUM') // Rohit -> second level (Vikram)
  assess('E008', 4, 'MEDIUM', false) // Meera: Vikram has started
  at('2026-12-05')
  must(R.l2Decide(db, form('E004').id, 'E001', 'APPROVED', 'Agree with the proposed rating.'), 'l2 Priya')
  must(R.l2Decide(db, form('E013').id, 'E001', 'APPROVED', ''), 'l2 Neha')

  /* ---- Commercial: calibrate, lock, release, discuss, acknowledge ---- */
  at('2026-12-10')
  must(R.moveRating(db, form('E005').id, { rating: 4 }, 'Strong year, but much of the growth came from two inherited accounts; 4 is consistent with peers.', 'E017'), 'move Arjun')
  must(R.lockPool(db, pool('Commercial').id, 'E017', 'Small pool of six; distribution reviewed and agreed with the BU head.'), 'lock')
  const commercial = R.poolReviews(db, pool('Commercial')).map((r) => r.id)
  at('2026-12-13'); must(R.releaseToManagers(db, commercial, 'E002'), 'release mgr')
  at('2026-12-14'); must(R.releaseToEmployees(db, commercial, 'E002'), 'release emp')
  at('2026-12-15')
  const discuss = (eid: ID, plan: string[]) => must(R.recordDiscussion(db, form(eid).id, { date: '2026-12-15', notes: 'Discussed the results, the calibrated rating and next year\'s focus.', plan }, form(eid).managerId!), `discuss ${eid}`)
  discuss('E003', ['Lead the new-market expansion plan', 'Executive presence programme'])
  discuss('E004', ['Mentor two new sales executives', 'Strategic account planning course'])
  discuss('E005', ['Take over two key accounts in the West', 'Negotiation skills workshop'])
  discuss('E006', ['Weekly pipeline review with Priya', 'Product certification by June'])
  discuss('E020', ['Hand over accounts before the last working day'])
  at('2026-12-16')
  ;['E003', 'E004', 'E005', 'E020'].forEach((e) => must(R.acknowledgeReview(db, form(e).id, e === 'E005' ? 'Thanks for the clear feedback.' : '', e), `ack ${e}`))

  /* ================= Compensation Review 2026 (for FY 2025-26) ================= */
  at('2026-12-15')
  const made = must(C.newCompCycle(db, prev.id, 'E021'), 'comp cycle') as Result & { id?: ID }
  const ccId = made.id!
  must(C.loadRatings(db, ccId, 'E021'), 'load ratings')
  must(C.openCompCycle(db, ccId, '2027-01-15', 'E021'), 'open comp')
  at('2026-12-16')
  must(C.applyGuidelineAll(db, ccId, 'E001'), 'guideline Vikram'); must(C.submitRecommendations(db, ccId, 'E001', 'E001'), 'submit Vikram')
  must(C.applyGuidelineAll(db, ccId, 'E003'), 'guideline Rahul'); must(C.submitRecommendations(db, ccId, 'E003', 'E003'), 'submit Rahul')
  const rec = (eid: ID) => db.compRecords.find((r) => r.compCycleId === ccId && r.employeeId === eid)!
  const cc = db.compCycles.find((x) => x.id === ccId)!
  must(C.saveRecommendation(db, rec('E005').id, { recMeritPct: C.compRow(db, cc, rec('E005')).guide.target }, 'E004'), 'Arjun rec')
  at('2026-12-17')
  must(C.decideRecords(db, [rec('E003').id], 'E021', 'APPROVED', 'Within guideline.'), 'approve Rahul')

  /* ================= Annual Increment 2025: closed cycle with letters (My Letters history) ================= */
  const HIST: Record<ID, number> = {
    E002: 4, E003: 4, E004: 3, E005: 4, E006: 3, E007: 3, E008: 4, E009: 3, E010: 3, E011: 3, E012: 4, E013: 5,
    E014: 3, E015: 4, E016: 3, E017: 4, E018: 3, E020: 3,
  }
  const MERIT: Record<number, number> = { 5: 12, 4: 9, 3: 7, 2: 4, 1: 0 }
  const hist = { ...structuredClone(cc), id: 'cc-2025', name: 'Annual Increment 2025', perfCycleId: null, effectiveDate: '2025-04-01', status: 'FINALISED' as const, windowEnd: '2025-05-10', createdOn: '2025-04-15T09:00:00.000Z', openedOn: '2025-04-20T09:00:00.000Z', finalisedOn: '2025-05-15T09:00:00.000Z', finalisedBy: 'E002' }
  db.compCycles.push(hist)
  Object.entries(HIST).forEach(([eid, r]) => {
    const e = emp(db, eid)!
    const m = MERIT[r]!
    db.compRecords.push({
      id: `cr-2025-${eid}`, compCycleId: hist.id, employeeId: eid, managerId: e.managerId, status: 'FINALISED', eligible: true, prorationMonths: 12,
      finalRating: r, currentFixed: Math.round((e.fixedPay ?? 0) / (1 + m / 100) / 1000) * 1000, recMeritPct: m,
      promotion: eid === 'E017' ? { flag: true, newGrade: 'G5', newDesignation: 'HR Business Partner', increasePct: 10 } : { flag: false },
      pendingLevels: [], approvals: [], history: [{ at: '2025-05-15T09:00:00.000Z', by: 'E002', action: 'Finalised' }],
    })
  })
  at('2025-05-20')
  must(C.generateLetters(db, hist.id, 'E002'), 'letters 2025')
  db.compRecords.filter((r) => r.compCycleId === hist.id).forEach((r) => {
    r.status = 'SENT_TO_PAYROLL'
    r.payroll = { status: 'ACCEPTED', at: '2025-05-25T09:00:00.000Z' }
  })
  hist.status = 'CLOSED' as never
  db.letters.filter((l) => l.compCycleId === hist.id && l.employeeId !== 'E005').forEach((l) => { l.viewedOn = '2025-05-21T09:00:00.000Z' })

  /* ================= FY 2026-27: mid-year check-in, continuous feedback ================= */
  Object.assign(cur.phases.MID_YEAR, { start: '2026-12-15', end: '2027-01-31' })
  at('2026-12-15')
  must(launchPhase(db, cur.id, 'MID_YEAR', 'E002'), 'launch mid-year')
  const sheetOf = (eid: ID) => db.sheets.find((s) => s.cycleId === cur.id && s.employeeId === eid)!
  const sales = (eid: ID) => db.employees.find((e) => e.id === eid)?.department === 'Sales'
  const entriesFor = (eid: ID) => db.goals.filter((g) => g.sheetId === sheetOf(eid).id).map((g, i) => {
    const uom = db.uoms.find((u) => u.id === g.uomId)
    const dir = db.directions.find((d) => d.id === g.directionId)
    const t = Number(g.target)
    const actual = uom?.dataType === 'BOOLEAN' ? 'No' : uom?.dataType === 'DATE' ? 'On plan: build complete, testing in January'
      : dir?.formula === 'LOWER' ? String(round(t * 1.15, 1)) : String(round(t * (i === 1 ? 0.5 : 0.68), 1))
    return {
      goalId: g.id, actual, status: (i === 1 ? 'AT_RISK' : 'ON_TRACK') as 'AT_RISK' | 'ON_TRACK',
      comment: i === 1 ? (sales(eid) ? 'Two deals moved to Q4; recovery plan in place.' : 'Flaky regression tests are slowing the fix rate.') : uom?.dataType === 'BOOLEAN' ? 'Modules booked for January.' : 'Progressing as planned.',
      blockers: i === 1 ? (sales(eid) ? 'Customer budget freeze until January.' : 'Test environment is shared with two other teams.') : undefined,
      support: i === 1 ? (sales(eid) ? 'Help with an executive meeting at the customer.' : 'A dedicated test environment for Q4.') : undefined,
    }
  })
  at('2026-12-16')
  const priya = must(R.saveCheckin(db, sheetOf('E004').id, 'MID_YEAR', 'MID_YEAR', { entries: entriesFor('E004'), summary: 'Revenue is on track; new-client onboarding is behind because of a budget freeze at two prospects.' }, 'E004'), 'checkin Priya') as Result & { id?: ID }
  must(R.submitCheckin(db, priya.id!, 'E004'), 'submit Priya')
  must(R.saveCheckin(db, sheetOf('E013').id, 'MID_YEAR', 'MID_YEAR', { entries: entriesFor('E013').slice(0, 2) }, 'E013'), 'checkin Neha')
  const pooja = must(R.saveCheckin(db, sheetOf('E015').id, 'MID_YEAR', 'MID_YEAR', { entries: entriesFor('E015'), summary: 'Defects are down and coverage is improving; ticket resolution needs work.' }, 'E015'), 'checkin Pooja') as Result & { id?: ID }
  must(R.submitCheckin(db, pooja.id!, 'E015'), 'submit Pooja')
  at('2026-12-17')
  const pc = db.checkins.find((c) => c.id === pooja.id)!
  must(R.reviewCheckin(db, pc.id, 'E013', {
    comments: Object.fromEntries(pc.entries.map((e, i) => [e.goalId, i === 1 ? 'Let us pair you with Farhan on the flaky tests.' : 'Good progress.'])),
    managerOverall: 'Solid first half. Focus on resolution time next quarter.', conversationDate: '2026-12-17', devActions: 'Complete the observability course by March.',
  }), 'review Pooja')

  at('2026-12-12')
  const priyaGoal = db.goals.find((g) => g.sheetId === sheetOf('E004').id)!
  must(R.giveFeedback(db, { cycleId: cur.id, aboutId: 'E004', fromId: 'E003', goalId: priyaGoal.id, text: 'Great job turning around the Pune account this quarter. The customer called out your weekly updates.', visibility: 'SHARED' }, 'E003'), 'feedback')
  must(R.giveFeedback(db, { cycleId: cur.id, aboutId: 'E014', fromId: 'E015', competencyId: 'comp-collab', text: 'Aditya stayed late to help us fix the release blocker and documented the fix for everyone.', visibility: 'MANAGER' }, 'E015'), 'feedback')
  must(R.requestFeedback(db, cur.id, 'E016', ['E015'], 'Could you share feedback on the regression suite handover?'), 'request')

  /* ---- finish: real date again, older notifications read ---- */
  db.simToday = null
  db.notifications.forEach((n) => { if (n.createdOn < '2026-12-12') n.read = true })
  db.audit.push(
    { id: 'au-seed-4', at: '2026-11-16T09:00:00.000Z', by: 'E002', area: 'Cycle', action: 'Launched Year-End Review', detail: prev.name },
    { id: 'au-seed-5', at: '2026-11-30T09:00:00.000Z', by: 'E002', area: 'Calibration', action: 'Auto-built pools', detail: 'Commercial, Digital, Corporate' },
    { id: 'au-seed-6', at: '2026-12-14T09:00:00.000Z', by: 'E002', area: 'Release', action: 'Released ratings to employees', detail: 'Commercial (6)' },
    { id: 'au-seed-7', at: '2026-12-15T09:00:00.000Z', by: 'E021', area: 'Compensation', action: 'Opened worksheets', detail: cc.name },
  )
  if (issues.length) console.warn('[seed] Part 2 steps that did not apply:', issues)
}
