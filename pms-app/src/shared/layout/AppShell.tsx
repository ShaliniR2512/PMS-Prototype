/* =====================================================================
   App shell: React port of the ESS topbar + floating sidebar
   (components/Topbar.tsx, Sidebar.tsx). Same DOM and class names as
   ess-ui-reference/assets/js/ess.js -> ESS.shell(), so the app CSS applies.
   ===================================================================== */
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { OverlayPanel } from 'primereact/overlaypanel'
import { LuIcon } from '../pms/icons'
import { useDb, mutate } from '../../store/db'
import { useSession } from '../../store/session'
import { useCurrentUser, usePersonas, PERSONA_LABEL } from '../../store/hooks'
import { markRead } from '../../domain/workflow'
import { fmtDateTime } from '../../domain/utils'
import { toast } from '../components/feedback'
import { DevPanel } from './DevPanel'

const ACT = '#008B8B', DEF = '#303030'

export interface MenuItem {
  label: string
  icon: string
  to?: string
  children?: { label: string; to: string }[]
}

const MODS: [string, string, string][] = [
  ['core', 'Core HR', 'Organization Design & Core HR'],
  ['pms', 'PMS', 'Performance Management System'],
  ['ee', 'EE', 'Employee Experience'],
  ['ta', 'TA', 'Talent Acquisition'],
]

export function AppShell({ menu, children, portalLabel }: { menu: MenuItem[]; children: ReactNode; portalLabel: string }) {
  const nav = useNavigate()
  const loc = useLocation()
  const user = useCurrentUser()
  const personas = usePersonas(user?.id)
  const { sidebarPinned, setPinned, signOut } = useSession()
  const [paused, setPaused] = useState(false)
  const profileOp = useRef<OverlayPanel>(null)
  const notifOp = useRef<OverlayPanel>(null)
  const [devOpen, setDevOpen] = useState(false)

  const allNotifs = useDb((d) => d.notifications)
  const notifs = useMemo(() => allNotifs.filter((n) => n.toEmployeeId === user?.id), [allNotifs, user?.id])
  const unread = notifs.filter((n) => !n.read).length

  const isActive = (it: MenuItem) =>
    (it.to && loc.pathname.startsWith(it.to)) || it.children?.some((c) => loc.pathname.startsWith(c.to))

  const roleLabel = personas.filter((p) => p !== 'EMPLOYEE').map((p) => PERSONA_LABEL[p]).join(' · ') || user?.designation

  return (
    <>
      <header className="topbar-wrapper">
        <div className="gradient-strip">
          {[1, 2, 3, 4, 5].map((i) => (
            <span key={i} style={{ display: 'contents' }}>
              <div className="strip-section" />
              {i < 5 && <div className="strip-divider" />}
            </span>
          ))}
        </div>
        <div className="app-header">
          <img src="/ess/app/lmw-logo-B6Xm59AY.png" className="app-logo" alt="Company logo" />
          <div className="header-nav">
            {MODS.map(([k, short, long]) => {
              const act = k === 'pms'
              return (
                <div
                  key={k}
                  className={`nav-item ${act ? 'active' : 'icon-only'}`}
                  onClick={() => !act && toast.info(short, 'Not part of this PMS prototype')}
                >
                  {act && <LuIcon name="target" color={ACT} />}
                  <span className="nav-item-label">{act ? long : short}</span>
                  <span className="nav-item-label-mobile">{short}</span>
                </div>
              )
            })}
          </div>
          <div className="header-right">
            <span className="pms-portal-chip" title="Prototype portal">{portalLabel}</span>
            <div className="notification-icon" title="Notifications">
              <div className="nav-icon" style={{ position: 'relative' }} onClick={(e) => notifOp.current?.toggle(e)}>
                <LuIcon name="bell" />
                {unread > 0 && <span className="notification-badge">{unread > 99 ? '99+' : unread}</span>}
              </div>
            </div>
            <div className="user-profile" title="User Profile" onClick={(e) => profileOp.current?.toggle(e)}>
              <div className="profile-image profile-image--placeholder" title={user?.name}>{user?.name?.[0] ?? '?'}</div>
              <div className="user-info">
                <span className="user-name">{user?.name}</span>
                <span className="user-role">{roleLabel}</span>
              </div>
              <div className="profile-chevron"><i className="pi pi-angle-down" /></div>
            </div>
          </div>
        </div>
      </header>

      {/* notifications */}
      <OverlayPanel ref={notifOp} className="pms-notif-panel">
        <div className="pms-notif-head">
          <b>Notifications</b>
          {unread > 0 && (
            <button className="pms-link-btn" onClick={() => mutate((d) => markRead(d, user!.id))}>Mark all as read</button>
          )}
        </div>
        <div className="pms-notif-list">
          {notifs.length === 0 && <div className="pms-notif-empty">You're all caught up.</div>}
          {notifs.slice(0, 30).map((n) => (
            <div
              key={n.id}
              className={`pms-notif ${n.read ? '' : 'is-unread'}`}
              onClick={() => {
                mutate((d) => markRead(d, user!.id, n.id))
                notifOp.current?.hide()
                if (n.link) nav(n.link)
              }}
            >
              <span className="pms-notif__code">{n.code}</span>
              <div>
                <div className="pms-notif__title">{n.title}</div>
                <div className="pms-notif__msg">{n.message}</div>
                <small>{fmtDateTime(n.createdOn)}</small>
              </div>
            </div>
          ))}
        </div>
      </OverlayPanel>

      {/* profile overlay (OverlayPanel.profile-overlay) */}
      <OverlayPanel ref={profileOp} className="profile-overlay">
        <div className="profile-container">
          <div className="profile-image-in profile-image-in--placeholder">{user?.name?.[0]}</div>
          <div>
            <div className="name-profile">{user?.name}</div>
            <span className="role-profile">{user?.designation} · {user?.department}</span>
          </div>
        </div>
        <div className="divider-profile" />
        <div className="item-container" onClick={() => toast.info('My Profile', 'Lives in Core HR; not part of this prototype')}>
          <i className="pi pi-user item-list-icon" /><span className="item-text">My Profile</span>
        </div>
        <div className="item-container" onClick={() => { profileOp.current?.hide(); setDevOpen(true) }}>
          <i className="pi pi-users item-list-icon" /><span className="item-text">Switch persona (prototype)</span>
        </div>
        <div className="item-container" onClick={() => { signOut(); nav('/') }}>
          <i className="pi pi-sign-out item-list-icon" /><span className="item-text">Log Out</span>
        </div>
      </OverlayPanel>

      {/* sidebar */}
      <aside
        className={`sidebar ${sidebarPinned ? 'sidebar--pinned' : ''} ${paused ? 'sidebar--paused' : ''}`}
        onMouseEnter={() => setPaused(false)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="sidebar-toggle-row">
          <button
            type="button"
            className="sidebar-toggle-btn"
            title="Keep menu open"
            aria-pressed={sidebarPinned}
            onClick={() => { setPinned(!sidebarPinned); setPaused(sidebarPinned) }}
          >
            <span className="sidebar-item-icon"><i className={`pi ${sidebarPinned ? 'pi-angle-double-left' : 'pi-angle-double-right'}`} /></span>
            <span className="sidebar-toggle-label">Menu</span>
          </button>
        </div>
        <nav className="sidebar-menu">
          {menu.map((it) => {
            const active = !!isActive(it)
            const hasCh = !!it.children?.length
            return (
              <div
                key={it.label}
                className="sidebar-menu-entry"
                onMouseEnter={(e) => {
                  const fl = e.currentTarget.querySelector<HTMLElement>('.sidebar-flyout')
                  if (!fl) return
                  const margin = 12, maxTop = window.innerHeight - fl.offsetHeight - margin
                  fl.style.top = Math.max(margin, Math.min(e.currentTarget.getBoundingClientRect().top, maxTop)) + 'px'
                }}
              >
                <div
                  className={`sidebar-item ${hasCh ? 'sidebar-item--parent' : ''} ${active ? 'active' : ''}`}
                  onClick={() => !hasCh && it.to && nav(it.to)}
                >
                  <span className="sidebar-item-icon"><LuIcon name={it.icon} color={active ? ACT : DEF} /></span>
                  <span className="sidebar-item-label">{it.label}</span>
                  {hasCh && <i className="pi pi-angle-right sidebar-item-arrow" />}
                </div>
                {hasCh && (
                  <div className="sidebar-flyout">
                    <div className="sidebar-hover-menu">
                      <div className="sidebar-hover-title">{it.label}</div>
                      {it.children!.map((c) => (
                        <NavLink key={c.to} to={c.to} end={it.children!.some((o) => o !== c && o.to.startsWith(c.to + '/'))} className={({ isActive: a }) => `sidebar-hover-item ${a ? 'active' : ''}`} style={{ textDecoration: 'none', display: 'block' }}>
                          {c.label}
                        </NavLink>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </nav>
        <div className="sidebar-bottom" />
      </aside>

      <div className="app-content-shift">
        <div className="container-padding">{children}</div>
      </div>

      <DevPanel open={devOpen} onOpen={setDevOpen} />
    </>
  )
}
