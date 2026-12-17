import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, CalendarDays, ChartLine, CheckCircle2, ChevronLeft, ChevronRight, Clock3, FileCheck2, IdCard, ListChecks, Search, UserPlus, Users, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { BackLink, Button, EmptyState, InfoNote, PageHeader, Panel, ProgressBar, StatTile, StatusPill } from '../components/UI'
import { PasswordChangePanel } from '../components/PasswordChangePanel'
import { compareSkillPriority, mergeSort } from '../lib/sorting'
import type { AssessmentAttempt, SkillResult, User } from '../types'

function latestForStudent(attempts: AssessmentAttempt[], studentId: string, validOnly = false) {
  return attempts.filter((attempt) => attempt.studentId === studentId && (!validOnly || attempt.status === 'valid'))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0]
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
}

function personInitials(user?: User) { return user?.initials ?? (user?.name ?? '?').split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase() }

function LearnerLookupPanel() {
  const { searchLearners, addLearnerToMyList, tutorAssignments, users, user } = useApp()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Pick<User, 'id' | 'name' | 'studentNumber' | 'course' | 'yearLevel' | 'initials'>[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [searching, setSearching] = useState(false)
  const [addingId, setAddingId] = useState('')
  const assignedIds = new Set(user?.role === 'tutor' ? tutorAssignments.map((item) => item.studentId) : users.filter((item) => item.role === 'student').map((item) => item.id))

  const submitSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(''); setNotice(''); setSearching(true)
    try {
      const rows = await searchLearners(query.trim())
      setResults(rows)
      if (!rows.length) setNotice('No active student account found. Check the Student ID or name.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to search student accounts.') }
    finally { setSearching(false) }
  }

  const addLearner = async (studentId: string) => {
    setAddingId(studentId); setError(''); setNotice('')
    try {
      await addLearnerToMyList(studentId)
      setNotice('Student successfully added to your learner list.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to add this learner.') }
    finally { setAddingId('') }
  }

  return <div className="learner-lookup-section">
    <div className="learner-section-heading">
      <h4>Find and add a learner</h4>
      <p>Search using the official Student ID (PDM-YYYY-NNNN) or the student's complete name.</p>
    </div>
    <form className="learner-lookup-form" onSubmit={submitSearch}>
      <label className="field-label" htmlFor="learner-search">Student ID or student name</label>
      <div className="learner-lookup-controls"><div className="login-input-wrap"><Search size={17} aria-hidden="true" /><input id="learner-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="PDM-2021-0036 or student name" minLength={2} maxLength={120} required /></div><Button type="submit" disabled={searching || query.trim().length < 2}><Search size={15} />{searching ? 'Searching…' : 'Search'}</Button></div>
    </form>
    {error && <div className="login-error" role="alert">{error}</div>}
    {notice && <div className="login-success" role="status">{notice}</div>}
    {results.length > 0 && <div className="learner-search-results">{results.map((student) => { const assigned = assignedIds.has(student.id); return <div className="learner-search-result" key={student.id}><span className="student-avatar">{student.initials || personInitials(student as User)}</span><div className="learner-search-info"><strong>{student.name}</strong><small><IdCard size={13} /> {student.studentNumber ?? 'Student ID not recorded'} · {student.course ?? 'Course not set'}</small></div><Button variant={assigned ? 'secondary' : 'primary'} disabled={assigned || addingId === student.id} onClick={() => void addLearner(student.id)}>{assigned ? 'Already added' : addingId === student.id ? 'Adding…' : <><UserPlus size={14} /> Add learner</>}</Button></div>})}</div>}
  </div>
}

export function TutorDashboard() {
  const { user, tutorAssignments, tutoringSessions, attempts } = useApp()
  const students = [...new Map(tutorAssignments.map((assignment) => [assignment.studentId, assignment.student])).values()]
  const upcoming = tutoringSessions.filter((session) => session.status === 'Scheduled' && new Date(`${session.date}T${session.time}`) >= new Date())
  const completed = tutoringSessions.filter((session) => session.status === 'Completed')
  return <><PageHeader className="dashboard-page-header" title={`Welcome, ${user?.name.split(' ')[0]}.`} description="Review your assigned students, consult their recorded assessment information, and prepare for upcoming peer learning sessions." action={<Link to="/tutor/sessions" className="btn primary"><CalendarDays size={16} /> View sessions</Link>} /><div className="stat-grid"><StatTile label="Assigned students" value={students.length} detail="Students manually added to your learner list" icon={Users} /><StatTile label="Upcoming sessions" value={upcoming.length} detail="Scheduled peer support" icon={CalendarDays} tone="amber" /><StatTile label="Completed sessions" value={completed.length} detail="Persisted session records" icon={CheckCircle2} tone="sage" /></div><div className="workspace-grid"><div><Panel title="Your students" subtitle="Only students assigned to your tutor account are shown." action={<Link to="/tutor/students" className="subtle-link">All students <ArrowUpRight size={14} /></Link>}>{students.length ? <div className="workspace-student-list">{students.map((student) => { const latest = latestForStudent(attempts, student.id, true); return <Link className="workspace-student-row" to={`/tutor/students/${student.id}`} key={student.id}><span className="student-avatar">{personInitials(student)}</span><div><strong>{student.name}</strong><small>{student.studentNumber ?? 'Student ID not recorded'} · {student.course ?? 'MMW student'} · {student.yearLevel ?? 'Year level not set'}</small></div><div className="student-progress-mini"><span>{latest ? `${latest.completionRate.toFixed(0)}% latest completion` : 'No valid attempt yet'}</span><ProgressBar value={latest?.completionRate ?? 0} tone="sage" /></div><ChevronRight size={16} /></Link> })}</div> : <EmptyState title="No students assigned" description="Open My students to search by Student ID or name and add a learner." icon={Users} />}</Panel></div><div><Panel title="Upcoming sessions" subtitle="Your next scheduled peer learning support.">{upcoming.length ? upcoming.map((session) => <div className="upcoming-session" key={session.id}><div className="session-date compact"><strong>{new Date(`${session.date}T00:00:00`).getDate()}</strong><span>{new Date(`${session.date}T00:00:00`).toLocaleDateString('en-PH', { month: 'short' }).toUpperCase()}</span></div><div><strong>{session.title}</strong><small>{session.student?.name ?? 'Assigned student'}</small><span>{session.time} · {session.mode}</span></div><Link to={`/tutor/sessions/${session.id}`} aria-label="View session"><ArrowUpRight size={16} /></Link></div>) : <EmptyState title="No upcoming sessions" description="Create a session for one of your assigned students." icon={CalendarDays} />}</Panel></div></div></>
}

export function TutorStudentsPage() {
  const { tutorAssignments, attempts } = useApp()
  const students = [...new Map(tutorAssignments.map((assignment) => [assignment.studentId, assignment.student])).values()]
  return <><PageHeader title="My Students" description="Find students by official Student ID or name, then add them to your learner list." /><Panel className="learner-management-panel" title="My Students" subtitle="Search for learners and manage the students added to your peer tutor account."><LearnerLookupPanel /><div className="learner-roster-divider" /><div className="learner-section-heading learner-roster-heading"><h4>My learner list</h4><p>Students you have manually added to your peer tutor account.</p></div>{students.length ? <div className="workspace-student-list large-list">{students.map((student) => { const history = attempts.filter((attempt) => attempt.studentId === student.id); const latest = latestForStudent(history, student.id, true); return <Link className="workspace-student-row" to={`/tutor/students/${student.id}`} key={student.id}><span className="student-avatar">{personInitials(student)}</span><div><strong>{student.name}</strong><small>{student.studentNumber ?? 'Student ID not recorded'} · {student.course ?? 'MMW student'}</small></div><div className="student-progress-mini"><span>{history.length} recorded attempts</span><ProgressBar value={latest?.completionRate ?? 0} tone="sage" /></div><StatusPill tone="success">Added</StatusPill><ChevronRight size={16} /></Link>})}</div> : <EmptyState title="No learners added yet" description="Search for a student above using their PDM Student ID or name." icon={Users} />}</Panel></>
}

export function TutorStudentDetailPage() {
  const { studentId } = useParams()
  const { tutorAssignments, tutoringSessions, attempts } = useApp()
  const assignment = tutorAssignments.find((item) => item.studentId === studentId)
  const student = assignment?.student
  if (!student) return <PageHeader title="Student unavailable" description="This student is not assigned to your tutor account." />
  const history = attempts.filter((attempt) => attempt.studentId === student.id)
  const latest = latestForStudent(history, student.id, true)
  const sessions = tutoringSessions.filter((session) => session.studentId === student.id)
  return <><BackLink to="/tutor/students" label="Back to Students" /><PageHeader eyebrow="ASSIGNED STUDENT" title={student.name} description={`${student.course ?? 'MMW student'} · ${student.yearLevel ?? 'Year level not set'}`} /><div className="student-detail-top"><span className="student-avatar large">{personInitials(student)}</span><div><span>STUDENT ACCOUNT</span><h2>{student.name}</h2><p>{student.studentNumber ?? 'Student ID not recorded'} · {student.email}</p></div><StatusPill tone="success">Assigned</StatusPill></div><div className="stat-grid"><StatTile label="Assessment attempts" value={history.length} icon={FileCheck2} /><StatTile label="Latest completion" value={latest ? `${latest.completionRate.toFixed(0)}%` : '—'} icon={CheckCircle2} tone="sage" /><StatTile label="Tutoring sessions" value={sessions.length} icon={CalendarDays} tone="amber" /></div><div className="workspace-grid"><Panel title="Latest valid learning priorities" subtitle={latest ? `${latest.assessmentTitle} · ${formatDate(latest.submittedAt)}` : 'A valid assessment report will appear here once the student completes an eligible attempt.'}>{latest ? <div className="sample-priority-list">{mergeSort(latest.skillResults.filter((item) => item.errorRate !== null), compareSkillPriority).slice(0, 5).map((item) => <div className="sample-priority" key={item.skillId}><span>{item.rank ? `#${item.rank}` : '—'}</span><div><strong>{item.skillName}</strong><ProgressBar value={item.errorRate ?? 0} tone={(item.errorRate ?? 0) >= 60 ? 'terra' : (item.errorRate ?? 0) >= 30 ? 'amber' : 'sage'} /></div><strong>{item.errorRate?.toFixed(1)}%</strong></div>)}</div> : <EmptyState title="No valid report yet" description="Incomplete attempts remain available in the student's history but do not produce priority rankings." icon={ChartLine} />}<div className="session-detail-actions"><Link to={`/tutor/students/${student.id}/priorities`} className="btn secondary">Full priorities <ArrowRight size={15} /></Link><Link to={`/tutor/students/${student.id}/history`} className="btn primary">Assessment History <ArrowRight size={15} /></Link></div></Panel><Panel title="Tutoring support" subtitle="Sessions assigned to this student.">{sessions.length ? sessions.map((session) => <div className="upcoming-session" key={session.id}><div><strong>{session.title}</strong><small>{formatDate(session.date)} · {session.time}</small></div><StatusPill tone={session.status === 'Scheduled' ? 'success' : 'neutral'}>{session.status}</StatusPill></div>) : <EmptyState title="No tutoring sessions" description="No session has been created for this student." icon={CalendarDays} />}</Panel></div><InfoNote>Learning-priority reports reflect performance in a specific assessment attempt. They do not identify the underlying cause of an error or establish long-term mastery.</InfoNote></>
}

export function TutorStudentPrioritiesPage() {
  const { studentId } = useParams()
  const { tutorAssignments, attempts, modules } = useApp()
  const student = tutorAssignments.find((item) => item.studentId === studentId)?.student
  if (!student) return <PageHeader title="Report unavailable" description="This student is not assigned to your tutor account." />
  const latest = latestForStudent(attempts, student.id, true)
  if (!latest) return <><BackLink to={`/tutor/students/${student.id}`} label="Back to Student" /><PageHeader eyebrow="STUDENT LEARNING INFORMATION" title="Learning Priorities" description={`${student.name} · No valid assessment report yet`} /><EmptyState title="No valid learning-priority report" description="A report is generated only when the student answers at least 80% of the questions in an assessment attempt." icon={ChartLine} /></>
  const ordered = [...mergeSort(latest.skillResults.filter((r) => r.errorRate !== null), compareSkillPriority), ...latest.skillResults.filter((r) => r.errorRate === null)]
  return <><BackLink to={`/tutor/students/${student.id}`} label="Back to Student" /><PageHeader eyebrow="STUDENT LEARNING INFORMATION" title="Learning Priorities" description={`${student.name} · ${latest.assessmentTitle}`} /><div className="sample-report-banner"><span><ChartLine size={20} /></span><div><strong>{latest.assessmentTitle}</strong><small>Submitted {formatDate(latest.submittedAt)} · {latest.completionRate.toFixed(0)}% completion</small></div><StatusPill tone="success">Valid attempt</StatusPill></div><div className="priority-full-list">{ordered.map((item: SkillResult) => <div className="priority-full-row" key={item.skillId}><div className="priority-full-rank">{item.rank ? `#${item.rank}` : '—'}</div><div className="priority-full-info"><div className="priority-full-title"><div><strong>{item.skillName}</strong><small>{modules.find((module) => module.id === item.moduleId)?.title}</small></div>{item.errorRate === null ? <StatusPill>Not Assessed</StatusPill> : <strong className="priority-rate-large">{item.errorRate.toFixed(1)}%</strong>}</div>{item.errorRate !== null && <ProgressBar value={item.errorRate} tone={item.errorRate >= 60 ? 'terra' : item.errorRate >= 30 ? 'amber' : 'sage'} height="medium" />}<div className="priority-stats-line"><span>{item.correct} correct</span><span>{item.incorrect} incorrect</span><span>{item.unanswered} unanswered</span><span>{item.answered} answered</span></div></div></div>)}</div></>
}

export function TutorStudentHistoryPage() {
  const { studentId } = useParams()
  const { tutorAssignments, attempts } = useApp()
  const student = tutorAssignments.find((item) => item.studentId === studentId)?.student
  if (!student) return <PageHeader title="History unavailable" description="This student is not assigned to your tutor account." />
  const history = attempts.filter((attempt) => attempt.studentId === student.id)
  return <><BackLink to={`/tutor/students/${student.id}`} label="Back to Student" /><PageHeader eyebrow="STUDENT LEARNING INFORMATION" title="Assessment History" description={`${student.name} · Saved assessment records`} />{history.length ? <div className="history-table-wrap"><table className="data-table"><thead><tr><th>ASSESSMENT</th><th>SUBMITTED</th><th>ANSWERED</th><th>OVERALL SCORE</th><th>STATUS</th></tr></thead><tbody>{history.map((attempt) => <tr key={attempt.id}><td><strong>{attempt.assessmentTitle}</strong><small>{attempt.assessmentType.toUpperCase()} · {attempt.questionIds.length} items</small></td><td>{formatDate(attempt.submittedAt)}</td><td>{attempt.answeredCount}/{attempt.questionIds.length}</td><td>{attempt.overallScore.toFixed(0)}%</td><td><StatusPill tone={attempt.status === 'valid' ? 'success' : 'warning'}>{attempt.status === 'valid' ? 'Valid' : 'Incomplete'}</StatusPill></td></tr>)}</tbody></table></div> : <EmptyState title="No assessment attempts" description="The student's submitted assessments will appear here." icon={FileCheck2} />}</>
}

export function TutorSessionsPage() {
  const { tutoringSessions, tutorAssignments, user, createTutoringSession, updateTutoringSessionStatus } = useApp()
  const sessions = tutoringSessions.filter((session) => session.tutorId === user?.id)
  const students = [...new Map(tutorAssignments.filter((assignment) => assignment.tutorId === user?.id).map((assignment) => [assignment.studentId, assignment.student])).values()]
  const [open, setOpen] = useState(false)
  const [studentId, setStudentId] = useState(students[0]?.id ?? '')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [mode, setMode] = useState<'Online' | 'In person'>('Online')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [statusError, setStatusError] = useState('')
  const [savingStatus, setSavingStatus] = useState(false)
  const selectedSession = sessions.find((session) => session.id === selectedSessionId)

  const closeScheduler = () => {
    if (saving) return
    setOpen(false); setError('')
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('')
    if (!user || !studentId) { setError('Choose one of your assigned students.'); return }
    setSaving(true)
    try {
      await createTutoringSession({ tutorId: user.id, studentId, title: title.trim(), date, time, mode, notes: notes.trim() || undefined })
      setTitle(''); setDate(''); setTime(''); setNotes(''); setOpen(false)
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to schedule the session.') }
    finally { setSaving(false) }
  }

  const updateStatus = async (status: 'Completed' | 'Cancelled') => {
    if (!selectedSession) return
    setSavingStatus(true); setStatusError('')
    try { await updateTutoringSessionStatus(selectedSession.id, status) }
    catch (err) { setStatusError(err instanceof Error ? err.message : 'Unable to update session.') }
    finally { setSavingStatus(false) }
  }

  return <>
    <PageHeader title="Sessions" eyebrow="PEER TUTORING" description="Schedule support for your assigned students and update session records." />
    {sessions.length ? <div className="session-list">{sessions.map((session) => <div className="session-row" key={session.id}><div className="session-date"><strong>{new Date(`${session.date}T00:00:00`).getDate()}</strong><span>{new Date(`${session.date}T00:00:00`).toLocaleDateString('en-PH', { month: 'short' }).toUpperCase()}</span></div><div className="session-info"><strong>{session.title}</strong><span><Users size={14} /> {session.student?.name ?? 'Assigned student'}</span><small>{formatDate(session.date)} · {session.time} · {session.mode}</small></div><StatusPill tone={session.status === 'Scheduled' ? 'success' : session.status === 'Completed' ? 'neutral' : 'warning'}>{session.status}</StatusPill><button className="table-link session-view-button" type="button" onClick={() => { setSelectedSessionId(session.id); setStatusError('') }}>View details <ArrowUpRight size={14} /></button></div>)}</div> : <EmptyState title="No sessions yet" description={students.length ? 'Schedule a session with one of your assigned students.' : 'An administrator must assign students to your tutor account before sessions can be scheduled.'} icon={CalendarDays} />}

    <div className="user-actions-fab-wrap session-schedule-fab-wrap">
      <button type="button" className="btn primary user-actions-fab" onClick={() => setOpen(true)} disabled={!students.length}><CalendarDays size={17} /> Schedule Session</button>
    </div>

    {open && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeScheduler() }}>
      <section className="admin-modal admin-modal-wide session-scheduler-modal" role="dialog" aria-modal="true" aria-labelledby="schedule-session-title">
        <div className="admin-modal-header">
          <div><span className="admin-modal-eyebrow">PEER TUTORING</span><h2 id="schedule-session-title">Schedule a session</h2><p>Choose an assigned student and provide the session details.</p></div>
          <button className="admin-modal-close" type="button" onClick={closeScheduler} disabled={saving} aria-label="Close session scheduling form"><X size={19} /></button>
        </div>
        <form className="editor-form session-scheduler-form" onSubmit={submit}>
          <div className="form-two-col">
            <label className="field-label">Assigned student<select value={studentId} onChange={(event) => setStudentId(event.target.value)} required>{students.map((student) => <option value={student.id} key={student.id}>{student.name}</option>)}</select></label>
            <label className="field-label">Session title<input value={title} onChange={(event) => setTitle(event.target.value)} required minLength={2} maxLength={180} placeholder="e.g. Measures of Central Tendency" /></label>
            <label className="field-label">Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} required min={new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date())} /></label>
            <label className="field-label">Time<input type="time" value={time} onChange={(event) => setTime(event.target.value)} required /></label>
            <label className="field-label">Format<select value={mode} onChange={(event) => setMode(event.target.value as 'Online' | 'In person')}><option>Online</option><option>In person</option></select></label>
          </div>
          <label className="field-label">Session notes (optional)<textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} /></label>
          {error && <div className="login-error" role="alert">{error}</div>}
          <div className="admin-modal-actions"><Button type="button" variant="secondary" onClick={closeScheduler} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving} loading={saving}>{saving ? 'Saving…' : 'Save session'}</Button></div>
        </form>
      </section>
    </div>}

    {selectedSession && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedSessionId(null) }}><section className="admin-modal session-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="session-dialog-title"><div className="admin-modal-header"><div><span className="admin-modal-eyebrow">PEER TUTORING SESSION</span><h2 id="session-dialog-title">{selectedSession.title}</h2><p>Session information and status for this scheduled meeting.</p></div><button className="admin-modal-close" type="button" onClick={() => setSelectedSessionId(null)} aria-label="Close session details"><X size={19} /></button></div><div className="session-detail-fields"><div><small>Student</small><strong>{selectedSession.student?.name ?? 'Assigned student'}</strong></div><div><small>Date and time</small><strong>{formatDate(selectedSession.date)} · {selectedSession.time}</strong></div><div><small>Format</small><strong>{selectedSession.mode}</strong></div><div><small>Status</small><StatusPill tone={selectedSession.status === 'Scheduled' ? 'success' : selectedSession.status === 'Completed' ? 'neutral' : 'warning'}>{selectedSession.status}</StatusPill></div></div>{selectedSession.notes && <InfoNote>{selectedSession.notes}</InfoNote>}{statusError && <div className="login-error" role="alert">{statusError}</div>}<div className="admin-modal-actions"><Button variant="secondary" onClick={() => setSelectedSessionId(null)}>Close</Button>{selectedSession.status === 'Scheduled' && <><Button variant="danger" disabled={savingStatus} loading={savingStatus} onClick={() => void updateStatus('Cancelled')}>Cancel session</Button><Button disabled={savingStatus} loading={savingStatus} onClick={() => void updateStatus('Completed')}>Mark completed</Button></>}</div></section></div>}
  </>
}

export function TutorSessionDetailPage() {
  const { sessionId } = useParams()
  const { tutoringSessions, user, updateTutoringSessionStatus } = useApp()
  const [savingStatus, setSavingStatus] = useState(false)
  const [error, setError] = useState('')
  const session = tutoringSessions.find((item) => item.id === sessionId && item.tutorId === user?.id)
  if (!session) return <PageHeader title="Session unavailable" description="This session is not assigned to the current peer tutor account." />
  return <><BackLink to="/tutor/sessions" label="Back to sessions" /><PageHeader eyebrow="PEER TUTORING SESSION" title={session.title} description={`Session with ${session.student?.name ?? 'assigned student'}.`} /><div className="session-detail-panel"><div className="session-detail-date"><CalendarDays size={20} /><span>{formatDate(session.date)}</span><strong>{session.time}</strong></div><div className="session-detail-content"><span>SESSION INFORMATION</span><h2>{session.title}</h2><p>Peer learning support session with {session.student?.name ?? 'assigned student'}.</p><div className="session-detail-fields"><div><small>Student</small><strong>{session.student?.name}</strong></div><div><small>Format</small><strong>{session.mode}</strong></div><div><small>Status</small><StatusPill tone={session.status === 'Scheduled' ? 'success' : 'neutral'}>{session.status}</StatusPill></div></div>{session.notes && <InfoNote>{session.notes}</InfoNote>}{error && <div className="login-error">{error}</div>}<div className="session-detail-actions"><Link to={`/tutor/students/${session.studentId}`} className="btn primary">Open student overview <ArrowRight size={15} /></Link>{session.status === 'Scheduled' && <Button variant="secondary" disabled={savingStatus} onClick={async () => { setSavingStatus(true); setError(''); try { await updateTutoringSessionStatus(session.id, 'Completed') } catch (err) { setError(err instanceof Error ? err.message : 'Unable to update session.') } finally { setSavingStatus(false) } }}>Mark completed</Button>}{session.status === 'Scheduled' && <Button variant="danger" disabled={savingStatus} onClick={async () => { setSavingStatus(true); setError(''); try { await updateTutoringSessionStatus(session.id, 'Cancelled') } catch (err) { setError(err instanceof Error ? err.message : 'Unable to cancel session.') } finally { setSavingStatus(false) } }}>Cancel session</Button>}</div></div></div></>
}

export function TutorProfilePage() {
  const { user, tutorAssignments } = useApp()
  const assigned = tutorAssignments.filter((assignment) => assignment.tutorId === user?.id)
  return <div className="profile-page"><PageHeader eyebrow="ACCOUNT SETTINGS" title="My Profile" /><div className="profile-layout profile-layout-single"><div className="profile-card"><div className="profile-cover" /><div className="profile-person"><span className="profile-avatar xl">{user?.initials}</span><div><h2>{user?.name}</h2><span>Peer tutor · SkillBridge account</span></div></div><div className="profile-fields"><div><span>EMAIL ADDRESS</span><strong>{user?.email}</strong></div><div><span>ROLE</span><strong>Peer tutor</strong></div><div><span>ASSIGNED STUDENTS</span><strong>{assigned.length}</strong></div></div></div></div><PasswordChangePanel /></div>
}

export function InstructorDashboard() {
  const { users, modules, attempts } = useApp()
  const studentIds = new Set(users.filter((item) => item.role === 'student').map((item) => item.id))
  const studentAttempts = attempts.filter((attempt) => studentIds.has(attempt.studentId))
  const validAttempts = studentAttempts.filter((attempt) => attempt.status === 'valid')
  const aggregate = new Map<string, { name: string; incorrect: number; answered: number }>()
  validAttempts.forEach((attempt) => attempt.skillResults.forEach((result) => {
    const current = aggregate.get(result.skillId) ?? { name: result.skillName, incorrect: 0, answered: 0 }
    current.incorrect += result.incorrect; current.answered += result.answered; aggregate.set(result.skillId, current)
  }))
  const priorities = mergeSort([...aggregate.values()].filter((item) => item.answered > 0).map((item) => ({ ...item, rate: item.incorrect / item.answered * 100 })), (a, b) => (b.rate - a.rate) || a.name.localeCompare(b.name)).slice(0, 5)
  return <div className="instructor-dashboard-page"><PageHeader className="dashboard-page-header" title="Course Overview" description="Review actual submitted assessment activity and the skill-level patterns recorded across the student roster." action={<Link to="/instructor/learning-priorities" className="btn primary"><ChartLine size={16} /> View priorities</Link>} /><div className="stat-grid"><StatTile label="Active students" value={users.filter((u) => u.role === 'student').length} detail="Student accounts in the roster" icon={Users} /><StatTile label="Modules in curriculum" value={modules.length} detail="MMW module sequence" icon={CheckCircle2} tone="sage" /><StatTile label="Submitted attempts" value={studentAttempts.length} detail={`${validAttempts.length} eligible for ranking`} icon={FileCheck2} tone="amber" /></div><div className="workspace-grid"><Panel title="Students with recent activity" subtitle="Latest submitted attempt for each student." action={<Link to="/instructor/students" className="subtle-link">View students <ArrowUpRight size={14} /></Link>}><div className="cohort-snapshot-list">{users.filter((u) => u.role === 'student').map((student) => { const latest = latestForStudent(studentAttempts, student.id); return <div className="cohort-student-row" key={student.id}><span className="student-avatar">{personInitials(student)}</span><div><strong>{student.name}</strong><small>{student.studentNumber ?? 'Student ID not recorded'} · {latest ? `${latest.assessmentTitle} · ${formatDate(latest.submittedAt)}` : 'No submitted attempts'}</small></div><div className="cohort-rate"><strong>{latest ? `${latest.completionRate.toFixed(0)}%` : '—'}</strong><small>completion</small></div><ProgressBar value={latest?.completionRate ?? 0} tone="sage" /></div> })}</div>{!users.length && <EmptyState title="No student accounts" description="Create student accounts before reviewing the roster." icon={Users} />}</Panel><div className="instructor-side"><Panel title="Highest observed error rates" subtitle="Weighted from submitted valid attempts; not a diagnosis.">{priorities.length ? priorities.map((item) => <div className="teaching-focus-item" key={item.name}><span>{item.rate.toFixed(0)}%</span><div><strong>{item.name}</strong><p>{item.incorrect} incorrect of {item.answered} answered responses.</p></div></div>) : <EmptyState title="No reportable results yet" description="Valid student assessment attempts will populate this view." icon={ChartLine} />}</Panel></div></div></div>
}

export function InstructorStudentsPage() {
  const { users, attempts } = useApp()
  const students = users.filter((user) => user.role === 'student')
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const selectedStudent = students.find((student) => student.id === selectedStudentId)
  const selectedHistory = selectedStudent ? attempts.filter((attempt) => attempt.studentId === selectedStudent.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)) : []
  const selectedLatest = selectedStudent ? latestForStudent(selectedHistory, selectedStudent.id) : undefined
  return <><PageHeader eyebrow="INSTRUCTOR WORKSPACE" title="My Learners" /><Panel className="learner-management-panel" title="My Learners" subtitle="Find learners and review the student roster available in your instructor workspace."><LearnerLookupPanel /><div className="learner-roster-divider" /><div className="learner-section-heading learner-roster-heading"><h4>My learner roster</h4><p>Students available in your instructor workspace.</p></div>{students.length ? <div className="roster-list">{students.map((student) => { const latest = latestForStudent(attempts, student.id); return <button type="button" className="roster-row roster-row-button" onClick={() => setSelectedStudentId(student.id)} key={student.id}><span className="student-avatar">{personInitials(student)}</span><div><strong>{student.name}</strong><small>{student.studentNumber ?? 'Student ID not recorded'} · {student.course ?? 'MMW'}</small></div><div className="roster-latest"><span>Latest assessment</span><strong>{latest?.assessmentTitle ?? 'No attempt yet'}</strong></div><div className="roster-completion"><strong>{latest ? `${latest.completionRate.toFixed(0)}%` : '—'}</strong><small>completion</small></div><ChevronRight size={16} /></button>})}</div> : <EmptyState title="No learners added yet" description="Search for a student above using their PDM Student ID or name." icon={Users} />}</Panel>
    {selectedStudent && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedStudentId(null) }}><section className="admin-modal student-quick-view" role="dialog" aria-modal="true" aria-labelledby="student-quick-view-title"><div className="admin-modal-header"><div><span className="admin-modal-eyebrow">STUDENT INFORMATION</span><h2 id="student-quick-view-title">{selectedStudent.name}</h2><p>{selectedStudent.studentNumber ?? 'Student ID not recorded'} · {selectedStudent.course ?? 'MMW student'}</p></div><button className="admin-modal-close" type="button" onClick={() => setSelectedStudentId(null)} aria-label="Close student information"><X size={19} /></button></div><div className="student-quick-view-grid"><div><span>Email address</span><strong>{selectedStudent.email}</strong></div><div><span>Year level</span><strong>{selectedStudent.yearLevel ?? 'Not recorded'}</strong></div><div><span>Assessment attempts</span><strong>{selectedHistory.length}</strong></div><div><span>Latest completion</span><strong>{selectedLatest ? `${selectedLatest.completionRate.toFixed(0)}%` : 'No attempt yet'}</strong></div></div><div className="student-quick-view-history"><h3>Recent assessment activity</h3>{selectedHistory.length ? selectedHistory.slice(0, 5).map((attempt) => <div className="activity-item" key={attempt.id}><div><strong>{attempt.assessmentTitle}</strong><small>{formatDate(attempt.submittedAt)} · {attempt.answeredCount}/{attempt.questionIds.length} answered</small></div><StatusPill tone={attempt.status === 'valid' ? 'success' : 'warning'}>{attempt.status === 'valid' ? 'Valid' : 'Incomplete'}</StatusPill></div>) : <p>No submitted assessment attempts yet.</p>}</div><div className="admin-modal-actions"><Button variant="secondary" onClick={() => setSelectedStudentId(null)}>Close</Button><Link to={`/instructor/students/${selectedStudent.id}`} className="btn primary">Open full profile <ArrowRight size={15} /></Link></div></section></div>}
  </>
}

export function InstructorStudentDetailPage() {
  const { studentId } = useParams()
  const { users, attempts, modules } = useApp()
  const student = users.find((user) => user.id === studentId && user.role === 'student')
  if (!student) return <PageHeader title="Student not found" description="This student is not in the instructor's visible roster." />
  const history = attempts.filter((attempt) => attempt.studentId === student.id)
  const latest = latestForStudent(history, student.id, true)
  const latestPrioritySkills = latest ? [...mergeSort(latest.skillResults.filter((item) => item.errorRate !== null), compareSkillPriority), ...latest.skillResults.filter((item) => item.errorRate === null)] : []
  return <><BackLink to="/instructor/students" label="Back to roster" /><PageHeader eyebrow="STUDENT PERFORMANCE" title={student.name} description={`${student.course ?? 'MMW'} · ${student.yearLevel ?? 'Year level not set'}`} /><div className="student-detail-top"><span className="student-avatar large">{personInitials(student)}</span><div><span>STUDENT ACCOUNT</span><h2>{student.name}</h2><p>{student.studentNumber ?? 'Student ID not recorded'} · {student.email}</p></div></div><div className="stat-grid"><StatTile label="Submitted attempts" value={history.length} icon={FileCheck2} /><StatTile label="Latest valid completion" value={latest ? `${latest.completionRate.toFixed(0)}%` : '—'} icon={CheckCircle2} tone="sage" /><StatTile label="Skill records" value={latest?.skillResults.length ?? 0} icon={ChartLine} tone="amber" /></div>{latest ? <Panel title="Latest valid learning priorities" subtitle={`${latest.assessmentTitle} · ${formatDate(latest.submittedAt)}`}><div className="sample-priority-list">{latestPrioritySkills.map((item) => <div className="sample-priority" key={item.skillId}><span>{item.rank ? `#${item.rank}` : '—'}</span><div><strong>{item.skillName}</strong><ProgressBar value={item.errorRate ?? 0} tone={(item.errorRate ?? 0) >= 60 ? 'terra' : (item.errorRate ?? 0) >= 30 ? 'amber' : 'sage'} /></div><strong>{item.errorRate === null ? 'Not Assessed' : `${item.errorRate.toFixed(1)}%`}</strong></div>)}</div></Panel> : <EmptyState title="No valid priority report" description="The student has no submitted assessment attempt meeting the 80% completion requirement." icon={ChartLine} />}<Panel title="Assessment History" subtitle="All submitted attempts for this student.">{history.length ? history.map((attempt) => <div className="activity-item" key={attempt.id}><span className="activity-icon assessment"><FileCheck2 size={16} /></span><div><strong>{attempt.assessmentTitle}</strong><small>{formatDate(attempt.submittedAt)} · {attempt.answeredCount}/{attempt.questionIds.length} answered</small></div><StatusPill tone={attempt.status === 'valid' ? 'success' : 'warning'}>{attempt.status === 'valid' ? 'Valid' : 'Incomplete'}</StatusPill></div>) : <EmptyState title="No submitted attempts" description="Assessment history will appear here after the student submits an assessment." icon={FileCheck2} />}</Panel></>
}

export function InstructorLearningPrioritiesPage() {
  const { attempts, modules } = useApp()
  const aggregate = new Map<string, { skill: string; moduleId: string; incorrect: number; answered: number; students: Set<string> }>()
  attempts.filter((attempt) => attempt.status === 'valid').forEach((attempt) => attempt.skillResults.forEach((result) => {
    const current = aggregate.get(result.skillId) ?? { skill: result.skillName, moduleId: result.moduleId, incorrect: 0, answered: 0, students: new Set<string>() }
    current.incorrect += result.incorrect; current.answered += result.answered; current.students.add(attempt.studentId); aggregate.set(result.skillId, current)
  }))
  const rows = mergeSort([...aggregate.entries()].map(([skillId, item]) => ({ skillId, ...item, rate: item.answered ? item.incorrect / item.answered * 100 : null })), (a, b) => ((b.rate ?? -1) - (a.rate ?? -1)) || a.skillId.localeCompare(b.skillId))
  return <><PageHeader eyebrow="COURSE PERFORMANCE" title="Learning Priorities" description="Aggregate skill-level response counts across valid submitted student attempts." />{rows.length ? <div className="cohort-priority-list">{rows.map((item, index) => <div className="cohort-priority-row" key={item.skillId}><span>{String(index + 1).padStart(2, '0')}</span><div><strong>{item.skill}</strong><small>{modules.find((module) => module.id === item.moduleId)?.title} · {item.students.size} students with an assessed attempt</small></div><div className="cohort-priority-bar"><ProgressBar value={item.rate ?? 0} tone={(item.rate ?? 0) >= 60 ? 'terra' : (item.rate ?? 0) >= 30 ? 'amber' : 'sage'} height="medium" /></div><strong>{item.rate?.toFixed(1)}%</strong></div>)}</div> : <EmptyState title="No valid assessment data yet" description="Skill-level aggregates appear after students submit assessments with at least 80% completion." icon={ChartLine} />}</>
}

export function InstructorAssessmentOverviewPage() {
  const { attempts, blueprints } = useApp()
  return <><PageHeader eyebrow="ASSESSMENT MONITORING" title="Assessment overview" description="Review configured assessment types and submitted attempts stored in the database." /><div className="stat-grid"><StatTile label="Recorded attempts" value={attempts.length} detail="Across student accounts" icon={ListChecks} /><StatTile label="Valid attempts" value={attempts.filter((a) => a.status === 'valid').length} icon={CheckCircle2} tone="sage" /><StatTile label="Incomplete attempts" value={attempts.filter((a) => a.status === 'incomplete').length} icon={FileCheck2} tone="amber" /></div><Panel title="Configured assessment blueprints" subtitle="Coverage and item allocation are loaded from the database."><div className="configured-assessment-list">{blueprints.map((blueprint) => <div key={blueprint.id}><span className={`assessment-mini-type ${blueprint.type}`}>{blueprint.type.toUpperCase()}</span><div><strong>{blueprint.title}</strong><small>{blueprint.totalItems} items · {blueprint.moduleCoverage.length} configured modules</small></div><StatusPill tone={blueprint.active ? 'success' : 'warning'}>{blueprint.active ? 'Active' : 'Inactive'}</StatusPill></div>)}</div></Panel></>
}

export function InstructorProfilePage() {
  const { user } = useApp()
  return <div className="profile-page"><PageHeader eyebrow="ACCOUNT SETTINGS" title="My Profile" /><div className="profile-layout profile-layout-single"><div className="profile-card"><div className="profile-cover" /><div className="profile-person"><span className="profile-avatar xl">{user?.initials}</span><div><h2>{user?.name}</h2><span>MMW instructor · SkillBridge account</span></div></div><div className="profile-fields"><div><span>EMAIL ADDRESS</span><strong>{user?.email}</strong></div><div><span>ROLE</span><strong>Instructor</strong></div><div><span>COURSE</span><strong>{user?.course ?? 'Mathematics in the Modern World'}</strong></div></div></div></div><PasswordChangePanel /></div>
}
