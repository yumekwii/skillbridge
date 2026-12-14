import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Activity, ArrowLeft, BookOpen, BookOpenCheck, CalendarDays, ChartLine, CheckSquare, ChevronDown, ClipboardList, FileQuestion, Files, LayoutDashboard, Library, LogOut, Menu, Network, Settings, ShieldCheck, SlidersHorizontal, UserRound, Users, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import type { Role } from '../types'

const navConfig: Record<Role, { label: string; to: string; icon: typeof LayoutDashboard; group?: string }[]> = {
  student: [
    { label: 'Overview', to: '/student/dashboard', icon: LayoutDashboard, group: 'LEARN' },
    { label: 'My Modules', to: '/student/modules', icon: BookOpen },
    { label: 'Assessments', to: '/student/assessments', icon: ClipboardList },
    { label: 'Learning Priorities', to: '/student/priorities', icon: ChartLine, group: 'MY PROGRESS' },
    { label: 'Learning Resources', to: '/student/resources', icon: Library },
    { label: 'Assessment History', to: '/student/history', icon: Activity },
    { label: 'Peer Tutoring', to: '/student/tutoring', icon: Users, group: 'SUPPORT' },
    { label: 'Profile', to: '/student/profile', icon: UserRound },
  ],
  tutor: [
    { label: 'Dashboard', to: '/tutor/dashboard', icon: LayoutDashboard, group: 'WORKSPACE' },
    { label: 'My Students', to: '/tutor/students', icon: Users },
    { label: 'Sessions', to: '/tutor/sessions', icon: CalendarDays },
    { label: 'Profile', to: '/tutor/profile', icon: UserRound, group: 'ACCOUNT' },
  ],
  instructor: [
    { label: 'Dashboard', to: '/instructor/dashboard', icon: LayoutDashboard, group: 'OVERVIEW' },
    { label: 'Students', to: '/instructor/students', icon: Users },
    { label: 'Learning Priorities', to: '/instructor/learning-priorities', icon: ChartLine },
    { label: 'Assessment Overview', to: '/instructor/assessment-overview', icon: ClipboardList, group: 'REPORTS' },
    { label: 'Profile', to: '/instructor/profile', icon: UserRound, group: 'ACCOUNT' },
  ],
  admin: [
    { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard, group: 'OVERVIEW' },
    { label: 'Users', to: '/admin/users', icon: Users },
    { label: 'Modules', to: '/admin/modules', icon: BookOpen },
    { label: 'Skills', to: '/admin/skills', icon: Network },
    { label: 'Question Bank', to: '/admin/question-bank', icon: FileQuestion, group: 'ASSESSMENTS' },
    { label: 'Assessment Blueprints', to: '/admin/assessment-blueprints', icon: ClipboardList },
    { label: 'Resources', to: '/admin/resources', icon: Library, group: 'CONTENT' },
    { label: 'Algorithm Analysis', to: '/admin/algorithm-analysis', icon: ChartLine, group: 'RESEARCH' },
    { label: 'Settings', to: '/admin/settings', icon: Settings, group: 'ACCOUNT' },
    { label: 'Profile', to: '/admin/profile', icon: UserRound },
  ],
}

const roleNames: Record<Role, string> = { student: 'Student portal', tutor: 'Peer tutor workspace', instructor: 'Instructor portal', admin: 'Research & admin' }

function GlobalLoadingIndicator() {
  const [active, setActive] = useState(false)

  useEffect(() => {
    const update = (event: Event) => {
      const count = (event as CustomEvent<{ activeCount?: number }>).detail?.activeCount ?? 0
      setActive(count > 0)
    }
    window.addEventListener('skillbridge:request-state', update)
    return () => window.removeEventListener('skillbridge:request-state', update)
  }, [])

  return <div className={`global-loading-indicator${active ? ' is-active' : ''}`} aria-hidden={!active} role="progressbar" aria-label="Loading SkillBridge"><span /></div>
}

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return <div className="brand-lockup" aria-label="SkillBridge">
    <span className="brand-symbol" aria-hidden="true">
      <svg viewBox="0 0 36 36">
        <path d="M5 25.5 13 17.5 20 24.5 31 12.5" />
        <path d="M22.5 12.5H31V21" />
        <path d="M5 30.5H31" />
        <circle cx="5" cy="25.5" r="2" />
        <circle cx="13" cy="17.5" r="2" />
        <circle cx="20" cy="24.5" r="2" />
        <circle cx="31" cy="12.5" r="2" />
      </svg>
    </span>
    {!compact && <span className="brand-word">SkillBridge<span>.</span></span>}
  </div>
}

export function AppShell() {
  const { user, logout, apiError, modules } = useApp()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const isStudentAssessmentRoute = Boolean(user?.role === 'student' && /^\/student\/assessment\//.test(location.pathname))
  const isAssessmentTaking = Boolean(user?.role === 'student' && /^\/student\/assessment\/[^/]+\/take\/?$/.test(location.pathname))
  useEffect(() => {
    if (isAssessmentTaking) {
      setMobileOpen(false)
      setProfileOpen(false)
    }
  }, [isAssessmentTaking])
  if (!user) return <><GlobalLoadingIndicator /><Outlet /></>
  const navItems = navConfig[user.role]

  const signOut = async () => { await logout(); navigate('/login', { replace: true }) }
  return <div className={`app-shell role-${user.role} ${isAssessmentTaking ? 'assessment-mode' : ''}`}><GlobalLoadingIndicator /><a className="skip-link" href="#main-content">Skip to main content</a>
    {!isAssessmentTaking && mobileOpen && <button aria-label="Close navigation" className="mobile-scrim" onClick={() => setMobileOpen(false)} />}
    {!isAssessmentTaking && <aside id="portal-navigation" className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`} aria-label={`${roleNames[user.role]} navigation`}>
      <div className="sidebar-brand"><BrandMark /><button className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={19} /></button></div>
      {(user.role === 'student' || user.role === 'admin') && <div className="role-switcher"><div className="role-avatar">{user.initials}</div><div className="role-copy"><strong>{roleNames[user.role]}</strong></div></div>}
      <nav className="side-nav" aria-label="Main navigation">
        {navItems.map((item, index) => <div className="nav-item-wrap" key={item.to}>
          {item.group && <div className={`nav-group${index === 0 ? ' first' : ''}`}>{item.group}</div>}
          <NavLink to={item.to} onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive || (item.to !== `/${user.role}/dashboard` && location.pathname.startsWith(item.to)) ? 'active' : ''}`}><item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span></NavLink>
        </div>)}
      </nav>
      <div className="sidebar-bottom"><button className="side-logout" onClick={signOut}><LogOut size={17} /> Sign out</button></div>
    </aside>}
    <main className={`main-column ${isAssessmentTaking ? 'assessment-main-column' : ''}`}>
      {!isStudentAssessmentRoute && <header className="topbar account-bar" aria-label="Account controls"><div className="topbar-left"><button className="mobile-menu" aria-label="Open navigation" aria-controls="portal-navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><Menu size={20} /></button></div><div className="topbar-right"><div className="profile-wrap"><button className="profile-button account-profile-button" aria-label="Open account menu" aria-haspopup="menu" aria-controls="profile-menu" aria-expanded={profileOpen} onClick={() => setProfileOpen((v) => !v)}>
          <span className="profile-avatar account-profile-avatar" aria-hidden="true">{user.initials}</span>
          <span className="account-identity-copy">
            <strong className="account-identity-name">{user.name || 'SkillBridge user'}</strong>
            <span className="account-identity-meta">
              <span className="account-id-label">{user.role === 'student' ? 'STUDENT ID' : 'ACCOUNT ID'}</span>
              <span className="account-id-value">{user.studentNumber || 'ID not assigned'}</span>
            </span>
          </span>
          <ChevronDown className="account-chevron" size={16} strokeWidth={1.8} aria-hidden="true" />
        </button><div className="profile-menu" id="profile-menu" role="menu" aria-label="Account menu" aria-hidden={!profileOpen} data-open={profileOpen}>
          <div className="profile-menu-actions">
            <button role="menuitem" tabIndex={profileOpen ? 0 : -1} onClick={() => { setProfileOpen(false); navigate(`/${user.role}/profile`) }}><UserRound size={16} /> <span>View profile</span></button>
            <button role="menuitem" tabIndex={profileOpen ? 0 : -1} onClick={signOut}><LogOut size={16} /> <span>Sign out</span></button>
          </div>
        </div></div></div></header>}
      <div className={`page-content ${isAssessmentTaking ? 'assessment-page-content' : ''}`} id="main-content" tabIndex={-1}>{apiError && <div className="global-api-alert" role="alert">{apiError}</div>}{apiError && modules.length === 0 ? <div className="database-unavailable"><h2>Workspace data is unavailable</h2><p>SkillBridge could not load its curriculum and account data from the API/database. Once the backend and PostgreSQL are running, reload this page.</p><button className="btn primary" onClick={() => window.location.reload()}>Reload workspace</button></div> : <Outlet />}</div>
    </main>
  </div>
}
