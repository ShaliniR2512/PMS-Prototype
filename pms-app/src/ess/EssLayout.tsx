import { useLayoutEffect } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { applyPortalCss } from '../shared/portalCss'
import { AppShell, type MenuItem } from '../shared/layout/AppShell'
import { useSession } from '../store/session'
import { useCurrentUser, usePersonas } from '../store/hooks'

/* ESS portal menu (design doc §6.1 + §11.4): My Goals (goal sheet, check-ins), My Review, Feedback,
   My Letters, and My Team for managers / second-level reviewers. */
export function EssLayout() {
  useLayoutEffect(() => applyPortalCss('ESS'), [])
  const portal = useSession((s) => s.portal)
  const user = useCurrentUser()
  const personas = usePersonas(user?.id)
  if (portal !== 'ESS' || !user) return <Navigate to="/?portal=ESS" replace />
  const menu: MenuItem[] = [
    {
      label: 'My Goals', icon: 'target', children: [
        { label: 'Goal Sheet', to: '/ess/my-goals' },
        { label: 'Check-ins', to: '/ess/checkin' },
      ],
    },
    { label: 'My Review', icon: 'star', to: '/ess/review' },
    { label: 'Feedback', icon: 'message', to: '/ess/feedback' },
    { label: 'My Letters', icon: 'file', to: '/ess/letters' },
    ...(personas.includes('MANAGER') || personas.includes('L2_APPROVER') ? [{
      label: 'My Team', icon: 'users', children: [
        ...(personas.includes('MANAGER') ? [{ label: 'Team Goals', to: '/ess/team' }, { label: 'Team Check-ins', to: '/ess/team/checkins' }] : []),
        { label: 'Team Reviews', to: '/ess/team/reviews' },
        ...(personas.includes('MANAGER') ? [{ label: 'Compensation', to: '/ess/team/compensation' }] : []),
      ],
    }] : []),
  ]
  return (
    <AppShell menu={menu} portalLabel="ESS">
      <Outlet />
    </AppShell>
  )
}
