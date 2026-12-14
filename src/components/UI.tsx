import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, CheckCircle2, ChevronLeft, CircleHelp, FileText, LoaderCircle, type LucideIcon } from 'lucide-react'

export function PageHeader({ eyebrow, title, description, action, className = '', floatingAction = false }: { eyebrow?: string; title: string; description?: string; action?: ReactNode; className?: string; floatingAction?: boolean }) {
  return <div className={`page-header ${className} ${floatingAction ? 'has-floating-action' : ''}`.trim()}><div className="page-heading">{eyebrow && <div className="eyebrow"><span className="eyebrow-marker" />{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className={`page-header-action${floatingAction ? ' page-header-action-floating' : ''}`}>{action}</div>}</div>
}

export function BackLink({ to, label }: { to: string; label: string }) {
  return <div className="page-back-row"><Link className="page-back-link" to={to}><ChevronLeft size={16} aria-hidden="true" /><span>{label}</span></Link></div>
}

export function SectionHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <div className="section-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>
}

export function Panel({ children, className = '', title, subtitle, action }: { children: ReactNode; className?: string; title?: string; subtitle?: string; action?: ReactNode }) {
  const hasHeader = Boolean(title || subtitle || action)
  return <section className={`panel ${className}`}>{hasHeader && <div className="panel-top">{(title || subtitle) && <div>{title && <h3>{title}</h3>}{subtitle && <p>{subtitle}</p>}</div>}{action}</div>}{children}</section>
}

export function StatTile({ label, value, detail, icon: Icon, tone = 'forest' }: { label: string; value: string | number; detail?: string; icon?: LucideIcon; tone?: 'forest' | 'amber' | 'terra' | 'sage' }) {
  return <div className="stat-tile"><div className="stat-meta"><span>{label}</span>{Icon && <span className={`stat-icon ${tone}`}><Icon size={17} /></span>}</div><div className="stat-value">{value}</div>{detail && <div className="stat-detail">{detail}</div>}</div>
}

export function StatusPill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'sage' | 'amber' }) {
  return <span className={`status-pill ${tone}`} role="status">{children}</span>
}

export function ProgressBar({ value, tone = 'forest', height = 'small', label = 'Progress' }: { value: number; tone?: 'forest' | 'amber' | 'terra' | 'sage'; height?: 'small' | 'medium'; label?: string }) {
  const safeValue = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
  return <div className={`progress-track ${height}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(safeValue)} aria-label={label}><span className={`progress-fill ${tone}`} style={{ width: `${safeValue}%` }} /></div>
}

export function Button({ children, onClick, variant = 'primary', type = 'button', disabled = false, loading = false, className = '' }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; type?: 'button' | 'submit'; disabled?: boolean; loading?: boolean; className?: string }) {
  return <button type={type} onClick={onClick} disabled={disabled || loading} aria-busy={loading || undefined} className={`btn ${variant} ${loading ? 'is-loading' : ''} ${className}`.trim()}>{children}{loading && <LoaderCircle size={16} className="button-spinner" aria-hidden="true" />}</button>
}

export function EmptyState({ title, description, icon: Icon = CircleHelp, action }: { title: string; description: string; icon?: LucideIcon; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon" aria-hidden="true"><Icon size={22} /></div><h3>{title}</h3><p>{description}</p>{action}</div>
}

export function InfoNote({ children, tone = 'sage' }: { children: ReactNode; tone?: 'sage' | 'amber' | 'terra' }) {
  return <div className={`info-note ${tone}`}><div className="note-icon"><FileText size={16} /></div><div>{children}</div></div>
}

export function ResourceLink({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer" className="text-link">{children}<ArrowUpRight size={14} /></a>
}

export function CheckMark() { return <CheckCircle2 size={16} className="check-mark" /> }
