import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Award, BookMarked, BookOpen, CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight, CircleHelp, ClipboardCheck, Clock3, Download, FileCheck2, Flag, GraduationCap, IdCard, Library, ListChecks, Play, RotateCcw, Search, ShieldCheck, Sparkles, Target, TrendingUp, Users, X, XCircle } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { getAttemptStatusMessage } from '../lib/assessment'
import { compareSkillPriority, mergeSort } from '../lib/sorting'
import { BackLink, Button, EmptyState, InfoNote, PageHeader, Panel, ProgressBar, ResourceLink, SectionHeading, StatTile, StatusPill } from '../components/UI'
import { PasswordChangePanel } from '../components/PasswordChangePanel'
import type { AssessmentAttempt, AssessmentBlueprint, AssessmentType, Question, SkillResult, StudentResponse } from '../types'

function latestValidAttempt(attempts: AssessmentAttempt[], studentId: string) {
  return attempts.filter((a) => a.studentId === studentId && a.status === 'valid').sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0]
}

function formatDate(value: string) {
  const date = new Date(value)
  return date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function StudentDashboard() {
  const { user, attempts, blueprints, resources, modules, tutoringSessions, completedLessonIds } = useApp()
  const studentAttempts = attempts.filter((a) => a.studentId === user?.id)
  const latest = latestValidAttempt(attempts, user?.id ?? '')
  const nextBlueprint = blueprints.find((b) => b.type === 'module' && b.active) ?? blueprints.find((b) => b.active)
  const nextModule = modules.find((m) => m.lessons.some((lesson) => !completedLessonIds.includes(lesson.id))) ?? modules[0]
  const nextLesson = nextModule.lessons.find((lesson) => !completedLessonIds.includes(lesson.id)) ?? nextModule.lessons[0]
  const completedInNextModule = nextModule.lessons.filter((lesson) => completedLessonIds.includes(lesson.id)).length
  const moduleLessonProgress = completedInNextModule / nextModule.lessons.length * 100
  const topPriorities = latest ? mergeSort(latest.skillResults.filter((r) => r.errorRate !== null), compareSkillPriority).slice(0, 3) : []
  const mySession = tutoringSessions.find((s) => s.studentId === user?.id && s.status === 'Scheduled')
  return <>
    <PageHeader eyebrow="STUDENT OVERVIEW" title={`Good evening, ${user?.name.split(' ')[0]}.`} />
    <section className="student-welcome-strip" aria-labelledby="student-welcome-title">
      <div className="welcome-copy">
        <span className="welcome-kicker">MATHEMATICS IN THE MODERN WORLD</span>
        <h2 id="student-welcome-title">Progress begins with a<br /><em>clear next step.</em></h2>
        <p>Build confidence through focused practice, useful learning resources, and support from your peers. Start with one skill and keep moving forward.</p>
        <Link to="/student/assessments" className="welcome-link">
          <span>View assessments</span>
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </section>
    <div className="stat-grid student-stats"><StatTile label="Assessments completed" value={studentAttempts.length} icon={ClipboardCheck} /><StatTile label="Valid attempts" value={studentAttempts.filter((a) => a.status === 'valid').length} icon={ShieldCheck} tone="sage" /><StatTile label="Learning resources" value={resources.filter((r) => r.active).length} icon={Library} tone="amber" /></div>
    <div className="dashboard-grid dashboard-grid-main"><div className="dashboard-main-column"><Panel className="continue-panel"><div className="continue-content"><div className="continue-label"><span className="dot-live" /> CONTINUE LEARNING</div><span className="module-overline">MODULE {String(nextModule.number).padStart(2, '0')} · NEXT LESSON</span><h3>{nextModule.title}</h3><p>Next lesson: <strong>{nextLesson.title}</strong> · {nextLesson.duration}</p><div className="continue-progress-head"><span>Module lesson progress</span><strong>{completedInNextModule} of {nextModule.lessons.length} completed</strong></div><ProgressBar value={moduleLessonProgress} height="medium" tone="sage" /><div className="continue-meta"><span><Clock3 size={14} /> {nextModule.lessons.length} short lessons</span><span><BookMarked size={14} /> {nextModule.skills.length} skills</span></div><Link className="btn primary" to={`/student/lessons/${nextLesson.id}`}>Continue lesson <ArrowRight size={16} /></Link></div><div className="continue-side"><div className="book-art"><div className="book-spine" /><div className="book-page"><span>MMW</span><strong>01</strong><small>Foundations</small><div className="book-lines" /></div></div><span className="art-caption">START WITH THE BASICS</span></div></Panel>
      <Panel title="My learning priorities" action={<Link to="/student/priorities" className="subtle-link">View report <ArrowUpRight size={14} /></Link>}>{topPriorities.length ? <div className="priority-preview">{topPriorities.map((r, i) => <div className="priority-preview-row" key={r.skillId}><span className="priority-number">{String(i + 1).padStart(2, '0')}</span><div className="priority-main"><strong>{r.skillName}</strong><small>{r.incorrect} incorrect · {r.answered} answered</small></div><div className="priority-rate"><strong>{r.errorRate?.toFixed(0)}%</strong><small>error rate</small></div><ProgressBar value={r.errorRate ?? 0} tone={i === 0 ? 'terra' : 'amber'} /></div>)}</div> : <div className="empty-inline"><div className="empty-inline-icon"><Target size={19} /></div><div><strong>No learning-priority report yet</strong><span>Complete an assessment with at least 80% of items answered to generate your report.</span></div><Link to={nextBlueprint ? `/student/assessment/${nextBlueprint.id}/instructions` : '/student/assessments'} className="text-link">Start an assessment <ArrowRight size={14} /></Link></div>}</Panel>
    </div><div className="dashboard-side-column"><Panel title="Recent activity" subtitle="Your latest learning actions."><div className="activity-list">{studentAttempts.slice(0, 2).map((a) => <div className="activity-item" key={a.id}><span className="activity-icon assessment"><ClipboardCheck size={16} /></span><div><strong>{a.assessmentTitle}</strong><small>{formatDate(a.submittedAt)} · {a.answeredCount}/{a.questionIds.length} answered</small></div><StatusPill tone={a.status === 'valid' ? 'success' : 'warning'}>{a.status === 'valid' ? 'Valid' : 'Incomplete'}</StatusPill></div>)}{studentAttempts.length === 0 && <div className="activity-empty">Your submitted assessment activity will appear here.</div>}</div></Panel>
      <Panel title="Peer tutoring" subtitle="Get support from an assigned peer tutor.">{mySession ? <div className="tutor-session-card"><div className="tutor-session-top"><span className="tutor-avatar">MS</span><div><strong>Mika Santos</strong><small>Assigned peer tutor</small></div><StatusPill tone="success">Scheduled</StatusPill></div><div className="session-title">{mySession.title}</div><div className="session-details"><span><CalendarDays size={14} /> {formatDate(mySession.date)}</span><span><Clock3 size={14} /> {mySession.time}</span></div><Link to="/student/tutoring" className="text-link">View session details <ArrowRight size={14} /></Link></div> : <div className="empty-inline compact"><div><strong>No upcoming session</strong><span>Check your tutoring page for available support information.</span></div><Link to="/student/tutoring" className="text-link">Open tutoring <ArrowRight size={14} /></Link></div>}</Panel>
</div></div>
  </>
}


export function ModulesPage() {
  const { blueprints, modules } = useApp()
  return <><PageHeader eyebrow="MMW CURRICULUM" title="My modules" description="Explore all ten MMW modules, from mathematical foundations to graph applications." /><div className="modules-intro"><div><span className="intro-label">THE MMW CURRICULUM</span><h2>Ten modules.<br /><em>One connected subject.</em></h2></div><p>Each module combines focused lessons, examples, and skill-based assessment. Move at your own pace and revisit any topic whenever you need a refresher.</p></div><div className="modules-grid">{modules.map((m) => { const bp = blueprints.find((b) => b.moduleCoverage[0] === m.id && b.type === 'module'); return <Link to={`/student/modules/${m.id}`} className="module-card" key={m.id}><div className={`module-card-visual ${m.color}`}><span className="module-card-index">MODULE {String(m.number).padStart(2, '0')}</span><span className="module-card-glyph">{m.number === 1 ? '∑' : m.number === 5 ? 'μ' : m.number === 7 ? 'σ' : m.number === 10 ? '⊗' : '∴'}</span><div className="module-card-visual-line" /></div><div className="module-card-body"><h3>{m.title}</h3><p>{m.description}</p><div className="module-card-meta"><span><BookOpen size={14} /> {m.lessons.length} lessons</span><span><Target size={14} /> {m.skills.length} skills</span></div><div className="module-card-footer"><span>{bp?.active ? 'Assessment available' : 'Assessment unavailable'}</span><span className="module-card-arrow"><ArrowUpRight size={16} /></span></div></div></Link> })}</div></>
}

export function ModuleDetailPage() {
  const { moduleId } = useParams()
  const { blueprints, resources, modules } = useApp()
  const module = modules.find((m) => m.id === moduleId)
  if (!module) return <PageHeader title="Module not found" description="This module could not be found." />
  const blueprint = blueprints.find((b) => b.moduleCoverage[0] === module.id && b.type === 'module')
  return <><BackLink to="/student/modules" label="Back to modules" /><PageHeader eyebrow={`MODULE ${String(module.number).padStart(2, '0')} · MATHEMATICS IN THE MODERN WORLD`} title={module.title} description={module.description} /><div className="module-detail-layout"><div className="module-detail-main"><div className={`module-hero ${module.color}`}><div><span>MODULE OVERVIEW</span><h2>Build a stronger<br /><em>mathematical foundation.</em></h2><p>Work through the lessons, explore examples, and use the assessment to review your understanding.</p></div><div className="module-hero-index">{String(module.number).padStart(2, '0')}<small>/ 10</small></div></div><SectionHeading title="Lessons" subtitle="Short, focused learning activities." /><div className="lesson-list">{module.lessons.map((l, i) => <Link to={`/student/lessons/${l.id}`} className="lesson-row" key={l.id}><span className="lesson-index">{String(i + 1).padStart(2, '0')}</span><div className="lesson-info"><strong>{l.title}</strong><small>{l.summary}</small></div><span className="lesson-duration"><Clock3 size={14} /> {l.duration}</span><span className="lesson-open"><ArrowRight size={16} /></span></Link>)}</div><SectionHeading title="Mathematical skills" subtitle="These are the primary target skills used in this module's assessment." /><div className="skill-list">{module.skills.map((s) => <div className="skill-detail-row" key={s.id}><span className="skill-detail-dot" /><div><strong>{s.name}</strong><p>{s.description}</p></div><span className="skill-id">{s.id.toUpperCase()}</span></div>)}</div></div><aside className="module-detail-aside"><Panel title="Module assessment" subtitle="Check your performance across the skills in this module."><div className="assessment-brief-number">20 <small>questions</small></div><div className="brief-meta"><span><CheckCircle2 size={14} /> Randomized question set</span><span><ShieldCheck size={14} /> 80% completion threshold</span></div>{blueprint?.active ? <Link to={`/student/assessment/${blueprint.id}/instructions`} className="btn primary full-width">View instructions <ArrowRight size={16} /></Link> : <StatusPill tone="warning">Not available</StatusPill>}</Panel><Panel title="Related resources" subtitle="Curated material connected to this module."><div className="related-resource-list">{resources.filter((r) => r.moduleId === module.id && r.active).slice(0, 3).map((r) => <div className="related-resource" key={r.id}><span className="resource-type-icon"><BookOpen size={16} /></span><div><strong>{r.title}</strong><small>{r.type}</small></div><ArrowUpRight size={14} /></div>)}</div><Link to={`/student/resources?module=${module.id}`} className="text-link">View all resources <ArrowRight size={14} /></Link></Panel></aside></div></>
}

export function LessonPage() {
  const { lessonId } = useParams()
  const { modules, completedLessonIds, setLessonCompleted } = useApp()
  const [saving, setSaving] = useState(false)
  const lessonInfo = modules.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m }))).find((l) => l.id === lessonId)
  if (!lessonInfo) return <PageHeader title="Lesson not found" description="This lesson could not be found." />
  const next = lessonInfo.module.lessons.findIndex((l) => l.id === lessonId) + 1 < lessonInfo.module.lessons.length ? lessonInfo.module.lessons[lessonInfo.module.lessons.findIndex((l) => l.id === lessonId) + 1] : null
  const isCompleted = completedLessonIds.includes(lessonInfo.id)
  const toggleCompleted = async () => {
    setSaving(true)
    try { await setLessonCompleted(lessonInfo.id, !isCompleted) }
    catch (error) { window.alert(error instanceof Error ? error.message : 'Unable to save lesson progress.') }
    finally { setSaving(false) }
  }
  return <><BackLink to={`/student/modules/${lessonInfo.module.id}`} label="Module overview" /><PageHeader eyebrow={`${lessonInfo.module.title.toUpperCase()} · LESSON`} title={lessonInfo.title} description={lessonInfo.summary} /><div className="lesson-reading-layout"><article className="lesson-article"><div className="lesson-cover"><span>MMW · {String(lessonInfo.module.number).padStart(2, '0')}</span><div className="lesson-cover-equation">{lessonInfo.module.number === 5 ? 'x̄ = Σx / n' : lessonInfo.module.number === 7 ? 'z = (x − μ) / σ' : lessonInfo.module.number === 10 ? 'G = (V, E)' : 'Understand · Apply · Reflect'}</div><small>SKILLBRIDGE LEARNING NOTE</small></div><div className="reading-content"><div className="reading-meta"><span><Clock3 size={14} /> {lessonInfo.duration}</span><span>CORE CONCEPTS</span></div><h2>Start with the idea, then work through an example.</h2><p>Mathematics becomes easier to understand when you connect a definition to a situation. Begin by identifying what is given, what you need to find, and which mathematical relationship links them.</p><h3>Key idea</h3><p>{lessonInfo.summary} In practice, write down the information in an organized form before choosing a procedure. This makes each step easier to check.</p><div className="worked-example"><span className="example-label">WORKED EXAMPLE</span><h4>Make the information visible</h4><p>Suppose a student records a small set of observations. Arrange the values, identify the relevant operation, and show each calculation so another person can follow your reasoning.</p><div className="example-equation">{lessonInfo.module.number === 5 ? '4, 6, 8  →  (4 + 6 + 8) ÷ 3 = 6' : lessonInfo.module.number === 7 ? '(70 − 60) ÷ 5 = 2' : lessonInfo.module.number === 10 ? 'Σ degrees = 2 × number of edges' : 'Known information  →  Method  →  Check'}</div></div><h3>Pause and reflect</h3><p>Can you explain why the method works, rather than only repeating the steps? Try to describe the idea in your own words before moving to the next activity.</p><div className="reflection-prompt"><strong>Check your understanding</strong><span>Write down one example from everyday life where this mathematical idea could be useful.</span></div></div><div className="lesson-footer"><div className="lesson-completion-state"><span className={isCompleted ? 'completion-check is-done' : 'completion-check'}>{isCompleted ? <Check size={12} /> : '·'}</span><span>{isCompleted ? 'Lesson marked complete' : 'Finished this lesson?'}</span><small>Saved to your account.</small></div><div className="lesson-footer-actions"><Button variant={isCompleted ? 'secondary' : 'primary'} onClick={toggleCompleted} disabled={saving} loading={saving}>{saving ? 'Saving…' : isCompleted ? 'Mark as incomplete' : 'Mark as complete'}</Button>{next ? <Link to={`/student/lessons/${next.id}`} className="btn primary">Next lesson <ArrowRight size={15} /></Link> : <Link to={`/student/modules/${lessonInfo.module.id}`} className="btn primary">Back to module <Check size={15} /></Link>}</div></div></article><aside className="lesson-sidebar"><Panel title="In this module"><div className="lesson-outline">{lessonInfo.module.lessons.map((l, i) => <Link className={`outline-row ${l.id === lessonId ? 'current' : ''}`} to={`/student/lessons/${l.id}`} key={l.id}><span>{String(i + 1).padStart(2, '0')}</span><div><strong>{l.title}</strong><small>{l.duration}</small></div></Link>)}</div></Panel><Panel title="Learning skills"><div className="outline-skills">{lessonInfo.module.skills.map((s) => <span key={s.id}>{s.name}</span>)}</div></Panel></aside></div></>
}

export function AssessmentsPage() {
  const { blueprints, attempts, user, modules } = useApp()
  const studentAttempts = attempts.filter((a) => a.studentId === user?.id)
  const orderedBlueprints = [...blueprints].sort((a, b) => {
    const typeOrder: Record<AssessmentType, number> = { module: 0, midterm: 1, final: 2 }
    const typeDifference = typeOrder[a.type] - typeOrder[b.type]
    if (typeDifference !== 0) return typeDifference
    if (a.type === 'module' && b.type === 'module') {
      const aNumber = modules.find((m) => a.moduleCoverage.includes(m.id))?.number ?? 999
      const bNumber = modules.find((m) => b.moduleCoverage.includes(m.id))?.number ?? 999
      return aNumber - bNumber || a.title.localeCompare(b.title)
    }
    return a.title.localeCompare(b.title)
  })

  return <>
    <PageHeader eyebrow="ASSESSMENT CENTER" title="Assessments" description="Check your understanding through randomized module assessments and configured examinations." />
    <div className="assessment-intro-band">
      <div><span>ASSESSMENT GUIDANCE</span><strong>Answer at least 80% of the items to receive a valid learning-priority report.</strong></div>
      <div className="threshold-mark">80<small>%</small></div>
    </div>
    <div className="assessment-list">
      {orderedBlueprints.map((b) => {
        const recent = studentAttempts.find((a) => a.blueprintId === b.id)
        const coveredModules = b.moduleCoverage
          .map((id) => modules.find((m) => m.id === id))
          .filter((module): module is (typeof modules)[number] => Boolean(module))
          .sort((a, c) => a.number - c.number)
        const primaryModule = coveredModules[0]
        const moduleLine = b.type === 'module' && primaryModule
          ? `Module ${String(primaryModule.number).padStart(2, '0')} · ${primaryModule.title}`
          : `${coveredModules.length} configured modules · ${coveredModules.slice(0, 2).map((m) => `Module ${String(m.number).padStart(2, '0')}`).join(', ')}${coveredModules.length > 2 ? ` +${coveredModules.length - 2} more` : ''}`
        return <div className="assessment-list-row" key={b.id}>
          <div className="assessment-row-content">
            <div className="assessment-row-title"><h3>{b.title}</h3><StatusPill tone={b.active ? 'success' : 'warning'}>{b.active ? 'Available' : 'Unavailable'}</StatusPill></div>
            <p>{moduleLine}</p>
            <div className="assessment-row-meta">{recent && <span><Clock3 size={14} /> Last attempt {formatDate(recent.submittedAt)}</span>}</div>
          </div>
          <div className="assessment-row-action">{recent && <StatusPill tone={recent.status === 'valid' ? 'success' : 'warning'}>{recent.status === 'valid' ? 'Completed' : 'Incomplete'}</StatusPill>}{b.active ? <Link className="btn secondary" to={`/student/assessment/${b.id}/instructions`}>View assessment <ArrowRight size={15} /></Link> : <StatusPill tone="warning">Unavailable</StatusPill>}</div>
        </div>
      })}
    </div>
  </>
}

export function AssessmentInstructionsPage() {
  const { assessmentId } = useParams()
  const { blueprints, startAssessment, modules } = useApp()
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const blueprint = blueprints.find((b) => b.id === assessmentId)
  if (!blueprint) return <PageHeader title="Assessment not found" description="This assessment blueprint is not available." />
  const coverageModules = blueprint.moduleCoverage
    .map((id) => modules.find((m) => m.id === id))
    .filter((module): module is (typeof modules)[number] => Boolean(module))
    .sort((a, b) => a.number - b.number)
  const moduleHeading = blueprint.type === 'module' && coverageModules[0]
    ? `MODULE ${String(coverageModules[0].number).padStart(2, '0')} · ASSESSMENT INSTRUCTIONS`
    : `${blueprint.type.toUpperCase()} · MODULE COVERAGE`
  // Student bootstrap intentionally omits the private question bank and answer keys.
  // Question availability is validated by the server when an attempt is created.
  const canStart = blueprint.active && !starting
  const start = async () => {
    if (!canStart) return
    setStarting(true)
    setError('')
    try {
      const attempt = await startAssessment(blueprint.id)
      navigate(`/student/assessment/${blueprint.id}/take?attempt=${encodeURIComponent(attempt.id)}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start this assessment.')
      setStarting(false)
    }
  }
  return <><BackLink to="/student/assessments" label="Back to assessments" /><PageHeader eyebrow={moduleHeading} title={blueprint.title} description="Review the details before you begin. You can move between questions and revise your answers before submission." /><div className="instructions-layout"><div className="instructions-main"><div className="instructions-hero"><span className="instructions-hero-label">READY WHEN YOU ARE</span><h2>Take your time.<br /><em>Think it through.</em></h2><p>This assessment organizes your responses by primary mathematical skill, helping you understand where review may be useful.</p><div className="instructions-hero-footer"><span><CheckCircle2 size={14} /> Answers can be revised</span></div></div><Panel title="Before you begin" subtitle="A few important points about this assessment."><ul className="instruction-list">{blueprint.instructions.map((instruction, i) => <li key={i}><span>{String(i + 1).padStart(2, '0')}</span>{instruction}</li>)}</ul></Panel>{!blueprint.active && <InfoNote tone="amber">This assessment blueprint is currently inactive and cannot be started by students.</InfoNote>}{error && <InfoNote tone="amber">{error}</InfoNote>}</div><aside className="instructions-aside"><Panel title="Assessment details"><div className="assessment-detail-big">{blueprint.totalItems}<span>questions</span></div><div className="detail-divider" /><div className="assessment-detail-list"><div><span>Assessment type</span><strong>{blueprint.type === 'module' ? 'Module assessment' : blueprint.type === 'midterm' ? 'Midterm examination' : 'Final examination'}</strong></div><div><span>Module coverage</span><strong>{coverageModules.length === 1 ? `Module ${String(coverageModules[0].number).padStart(2, '0')} · ${coverageModules[0].title}` : coverageModules.map((module) => `Module ${String(module.number).padStart(2, '0')}`).join(', ')}</strong></div><div><span>Completion threshold</span><strong>80% answered</strong></div><div><span>Question format</span><strong>Multiple choice & numerical</strong></div></div><Button className="full-width" onClick={start} disabled={!canStart} loading={starting}>{starting ? 'Preparing assessment…' : 'Start assessment'} <ArrowRight size={16} /></Button><p className="aside-caption">Starting creates a new randomized question set on the server and saves the attempt in the database.</p></Panel></aside></div></>
}

export function AssessmentTakePage() {
  const { assessmentId } = useParams()
  const { blueprints, getAttempt, saveResponses, modules } = useApp()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const attemptId = searchParams.get('attempt')
  const blueprint = blueprints.find((b) => b.id === assessmentId)
  const [current, setCurrent] = useState<Awaited<ReturnType<typeof getAttempt>> | null>(null)
  const [responses, setResponses] = useState<Record<string, StudentResponse>>({})
  const [index, setIndex] = useState(0)
  const [showQuestionNav, setShowQuestionNav] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved')
  const latestResponsesRef = useRef<Record<string, StudentResponse>>({})
const savedResponsesRef = useRef<Record<string, StudentResponse>>({})
const saveQueueRef = useRef<Promise<void>>(Promise.resolve())

const enqueueResponsesSave = useCallback((
  snapshot: Record<string, StudentResponse>
) => {
  if (!attemptId) return Promise.resolve()

  const task = saveQueueRef.current.catch(() => undefined).then(async () => {
    const changedResponses = Object.values(snapshot).filter((response) => {
      const saved = savedResponsesRef.current[response.questionId]

      return !saved ||
        saved.value !== response.value ||
        saved.flagged !== response.flagged
    })

    if (changedResponses.length === 0) return

    await saveResponses(attemptId, changedResponses)

    for (const response of changedResponses) {
      savedResponsesRef.current[response.questionId] = { ...response }
    }
  })

  saveQueueRef.current = task
  return task
}, [attemptId, saveResponses])

latestResponsesRef.current = responses

  useEffect(() => {
    let cancelled = false
    if (!attemptId) { navigate('/student/assessments', { replace: true }); return }
    void getAttempt(attemptId).then((attempt) => {
      if (cancelled) return
      if (attempt.blueprintId !== assessmentId || attempt.status !== 'in_progress') {
        navigate('/student/assessments', { replace: true }); return
      }
      const initialResponses = attempt.responses ?? {}

savedResponsesRef.current = Object.fromEntries(
  Object.entries(initialResponses).map(([id, response]) => [
    id,
    { ...response },
  ])
)

latestResponsesRef.current = initialResponses

setCurrent(attempt)
setResponses(initialResponses)
    }).catch((error) => {
      if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Unable to load your attempt.')
    })
    return () => { cancelled = true }
  }, [attemptId, assessmentId, getAttempt, navigate])

  useEffect(() => {
  if (!current || !attemptId) return

  const timer = window.setTimeout(() => {
    setSaveState('saving')

    void enqueueResponsesSave(responses)
      .then(() => setSaveState('saved'))
      .catch(() => setSaveState('error'))
  }, 700)

  return () => window.clearTimeout(timer)
}, [responses, current?.id, attemptId, enqueueResponsesSave])

  if (loadError) return <PageHeader title="Assessment unavailable" description={loadError} />
  if (!blueprint || !current) return <div className="loading-state">Loading your saved assessment…</div>
  const questionList = current.questions
  const question = questionList[index]
  const coveredModules = blueprint.moduleCoverage
    .map((id) => modules.find((module) => module.id === id))
    .filter((module): module is (typeof modules)[number] => Boolean(module))
    .sort((a, b) => a.number - b.number)
  const singleModule = blueprint.type === 'module' ? coveredModules[0] : undefined
  const assessmentModuleLabel = singleModule
    ? `MODULE ${String(singleModule.number).padStart(2, '0')} OF ${String(modules.length).padStart(2, '0')}`
    : `${blueprint.type.toUpperCase()} · ${coveredModules.map((module) => `MODULE ${String(module.number).padStart(2, '0')}`).join(' / ')}`
  if (!question) return <PageHeader title="No questions available" description="The server did not return the question set for this attempt." />
  const saveResponse = (value: string) => setResponses((old) => ({ ...old, [question.id]: { questionId: question.id, value, flagged: old[question.id]?.flagged ?? false } }))
  const toggleFlag = () => setResponses((old) => {
    const existing = old[question.id] ?? { questionId: question.id, value: '', flagged: false }
    return { ...old, [question.id]: { ...existing, flagged: !existing.flagged } }
  })
  const answered = questionList.filter((q) => (responses[q.id]?.value ?? '').trim() !== '').length
  const setQuestion = (i: number) => { setIndex(Math.max(0, Math.min(questionList.length - 1, i))); setShowQuestionNav(false) }
  const nextPage = async () => {
  if (!attemptId) return

  setSaveState('saving')

  try {
    await enqueueResponsesSave(latestResponsesRef.current)

    setSaveState('saved')

    navigate(
      `/student/assessment/${assessmentId}/review?attempt=${encodeURIComponent(current.id)}`
    )
  } catch {
    setSaveState('error')
  }
}
  return (
    <div className="take-assessment-page">
      <header className="assessment-taking-top">
        <div className="assessment-top-left">
          <Link to={`/student/assessment/${assessmentId}/instructions`} className="take-back">
            <ChevronLeft size={16} />
            <span>Assessment details</span>
          </Link>
          <div className="take-title">
            <span className="take-title-kicker">ASSESSMENT IN PROGRESS</span>
            <span className="take-title-module">{assessmentModuleLabel}</span>
            <strong>{blueprint.title}</strong>
            <small>{questionList.length} questions</small>
          </div>
        </div>
        <div className={`take-status ${saveState}`} aria-live="polite">
          <span className="autosave-dot" />
          <span>{saveState === 'saving' ? 'Saving your answer…' : saveState === 'error' ? 'Could not save changes' : 'All changes saved'}</span>
        </div>
      </header>

      <div className="take-layout">
        <main className="question-main">
          <div className="question-meta-row">
            <div className="question-number-label">
              <span className="question-number-prefix">QUESTION</span>
              <strong>{String(index + 1).padStart(2, '0')}</strong>
              <span className="question-number-total">OF {String(questionList.length).padStart(2, '0')}</span>
            </div>
            <div className="question-action-group">
              <button
                type="button"
                onClick={() => setShowQuestionNav((v) => !v)}
                className="mobile-map-button"
                aria-expanded={showQuestionNav}
                aria-controls="mobile-question-navigation"
              >
                <ListChecks size={15} /> Questions
              </button>
              <button
                type="button"
                onClick={toggleFlag}
                className={`flag-button ${responses[question.id]?.flagged ? 'flagged' : ''}`}
                aria-pressed={!!responses[question.id]?.flagged}
              >
                <Flag size={15} fill={responses[question.id]?.flagged ? 'currentColor' : 'none'} />
                {responses[question.id]?.flagged ? 'Marked for review' : 'Mark for review'}
              </button>
            </div>
          </div>

          <div className="question-topic">
            {(() => {
              const questionModule = modules.find((m) => m.id === question.moduleId)
              const questionSkill = modules.flatMap((m) => m.skills).find((skill) => skill.id === question.primarySkillId)
              return <>
                <span className="topic-module"><span className="topic-module-index">MODULE {String(questionModule?.number ?? 0).padStart(2, '0')}</span><strong>{questionModule?.title ?? 'MMW module'}</strong></span>
                <span className="topic-separator" aria-hidden="true">/</span>
                <strong className="topic-skill">{questionSkill?.name ?? 'Mathematical skill'}</strong>
              </>
            })()}
          </div>

          <article className="question-card" key={question.id} aria-labelledby="active-question-title">
            <div className="question-card-head">
              <span className="question-type-label">
                {question.type === 'multiple-choice' ? 'MULTIPLE CHOICE' : 'NUMERICAL RESPONSE'}
              </span>
              <span className="question-card-index">ITEM {String(index + 1).padStart(2, '0')}</span>
            </div>
            <h2 id="active-question-title">{question.prompt}</h2>
            <p className="question-guidance">
              {question.type === 'multiple-choice'
                ? 'Choose the answer that best represents your understanding.'
                : 'Enter your answer as a number. Decimals are accepted where appropriate.'}
            </p>

            {question.type === 'multiple-choice' ? (
              <div className="answer-options" role="group" aria-label="Answer choices">
                {question.choices?.map((choice, i) => {
                  const selected = responses[question.id]?.value === String(i)
                  return (
                    <button
                      type="button"
                      key={i}
                      onClick={() => saveResponse(String(i))}
                      className={`answer-option ${selected ? 'selected' : ''}`}
                      aria-pressed={selected}
                    >
                      <span className="option-letter">{String.fromCharCode(65 + i)}</span>
                      <span className="option-copy">{choice}</span>
                      {selected && <CheckCircle2 size={19} className="option-check" aria-label="Selected" />}
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="numerical-answer">
                <label htmlFor="numerical-answer-input">Your numerical answer</label>
                <div className="numerical-input-wrap">
                  <input
                    id="numerical-answer-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    spellCheck={false}
                    value={responses[question.id]?.value ?? ''}
                    onChange={(event) => {
                      const value = event.target.value
                      // Keep this as a text input (no spinner) while accepting signed decimals only.
                      if (/^-?(?:\d+\.?\d*|\.\d*)?$/.test(value)) saveResponse(value)
                    }}
                    placeholder="Type your answer (e.g. 12.5)"
                    aria-label="Your numerical answer"
                    aria-describedby="numerical-answer-guidance"
                  />
                </div>
                <p id="numerical-answer-guidance">Type your answer using the keyboard. Decimals are accepted. Your response is checked using this question's acceptance settings.</p>
              </div>
            )}

            <div className="question-card-footnote">
              <ShieldCheck size={15} />
              <span>Your response is saved as you move through the assessment. You can revise it before submission.</span>
            </div>
          </article>

          <div className="question-nav-bottom">
            <Button variant="secondary" disabled={index === 0} onClick={() => setQuestion(index - 1)}>
              <ChevronLeft size={16} /> Previous
            </Button>
            <span className="question-nav-position">{String(index + 1).padStart(2, '0')} <i>/</i> {String(questionList.length).padStart(2, '0')}</span>
            {index === questionList.length - 1 ? (
              <Button onClick={nextPage}>Review answers <ArrowRight size={16} /></Button>
            ) : (
              <Button onClick={() => setQuestion(index + 1)}>Next question <ChevronRight size={16} /></Button>
            )}
          </div>
        </main>

        <aside className="question-side">
          <Panel title="Question map">
            <section className="question-map-progress" aria-label="Your assessment progress">
              <div className="question-map-progress-head">
                <div><span className="progress-kicker">YOUR PROGRESS</span><strong>{answered} <span>of {questionList.length} answered</span></strong></div>
                <strong className="progress-percent">{Math.round(answered / questionList.length * 100)}%</strong>
              </div>
              <ProgressBar value={answered / questionList.length * 100} height="medium" />
            </section>
            <div className="question-map-list" role="group" aria-label="Assessment questions">
              {questionList.map((q, i) => {
                const isAnswered = (responses[q.id]?.value ?? '').trim() !== ''
                const isCurrent = i === index
                const isFlagged = !!responses[q.id]?.flagged
                return (
                  <button
                    type="button"
                    key={q.id}
                    className={`question-map-item ${isCurrent ? 'current' : ''} ${isAnswered ? 'answered' : ''} ${isFlagged ? 'flagged' : ''}`}
                    onClick={() => setQuestion(i)}
                    aria-current={isCurrent ? 'step' : undefined}
                    aria-label={`Question ${i + 1}, ${isAnswered ? 'answered' : 'not answered'}${isFlagged ? ', marked for review' : ''}`}
                  >
                    <span className="question-map-index">{String(i + 1).padStart(2, '0')}</span>
                    <span className="question-map-copy"><strong>Question {i + 1}</strong><small>{isFlagged ? 'Marked for review' : isAnswered ? 'Answered' : 'Not answered'}</small></span>
                    <span className={`question-map-status${isAnswered ? ' is-answered' : ''}`}>{isAnswered ? <Check size={15} /> : '—'}</span>
                  </button>
                )
              })}
            </div>
            <Button variant="secondary" className="full-width" onClick={nextPage}>
              Review before submitting <ArrowRight size={15} />
            </Button>
          </Panel>
        </aside>
      </div>

      {showQuestionNav && (
        <div className="mobile-question-overlay" id="mobile-question-navigation" role="dialog" aria-modal="true" aria-label="Question navigator">
          <div className="mobile-question-head">
            <div><span>ASSESSMENT MAP</span><strong>Jump to a question</strong></div>
            <button type="button" onClick={() => setShowQuestionNav(false)} aria-label="Close question navigator"><X size={19} /></button>
          </div>
          <div className="question-map-list mobile-question-map-list">
            {questionList.map((q, i) => {
              const isAnswered = (responses[q.id]?.value ?? '').trim() !== ''
              return <button
                type="button"
                key={q.id}
                className={`question-map-item ${i === index ? 'current' : ''} ${isAnswered ? 'answered' : ''}`}
                onClick={() => setQuestion(i)}
                aria-current={i === index ? 'step' : undefined}
              ><span className="question-map-index">{String(i + 1).padStart(2, '0')}</span><span className="question-map-copy"><strong>Question {i + 1}</strong><small>{isAnswered ? 'Answered' : 'Not answered'}</small></span><span className={`question-map-status${isAnswered ? ' is-answered' : ''}`}>{isAnswered ? <Check size={15} /> : '—'}</span></button>
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export function AssessmentReviewPage() {
  const { assessmentId } = useParams()
  const [searchParams] = useSearchParams()
  const attemptId = searchParams.get('attempt')
  const { getAttempt, submitAssessment } = useApp()
  const navigate = useNavigate()
  const [current, setCurrent] = useState<Awaited<ReturnType<typeof getAttempt>> | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    if (!attemptId) { setError('Your saved attempt could not be found.'); return }
    void getAttempt(attemptId).then((attempt) => {
      if (!cancelled) setCurrent(attempt)
    }).catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load this assessment.') })
    return () => { cancelled = true }
  }, [attemptId, getAttempt])

  if (error) return <PageHeader title="Review unavailable" description={error} />
  if (!current) return <div className="loading-state">Loading your saved responses…</div>
  if (current.blueprintId !== assessmentId) return <PageHeader title="Review unavailable" description="This attempt does not belong to the selected assessment." />
  const questionList = current.questions
  const answered = questionList.filter((q) => (current.responses[q.id]?.value ?? '').trim() !== '').length
  const flagged = questionList.filter((q) => current.responses[q.id]?.flagged).length
  const submit = async () => {
    if (!attemptId) return
    setSubmitting(true); setError('')
    try {
      const attempt = await submitAssessment(attemptId)
      navigate(`/student/assessment/${attempt.id}/results`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit this assessment.')
      setSubmitting(false)
    }
  }
  return <><BackLink to={`/student/assessment/${assessmentId}/take?attempt=${encodeURIComponent(attemptId ?? '')}`} label="Back to assessment" /><PageHeader eyebrow="FINAL CHECK" title="Review your answers" description="Take one last look before submitting. You can return to any question and make changes." /><div className="review-layout"><div className="review-main"><div className="review-summary-grid"><div><span>ANSWERED</span><strong className="review-green">{answered}</strong></div><div><span>UNANSWERED</span><strong className="review-amber">{questionList.length - answered}</strong></div><div><span>FLAGGED</span><strong>{flagged}</strong></div></div><div className="review-question-list">{questionList.map((q, i) => { const value = current.responses[q.id]?.value ?? ''; const hasAnswer = value.trim() !== ''; const flag = current.responses[q.id]?.flagged; return <div className="review-question-row" key={q.id}><span className="review-q-number">{String(i+1).padStart(2, '0')}</span><div className="review-q-copy"><strong>{q.prompt}</strong><small>{q.type === 'multiple-choice' ? (hasAnswer ? q.choices?.[Number(value)] : 'No answer selected') : (hasAnswer ? `Your answer: ${value}` : 'No answer entered')}</small></div><div className="review-q-status">{flag && <span className="flag-mini"><Flag size={13} /> Flagged</span>}<StatusPill tone={hasAnswer ? 'success' : 'warning'}>{hasAnswer ? 'Answered' : 'Unanswered'}</StatusPill></div><Link to={`/student/assessment/${assessmentId}/take?attempt=${encodeURIComponent(attemptId ?? '')}&q=${q.id}`} className="edit-answer" aria-label={`Edit question ${i+1}`}><ArrowUpRight size={15} /></Link></div> })}</div></div><aside className="review-aside"><Panel title="Ready to submit?" subtitle="Submission is final for this attempt."><div className="review-completion"><div className="review-completion-ring"><strong>{Math.round(answered / questionList.length * 100)}%</strong><small>complete</small></div><div><strong>{answered} of {questionList.length}</strong><span>questions answered</span></div></div><div className="review-threshold"><span>Minimum for priority ranking</span><strong>80%</strong></div><ProgressBar value={answered / questionList.length * 100} /><p className="review-threshold-note">{answered / questionList.length >= 0.8 ? 'Your attempt meets the completion threshold.' : `You need ${Math.ceil(questionList.length * .8) - answered} more answered items to reach the threshold.`}</p>{error && <div className="login-error">{error}</div>}<Button className="full-width" onClick={() => setConfirmOpen(true)} disabled={submitting}>{submitting ? 'Submitting…' : 'Submit assessment'} <ArrowRight size={16} /></Button></Panel></aside></div>{confirmOpen && <div className="modal-scrim"><div className="confirm-modal"><div className="modal-icon"><FileCheck2 size={23} /></div><h2>Submit this assessment?</h2><p>You have answered {answered} of {questionList.length} questions. Once submitted, your responses for this attempt cannot be changed.</p><div className="modal-actions"><Button variant="secondary" onClick={() => setConfirmOpen(false)}>Keep reviewing</Button><Button onClick={submit} disabled={submitting} loading={submitting}>Confirm submission <ArrowRight size={15} /></Button></div></div></div>}</>
}

export function AssessmentResultsPage() {
  const { assessmentId } = useParams()
  const { attempts, resources, user, modules } = useApp()
  const attempt = attempts.find((item) => item.id === assessmentId)
  if (!attempt || attempt.studentId !== user?.id) {
    return <PageHeader title="Result not found" description="There is no saved result for this assessment in your account." />
  }

  const ordered = mergeSort(
    attempt.skillResults.filter((skill) => skill.errorRate !== null),
    compareSkillPriority,
  )
  const notAssessed = attempt.skillResults.filter((skill) => skill.errorRate === null)
  const reportRows = [...ordered, ...notAssessed]
  const resourceCount = resources.filter((resource) => ordered.some((skill) => skill.skillId === resource.skillId) && resource.active).length
  const highestPriority = ordered[0]
  const focusResources = highestPriority
    ? resources.filter((resource) => resource.active && resource.skillId === highestPriority.skillId).slice(0, 2)
    : []
  const labelFor = (skill: SkillResult) => {
    if (skill.errorRate === null) return 'Not assessed'
    if (skill.rank === 1) return 'Highest observed error rate'
    if (skill.errorRate >= 40) return 'Review recommended'
    return 'Lower observed error rate'
  }
  const toneFor = (rate: number | null) => rate === null ? 'unassessed' : rate >= 60 ? 'high' : rate >= 30 ? 'moderate' : 'lower'

  return (
    <div className="report-page">
      <PageHeader
        eyebrow="ASSESSMENT REPORT"
        title="Your learning priorities"
        description={`${attempt.assessmentTitle} · Submitted ${formatDate(attempt.submittedAt)}`}
        action={<Link to="/student/assessments" className="btn secondary"><ClipboardCheck size={15} /> Assessments</Link>}
      />

      <div className="report-status-line">
        <StatusPill tone={attempt.status === 'valid' ? 'success' : 'warning'}>
          {attempt.status === 'valid' ? 'Valid attempt' : 'Incomplete · not eligible for ranking'}
        </StatusPill>
        <span>{getAttemptStatusMessage(attempt)}</span>
      </div>

      <section className="report-overview-grid" aria-label="Assessment summary">
        <div className="report-score-card">
          <div className="report-card-heading">
            <span>ATTEMPT SUMMARY</span>
            <span className="report-card-context">{attempt.questionIds.length} questions</span>
          </div>
          <div className="report-score-main">
            <strong>{attempt.overallScore.toFixed(0)}<small>%</small></strong>
            <div>
              <b>Overall item score</b>
              <span>A summary of your responses in this attempt.</span>
            </div>
          </div>
          <div className="report-response-breakdown">
            <div><i className="response-marker correct" /><span>Correct</span><strong>{attempt.correctCount}</strong></div>
            <div><i className="response-marker incorrect" /><span>Incorrect</span><strong>{attempt.incorrectCount}</strong></div>
            <div><i className="response-marker unanswered" /><span>Unanswered</span><strong>{attempt.unansweredCount}</strong></div>
          </div>
        </div>

        <div className="report-completion-card">
          <div className="report-card-heading"><span>COMPLETION</span><span className="completion-required">80% required for ranking</span></div>
          <div className="report-completion-value"><strong>{attempt.completionRate.toFixed(0)}%</strong><span>{attempt.answeredCount} of {attempt.questionIds.length} answered</span></div>
          <div className="report-progress-track" role="progressbar" aria-label="Assessment completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={attempt.completionRate}>
            <span style={{ width: `${Math.max(0, Math.min(100, attempt.completionRate))}%` }} />
          </div>
          <p>{attempt.status === 'valid' ? 'This attempt meets the minimum completion requirement for a learning-priority report.' : `Answer at least ${Math.ceil(attempt.questionIds.length * .8)} questions in a future attempt to qualify for ranking.`}</p>
        </div>
      </section>

      {attempt.status === 'valid' ? (
        <>
          <section className="report-focus-section" aria-labelledby="report-focus-title">
            <div className="report-section-heading">
              <div>
                <span className="report-section-kicker">A USEFUL PLACE TO BEGIN</span>
                <h2 id="report-focus-title">Start with the skill that needs the most review.</h2>
                <p>Rankings describe your responses in this attempt. They are a guide for choosing what to revisit.</p>
              </div>
              <span className="report-record-count">{attempt.skillResults.length} skill records</span>
            </div>

            {highestPriority ? (
              <div className="report-focus-card">
                <div className="report-focus-rank">01 <span>TOP PRIORITY</span></div>
                <div className="report-focus-copy">
                  <span>{modules.find((module) => module.id === highestPriority.moduleId)?.title}</span>
                  <h3>{highestPriority.skillName}</h3>
                  <p>{highestPriority.incorrect} incorrect responses out of {highestPriority.answered} answered questions for this skill.</p>
                  {focusResources.length > 0 && (
                    <div className="report-focus-resources">
                      <span>RELATED MATERIALS</span>
                      {focusResources.map((resource) => (
                        <Link to={`/student/resources?skill=${resource.skillId}`} key={resource.id}>{resource.title} <ArrowUpRight size={13} /></Link>
                      ))}
                    </div>
                  )}
                </div>
                <div className={`report-focus-rate ${toneFor(highestPriority.errorRate)}`}>
                  <strong>{highestPriority.errorRate?.toFixed(1)}%</strong>
                  <span>observed error rate</span>
                </div>
              </div>
            ) : (
              <div className="report-focus-card report-focus-empty">
                <div className="report-focus-copy"><h3>No skills were assessed</h3><p>This attempt has no answered questions available for skill-level ranking.</p></div>
              </div>
            )}
          </section>

          <section className="report-skills-section" aria-labelledby="report-skills-title">
            <div className="report-section-heading compact">
              <div>
                <span className="report-section-kicker">SKILL-BY-SKILL BREAKDOWN</span>
                <h2 id="report-skills-title">Your complete report</h2>
                <p>Highest observed error rates appear first. Equal rates share the same rank.</p>
              </div>
              <span className="report-record-count">{ordered.length} ranked · {notAssessed.length} not assessed</span>
            </div>

            <div className="report-skill-list">
              {reportRows.map((skill) => {
                const moduleTitle = modules.find((module) => module.id === skill.moduleId)?.title ?? 'MMW module'
                const skillResources = resources.filter((resource) => resource.active && resource.skillId === skill.skillId)
                const tone = toneFor(skill.errorRate)
                return (
                  <article className={`report-skill-row ${tone}`} key={skill.skillId}>
                    <div className="report-skill-rank">{skill.rank ? `#${String(skill.rank).padStart(2, '0')}` : '—'}</div>
                    <div className="report-skill-main">
                      <div className="report-skill-heading">
                        <div><h3>{skill.skillName}</h3><span>{moduleTitle}</span></div>
                        {skill.errorRate === null
                          ? <StatusPill>Not Assessed</StatusPill>
                          : <div className="report-skill-rate"><strong>{skill.errorRate.toFixed(1)}%</strong><span>{labelFor(skill)}</span></div>}
                      </div>
                      {skill.errorRate !== null ? (
                        <div className="report-skill-track" role="progressbar" aria-label={`${skill.skillName} error rate`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={skill.errorRate}>
                          <span style={{ width: `${Math.max(0, Math.min(100, skill.errorRate))}%` }} />
                        </div>
                      ) : <div className="report-not-assessed-note">No answered questions for this skill in this attempt.</div>}
                      <div className="report-skill-counts">
                        <span><i className="response-marker correct" /> {skill.correct} correct</span>
                        <span><i className="response-marker incorrect" /> {skill.incorrect} incorrect</span>
                        <span><i className="response-marker unanswered" /> {skill.unanswered} unanswered</span>
                        <span className="report-answered-count">{skill.answered} answered</span>
                      </div>
                      {skillResources.length > 0 && (
                        <div className="report-skill-resource">
                          <span>Review resources</span>
                          <Link to={`/student/resources?skill=${skill.skillId}`}>{skillResources.length} available <ArrowUpRight size={13} /></Link>
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>

          <div className="report-resource-footer">
            <div className="report-resource-symbol"><Library size={22} /></div>
            <div>
              <span>YOUR NEXT STUDY STEP</span>
              <h3>Turn these observations into a review plan.</h3>
              <p>{resourceCount} active learning resources are linked to the skills in this report.</p>
            </div>
            <Link to={`/student/resources?skills=${ordered.map((skill) => skill.skillId).join(',')}`} className="btn primary">Explore learning resources <ArrowRight size={16} /></Link>
          </div>
        </>
      ) : (
        <div className="incomplete-result">
          <div className="incomplete-icon"><CircleHelp size={25} /></div>
          <div>
            <h2>Learning priorities are not available for this attempt.</h2>
            <p>At least 80% of the administered questions must be answered. This attempt has been saved to your history, but no official priority ranking was generated.</p>
            <Link to={`/student/assessment/${attempt.blueprintId}/instructions`} className="btn primary">Retake assessment <RotateCcw size={15} /></Link>
          </div>
        </div>
      )}
    </div>
  )
}

export function LearningPrioritiesPage() {
  const { attempts, user, resources, modules } = useApp()
  const latest = latestValidAttempt(attempts, user?.id ?? '')
  const reportResults = latest
    ? [...mergeSort(latest.skillResults.filter((skill) => skill.errorRate !== null), compareSkillPriority), ...latest.skillResults.filter((skill) => skill.errorRate === null)]
    : []
  if (!latest) {
    return <>
      <PageHeader eyebrow="YOUR PERFORMANCE" title="Learning priorities" description="Use your assessment results to decide which mathematical skills to revisit." />
      <EmptyState title="No valid assessment report yet" description="Complete at least 80% of a module assessment, Midterm, or Final examination to generate skill-level learning priorities." icon={Target} action={<Link to="/student/assessments" className="btn primary">Go to assessments <ArrowRight size={15} /></Link>} />
    </>
  }
  return (
    <div className="learning-priority-page">
      <PageHeader eyebrow="YOUR PERFORMANCE" title="Learning priorities" description="A view of the mathematical skills that may benefit from further review." action={<Link to="/student/history" className="btn secondary">Assessment history <ArrowRight size={15} /></Link>} />
      <div className="priority-page-intro"><span className="report-section-kicker">ORDERED BY OBSERVED ERROR RATE</span><h2>What to review next</h2></div>
      <div className="report-skill-list priority-page-list">
        {reportResults.map((skill) => {
          const tone = skill.errorRate === null ? 'unassessed' : skill.errorRate >= 60 ? 'high' : skill.errorRate >= 30 ? 'moderate' : 'lower'
          const skillResources = resources.filter((resource) => resource.active && resource.skillId === skill.skillId)
          return (
            <article className={`report-skill-row ${tone}`} key={skill.skillId}>
              <div className="report-skill-rank">{skill.rank ? `#${String(skill.rank).padStart(2, '0')}` : '—'}</div>
              <div className="report-skill-main">
                <div className="report-skill-heading">
                  <div><h3>{skill.skillName}</h3><span>{modules.find((module) => module.id === skill.moduleId)?.title}</span></div>
                  {skill.errorRate === null ? <StatusPill>Not Assessed</StatusPill> : <div className="report-skill-rate"><strong>{skill.errorRate.toFixed(1)}%</strong><span>{skill.rank === 1 ? 'Highest observed error rate' : skill.errorRate >= 40 ? 'Review recommended' : 'Lower observed error rate'}</span></div>}
                </div>
                {skill.errorRate !== null
                  ? <div className="report-skill-track" role="progressbar" aria-label={`${skill.skillName} error rate`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={skill.errorRate}><span style={{ width: `${Math.max(0, Math.min(100, skill.errorRate))}%` }} /></div>
                  : <div className="report-not-assessed-note">No answered questions for this skill in this attempt.</div>}
                <div className="report-skill-counts">
                  <span><i className="response-marker correct" /> {skill.correct} correct</span>
                  <span><i className="response-marker incorrect" /> {skill.incorrect} incorrect</span>
                  <span><i className="response-marker unanswered" /> {skill.unanswered} unanswered</span>
                  <span className="report-answered-count">{skill.answered} answered</span>
                </div>
                {skillResources.length > 0 && <div className="report-skill-resource"><span>Review resources</span><Link to={`/student/resources?skill=${skill.skillId}`}>{skillResources.length} available <ArrowUpRight size={13} /></Link></div>}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

export function ResourcesPage() {
  const { resources, modules } = useApp()
  const params = new URLSearchParams(location.search)
  const initialModule = params.get('module') ?? ''
  const initialSkill = params.get('skill') ?? ''
  const initialSkills = (params.get('skills') ?? '').split(',').filter(Boolean)
  const [searchTerm, setSearchTerm] = useState('')
  const [moduleFilter, setModuleFilter] = useState(initialModule)
  const [typeFilter, setTypeFilter] = useState('All types')
  const filtered = resources.filter((r) => r.active && (!moduleFilter || r.moduleId === moduleFilter) && (!initialSkill && initialSkills.length === 0 || r.skillId === initialSkill || initialSkills.includes(r.skillId)) && (typeFilter === 'All types' || r.type === typeFilter) && `${r.title} ${r.description} ${r.publisher}`.toLowerCase().includes(searchTerm.toLowerCase()))
  return <><PageHeader eyebrow="CURATED LEARNING MATERIALS" title="Learning resources" description="A focused library of lessons, worked examples, and practice activities connected to MMW skills." /><div className="resource-toolbar"><label className="search-field"><Search size={17} /><input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search learning resources" /></label><select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}><option value="">All modules</option>{modules.map((m) => <option key={m.id} value={m.id}>[W{m.number}] · {m.title}</option>)}</select><select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}><option>All types</option>{['Lesson','Article','Video','Worked example','Practice exercise'].map((t) => <option key={t}>{t}</option>)}</select></div><div className="resource-results-count">{filtered.length} curated resources</div><div className="resources-grid">{filtered.map((r, i) => { const module = modules.find((m) => m.id === r.moduleId)!; const skill = module.skills.find((s) => s.id === r.skillId)!; return <div className="resource-card" key={r.id}><div className={`resource-card-cover ${module.color}`}><span>{r.type.toUpperCase()}</span><strong>{String(module.number).padStart(2, '0')}</strong><div className="resource-cover-lines" /></div><div className="resource-card-body"><span className="resource-module-label">{module.title}</span><h3>{r.title}</h3><p>{r.description}</p><div className="resource-skill-label"><Target size={13} /> {skill.name}</div><div className="resource-card-foot"><span>{r.publisher}</span><ResourceLink href={r.url}>Open resource</ResourceLink></div></div></div> })}</div>{filtered.length === 0 && <EmptyState title="No resources match these filters" description="Try a different search term or remove one of the selected filters." icon={Search} />}</>
}

export function AssessmentHistoryPage() {
  const { attempts, user, blueprints } = useApp()
  const own = attempts.filter((a) => a.studentId === user?.id)
  return <><PageHeader eyebrow="YOUR ACTIVITY" title="Assessment history" /><div className="history-overview"><div><span>TOTAL ATTEMPTS</span><strong>{own.length}</strong></div><div><span>VALID ATTEMPTS</span><strong>{own.filter((a) => a.status === 'valid').length}</strong></div><div><span>INCOMPLETE ATTEMPTS</span><strong>{own.filter((a) => a.status === 'incomplete').length}</strong></div></div>{own.length ? <div className="history-table-wrap"><table className="data-table"><thead><tr><th>ASSESSMENT</th><th>DATE SUBMITTED</th><th>ANSWERED</th><th>OVERALL SCORE</th><th>STATUS</th><th /></tr></thead><tbody>{own.map((a) => <tr key={a.id}><td><strong>{a.assessmentTitle}</strong><small>{a.assessmentType.toUpperCase()} · {a.questionIds.length} items</small></td><td>{formatDate(a.submittedAt)}</td><td>{a.answeredCount}/{a.questionIds.length}</td><td><strong>{a.overallScore.toFixed(0)}%</strong></td><td><StatusPill tone={a.status === 'valid' ? 'success' : 'warning'}>{a.status === 'valid' ? 'Valid' : 'Incomplete'}</StatusPill></td><td><Link to={`/student/assessment/${a.id}/results`} className="table-link">View report <ArrowUpRight size={14} /></Link></td></tr>)}</tbody></table></div> : <EmptyState title="No assessment attempts yet" description="Once you complete an assessment, your attempt history and result reports will be available here." icon={Activity} action={<Link to="/student/assessments" className="btn primary">Find an assessment <ArrowRight size={15} /></Link>} />}</>
}

export function StudentTutoringPage() {
  const { user, tutoringSessions, tutorAssignments } = useApp()
  const sessions = tutoringSessions.filter((session) => session.studentId === user?.id)
  const assignment = tutorAssignments.find((item) => item.studentId === user?.id)
  const assignedTutor = assignment?.tutor ?? sessions.find((session) => session.tutor)?.tutor
  return <><PageHeader eyebrow="PEER LEARNING SUPPORT" title="Peer tutoring" description="View your administrator-configured peer tutor assignment and scheduled learning sessions." />
    <div className="tutoring-summary"><div className="tutor-profile-large"><span className="tutor-avatar large">{assignedTutor?.initials ?? '—'}</span><div><span>YOUR ASSIGNED PEER TUTOR</span><h2>{assignedTutor?.name ?? 'No tutor assigned yet'}</h2><p>{assignedTutor ? assignedTutor.email : 'Your tutor assignment will appear here when an administrator configures it.'}</p></div></div></div>
    <SectionHeading title="Session schedule" subtitle="Your scheduled and completed peer learning sessions." />
    {sessions.length ? <div className="session-list">{sessions.map((session) => <div className="session-row" key={session.id}><div className="session-date"><strong>{new Date(`${session.date}T00:00:00`).getDate()}</strong><span>{new Date(`${session.date}T00:00:00`).toLocaleDateString('en-PH', { month: 'short' }).toUpperCase()}</span></div><div className="session-info"><strong>{session.title}</strong><span><CalendarDays size={14} /> {formatDate(session.date)} · {session.time}</span><small>{session.mode} session · {assignedTutor?.name ?? session.tutor?.name ?? 'Assigned tutor'}</small>{session.notes && <p>{session.notes}</p>}</div><StatusPill tone={session.status === 'Scheduled' ? 'success' : session.status === 'Completed' ? 'neutral' : 'warning'}>{session.status}</StatusPill></div>)}</div> : <EmptyState title="No tutoring sessions" description={assignedTutor ? 'Your tutor has not scheduled a session yet.' : 'There is no tutor assignment or session associated with your account yet.'} icon={Users} />}
  </>
}

export function StudentProfilePage() {
  const { user, updateStudentNumber } = useApp()
  const [studentNumber, setStudentNumber] = useState('')
  const [savingId, setSavingId] = useState(false)
  const [idError, setIdError] = useState('')
  const [idNotice, setIdNotice] = useState('')
  const submitStudentNumber = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setIdError(''); setIdNotice('')
    const normalized = studentNumber.trim().toUpperCase()
    if (!/^PDM-\d{4}-\d{4}$/.test(normalized)) { setIdError('Use the format PDM-2021-0036.'); return }
    setSavingId(true)
    try { await updateStudentNumber(normalized); setStudentNumber(''); setIdNotice('Your Student ID has been saved.') }
    catch (error) { setIdError(error instanceof Error ? error.message : 'Unable to save your Student ID.') }
    finally { setSavingId(false) }
  }
  return <div className="profile-page"><PageHeader eyebrow="ACCOUNT SETTINGS" title="My profile" /><div className={`profile-layout ${user?.studentNumber ? 'profile-layout-single' : ''}`}><div className="profile-card"><div className="profile-cover" /><div className="profile-person"><span className="profile-avatar xl">{user?.initials}</span><div><h2>{user?.name}</h2><span>Student · {user?.yearLevel ?? 'Year level not set'}</span></div></div><div className="profile-fields"><div><span>STUDENT ID</span><strong>{user?.studentNumber ?? 'Not recorded'}</strong></div><div><span>EMAIL ADDRESS</span><strong>{user?.email}</strong></div><div><span>PROGRAM</span><strong>{user?.course ?? 'Not specified'}</strong></div><div><span>COURSE</span><strong>Mathematics in the Modern World</strong></div><div><span>ACCOUNT TYPE</span><strong>Registered SkillBridge account</strong></div></div></div>{!user?.studentNumber && <div className="profile-side"><Panel title="Add your Student ID" subtitle="For accounts created before Student ID became required, enter your official PDM number once."><form className="editor-form" onSubmit={submitStudentNumber}><label className="field-label" htmlFor="profile-student-number">Student ID number</label><div className="login-input-wrap"><IdCard size={17} /><input id="profile-student-number" value={studentNumber} onChange={(event) => setStudentNumber(event.target.value.toUpperCase())} placeholder="PDM-2021-0036" required minLength={13} maxLength={13} pattern="^PDM-[0-9]{4}-[0-9]{4}$" /></div>{idError && <div className="login-error" role="alert">{idError}</div>}{idNotice && <div className="login-success" role="status">{idNotice}</div>}<Button type="submit" disabled={savingId} loading={savingId}>{savingId ? 'Saving…' : 'Save Student ID'}</Button></form></Panel></div>}</div><PasswordChangePanel /></div>
}
