/* ESS › Feedback (BRD G3 continuous feedback, K1 360 feedback requests). */
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useDb, run } from '../../store/db'
import { useCurrentUser, activeCycleOf } from '../../store/hooks'
import type { FeedbackNote, FeedbackResponse } from '../../domain/types'
import { giveFeedback, requestFeedback, scaleOf, submit360 } from '../../domain/review'
import { fmtDate } from '../../domain/utils'
import { BreadcrumbHeader } from '../../shared/components/BreadcrumbHeader'
import { AppDialog } from '../../shared/components/AppDialog'
import { MultiSelectField, SelectField, TextAreaField } from '../../shared/components/Fields'
import { StatusBadge } from '../../shared/components/StatusBadge'
import { toast } from '../../shared/components/feedback'
import { Avatar, EmptyState, InstructionPanel } from '../../shared/pms/widgets'
import { RatingPicker } from '../review/reviewUi'
import { REL_LABEL } from '../review/MyReviewPage'

type Tab = 'received' | 'given' | 'requests' | '360'

export function FeedbackPage() {
  const db = useDb()
  const me = useCurrentUser()!
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'received'
  const cycle = activeCycleOf(db)
  const [give, setGive] = useState<{ open: boolean; aboutId?: string }>({ open: false })
  const [ask, setAsk] = useState(false)
  const [respond, setRespond] = useState<FeedbackResponse | null>(null)
  const name = (id: string) => db.employees.find((e) => e.id === id)?.name ?? id

  const received = useMemo(() => db.feedback.filter((f) => f.kind === 'NOTE' && f.aboutId === me.id && f.visibility === 'SHARED'), [db.feedback, me.id])
  const given = useMemo(() => db.feedback.filter((f) => f.kind === 'NOTE' && f.fromId === me.id), [db.feedback, me.id])
  const toAnswer = useMemo(() => db.feedback.filter((f) => f.kind === 'REQUEST' && f.fromId === me.id && !f.answered), [db.feedback, me.id])
  const asked = useMemo(() => db.feedback.filter((f) => f.kind === 'REQUEST' && f.aboutId === me.id), [db.feedback, me.id])
  const r360 = useMemo(() => db.feedback360.filter((r) => r.providerId === me.id), [db.feedback360, me.id])
  const open360 = r360.filter((r) => r.status === 'REQUESTED').length
  const enabled = !cycle || cycle.checkins.continuousFeedback

  const setTab = (t: Tab) => setParams(t === 'received' ? {} : { tab: t })
  const TABS: { k: Tab; l: string; n: number }[] = [
    { k: 'received', l: 'Received', n: received.length },
    { k: 'given', l: 'Given', n: given.length },
    { k: 'requests', l: 'Requests', n: toAnswer.length },
    { k: '360', l: '360 requests', n: open360 },
  ]
  const noteCard = (f: FeedbackNote, who: string) => (
    <div key={f.id} className="pms-fb">
      <Avatar name={name(who)} size={34} />
      <div className="flex-grow-1">
        <div className="d-flex justify-content-between gap-2 flex-wrap">
          <b>{name(who)}</b>
          <span className="pms-hint">{fmtDate(f.createdOn)}{f.fromId === me.id && <> · {f.visibility === 'SHARED' ? 'Shared with them' : 'Manager only'}</>}</span>
        </div>
        {(f.goalId || f.competencyId) && <small className="pms-hint">About: {f.goalId ? db.goals.find((g) => g.id === f.goalId)?.title : db.competencies.find((c) => c.id === f.competencyId)?.name}</small>}
        <p>{f.text}</p>
      </div>
    </div>
  )

  return (
    <div className="pms-page">
      <BreadcrumbHeader items={[{ label: 'Performance' }, { label: 'Feedback' }]} right={
        <div className="d-flex gap-2">
          <button className="btn-outline-secondary px-3" disabled={!enabled} onClick={() => setAsk(true)}><i className="pi pi-question-circle me-1" /> Request feedback</button>
          <button className="apply-btn" disabled={!enabled} onClick={() => setGive({ open: true })}><i className="pi pi-comment" /> Give feedback</button>
        </div>
      } />
      <InstructionPanel id="feedback" title="Feedback throughout the year">
        <p>Give quick feedback to anyone you work with, any time. <b>Shared</b> feedback is visible to the person and their manager; <b>Manager only</b> goes just to their manager. Feedback is an input to check-ins and the year-end review.</p>
        <p>360 requests come from colleagues who nominated you for their year-end review. Responses are anonymous and shown only in aggregate.</p>
      </InstructionPanel>
      {!enabled && <div className="pms-banner pms-banner--neutral"><i className="pi pi-lock" /><div>Continuous feedback is switched off for this cycle.</div></div>}

      <div className="pms-card">
        <div className="ws-status-tabs mb-2">
          {TABS.map((t) => <button key={t.k} type="button" className={`ws-status-tab ${tab === t.k ? 'active' : ''}`} onClick={() => setTab(t.k)}>{t.l}<span className="ws-status-count">({t.n})</span></button>)}
        </div>

        {tab === 'received' && (received.length ? received.map((f) => noteCard(f, f.fromId)) : <EmptyState icon="comments" title="No feedback yet" text="Ask colleagues for feedback on a goal or project." />)}
        {tab === 'given' && (given.length ? given.map((f) => noteCard(f, f.aboutId)) : <EmptyState icon="comment" title="You have not given feedback yet" />)}
        {tab === 'requests' && (
          <>
            {toAnswer.length === 0 && <EmptyState icon="inbox" title="No one is waiting for your feedback" />}
            {toAnswer.map((f) => (
              <div key={f.id} className="pms-fb">
                <Avatar name={name(f.aboutId)} size={34} />
                <div className="flex-grow-1"><b>{name(f.aboutId)}</b> asked for feedback <span className="pms-hint">· {fmtDate(f.createdOn)}</span><p>“{f.text}”</p></div>
                <button className="apply-btn" onClick={() => setGive({ open: true, aboutId: f.aboutId })}>Respond</button>
              </div>
            ))}
            {asked.length > 0 && (
              <>
                <h6 className="mt-3 mb-2">You asked</h6>
                {asked.map((f) => (
                  <div key={f.id} className="pms-fb pms-fb--slim">
                    <Avatar name={name(f.fromId)} size={26} />
                    <div className="flex-grow-1">{name(f.fromId)} <span className="pms-hint">· {fmtDate(f.createdOn)}</span></div>
                    <StatusBadge status={f.answered ? 'Answered' : 'Waiting'} color={f.answered ? 'success' : 'warning'} />
                  </div>
                ))}
              </>
            )}
          </>
        )}
        {tab === '360' && (
          r360.length === 0 ? <EmptyState icon="users" title="No 360 requests" text="When a colleague nominates you and their manager approves, the request appears here." /> : r360.map((r) => {
            const f = db.reviews.find((x) => x.id === r.reviewId)
            const c = f && db.cycles.find((x) => x.id === f.cycleId)
            const end = c?.phases.YEAR_END.managerEnd ?? c?.phases.YEAR_END.end
            return (
              <div key={r.id} className="pms-fb">
                <Avatar name={name(f?.employeeId ?? '')} size={34} />
                <div className="flex-grow-1">
                  <b>{name(f?.employeeId ?? '')}</b> <span className="pms-hint">· {REL_LABEL[r.relationship]} · {c?.name}</span>
                  <small className="pms-hint">{r.status === 'SUBMITTED' ? `Submitted ${fmtDate(r.submittedOn)}` : `Requested ${fmtDate(r.requestedOn)}${end ? ` · due ${fmtDate(end)}` : ''}`}</small>
                </div>
                {r.status === 'REQUESTED' ? <button className="apply-btn" onClick={() => setRespond(r)}>Give 360 feedback</button> : <StatusBadge status="Submitted" color="success" />}
              </div>
            )
          })
        )}
      </div>

      <GiveDialog open={give.open} aboutId={give.aboutId} onClose={() => setGive({ open: false })} cycleId={cycle?.id ?? ''} />
      <AskDialog open={ask} onClose={() => setAsk(false)} cycleId={cycle?.id ?? ''} />
      <Respond360Dialog r={respond} onClose={() => setRespond(null)} />
    </div>
  )
}

function GiveDialog({ open, onClose, aboutId, cycleId }: { open: boolean; onClose: () => void; aboutId?: string; cycleId: string }) {
  const db = useDb()
  const me = useCurrentUser()!
  const [about, setAbout] = useState<string | undefined>()
  const [on, setOn] = useState<string | undefined>()
  const [text, setText] = useState('')
  const [vis, setVis] = useState<FeedbackNote['visibility']>('SHARED')
  const defVis = db.cycles.find((c) => c.id === cycleId)?.checkins.feedbackVisibility ?? 'SHARED'
  useEffect(() => { if (open) { setAbout(aboutId); setOn(undefined); setText(''); setVis(defVis) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const people = db.employees.filter((e) => e.id !== me.id && !e.separatedOn).map((e) => ({ value: e.id, label: `${e.name} · ${e.designation}` }))
  const sheet = about && db.sheets.find((s) => s.cycleId === cycleId && s.employeeId === about)
  const goalOpts = sheet ? db.goals.filter((g) => g.sheetId === sheet.id).map((g) => ({ value: 'g:' + g.id, label: `Goal: ${g.title}` })) : []
  const compOpts = db.competencies.filter((c) => c.active).map((c) => ({ value: 'c:' + c.id, label: `Competency: ${c.name}` }))
  const send = () => {
    const r = run((d) => giveFeedback(d, { cycleId, aboutId: about ?? '', fromId: me.id, text, visibility: vis, goalId: on?.startsWith('g:') ? on.slice(2) : undefined, competencyId: on?.startsWith('c:') ? on.slice(2) : undefined }, me.id))
    toast.result(r, 'Feedback sent'); if (r.ok) onClose()
  }
  return (
    <AppDialog open={open} onClose={onClose} header="Give feedback" size="md" footer={
      <><button className="btn-outline-secondary px-3" onClick={onClose}>Cancel</button><button className="apply-btn" disabled={!about || !text.trim()} onClick={send}><i className="pi pi-send" /> Send</button></>
    }>
      <SelectField label="For" required value={about} options={people} filter placeholder="Search by name" onChange={setAbout} />
      <SelectField label="About (optional)" value={on} options={[...goalOpts, ...compOpts]} showClear placeholder="A goal or competency" onChange={setOn} />
      <TextAreaField label="Feedback" required rows={4} value={text} placeholder="Be specific: what happened, the impact, what to keep or change." onChange={setText} />
      <div className="pms-seg mt-1">
        {(['SHARED', 'MANAGER'] as const).map((v) => (
          <button key={v} type="button" className={vis === v ? 'is-on' : ''} onClick={() => setVis(v)}>
            <i className={`pi ${v === 'SHARED' ? 'pi-users' : 'pi-lock'}`} /> {v === 'SHARED' ? 'Shared with them' : 'Manager only'}
          </button>
        ))}
      </div>
    </AppDialog>
  )
}

function AskDialog({ open, onClose, cycleId }: { open: boolean; onClose: () => void; cycleId: string }) {
  const db = useDb()
  const me = useCurrentUser()!
  const [ids, setIds] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  useEffect(() => { if (open) { setIds([]); setMsg('') } }, [open])
  const people = db.employees.filter((e) => e.id !== me.id && !e.separatedOn).map((e) => ({ value: e.id, label: `${e.name} · ${e.designation}` }))
  return (
    <AppDialog open={open} onClose={onClose} header="Request feedback" size="md" footer={
      <><button className="btn-outline-secondary px-3" onClick={onClose}>Cancel</button><button className="apply-btn" disabled={!ids.length} onClick={() => { const r = run((d) => requestFeedback(d, cycleId, me.id, ids, msg)); toast.result(r, 'Requested'); if (r.ok) onClose() }}><i className="pi pi-send" /> Send request</button></>
    }>
      <MultiSelectField label="Ask" required value={ids} options={people} placeholder="Choose colleagues" onChange={setIds} />
      <TextAreaField label="Message" rows={3} value={msg} placeholder="e.g. How did the Q3 launch go from your side?" onChange={setMsg} />
    </AppDialog>
  )
}

function Respond360Dialog({ r, onClose }: { r: FeedbackResponse | null; onClose: () => void }) {
  const db = useDb()
  const me = useCurrentUser()!
  const f = r && db.reviews.find((x) => x.id === r.reviewId)
  const c = f && db.cycles.find((x) => x.id === f.cycleId)
  const scale = c ? scaleOf(db, c) : undefined
  const [ratings, setRatings] = useState<Record<string, number>>({})
  const [txt, setTxt] = useState({ continueDoing: '', startDoing: '', stopDoing: '' })
  useEffect(() => { setRatings({}); setTxt({ continueDoing: '', startDoing: '', stopDoing: '' }) }, [r?.id])
  if (!r || !f) return null
  const who = db.employees.find((e) => e.id === f.employeeId)?.name
  const send = () => {
    const res = run((d) => submit360(d, r.id, { ratings: Object.entries(ratings).map(([competencyId, rating]) => ({ competencyId, rating })), ...txt }, me.id))
    toast.result(res, 'Submitted'); if (res.ok) onClose()
  }
  return (
    <AppDialog open onClose={onClose} header={`360 feedback for ${who}`} size="lg" footer={
      <><button className="btn-outline-secondary px-3" onClick={onClose}>Cancel</button><button className="apply-btn" disabled={Object.keys(ratings).length < f.competencies.length} onClick={send}><i className="pi pi-send" /> Submit</button></>
    }>
      <div className="pms-banner pms-banner--info mb-3"><i className="pi pi-eye-slash" /><div>Your answers are anonymous. {who} sees only averages and comments, and only when enough people respond.</div></div>
      {f.competencies.map((k) => {
        const comp = db.competencies.find((x) => x.id === k.competencyId)
        return (
          <div key={k.competencyId} className="pms-rv-goal d-flex justify-content-between gap-3 flex-wrap align-items-center">
            <div><div className="fw-semibold">{comp?.name}</div><small className="pms-hint">{comp?.description}</small></div>
            <RatingPicker scale={scale} value={ratings[k.competencyId]} onChange={(v) => setRatings({ ...ratings, [k.competencyId]: v })} />
          </div>
        )
      })}
      <div className="row g-3 mt-1">
        <div className="col-md-4"><TextAreaField label="Continue doing" rows={3} value={txt.continueDoing} onChange={(v) => setTxt({ ...txt, continueDoing: v })} /></div>
        <div className="col-md-4"><TextAreaField label="Start doing" rows={3} value={txt.startDoing} onChange={(v) => setTxt({ ...txt, startDoing: v })} /></div>
        <div className="col-md-4"><TextAreaField label="Stop doing" rows={3} value={txt.stopDoing} onChange={(v) => setTxt({ ...txt, stopDoing: v })} /></div>
      </div>
    </AppDialog>
  )
}
