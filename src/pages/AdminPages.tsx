import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Activity, ArrowRight, ArrowUpRight, BookOpen, CheckCircle2, ChevronRight, FileQuestion, Library, Network, Plus, RefreshCcw, Save, Search, ShieldCheck, SlidersHorizontal, Trash2, Users, UserPlus, X, Zap } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { benchmarkSorts, compareSkillPriority, mergeSort, quickSort } from '../lib/sorting'
import { buildBlueprintSkillAllocation } from '../lib/blueprints'
import { Button, EmptyState, InfoNote, PageHeader, Panel, ProgressBar, SectionHeading, StatTile, StatusPill } from '../components/UI'
import { PasswordChangePanel } from '../components/PasswordChangePanel'
import type { AssessmentBlueprint, Question, Resource, Skill, User } from '../types'

export function AdminDashboard() {
  const { questions, resources, blueprints, modules, users } = useApp()
  const verified = questions.filter((q) => q.verified).length
  return <><PageHeader className="dashboard-page-header" eyebrow="RESEARCH & CONTENT MANAGEMENT" title="System Overview" description="Manage the MMW curriculum, question bank, assessment configurations, and curated learning resources." /><div className="stat-grid"><StatTile label="Platform users" value={users.length} detail="Accounts in the database" icon={Users} /><StatTile label="MMW modules" value={modules.length} detail="Curriculum structure" icon={BookOpen} tone="sage" /><StatTile label="Question bank" value={questions.length} detail={`${verified} marked as verified`} icon={FileQuestion} tone="amber" /><StatTile label="Learning resources" value={resources.length} detail="Manually curated sample items" icon={Library} /></div><div className="admin-dashboard-grid"><div><Panel title="Content readiness" subtitle="A quick view of the demonstration content library."><div className="readiness-list"><div><div><strong>Question verification</strong><span>{verified} / {questions.length}</span></div><ProgressBar value={questions.length ? verified/questions.length*100 : 0} tone="sage" /></div><div><div><strong>Active learning resources</strong><span>{resources.filter((r) => r.active).length} / {resources.length}</span></div><ProgressBar value={resources.length ? resources.filter((r) => r.active).length/resources.length*100 : 0} tone="amber" /></div><div><div><strong>Active assessment blueprints</strong><span>{blueprints.filter((b) => b.active).length} / {blueprints.length}</span></div><ProgressBar value={blueprints.length ? blueprints.filter((b) => b.active).length/blueprints.length*100 : 0} tone="forest" /></div></div></Panel><Panel title="Research Workflow" subtitle="A clear sequence for maintaining SkillBridge content."><div className="admin-workflow">{[{n:'01',t:'Maintain the skills framework',d:'Review the primary target skills assigned to each MMW module.',to:'/admin/skills'},{n:'02',t:'Curate and verify questions',d:'Maintain question content, answers, tags, and numerical acceptance settings.',to:'/admin/question-bank'},{n:'03',t:'Configure assessment blueprints',d:'Set item counts and module coverage for each assessment type.',to:'/admin/assessment-blueprints'},{n:'04',t:'Maintain learning resources',d:'Connect reviewed materials directly to a module and primary skill.',to:'/admin/resources'}].map((item) => <Link to={item.to} key={item.n}><span>{item.n}</span><div><strong>{item.t}</strong><small>{item.d}</small></div><ArrowUpRight size={15} /></Link>)}</div></Panel></div><div><Panel title="Current Blueprint Set" subtitle="Demonstration assessment configuration."><div className="blueprint-mini-list">{blueprints.map((b) => <div key={b.id}><span className={`assessment-mini-type ${b.type}`}>{b.type === 'module' ? 'MODULE' : b.type.toUpperCase()}</span><div><strong>{b.title}</strong><small>{b.totalItems} items · {b.moduleCoverage.length} module(s)</small></div><StatusPill tone={b.active ? 'success' : 'warning'}>{b.active ? 'Active' : 'Inactive'}</StatusPill></div>)}</div><Link to="/admin/assessment-blueprints" className="text-link">Manage blueprints <ArrowRight size={14} /></Link></Panel></div></div></>
}

export function AdminUsersPage() {
  const { users, createUser, updateAdminUser, setUserStatus, user, createTutorAssignment } = useApp()
  const [actionMenuOpen, setActionMenuOpen] = useState(false)
  const [activeForm, setActiveForm] = useState<'account' | 'assignment' | null>(null)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [discardPrompt, setDiscardPrompt] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [studentNumber, setStudentNumber] = useState('')
  const [role, setRole] = useState('student')
  const [password, setPassword] = useState('')
  const [course, setCourse] = useState('')
  const [yearLevel, setYearLevel] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [assignmentTutorId, setAssignmentTutorId] = useState('')
  const [assignmentStudentId, setAssignmentStudentId] = useState('')
  const [assignmentError, setAssignmentError] = useState('')
  const [assignmentSaving, setAssignmentSaving] = useState(false)
  const tutors = users.filter((item) => item.role === 'tutor' && item.isActive !== false)
  const students = users.filter((item) => item.role === 'student' && item.isActive !== false)
  const accountDirty = editingUser
    ? name !== editingUser.name || email !== editingUser.email || studentNumber !== (editingUser.studentNumber ?? '') || course !== (editingUser.course ?? '') || yearLevel !== (editingUser.yearLevel ?? '')
    : Boolean(name || email || studentNumber || password || course || yearLevel || role !== 'student')
  const assignmentDirty = Boolean(assignmentTutorId || assignmentStudentId)
  const isDirty = activeForm === 'account' ? accountDirty : activeForm === 'assignment' ? assignmentDirty : false

  const resetAccount = () => { setName(''); setEmail(''); setStudentNumber(''); setRole('student'); setPassword(''); setCourse(''); setYearLevel(''); setError(''); setEditingUser(null) }
  const resetAssignment = () => { setAssignmentTutorId(''); setAssignmentStudentId(''); setAssignmentError('') }
  const closeForm = () => { if (activeForm === 'account') resetAccount(); if (activeForm === 'assignment') resetAssignment(); setActiveForm(null); setDiscardPrompt(false) }
  const requestClose = () => { if (saving || assignmentSaving) return; if (isDirty) setDiscardPrompt(true); else closeForm() }
  const openForm = (form: 'account' | 'assignment') => { setActionMenuOpen(false); setEditingUser(null); setError(''); setAssignmentError(''); setActiveForm(form) }
  const openEditUser = (target: User) => { setActionMenuOpen(false); setEditingUser(target); setName(target.name); setEmail(target.email); setStudentNumber(target.studentNumber ?? ''); setRole(target.role); setPassword(''); setCourse(target.course ?? ''); setYearLevel(target.yearLevel ?? ''); setError(''); setActiveForm('account') }

  const submitAssignment = async (event: FormEvent) => {
    event.preventDefault(); setAssignmentError(''); setAssignmentSaving(true)
    try {
      await createTutorAssignment(assignmentTutorId, assignmentStudentId)
      closeForm()
    } catch (err) { setAssignmentError(err instanceof Error ? err.message : 'Unable to save assignment.') }
    finally { setAssignmentSaving(false) }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setSaving(true)
    try {
      const profileData = { name: name.trim(), email: email.trim(), studentNumber: role === 'student' ? studentNumber.trim().toUpperCase() || undefined : undefined, course: course.trim() || undefined, yearLevel: yearLevel.trim() || undefined }
      if (editingUser) {
        await updateAdminUser(editingUser.id, profileData)
      } else {
        await createUser({ ...profileData, role, password })
      }
      closeForm()
    } catch (err) { setError(err instanceof Error ? err.message : editingUser ? 'Unable to update account.' : 'Unable to create account.') }
    finally { setSaving(false) }
  }

  const toggleStatus = async (id: string, isActive: boolean) => {
    try { await setUserStatus(id, !isActive) }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to update account status.') }
  }

  return <>
    <PageHeader eyebrow="ACCESS MANAGEMENT" title="Users" description="Create and manage accounts for students, peer tutors, instructors, and administrators." />
    {error && !activeForm && <InfoNote tone="amber">{error}</InfoNote>}
    <div className="user-admin-list">{users.map((u) => <div className="user-admin-row" key={u.id}><span className={`user-admin-avatar ${u.role}`}>{u.initials}</span><div><strong>{u.name}</strong><small>{u.email}{u.role === 'student' ? ` · ${u.studentNumber ?? 'Student ID not set'}` : ''}</small></div><StatusPill tone={u.role === 'admin' ? 'warning' : 'neutral'}>{u.role === 'admin' ? 'Administrator' : u.role === 'instructor' ? 'Instructor' : u.role === 'tutor' ? 'Peer tutor' : 'Student'}</StatusPill><div className="user-admin-id">{u.id}</div><StatusPill tone={u.isActive === false ? 'danger' : 'success'}>{u.isActive === false ? 'Inactive' : 'Active'}</StatusPill><Button variant="quiet" onClick={() => openEditUser(u)}><SlidersHorizontal size={14} /> Edit</Button>{u.id !== user?.id && <Button variant="quiet" onClick={() => void toggleStatus(u.id, u.isActive !== false)}>{u.isActive === false ? 'Reactivate' : 'Deactivate'}</Button>}</div>)}</div>

    <div className="user-actions-fab-wrap">
      {actionMenuOpen && <div className="user-actions-menu" role="menu" aria-label="User actions"><button type="button" role="menuitem" onClick={() => openForm('account')}><UserPlus size={17} /><span><strong>Create account</strong><small>Add a student, tutor, instructor, or admin.</small></span></button><button type="button" role="menuitem" onClick={() => openForm('assignment')}><Users size={17} /><span><strong>Assign tutor</strong><small>Connect an active tutor with a student.</small></span></button></div>}
      <button type="button" className="btn primary user-actions-fab" onClick={() => setActionMenuOpen((value) => !value)} aria-expanded={actionMenuOpen}><Plus size={17} /> User actions</button>
    </div>

    {activeForm === 'account' && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose() }}><section className="admin-modal user-form-modal" role="dialog" aria-modal="true" aria-labelledby="create-account-title"><div className="admin-modal-header"><div><span className="admin-modal-eyebrow">ACCESS MANAGEMENT</span><h2 id="create-account-title">{editingUser ? 'Edit account information' : 'Create account'}</h2><p>{editingUser ? 'Update the account holder’s profile information. Role and password remain unchanged.' : 'The initial password is stored as a salted bcrypt hash. Users can change it after signing in.'}</p></div><button className="admin-modal-close" type="button" onClick={requestClose} disabled={saving} aria-label="Close account form"><X size={19} /></button></div><form className="editor-form" onSubmit={submit}><div className="editor-grid"><label className="field-label">Full name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} /></label><label className="field-label">Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label><label className="field-label">Role<select value={role} onChange={(e) => setRole(e.target.value)} disabled={!!editingUser}><option value="student">Student</option><option value="tutor">Peer tutor</option><option value="instructor">Instructor</option><option value="admin">Administrator / Researcher</option></select></label>{role === 'student' && <label className="field-label">Student ID<input value={studentNumber} onChange={(e) => setStudentNumber(e.target.value.toUpperCase())} placeholder="PDM-2021-0036" required={!editingUser} pattern="^PDM-[0-9]{4}-[0-9]{4}$" title="Use PDM-YYYY-NNNN format" /></label>}{!editingUser && <label className="field-label">Temporary password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={128} autoComplete="new-password" /></label>}<label className="field-label">Course (optional)<input value={course} onChange={(e) => setCourse(e.target.value)} /></label><label className="field-label">Year level (optional)<input value={yearLevel} onChange={(e) => setYearLevel(e.target.value)} /></label></div>{error && <div className="login-error" role="alert">{error}</div>}<div className="admin-modal-actions"><Button type="button" variant="secondary" onClick={requestClose} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving} loading={saving}>{saving ? (editingUser ? 'Saving…' : 'Creating…') : (editingUser ? 'Save changes' : 'Create account')}</Button></div></form></section></div>}

    {activeForm === 'assignment' && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose() }}><section className="admin-modal user-form-modal" role="dialog" aria-modal="true" aria-labelledby="assign-tutor-title"><div className="admin-modal-header"><div><span className="admin-modal-eyebrow">PEER TUTORING SETUP</span><h2 id="assign-tutor-title">Assign tutor</h2><p>Choose an active tutor and an active student account for this assignment.</p></div><button className="admin-modal-close" type="button" onClick={requestClose} disabled={assignmentSaving} aria-label="Close tutor assignment form"><X size={19} /></button></div><form className="editor-form" onSubmit={submitAssignment}><div className="editor-grid"><label className="field-label">Peer tutor<select value={assignmentTutorId} onChange={(e) => setAssignmentTutorId(e.target.value)} required><option value="">Select a tutor</option>{tutors.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="field-label">Student<select value={assignmentStudentId} onChange={(e) => setAssignmentStudentId(e.target.value)} required><option value="">Select a student</option>{students.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.studentNumber ?? 'Student ID not set'}</option>)}</select></label></div>{assignmentError && <div className="login-error" role="alert">{assignmentError}</div>}{(!tutors.length || !students.length) && <InfoNote>Create at least one active tutor account and one active student account before assigning support.</InfoNote>}<div className="admin-modal-actions"><Button type="button" variant="secondary" onClick={requestClose} disabled={assignmentSaving}>Cancel</Button><Button type="submit" disabled={assignmentSaving || !assignmentTutorId || !assignmentStudentId} loading={assignmentSaving}>{assignmentSaving ? 'Saving…' : 'Assign tutor'}</Button></div></form></section></div>}

    {discardPrompt && <div className="modal-scrim discard-confirm-scrim" role="presentation"><section className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="discard-user-form-title"><div className="modal-icon danger"><X size={21} /></div><h2 id="discard-user-form-title">Discard this form?</h2><p>All information entered in this form will be cleared. This action cannot be undone.</p><div className="modal-actions"><Button variant="secondary" onClick={() => setDiscardPrompt(false)}>Keep editing</Button><Button variant="danger" disabled={saving || assignmentSaving} onClick={closeForm}>Discard changes</Button></div></section></div>}
  </>
}

export function AdminModulesPage() {
  const { modules, saveModules } = useApp()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [lessonEdits, setLessonEdits] = useState<{ id: string; title: string; duration: string; summary: string }[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const editingModule = modules.find((module) => module.id === editingId)
  const closeEditor = () => { if (!saving) setEditingId(null) }
  const beginEdit = (module: typeof modules[number]) => {
    setEditingId(module.id); setTitle(module.title); setDescription(module.description); setLessonEdits(module.lessons.map(({ id, title, duration, summary }) => ({ id, title, duration, summary }))); setError('')
  }
  useEffect(() => {
    if (!editingId) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) setEditingId(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [editingId, saving])
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (!editingId) return
    setSaving(true); setError('')
    try {
      await saveModules(modules.map((module) => module.id === editingId ? { ...module, title: title.trim(), description: description.trim(), lessons: lessonEdits } : module))
      setEditingId(null)
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save module changes.') }
    finally { setSaving(false) }
  }
  return <>
    <PageHeader eyebrow="CURRICULUM MANAGEMENT" title="MMW Modules" description="Maintain the ten configured MMW modules. Module identities are retained so existing question, resource, and assessment records remain connected." />
    <div className="admin-module-list">{modules.map((m) => <div className="admin-module-row" key={m.id}><span className={`admin-module-number ${m.color}`}>{String(m.number).padStart(2,'0')}</span><div><strong>{m.title}</strong><small>{m.description}</small><div className="admin-module-meta">{m.skills.length} skills · {m.lessons.length} lessons · {m.id}</div></div><div className="admin-module-count"><strong>{m.skills.length}</strong><small>Skills</small></div><Button variant="secondary" className="module-edit-button" onClick={() => beginEdit(m)}>Edit details</Button></div>)}</div>
    {editingId && editingModule && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeEditor() }}>
      <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="module-editor-title" aria-describedby="module-editor-description">
        <div className="admin-modal-header">
          <div><span className="admin-modal-eyebrow">CURRICULUM MANAGEMENT · MODULE {String(editingModule.number).padStart(2, '0')}</span><h2 id="module-editor-title">Edit module details</h2><p id="module-editor-description">Module number and identifier stay fixed to protect existing questions, resources, and assessment records.</p></div>
          <button className="admin-modal-close" type="button" onClick={closeEditor} disabled={saving} aria-label="Close edit module dialog"><X size={19} /></button>
        </div>
        <form className="editor-form admin-module-form" onSubmit={submit}>
          <label className="field-label">Module title<input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={180} /></label>
          <label className="field-label">Description<textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} /></label>
          <section className="lesson-content-editor" aria-label="Edit module lessons">
            <div className="lesson-content-editor-heading"><strong>Lesson content</strong><span>Edit the lesson titles, duration labels, and summaries shown to students.</span></div>
            {lessonEdits.map((lesson, index) => <div className="lesson-content-editor-row" key={lesson.id}>
              <div className="lesson-content-editor-index">{String(index + 1).padStart(2, '0')}</div>
              <div className="lesson-content-editor-fields">
                <label className="field-label">Lesson title<input value={lesson.title} onChange={(event) => setLessonEdits((items) => items.map((item) => item.id === lesson.id ? { ...item, title: event.target.value } : item))} required maxLength={180} /></label>
                <label className="field-label">Duration<input value={lesson.duration} onChange={(event) => setLessonEdits((items) => items.map((item) => item.id === lesson.id ? { ...item, duration: event.target.value } : item))} required maxLength={40} /></label>
                <label className="field-label lesson-summary-field">Lesson summary<textarea rows={2} value={lesson.summary} onChange={(event) => setLessonEdits((items) => items.map((item) => item.id === lesson.id ? { ...item, summary: event.target.value } : item))} maxLength={2000} /></label>
              </div>
            </div>)}
          </section>
          {error && <div className="login-error" role="alert">{error}</div>}
          <div className="admin-modal-actions"><Button type="button" variant="secondary" onClick={closeEditor} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving} loading={saving}>{saving ? 'Saving…' : 'Save changes'}</Button></div>
        </form>
      </section>
    </div>}
  </>
}

export function AdminSkillsPage() {
  const { modules, saveSkills } = useApp()
  const [moduleId, setModuleId] = useState(modules[0]?.id ?? '')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const currentModule = modules.find((module) => module.id === moduleId) ?? modules[0]
  const beginCreate = (targetModuleId: string) => { setModuleId(targetModuleId); setEditingId(null); setName(''); setDescription(''); setError(''); setFormOpen(true) }
  const beginEdit = (skill: Skill) => { setModuleId(skill.moduleId); setEditingId(skill.id); setName(skill.name); setDescription(skill.description); setError(''); setFormOpen(true) }
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (!currentModule) return
    setSaving(true); setError('')
    const allSkills = modules.flatMap((module) => module.skills)
    const nextSkill: Skill = editingId
      ? { ...allSkills.find((skill) => skill.id === editingId)!, name: name.trim(), description: description.trim() }
      : { id: `skill-${moduleId}-${Date.now()}`, moduleId, name: name.trim(), description: description.trim(), order: currentModule.skills.length + 1 }
    const updated = editingId ? allSkills.map((skill) => skill.id === editingId ? nextSkill : skill) : [...allSkills, nextSkill]
    try { await saveSkills(updated); setEditingId(null); setName(''); setDescription(''); setFormOpen(false) }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to save skill.') }
    finally { setSaving(false) }
  }
  useEffect(() => {
    if (!formOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) setFormOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [formOpen, saving])
  const closeSkillEditor = () => {
    if (saving) return
    setEditingId(null); setName(''); setDescription(''); setError(''); setFormOpen(false)
  }
  if (!modules.length) return <EmptyState title="No curriculum found" description="Seed or create curriculum records before managing skills." icon={Network} />
  return <><PageHeader eyebrow="CURRICULUM STRUCTURE" title="Mathematical Skills" description="Manage primary target skills. Each assessment question contributes to one primary skill for learning-priority computation." /><div className="skill-module-stack">{modules.map((m) => <Panel key={m.id} className="skill-module-panel"><div className="skill-module-title"><span className={`admin-module-number ${m.color}`}>{String(m.number).padStart(2,'0')}</span><div><h3>{m.title}</h3><p>{m.skills.length} primary target skills</p></div><Button variant="quiet" onClick={() => beginCreate(m.id)}><Plus size={14} /> Add skill</Button></div><div className="admin-skill-list">{m.skills.map((s) => <div key={s.id}><span className="skill-order">{String(s.order).padStart(2,'0')}</span><div><strong>{s.name}</strong><small>{s.description}</small></div><code>{s.id}</code><Button variant="quiet" onClick={() => beginEdit(s)}>Edit</Button></div>)}</div></Panel>)}</div>{formOpen && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeSkillEditor() }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="skill-editor-title" aria-describedby="skill-editor-description"><div className="admin-modal-header"><div><span className="admin-modal-eyebrow">CURRICULUM STRUCTURE · {editingId ? 'EDIT SKILL' : 'NEW SKILL'}</span><h2 id="skill-editor-title">{editingId ? 'Edit primary skill' : 'Add primary skill'}</h2><p id="skill-editor-description">Skill identifiers are retained once linked to questions or assessment records.</p></div><button className="admin-modal-close" type="button" onClick={closeSkillEditor} disabled={saving} aria-label="Close skill editor"><X size={19} /></button></div><form className="editor-form admin-module-form" onSubmit={submit}><label className="field-label">Module<select value={moduleId} onChange={(e) => setModuleId(e.target.value)} disabled={!!editingId}>{modules.map((module) => <option key={module.id} value={module.id}>{module.title}</option>)}</select></label><label className="field-label">Skill name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={180} /></label><label className="field-label">Description<textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} /></label>{error && <div className="login-error" role="alert">{error}</div>}<div className="admin-modal-actions"><Button type="button" variant="secondary" onClick={closeSkillEditor} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving} loading={saving}>{saving ? 'Saving…' : 'Save skill'}</Button></div></form></section></div>}</>
}

export function AdminQuestionBankPage() {
  const { questions, modules } = useApp()
  const [search, setSearch] = useState('')
  const [moduleFilter, setModuleFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('All')
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null)
  useEffect(() => {
    if (!editingQuestionId) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setEditingQuestionId(null) }
    window.addEventListener('keydown', handleKeyDown)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', handleKeyDown) }
  }, [editingQuestionId])
  const visible = questions.filter((q) => (!moduleFilter || q.moduleId === moduleFilter) && (typeFilter === 'All' || q.type === typeFilter) && `${q.prompt} ${q.id}`.toLowerCase().includes(search.toLowerCase()))
  return <><PageHeader floatingAction eyebrow="ASSESSMENT CONTENT" title="Question Bank" description="Maintain question content, primary skill tags, accepted answers, and source references." action={<Link to="/admin/question-bank/create" className="btn primary"><Plus size={16} /> Create question</Link>} /><div className="question-bank-toolbar"><label className="search-field"><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search question content or ID" /></label><select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}><option value="">All modules</option>{modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select><select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}><option>All</option><option value="multiple-choice">Multiple choice</option><option value="numerical">Numerical</option></select><span>{visible.length} questions</span></div><div className="question-admin-list">{visible.slice(0, 80).map((q) => { const m = modules.find((mod) => mod.id === q.moduleId)!; const skill = m.skills.find((s) => s.id === q.primarySkillId)!; return <div className="question-admin-row" key={q.id}><span className="question-admin-id">{q.id}</span><div className="question-admin-copy"><strong>{q.prompt}</strong><small>{m.title} · {skill.name}</small><div className="question-admin-meta"><StatusPill tone={q.type === 'numerical' ? 'amber' : 'sage'}>{q.type === 'numerical' ? 'Numerical' : 'Multiple choice'}</StatusPill><StatusPill tone={q.verified ? 'success' : 'warning'}>{q.verified ? 'Verified' : 'Needs review'}</StatusPill><span>{q.difficulty}</span></div></div><button type="button" className="btn quiet" onClick={() => setEditingQuestionId(q.id)}>Edit <ArrowUpRight size={14} /></button></div> })}</div>{visible.length === 0 && <EmptyState title="No matching questions" description="Try changing your search or filters." icon={Search} />}{editingQuestionId && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingQuestionId(null) }}><section className="admin-modal admin-modal-question" role="dialog" aria-modal="true" aria-label="Edit question"><AdminQuestionEditorPage questionIdOverride={editingQuestionId} onClose={() => setEditingQuestionId(null)} /></section></div>}</>
}

export function AdminQuestionEditorPage({ questionIdOverride, onClose }: { questionIdOverride?: string; onClose?: () => void } = {}) {
  const routeParams = useParams()
  const questionId = questionIdOverride ?? routeParams.questionId
  const { questions, setQuestions, modules } = useApp()
  const navigate = useNavigate()
  const existing = questions.find((q) => q.id === questionId)
  const [moduleId, setModuleId] = useState(existing?.moduleId ?? modules[0].id)
  const currentModule = modules.find((m) => m.id === moduleId) ?? modules[0]
  const [skillId, setSkillId] = useState(existing?.primarySkillId ?? currentModule.skills[0].id)
  const [supportingSkillIds, setSupportingSkillIds] = useState<string[]>(existing?.supportingSkillIds ?? [])
  const [type, setType] = useState<Question['type']>(existing?.type ?? 'multiple-choice')
  const [prompt, setPrompt] = useState(existing?.prompt ?? '')
  const [choices, setChoices] = useState((existing?.choices ?? ['', '', '', '']).join('\n'))
  const [correctAnswer, setCorrectAnswer] = useState(String(existing?.correctAnswer ?? ''))
  const [explanation, setExplanation] = useState(existing?.explanation ?? '')
  const [difficulty, setDifficulty] = useState<Question['difficulty']>(existing?.difficulty ?? 'Foundational')
  const [source, setSource] = useState(existing?.sourceReference ?? 'Researcher-created demonstration item')
  const [precision, setPrecision] = useState(existing?.numericalAcceptance?.precision ?? 2)
  const [tolerance, setTolerance] = useState(existing?.numericalAcceptance?.tolerance ?? 0.01)
  const [verified, setVerified] = useState(existing?.verified ?? false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  if (questionId && !existing) return <PageHeader title="Question not found" description="The requested question ID does not exist in the current question bank." />
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const selectedChoices = choices.split('\n').map((s) => s.trim()).filter(Boolean)
    if (!prompt.trim() || !explanation.trim()) { setError('Add both a question prompt and an explanation.'); return }
    if (type === 'multiple-choice' && (correctAnswer.trim() === '' || selectedChoices.length < 2 || !Number.isInteger(Number(correctAnswer)) || Number(correctAnswer) < 0 || Number(correctAnswer) >= selectedChoices.length)) { setError('Provide at least two choices and a valid correct choice index (0-based).'); return }
    if (type === 'numerical' && (correctAnswer.trim() === '' || !Number.isFinite(Number(correctAnswer)) || !Number.isInteger(precision) || precision < 0 || precision > 10 || !Number.isFinite(tolerance) || tolerance < 0)) { setError('Enter a valid accepted answer, precision (0–10), and non-negative tolerance.'); return }
    if (!source.trim()) { setError('Add a source reference for this question.'); return }
    const item: Question = { id: existing?.id ?? `q-custom-${Date.now()}`, moduleId, primarySkillId: skillId, supportingSkillIds: supportingSkillIds.filter((id) => id !== skillId), type, prompt: prompt.trim(), choices: type === 'multiple-choice' ? selectedChoices : undefined, correctAnswer: type === 'multiple-choice' ? Number(correctAnswer) : Number(correctAnswer), numericalAcceptance: type === 'numerical' ? { acceptedAnswer: Number(correctAnswer), precision, tolerance } : undefined, explanation: explanation.trim(), difficulty, sourceReference: source.trim(), verified }
    const next = existing ? questions.map((q) => q.id === existing.id ? item : q) : [item, ...questions]
    setSaving(true)
    try {
      await setQuestions(next)
      if (onClose) onClose()
      else navigate('/admin/question-bank')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save this question.')
    } finally {
      setSaving(false)
    }
  }
  return <><PageHeader eyebrow="QUESTION BANK EDITOR" title={existing ? 'Edit Question' : 'Create Question'} description="Define the content and its primary skill mapping. Supporting skills are optional metadata and are not scored." action={<button className="admin-modal-close question-editor-page-close" type="button" onClick={() => onClose ? onClose() : navigate('/admin/question-bank')} aria-label="Close question editor"><X size={19} /></button>} /><form className="editor-form" onSubmit={save}><div className="editor-main"><Panel title="Question content" subtitle="Write a clear item and provide the explanation used during review."><label className="field-label">Question prompt<textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} placeholder="Enter the full question text…" required /></label><div className="form-two-col"><label className="field-label">Question type<select value={type} onChange={(e) => setType(e.target.value as Question['type'])}><option value="multiple-choice">Multiple choice</option><option value="numerical">Numerical answer</option></select></label><label className="field-label">Difficulty<select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Question['difficulty'])}><option>Foundational</option><option>Developing</option><option>Advanced</option></select></label></div>{type === 'multiple-choice' ? <><label className="field-label">Answer choices <small>Enter one choice per line.</small><textarea value={choices} onChange={(e) => setChoices(e.target.value)} rows={5} placeholder={'Choice A\nChoice B\nChoice C\nChoice D'} /></label><label className="field-label">Correct choice index <small>Use 0 for the first choice, 1 for the second, and so on.</small><input type="number" min="0" step="1" value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} /></label></> : <><div className="form-three-col"><label className="field-label">Accepted answer<input type="number" step="any" value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} /></label><label className="field-label">Precision<input type="number" min="0" max="10" value={precision} onChange={(e) => setPrecision(Number(e.target.value))} /></label><label className="field-label">Tolerance<input type="number" min="0" step="any" value={tolerance} onChange={(e) => setTolerance(Number(e.target.value))} /></label></div><InfoNote>Each numerical question has its own accepted answer, precision metadata, and tolerance. No global rounding rule is applied.</InfoNote></>}<label className="field-label">Explanation<textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} rows={3} placeholder="Explain how to solve the question…" required /></label></Panel><Panel title="Classification and source" subtitle="Set the module and one primary target skill for ranking."><div className="form-two-col"><label className="field-label">MMW module<select value={moduleId} onChange={(e) => { const nextModule = modules.find((m) => m.id === e.target.value)!; setModuleId(nextModule.id); setSkillId(nextModule.skills[0].id) }}>{modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></label><label className="field-label">Primary target skill<select value={skillId} onChange={(e) => setSkillId(e.target.value)}>{currentModule.skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label></div><label className="field-label">Supporting skill tags <small>Optional metadata only. These tags are not double-counted in learning-priority calculations.</small><select multiple size={6} value={supportingSkillIds.filter((id) => id !== skillId)} onChange={(e) => setSupportingSkillIds(Array.from(e.target.selectedOptions, (option) => option.value))}>{modules.flatMap((m) => m.skills.map((s) => ({ ...s, moduleTitle: m.title }))).filter((s) => s.id !== skillId).map((s) => <option key={s.id} value={s.id}>{s.moduleTitle} · {s.name}</option>)}</select></label><label className="field-label">Source reference<input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Publisher, URL, or researcher reference" /></label><label className="check-field"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} /><span><strong>Verified item</strong><small>Mark this question as reviewed for use in assessment selection.</small></span></label></Panel>{error && <div className="form-error">{error}</div>}<div className="editor-actions"><Button type="button" variant="secondary" onClick={() => onClose ? onClose() : navigate('/admin/question-bank')}>Cancel</Button><Button type="submit" disabled={saving} loading={saving}>{saving ? 'Saving…' : <><Save size={16} /> Save question</>}</Button></div></div><aside className="editor-aside"><Panel title="Question checklist"><div className="editor-checklist"><div><CheckCircle2 size={16} /> One primary target skill</div><div><CheckCircle2 size={16} /> Correct answer is defined</div><div><CheckCircle2 size={16} /> Explanation is provided</div><div><CheckCircle2 size={16} /> Source reference recorded</div></div></Panel><InfoNote>For multiple-choice questions, the correct choice index is zero-based. For numerical questions, set question-specific acceptance values.</InfoNote></aside></form></>
}

export function AdminBlueprintsPage() {
  const { blueprints, setBlueprints, modules, questions } = useApp()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [coverage, setCoverage] = useState<string[]>([])
  const beginEdit = (bp: AssessmentBlueprint) => { setEditingId(bp.id); setCoverage(bp.moduleCoverage); setSaveError('') }
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (!editingId) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !saving) setEditingId(null) }
    window.addEventListener('keydown', handleKeyDown)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', handleKeyDown) }
  }, [editingId, saving])
  const closeBlueprintEditor = () => { if (!saving) { setEditingId(null); setSaveError('') } }
  const save = async () => {
    if (!editingId) return
    const blueprint = blueprints.find((b) => b.id === editingId)
    if (!blueprint) return
    if (blueprint.type === 'module' && coverage.length !== 1) {
      window.alert('A module assessment must cover exactly one module.')
      return
    }
    if (blueprint.type !== 'module' && (coverage.length < 1 || coverage.length > modules.length)) {
      setSaveError('Choose at least one module for examination coverage.')
      return
    }
    const normalizedCoverage = [...coverage].sort((a, b) => modules.findIndex((m) => m.id === a) - modules.findIndex((m) => m.id === b))
    const selectedModules = normalizedCoverage.map((id) => modules.find((m) => m.id === id)).filter((m) => m !== undefined)
    const nextAllocation = buildBlueprintSkillAllocation(selectedModules, blueprint.totalItems)
    for (const [skillId, required] of Object.entries(nextAllocation)) {
      const available = questions.filter((question) => question.active !== false && question.verified && question.primarySkillId === skillId && normalizedCoverage.includes(question.moduleId)).length
      if (required > available) { setSaveError(`The current verified question bank has ${available} eligible items for skill ${skillId}, but this blueprint requires ${required}. Add and verify more questions or choose a wider module coverage.`); return }
    }
    setSaving(true); setSaveError('')
    try { await setBlueprints(blueprints.map((b) => b.id === editingId ? { ...b, moduleCoverage: normalizedCoverage, skillAllocation: nextAllocation } : b)); setEditingId(null) }
    catch (err) { setSaveError(err instanceof Error ? err.message : 'Unable to save blueprint.') }
    finally { setSaving(false) }
  }
  const toggleActive = async (id: string) => { setSaving(true); setSaveError(''); try { await setBlueprints(blueprints.map((b) => b.id === id ? { ...b, active: !b.active } : b)) } catch (err) { setSaveError(err instanceof Error ? err.message : 'Unable to update blueprint.') } finally { setSaving(false) } }
  const editingBlueprint = blueprints.find((blueprint) => blueprint.id === editingId)
  return <><PageHeader eyebrow="ASSESSMENT CONFIGURATION" title="Assessment blueprints" description="Configure assessment availability and module coverage. Midterm and Final coverage are editable rather than fixed to specific modules." /><div className="blueprint-admin-list">{blueprints.map((bp) => <div className="blueprint-admin-card" key={bp.id}><div className="blueprint-admin-head"><span className={`assessment-mini-type ${bp.type}`}>{bp.type.toUpperCase()}</span><div><h3>{bp.title}</h3><p>{bp.totalItems} questions · {Object.keys(bp.skillAllocation).length} skill allocations</p></div><StatusPill tone={bp.active ? 'success' : 'warning'}>{bp.active ? 'Active' : 'Inactive'}</StatusPill></div><div className="blueprint-coverage"><span>CONFIGURED MODULE COVERAGE</span><div>{bp.moduleCoverage.map((id) => <span key={id}>{modules.find((m) => m.id === id)?.number}. {modules.find((m) => m.id === id)?.title}</span>)}</div></div><div className="blueprint-skill-allocation"><span>SKILL ALLOCATION</span><div>{Object.entries(bp.skillAllocation).slice(0, 6).map(([id, count]) => { const skill = modules.flatMap((m) => m.skills).find((sk) => sk.id === id); return <span key={id}>{skill?.name ?? id} <strong>{count}</strong></span> })}{Object.keys(bp.skillAllocation).length > 6 && <small>+ {Object.keys(bp.skillAllocation).length - 6} more skill allocations</small>}</div></div><div className="blueprint-admin-actions"><button className="btn quiet" onClick={() => beginEdit(bp)}><SlidersHorizontal size={15} /> Edit coverage</button><button className="btn secondary" onClick={() => void toggleActive(bp.id)} disabled={saving}>{bp.active ? 'Deactivate' : 'Activate'}</button></div></div>)}</div>{saveError && !editingId && <div className="login-error" role="alert">{saveError}</div>}{editingId && editingBlueprint && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeBlueprintEditor() }}><section className="admin-modal admin-modal-wide" role="dialog" aria-modal="true" aria-labelledby="blueprint-editor-title" aria-describedby="blueprint-editor-description"><div className="admin-modal-header"><div><span className="admin-modal-eyebrow">ASSESSMENT CONFIGURATION · {editingBlueprint.type.toUpperCase()}</span><h2 id="blueprint-editor-title">Edit module coverage</h2><p id="blueprint-editor-description">{editingBlueprint.type === 'module' ? 'A module assessment uses one selected module and 20 items.' : `The ${editingBlueprint.totalItems} items are distributed across the selected modules and their primary skills. Coverage is checked against the active, verified question-bank capacity before saving.`}</p></div><button className="admin-modal-close" type="button" onClick={closeBlueprintEditor} disabled={saving} aria-label="Close assessment coverage dialog"><X size={19} /></button></div><div className="coverage-checkbox-grid">{modules.map((m) => <label key={m.id}><input type="checkbox" checked={coverage.includes(m.id)} onChange={(e) => setCoverage((old) => e.target.checked ? [...old, m.id] : old.filter((id) => id !== m.id))} /><span>{String(m.number).padStart(2,'0')}</span>{m.title}</label>)}</div>{saveError && <div className="login-error" role="alert" style={{ marginTop: 14 }}>{saveError}</div>}<div className="admin-modal-actions"><Button variant="secondary" onClick={closeBlueprintEditor} disabled={saving}>Cancel</Button><Button onClick={() => void save()} disabled={coverage.length === 0 || saving} loading={saving}>{saving ? 'Saving…' : 'Save coverage'}</Button></div></section></div>}</>
}

export function AdminResourcesPage() {
  const { resources, setResources, modules } = useApp()
  const [formOpen, setFormOpen] = useState(false)
  const [editingResource, setEditingResource] = useState<Resource | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [moduleId, setModuleId] = useState(modules[0]?.id ?? '')
  const [skillId, setSkillId] = useState(modules[0]?.skills[0]?.id ?? '')
  const [type, setType] = useState<Resource['type']>('Lesson')
  const [publisher, setPublisher] = useState('')
  const [url, setUrl] = useState('https://')
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const currentModule = modules.find((module) => module.id === moduleId) ?? modules[0]
  const visible = resources.filter((resource) => `${resource.title} ${resource.publisher}`.toLowerCase().includes(search.toLowerCase()))

  const resetForm = () => {
    setEditingResource(null)
    setTitle(''); setDescription(''); setModuleId(modules[0]?.id ?? '')
    setSkillId(modules[0]?.skills[0]?.id ?? '')
    setType('Lesson'); setPublisher(''); setUrl('https://'); setError('')
  }
  const openCreate = () => { resetForm(); setFormOpen(true) }
  const openEdit = (resource: Resource) => {
    setEditingResource(resource); setTitle(resource.title); setDescription(resource.description)
    setModuleId(resource.moduleId); setSkillId(resource.skillId); setType(resource.type)
    setPublisher(resource.publisher); setUrl(resource.url); setError(''); setFormOpen(true)
  }
  const closeForm = () => { if (saving) return; setFormOpen(false); resetForm() }
  const submitResource = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim() || !url.startsWith('http') || !currentModule) return
    const item: Resource = {
      id: editingResource?.id ?? `resource-${Date.now()}`,
      title: title.trim(), description: description.trim(), moduleId, skillId, type,
      publisher: publisher.trim() || 'Researcher-curated', url: url.trim(),
      active: editingResource?.active ?? true,
    }
    setSaving(true); setError('')
    try {
      const nextResources = editingResource
        ? resources.map((resource) => resource.id === editingResource.id ? item : resource)
        : [item, ...resources]
      await setResources(nextResources)
      setFormOpen(false); resetForm()
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save resource.') }
    finally { setSaving(false) }
  }
  const toggle = async (id: string) => {
    setSaving(true); setError('')
    try { await setResources(resources.map((resource) => resource.id === id ? { ...resource, active: !resource.active } : resource)) }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to update resource.') }
    finally { setSaving(false) }
  }

  return <>
    <PageHeader eyebrow="CONTENT CURATION" title="Learning Resources" description="Maintain learning materials and connect each resource directly to a module and primary skill." />
    {error && !formOpen && <InfoNote tone="amber">{error}</InfoNote>}
    <div className="question-bank-toolbar">
      <label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search resources" /></label>
      <span>{visible.length} resources</span>
    </div>
    <div className="admin-resource-list">
      {visible.map((resource) => {
        const module = modules.find((item) => item.id === resource.moduleId)
        const skill = module?.skills.find((item) => item.id === resource.skillId)
        return <div className="admin-resource-row" key={resource.id}>
          <span className="admin-resource-icon"><Library size={18} /></span>
          <div><strong>{resource.title}</strong><small>{module?.title} · {skill?.name}</small><span>{resource.type} · {resource.publisher}</span></div>
          <a href={resource.url} target="_blank" rel="noreferrer" className="table-link">Open <ArrowUpRight size={14} /></a>
          <StatusPill tone={resource.active ? 'success' : 'warning'}>{resource.active ? 'Active' : 'Inactive'}</StatusPill>
          <div className="admin-resource-actions">
            <Button variant="quiet" onClick={() => openEdit(resource)}><SlidersHorizontal size={14} /> Edit</Button>
            <Button variant="quiet" disabled={saving} onClick={() => void toggle(resource.id)}>{resource.active ? 'Deactivate' : 'Activate'}</Button>
          </div>
        </div>
      })}
    </div>
    {!visible.length && <EmptyState title="No matching resources" description="Try changing your search or add a new learning resource." icon={Search} />}

    <div className="user-actions-fab-wrap resource-actions-fab-wrap">
      <button type="button" className="btn primary user-actions-fab" onClick={openCreate}><Plus size={17} /> Add Resource</button>
    </div>

    {formOpen && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm() }}>
      <section className="admin-modal admin-modal-wide resource-editor-modal" role="dialog" aria-modal="true" aria-labelledby="resource-editor-title">
        <div className="admin-modal-header">
          <div><span className="admin-modal-eyebrow">CONTENT CURATION</span><h2 id="resource-editor-title">{editingResource ? 'Edit learning resource' : 'Add learning resource'}</h2><p>Review the title, module, skill, source, and resource link before saving.</p></div>
          <button className="admin-modal-close" type="button" onClick={closeForm} disabled={saving} aria-label="Close resource form"><X size={19} /></button>
        </div>
        <form className="editor-form resource-editor-form" onSubmit={submitResource}>
          <div className="form-two-col">
            <label className="field-label">Title<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} /></label>
            <label className="field-label">Publisher / source<input value={publisher} onChange={(event) => setPublisher(event.target.value)} maxLength={160} /></label>
            <label className="field-label">Module<select value={moduleId} onChange={(event) => { const selected = modules.find((item) => item.id === event.target.value); if (selected) { setModuleId(selected.id); setSkillId(selected.skills[0]?.id ?? '') } }} required>{modules.map((module) => <option key={module.id} value={module.id}>{module.title}</option>)}</select></label>
            <label className="field-label">Primary skill<select value={skillId} onChange={(event) => setSkillId(event.target.value)} required>{(currentModule?.skills ?? []).map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select></label>
            <label className="field-label">Resource type<select value={type} onChange={(event) => setType(event.target.value as Resource['type'])}>{['Lesson', 'Article', 'Video', 'Worked example', 'Practice exercise'].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="field-label">External URL<input type="url" value={url} onChange={(event) => setUrl(event.target.value)} required /></label>
          </div>
          <label className="field-label">Description<textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} /></label>
          {error && <div className="login-error" role="alert">{error}</div>}
          <div className="admin-modal-actions"><Button type="button" variant="secondary" onClick={closeForm} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving || !currentModule || !skillId} loading={saving}>{saving ? 'Saving…' : editingResource ? 'Save changes' : <><Save size={15} /> Save resource</>}</Button></div>
        </form>
      </section>
    </div>}
  </>
}

export function AlgorithmAnalysisPage() {
  const { questions, blueprints, modules } = useApp()
  const [benchmark, setBenchmark] = useState<ReturnType<typeof benchmarkSorts> | null>(null)
  const [running, setRunning] = useState(false)
  const demoRecords = useMemo(() => modules.flatMap((m) => m.skills.map((s, i) => ({ skillId: s.id, moduleId: m.id, skillName: s.name, correct: 6-i, incorrect: i+1, unanswered: 1, answered: 7, errorRate: [42.9,28.6,14.3][i], rank: null }))), [])
  const mergeOutput = mergeSort(demoRecords, compareSkillPriority)
  const quickOutput = quickSort(demoRecords, compareSkillPriority)
  const same = mergeOutput.every((item, i) => item.skillId === quickOutput[i]?.skillId)
  const run = () => { setRunning(true); window.setTimeout(() => { setBenchmark(benchmarkSorts(5000)); setRunning(false) }, 20) }
  return <><PageHeader floatingAction eyebrow="RESEARCH & ALGORITHM VALIDATION" title="Algorithm Analysis" description="Compare the configured priority-sorting algorithms using the same deterministic ordering criteria." action={<Button onClick={run} disabled={running} loading={running}><Zap size={16} /> {running ? 'Running benchmark…' : 'Run browser benchmark'}</Button>} /><InfoNote tone="amber">Input data preview below uses demonstration skill records. Benchmark timings are measured in this browser at runtime and will vary by device, browser, and system load.</InfoNote><div className="algorithm-method-grid"><div className="algorithm-method primary-method"><span>PRIMARY ALGORITHM</span><h2>Merge Sort</h2><p>Used in the main learning-priority computation. It recursively divides the input and merges sorted halves.</p><div className="algorithm-complexity"><span>Average time</span><strong>O(n log n)</strong><span>Worst-case time</span><strong>O(n log n)</strong><span>Auxiliary space</span><strong>O(n)</strong></div></div><div className="algorithm-method"><span>COMPARATIVE ALGORITHM</span><h2>Quick Sort</h2><p>Implemented as a comparison algorithm to assess correctness and browser execution time using the same comparator.</p><div className="algorithm-complexity"><span>Average time</span><strong>O(n log n)</strong><span>Worst-case time</span><strong>O(n²)</strong><span>Auxiliary space</span><strong>Depends on partition depth</strong></div></div></div><Panel title="Priority input preview" subtitle={`${demoRecords.length} demonstration skill records · descending error rate with curriculum-order tie-breaker`}><div className="algorithm-input-table"><div className="algorithm-table-head"><span>SKILL</span><span>ERROR RATE</span><span>ANSWERED</span></div>{demoRecords.slice(0, 8).map((r) => <div key={r.skillId}><span>{r.skillName}</span><strong>{r.errorRate?.toFixed(1)}%</strong><span>{r.answered}</span></div>)}</div><div className="algorithm-table-foot">Showing 8 of {demoRecords.length} demonstration records.</div></Panel><Panel title="Output ranking comparison" subtitle="Both algorithms run against the same input records and comparator."><div className="algorithm-output-grid"><div><div className="algorithm-output-head"><strong>Merge Sort output</strong><StatusPill tone="success">Primary</StatusPill></div>{mergeOutput.slice(0, 5).map((r,i) => <div className="algorithm-output-row" key={r.skillId}><span>#{i+1}</span><strong>{r.skillName}</strong><em>{r.errorRate?.toFixed(1)}%</em></div>)}</div><div><div className="algorithm-output-head"><strong>Quick Sort output</strong><StatusPill>Comparative</StatusPill></div>{quickOutput.slice(0, 5).map((r,i) => <div className="algorithm-output-row" key={r.skillId}><span>#{i+1}</span><strong>{r.skillName}</strong><em>{r.errorRate?.toFixed(1)}%</em></div>)}</div></div><div className="correctness-result"><CheckCircle2 size={17} /><div><strong>{same ? 'Output order is identical.' : 'Output order differs.'}</strong><span>Correctness comparison uses the same data and deterministic comparison function.</span></div><StatusPill tone={same ? 'success' : 'danger'}>{same ? 'Passed' : 'Check needed'}</StatusPill></div></Panel><Panel title="Browser execution benchmark" subtitle="Click Run browser benchmark to measure actual execution time with a generated demonstration input."><div className="benchmark-cards"><div><span>INPUT SIZE</span><strong>{benchmark ? benchmark.size.toLocaleString() : '—'}</strong><small>generated skill records</small></div><div><span>MERGE SORT</span><strong>{benchmark ? `${benchmark.mergeMs.toFixed(3)} ms` : '—'}</strong><small>measured in this browser</small></div><div><span>QUICK SORT</span><strong>{benchmark ? `${benchmark.quickMs.toFixed(3)} ms` : '—'}</strong><small>measured in this browser</small></div></div>{benchmark && <div className="benchmark-result"><span className="benchmark-check"><CheckCircle2 size={17} /></span><div><strong>{benchmark.identical ? 'Benchmark outputs matched.' : 'Benchmark outputs did not match.'}</strong><small>Results are specific to this browser session and are not precomputed benchmark claims.</small></div></div>}<div className="benchmark-note">Sorting performance describes computational execution only. It does not measure educational effectiveness or student learning outcomes.</div></Panel></>
}

export function AdminSettingsPage() {
  const { resetDemo } = useApp()
  const [confirm, setConfirm] = useState(false)
  const [notice, setNotice] = useState(false)
  const reset = () => { resetDemo(); setConfirm(false); setNotice(true) }
  return <><PageHeader eyebrow="SYSTEM CONFIGURATION" title="Settings" description="Review the connected application services and safely sign out of this account." /><div className="settings-grid">
    <Panel title="Demo environment" subtitle="This application uses the SkillBridge API and PostgreSQL for persistent application data."><div className="settings-detail-list"><div><span>Application</span><strong>SkillBridge</strong></div><div><span>Platform</span><strong>Responsive web application</strong></div><div><span>Persistence</span><strong>PostgreSQL database</strong></div><div><span>Backend services</span><strong>Node.js / Express API</strong></div><div><span>ORM</span><strong>Prisma</strong></div></div></Panel><Panel title="Account session" subtitle="Sign out of SkillBridge. This action does not delete database records."><div className="reset-zone"><div className="reset-zone-icon"><RefreshCcw size={20} /></div><div><strong>Sign out safely</strong><p>Your persistent learning and account records remain saved in the database.</p></div><Button variant="danger" onClick={() => setConfirm(true)}>Sign out</Button></div>{notice && <div className="success-inline"><CheckCircle2 size={15} /> You have been signed out.</div>}</Panel></div>{confirm && <div className="modal-scrim"><div className="confirm-modal"><div className="modal-icon danger"><RefreshCcw size={22} /></div><h2>Account session?</h2><p>Your database records will remain intact. You will need to sign in again to continue.</p><div className="modal-actions"><Button variant="secondary" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="danger" onClick={reset}>Sign out</Button></div></div></div>}</>
}


export function AdminProfilePage() {
  const { user } = useApp()
  return <div className="profile-page"><PageHeader eyebrow="ACCOUNT SETTINGS" title="My Profile" /><div className="profile-layout profile-layout-single"><div className="profile-card"><div className="profile-cover" /><div className="profile-person"><span className="profile-avatar xl">{user?.initials}</span><div><h2>{user?.name}</h2><span>Research administrator · SkillBridge account</span></div></div><div className="profile-fields"><div><span>EMAIL ADDRESS</span><strong>{user?.email}</strong></div><div><span>ROLE</span><strong>Research &amp; administrator</strong></div><div><span>ACCOUNT ID</span><strong>{user?.studentNumber ?? 'Not assigned'}</strong></div><div><span>WORKSPACE</span><strong>Research and content management</strong></div></div></div></div><PasswordChangePanel /></div>
}
