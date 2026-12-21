/* ERP › Admin Configuration (§5.7): organisation-level defaults, one section per route.
   Save · Reset to recommended defaults · View change history. */
import { useEffect, useMemo, useState } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { Editor } from 'primereact/editor'
import { run, mutate, useDb } from '../../store/db'
import { CONFIG_LABEL, resetConfigSection, ruleErrors, saveConfigSection, type ConfigSection } from '../../domain/admin'
import type { AdminConfig, Cycle, NotificationSettings, NotificationTemplate } from '../../domain/types'
import { fill, fmtDateTime, uid } from '../../domain/utils'
import { confirmDialog, toast } from '../../shared/components/feedback'
import { useErp, NO_PERM } from '../useErp'
import { Card, Check, ErpModal, Field, FormButtons, Grid, Guide, NumberInput, PageHeader, Select, Switch, TextInput, type Col } from '../ui/kit'
import { ApprovalForm, GoalRulesForm, InstructionsForm, Setting, SettingGroup } from './forms'
import { CalibrationForm, CheckinsForm, CompensationForm, ReviewTemplateForm } from './reviewForms'

const INTRO: Record<ConfigSection, string> = {
  goalRules: 'Rules every goal sheet must meet. New cycles copy these defaults and can override them per cycle.',
  approval: 'Who approves goal sheets and what managers and employees may do during approval.',
  checkins: 'How often employees check in on their goals, continuous feedback and what the mid-year review asks for.',
  reviewTemplate: 'The year-end review form: components and weights, how ratings are calculated, which steps run and who sees what.',
  calibration: 'How ratings are calibrated, released, discussed, acknowledged and appealed, and who is rated or paid.',
  compensation: 'How final ratings turn into merit, bonus and promotion guidelines, the budget, approvals and letters. Each compensation cycle copies these.',
  notifications: 'Channels, reminders, escalation and the text of every notification (N1-N34).',
  instructions: 'Default guidance text employees see in ESS. Each cycle can override it.',
}

export function ConfigPage() {
  const { section } = useParams<{ section: ConfigSection }>()
  const { db, me, can } = useErp()
  const key = section && section in CONFIG_LABEL ? section : null
  const [draft, setDraft] = useState<AdminConfig[ConfigSection] | null>(null)
  const [history, setHistory] = useState(false)
  useEffect(() => { if (key) setDraft(structuredClone(db.config[key])) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = useMemo(() => key && draft && JSON.stringify(draft) !== JSON.stringify(db.config[key]), [draft, db.config, key])
  if (!key) return <Navigate to="/erp/config/goalRules" replace />
  if (!draft) return null

  const ro = !can('CONFIG', 'edit')
  const save = () => {
    const r = run((d) => saveConfigSection(d, key, draft as never, me.id))
    toast.result(r, 'Saved')
  }
  const reset = () => confirmDialog({
    title: 'Reset to recommended defaults?', tone: 'warning', confirmLabel: 'Reset',
    message: `${CONFIG_LABEL[key]} goes back to the BRD recommended values. Existing cycles keep their own settings.`,
    onAccept: () => { const r = run((d) => resetConfigSection(d, key, me.id)); toast.result(r); setDraft(structuredClone(useDb.getState().config[key])) },
  })
  const errors = key === 'goalRules' ? ruleErrors({ rules: draft } as Cycle) : {}

  return (
    <div className="pms-master">
      <PageHeader
        title={CONFIG_LABEL[key]}
        crumbs={['Admin Configuration', CONFIG_LABEL[key]]}
        actions={<button type="button" className="btn pms-erp-outline" onClick={() => setHistory(true)}><i className="pi pi-history me-1" /> View change history</button>}
      />
      <Guide title="Organisation defaults">{INTRO[key]} <b>Default</b> marks the recommended value; <b>Changed</b> marks your edits.</Guide>
      {ro && <Guide tone="warn" title="Read only">{NO_PERM}</Guide>}

      <Card>
        {key === 'goalRules' && <GoalRulesForm value={draft as AdminConfig['goalRules']} onChange={setDraft} disabled={ro} errors={errors} />}
        {key === 'approval' && <ApprovalForm value={draft as AdminConfig['approval']} onChange={setDraft} disabled={ro} />}
        {key === 'checkins' && <CheckinsForm value={draft as AdminConfig['checkins']} onChange={setDraft} disabled={ro} />}
        {key === 'reviewTemplate' && <ReviewTemplateForm value={draft as AdminConfig['reviewTemplate']} onChange={setDraft} disabled={ro} />}
        {key === 'calibration' && <CalibrationForm value={draft as AdminConfig['calibration']} onChange={setDraft} disabled={ro} />}
        {key === 'compensation' && <CompensationForm value={draft as AdminConfig['compensation']} onChange={setDraft} disabled={ro} />}
        {key === 'instructions' && <InstructionsForm value={draft as AdminConfig['instructions']} onChange={setDraft} disabled={ro} />}
        {key === 'notifications' && <NotificationsForm value={draft as NotificationSettings} onChange={setDraft} disabled={ro} me={me.id} />}

        {!ro && (
          <div className="pms-erp-sticky-foot">
            <FormButtons
              extra={<button type="button" className="btn pms-erp-outline" onClick={reset}><i className="pi pi-refresh me-1" /> Reset to recommended defaults</button>}
              secondary={dirty ? 'Discard changes' : null}
              onSecondary={() => setDraft(structuredClone(db.config[key]))}
              primary="Save"
              onPrimary={save}
              disabled={!dirty || Object.keys(errors).length > 0}
              reason={Object.keys(errors).length ? 'Fix the highlighted rules first.' : 'No changes to save.'}
            />
          </div>
        )}
      </Card>

      <ErpModal open={history} onClose={() => setHistory(false)} title={`Change history · ${CONFIG_LABEL[key]}`} size="lg" staticBackdrop={false}>
        <AuditList area="Admin Configuration" />
      </ErpModal>
    </div>
  )
}

export function AuditList({ area }: { area?: string }) {
  const { db } = useErp()
  const list = db.audit.filter((a) => !area || a.area === area)
  if (!list.length) return <p className="text-muted mb-0">No changes recorded yet.</p>
  return (
    <ul className="pms-erp-timeline">
      {list.slice(0, 50).map((a) => (
        <li key={a.id}>
          <b>{a.action}</b>{a.detail && <> · {a.detail}</>}
          <small>{db.employees.find((e) => e.id === a.by)?.name ?? a.by} · {fmtDateTime(a.at)}</small>
        </li>
      ))}
    </ul>
  )
}

/* ---------------- Notifications & Templates (§5.7.4) ---------------- */
const PLACEHOLDERS = ['{cycle}', '{deadline}', '{date}', '{manager}', '{employee}', '{colleague}', '{goal}', '{n}', '{changes}', '{period}', '{name}', '{step}', '{reviewer}', '{comment}', '{pool}', '{decision}', '{type}', '{e}']
const days = (s: string) => s.split(/[,\s]+/).map(Number).filter((n) => n > 0 && n < 100)

function NotificationsForm({ value: n, onChange, disabled, me }: { value: NotificationSettings; onChange: (v: NotificationSettings) => void; disabled?: boolean; me: string }) {
  const [edit, setEdit] = useState<NotificationTemplate | null>(null)
  const [empDays, setEmpDays] = useState(n.employeeReminderDays.join(', '))
  const [mgrDays, setMgrDays] = useState(n.managerReminderDays.join(', '))
  const set = (p: Partial<NotificationSettings>) => onChange({ ...n, ...p })
  const setTpl = (code: string, p: Partial<NotificationTemplate>) => set({ templates: n.templates.map((t) => (t.code === code ? { ...t, ...p } : t)) })
  type Row = NotificationTemplate & { id: string }
  const rows: Row[] = n.templates.map((t) => ({ ...t, id: t.code }))
  const cols: Col<Row>[] = [
    { field: 'code', header: 'Code', width: '80px' },
    { field: 'event', header: 'Event' },
    { field: 'recipient', header: 'Recipient' },
    { field: 'channel', header: 'Channel' },
    { field: 'subject', header: 'Subject' },
    { header: 'Active', body: (t) => <Switch label={`${t.code} active`} value={t.active} disabled={disabled} onChange={(v) => setTpl(t.code, { active: v })} />, width: '90px' },
    { header: 'Actions', body: (t) => <button type="button" className="pms-erp-img-btn" title="Edit template" disabled={disabled} onClick={() => setEdit({ ...t })}><img src="/erp/app/img/edit.svg" alt="Edit" /></button>, width: '90px' },
  ]
  const ch = n.channels
  return (
    <>
      <SettingGroup title="Delivery" icon="pi-send">
        <Setting label="Channels" desc="Where notifications are delivered." isDefault={ch.email && ch.inApp && !ch.push && !ch.teams}>
          <div className="d-flex flex-wrap gap-3">
            {([['email', 'Email'], ['inApp', 'In-app'], ['push', 'Mobile push'], ['teams', 'Teams']] as const).map(([k, l]) => (
              <Check key={k} label={l} value={ch[k]} disabled={disabled} onChange={(v) => set({ channels: { ...ch, [k]: v } })} />
            ))}
          </div>
        </Setting>
        <Setting label="Employee reminders" desc="Days before the goal-setting window closes (e.g. 7, 2)." isDefault={n.employeeReminderDays.join() === '7,2'}>
          <div style={{ width: 180 }}><TextInput value={empDays} disabled={disabled} onChange={(v) => { setEmpDays(v); set({ employeeReminderDays: days(v) }) }} /></div>
        </Setting>
        <Setting label="Manager reminders" desc="Days after an employee submits (e.g. 3, 6)." isDefault={n.managerReminderDays.join() === '3,6'}>
          <div style={{ width: 180 }}><TextInput value={mgrDays} disabled={disabled} onChange={(v) => { setMgrDays(v); set({ managerReminderDays: days(v) }) }} /></div>
        </Setting>
        <Setting label="Escalation to HRBP" desc="Pending sheets are escalated after this many days and flagged as overdue in My Team Goals." isDefault={n.escalationDays === 7}>
          <div className="pms-erp-num"><NumberInput value={n.escalationDays} min={1} max={60} suffix=" days" disabled={disabled} onChange={(v) => set({ escalationDays: v ?? 7 })} /></div>
        </Setting>
      </SettingGroup>
      <SettingGroup title="Templates" icon="pi-envelope">
        <Grid rows={rows} cols={cols} title="Notification templates" pageSize={25} />
      </SettingGroup>

      <ErpModal open={!!edit} onClose={() => setEdit(null)} title={edit ? `Edit template · ${edit.code} ${edit.event}` : ''} size="lg"
        footer={<FormButtons
          extra={<button type="button" className="btn pms-erp-outline" onClick={() => {
            const vars = { cycle: 'Performance Cycle FY 2026-27', deadline: '31/12/2026', date: '31/12/2026', manager: 'Priya Sharma', employee: 'Arjun Nair', colleague: 'Karan Malhotra', goal: 'Achieve annual sales revenue', n: 2, changes: '1 change(s)', period: 'Q3', name: 'Priya Sharma', step: 'Self-assessment', reviewer: 'Vikram Rao', comment: 'Please add evidence', pool: 'Commercial', decision: 'rating upheld', type: 'increment letter', e: 0 }
            mutate((d) => { d.notifications.unshift({ id: uid('n'), code: edit!.code, toEmployeeId: me, title: '[Test] ' + fill(edit!.subject, vars), message: fill(edit!.body, vars), read: false, createdOn: new Date().toISOString() }) })
            toast.success('Test sent', 'Check the bell icon: a sample in-app notification was sent to you.')
          }}><i className="pi pi-send me-1" /> Send test</button>}
          secondary="Cancel" onSecondary={() => setEdit(null)}
          primary="Apply" onPrimary={() => { setTpl(edit!.code, edit!); setEdit(null); toast.info('Template updated', 'Click Save to keep the change.') }}
          disabled={!edit?.subject.trim()} reason="Subject is required." />}>
        {edit && (
          <div className="row g-3">
            <div className="col-md-6"><TextInput label="Subject" required value={edit.subject} onChange={(v) => setEdit({ ...edit, subject: v })} /></div>
            <div className="col-md-6"><Select label="Channel" value={edit.channel} options={['Email + in-app', 'In-app', 'Email', 'In-app + email', 'Email + calendar', 'In-app (+ email digest)'].map((x) => ({ value: x, label: x }))} onChange={(v) => setEdit({ ...edit, channel: v })} /></div>
            <div className="col-12">
              <Field label="Body" hint="Click a placeholder to insert it at the end. Placeholders are replaced when the notification is sent.">
                <Editor value={edit.body} style={{ height: 140 }} onTextChange={(e) => setEdit({ ...edit, body: (e.textValue ?? '').trim() })} />
              </Field>
              <div className="d-flex flex-wrap gap-2 mt-2">
                {PLACEHOLDERS.map((p) => <button key={p} type="button" className="pms-erp-token" onClick={() => setEdit({ ...edit, body: `${edit.body} ${p}`.trim() })}>{p}</button>)}
              </div>
            </div>
          </div>
        )}
      </ErpModal>
    </>
  )
}
