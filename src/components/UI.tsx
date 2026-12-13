import type { ReactNode } from 'react'
import { ArrowUpRight, BookOpen, CheckCircle2, CircleHelp, FileText, type LucideIcon } from 'lucide-react'

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-header"><div className="page-heading">{eyebrow && <div className="eyebrow"><span className="eyebrow-marker" />{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="page-header-action">{action}</div>}</div>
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

export function Button({ children, onClick, variant = 'primary', type = 'button', disabled = false, className = '' }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; type?: 'button' | 'submit'; disabled?: boolean; className?: string }) {
  return <button type={type} onClick={onClick} disabled={disabled} className={`btn ${variant} ${className}`}>{children}</button>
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
