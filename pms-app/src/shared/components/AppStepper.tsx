/* Re-creation of the app's stepper (job-requisition-create.html: stepper-container / step-item). */
export function AppStepper({ steps, current, onPick }: { steps: string[]; current: number; onPick?: (i: number) => void }) {
  const circ = (i: number) => {
    const h = i <= current ? '#14b8a6' : '#f3f4f6'
    return (
      <svg width="40" height="40" viewBox="0 0 50 50">
        <circle cx="25" cy="25" r="24" fill="white" stroke={h} strokeWidth="2" />
        <circle cx="25" cy="25" r="20" fill={h} />
        {i < current
          ? <path d="M34 18L22 30l-6-6" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          : <text x="25" y="30" textAnchor="middle" fontSize="15" fontWeight="700" fill={i === current ? 'white' : '#6b7280'}>{i + 1}</text>}
      </svg>
    )
  }
  return (
    <div className="stepper-container">
      <div className="stepper-header" style={{ backgroundColor: 'white' }}>
        <div className="stepper-progress">
          {steps.map((s, i) => (
            <span key={s} style={{ display: 'contents' }}>
              <div className="step-item completed" style={{ cursor: onPick && i < current ? 'pointer' : 'default' }} onClick={() => onPick && i < current && onPick(i)}>
                <div className="circle"><div className="mark">{circ(i)}</div></div>
                <span className="step-label">{s}</span>
              </div>
              {i < steps.length - 1 && <div className={`step-connector ${i < current ? 'completed' : ''}`} />}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
