/* =====================================================================
   ERP shell: React port of the admin-web layout (Header + Sidebar + footer).
   Same DOM and class names as erp-ui-reference/assets/js/ui.js -> UI.shell(),
   so the app's compiled CSS applies unchanged.
   ===================================================================== */
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { OverlayPanel } from 'primereact/overlaypanel'
import { useDb, mutate } from '../../store/db'
import { useSession } from '../../store/session'
import { useCurrentUser } from '../../store/hooks'
import { markRead } from '../../domain/workflow'
import { fmtDateTime } from '../../domain/utils'
import { erpPersonaOf } from '../../domain/admin'
import { isSuperAdmin } from '../../domain/model'
import { toast } from '../../shared/components/feedback'
import { DevPanel } from '../../shared/layout/DevPanel'
import { ERP_MODULES, ERP_SHELL_ICONS, ERP_MENU_ICONS as GEN_ICONS } from './erpIcons'
import { PMS_MENU_ICONS } from './pmsIcons'

const ERP_MENU_ICONS: Record<string, string> = { ...GEN_ICONS, ...PMS_MENU_ICONS }

export interface ErpMenuItem {
  name: string
  icon: string
  link?: string
  children?: { name: string; link: string }[]
}

const Svg = ({ html, className }: { html: string; className?: string }) => (
  <span className={className} style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />
)

export function ErpShell({ menu, children }: { menu: ErpMenuItem[]; children: ReactNode }) {
  const nav = useNavigate()
  const loc = useLocation()
  const user = useCurrentUser()
  const db = useDb()
  const { signOut } = useSession()
  const [collapsed, setCollapsed] = useState(() => sessionStorage.getItem('pms-erp-collapsed') === '1')
  const [filter, setFilter] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [devOpen, setDevOpen] = useState(false)
  const notifOp = useRef<OverlayPanel>(null)
  const profileOp = useRef<OverlayPanel>(null)

  const notifs = useMemo(() => db.notifications.filter((n) => n.toEmployeeId === user?.id), [db.notifications, user?.id])
  const unread = notifs.filter((n) => !n.read).length
  const persona = erpPersonaOf(db, user?.id)

  const isOn = (link?: string) => !!link && (loc.pathname === link || loc.pathname.startsWith(link + '/'))
  const activeParent = menu.find((m) => isOn(m.link) || m.children?.some((c) => isOn(c.link)))?.name ?? null
  const openGroup = expanded ?? activeParent

  const items = useMemo(() => {
    if (!filter) return menu
    const q = filter.toLowerCase()
    return menu
      .map((it) => {
        const self = it.name.toLowerCase().includes(q)
        if (!it.children) return self ? it : null
        const ch = it.children.filter((c) => c.name.toLowerCase().includes(q))
        return self || ch.length ? { ...it, children: ch.length ? ch : it.children } : null
      })
      .filter(Boolean) as ErpMenuItem[]
  }, [menu, filter])

  const toggleCollapse = () => {
    setCollapsed((c) => {
      sessionStorage.setItem('pms-erp-collapsed', c ? '0' : '1')
      return !c
    })
  }

  return (
    <div className="theme-light-cyan d-flex flex-column min-vh-100" style={{ maxWidth: 1920, minWidth: 1024, margin: '0 auto' }}>
      <div className="gradient-strip">
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} style={{ display: 'contents' }}>
            <div className="strip-section" />
            {i < 5 && <div className="strip-divider" />}
          </span>
        ))}
      </div>
      <nav className="sticky-header bg-light1 sticky-top navbar navbar-expand-lg">
        <div className="top-bar brand-section">
          <a className="navbar-brand" onClick={() => nav('/erp/dashboard')} style={{ cursor: 'pointer' }}>
            <img src="/erp/app/img/novanta-logo.png" className="d-inline-block align-top novanta-brand-logo" alt="Company logo" width={153} height={48} />
          </a>
          <div className="navbar-collapse collapse show">
            <div className="hamburger-menu" onClick={toggleCollapse} title={collapsed ? 'Expand menu' : 'Collapse menu'}>
              <Svg html={ERP_SHELL_ICONS.bars} />
            </div>
            <div className="module-tabs-container">
              {ERP_MODULES.map((m) => {
                const on = m.key === 'pms'
                return (
                  <button
                    key={m.key}
                    type="button"
                    className={`module-tab ${on ? 'active' : ''}`}
                    onClick={() => !on && toast.info(m.name, 'Not part of this PMS prototype')}
                  >
                    {on ? <div className="icon-circle"><Svg html={m.icon} /></div> : <div style={{ marginRight: 8 }}><Svg html={m.icon} /></div>}
                    {on ? m.ext : m.name}
                  </button>
                )
              })}
            </div>
            <div className="ms-auto navbar-nav" />
            <div className="d-flex align-items-center gap-2" style={{ marginRight: 16 }}>
              <div className="topbar-dropdown" style={{ minWidth: 220 }}>
                <button type="button" className="topbar-dropdown__control" aria-label="Organizational Unit" onClick={() => toast.info('Organisational unit', 'Single legal entity in this prototype')}>
                  <span className="topbar-dropdown__value">Revantha Services Ltd</span>
                  <span className="topbar-dropdown__chevron" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="icon-section">
              <span className="pms-erp-portal" title="Prototype portal">ERP</span>
              <div className="notification-icon" onClick={(e) => notifOp.current?.toggle(e)} title="Notifications">
                <Svg html={ERP_SHELL_ICONS.bell} />
                {unread > 0 && <span className="notification-bubble">{unread > 99 ? '99+' : unread}</span>}
              </div>
              <div className="pms-erp-avatar avatar" title={user?.name} onClick={(e) => profileOp.current?.toggle(e)}>
                {user?.name?.split(' ').map((p) => p[0]).slice(0, 2).join('')}
              </div>
            </div>
          </div>
        </div>
      </nav>

      <OverlayPanel ref={notifOp} className="pms-notif-panel">
        <div className="pms-notif-head">
          <b>Notifications</b>
          {unread > 0 && <button className="pms-link-btn" onClick={() => mutate((d) => markRead(d, user!.id))}>Mark all as read</button>}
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
                if (n.link?.startsWith('/erp')) nav(n.link)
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

      <OverlayPanel ref={profileOp} className="pms-erp-profile">
        <div className="pms-erp-profile__head">
          <div className="pms-erp-avatar">{user?.name?.split(' ').map((p) => p[0]).slice(0, 2).join('')}</div>
          <div>
            <div className="fw-semibold">{user?.name}</div>
            <small className="text-muted">{isSuperAdmin(user?.id) ? 'Super Admin' : persona === 'PMS_ADMIN' ? 'PMS Admin' : persona === 'HRBP' ? 'HR Business Partner' : user?.designation}</small>
          </div>
        </div>
        <button type="button" className="pms-erp-profile__item" onClick={() => { profileOp.current?.hide(); setDevOpen(true) }}>
          <i className="pi pi-users" /> Switch persona (prototype)
        </button>
        <button type="button" className="pms-erp-profile__item" onClick={() => window.open(`${location.pathname}#/?portal=ESS`, '_blank')}>
          <i className="pi pi-external-link" /> Open ESS in a new tab
        </button>
        <button type="button" className="pms-erp-profile__item" onClick={() => { signOut(); nav('/') }}>
          <i className="pi pi-sign-out" /> Log out
        </button>
      </OverlayPanel>

      <div className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-header" style={{ position: 'relative', overflow: 'visible' }}>
          {!collapsed && (
            <div className="sidebar-filter">
              <Svg html={ERP_SHELL_ICONS.search} />
              <input type="text" placeholder="Search" className="filter-input" value={filter} onChange={(e) => setFilter(e.target.value)} />
            </div>
          )}
        </div>
        <ul className="menu ">
          {items.map((it) => {
            const pa = activeParent === it.name
            const ex = openGroup === it.name || (!!filter && !!it.children)
            return (
              <li key={it.name} className={`menu-item ${pa ? 'active' : ''}`}>
                <div
                  className={`menu-item-content ${it.children ? 'has-children' : ''}`}
                  title={collapsed ? it.name : undefined}
                  onClick={() => {
                    if (it.children) {
                      if (collapsed) { toggleCollapse(); setExpanded(it.name); return }
                      setExpanded(openGroup === it.name ? '' : it.name)
                    } else if (it.link) nav(it.link)
                  }}
                >
                  <div className="menu-item-icon"><Svg html={ERP_MENU_ICONS[it.icon] ?? ERP_MENU_ICONS.dashboard!} /></div>
                  {!collapsed && <span className="menu-item-name">{it.name}</span>}
                  {it.children && !collapsed && <div className="chevron-icon"><Svg html={ex ? ERP_SHELL_ICONS.chevUp : ERP_SHELL_ICONS.chevDown} /></div>}
                </div>
                {it.children && !collapsed && (
                  <ul className={`submenu ${ex ? 'expanded' : ''}`}>
                    {it.children.map((c) => (
                      <li key={c.link} className={`submenu-item ${isOn(c.link) ? 'active' : ''}`} onClick={() => nav(c.link)}>
                        <div className="submenu-item-content"><span className="menu-item-name d-flex align-items-center">{c.name}</span></div>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      <div
        className="flex-grow-1 d-flex flex-column"
        style={{ marginLeft: collapsed ? '3.75rem' : '16.27rem', transition: 'margin-left .5s ease-in-out', height: 'calc(100vh - 70px)' }}
      >
        <main
          className="d-flex flex-column bgMain"
          style={{ borderTopLeftRadius: 15, borderBottomLeftRadius: 15, overflow: 'auto', flex: '1 1 auto', maxHeight: 'calc(100% - 50px)' }}
        >
          <div className="container-fluid px-0">{children}</div>
        </main>
        <div style={{ height: 12, backgroundColor: 'transparent', flexShrink: 0 }} />
        <footer className="custom-footer bg-light1 text-center text-lg-start footer" style={{ maxWidth: 1920 }}>
          <div className="footer-content">
            <div className="left-content">© Copyrights {new Date().getFullYear()}. All rights reserved.</div>
            <div className="right-content">PMS prototype</div>
          </div>
        </footer>
      </div>

      <DevPanel open={devOpen} onOpen={setDevOpen} />
    </div>
  )
}
