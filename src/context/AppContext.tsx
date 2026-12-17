import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AssessmentAttempt, AssessmentBlueprint, Question, Resource, User, Module, StudentResponse, TutoringSession, Skill } from '../types'
import { apiRequest } from '../lib/api'

interface BootstrapPayload {
  modules: Module[]
  blueprints: AssessmentBlueprint[]
  resources: Resource[]
  questions: Question[]
  attempts: AssessmentAttempt[]
  users: (User & { isActive?: boolean })[]
  tutoringSessions: (TutoringSession & { student?: User; tutor?: User })[]
  tutorAssignments: { id: string; tutorId: string; studentId: string; tutor: User; student: User }[]
}

type LearnerQuestion = Omit<Question, 'correctAnswer' | 'explanation'>

interface ActiveAssessment {
  id: string
  blueprintId: string
  studentId: string
  assessmentTitle: string
  questionIds: string[]
  questions: LearnerQuestion[]
  responses: Record<string, StudentResponse>
  createdAt: string
}

interface AppContextValue {
  user: User | null
  loading: boolean
  apiError: string
  modules: Module[]
  attempts: AssessmentAttempt[]
  addAttempt: (attempt: AssessmentAttempt) => void
  blueprints: AssessmentBlueprint[]
  setBlueprints: (items: AssessmentBlueprint[]) => Promise<void>
  questions: Question[]
  setQuestions: (items: Question[]) => Promise<void>
  resources: Resource[]
  setResources: (items: Resource[]) => Promise<void>
  users: (User & { isActive?: boolean })[]
  tutoringSessions: (TutoringSession & { student?: User; tutor?: User })[]
  tutorAssignments: { id: string; tutorId: string; studentId: string; tutor: User; student: User }[]
  completedLessonIds: string[]
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  startAssessment: (blueprintId: string) => Promise<ActiveAssessment>
  getAttempt: (attemptId: string) => Promise<ActiveAssessment & Partial<Omit<AssessmentAttempt, 'status'>> & { status?: 'in_progress' | AssessmentAttempt['status'] }>
  saveResponses: (attemptId: string, responses: StudentResponse[]) => Promise<void>
  submitAssessment: (attemptId: string) => Promise<AssessmentAttempt>
  setLessonCompleted: (lessonId: string, completed: boolean) => Promise<void>
  createUser: (data: { name: string; email: string; role: string; password: string; studentNumber?: string; course?: string; yearLevel?: string }) => Promise<User>
  updateAdminUser: (id: string, data: { name: string; email: string; studentNumber?: string; course?: string; yearLevel?: string }) => Promise<User>
  searchLearners: (query: string) => Promise<Pick<User, 'id' | 'name' | 'studentNumber' | 'course' | 'yearLevel' | 'initials'>[]>
  addLearnerToMyList: (studentId: string) => Promise<void>
  updateStudentNumber: (studentNumber: string) => Promise<void>
  setUserStatus: (id: string, isActive: boolean) => Promise<void>
  createTutorAssignment: (tutorId: string, studentId: string) => Promise<void>
  createTutoringSession: (data: { tutorId: string; studentId: string; title: string; date: string; time: string; mode: 'Online' | 'In person'; notes?: string }) => Promise<void>
  updateTutoringSessionStatus: (sessionId: string, status: TutoringSession['status']) => Promise<void>
  saveModules: (items: Module[]) => Promise<void>
  saveSkills: (items: Skill[]) => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  resetDemo: () => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [apiError, setApiError] = useState('')
  const [modules, setModules] = useState<Module[]>([])
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([])
  const [blueprints, setBlueprintsState] = useState<AssessmentBlueprint[]>([])
  const [questions, setQuestionsState] = useState<Question[]>([])
  const [resources, setResourcesState] = useState<Resource[]>([])
  const [users, setUsers] = useState<(User & { isActive?: boolean })[]>([])
  const [tutoringSessions, setTutoringSessions] = useState<(TutoringSession & { student?: User; tutor?: User })[]>([])
  const [tutorAssignments, setTutorAssignments] = useState<BootstrapPayload['tutorAssignments']>([])
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([])

  useEffect(() => {
    const expireSession = () => {
      setUser(null)
      setAttempts([]); setModules([]); setBlueprintsState([]); setQuestionsState([])
      setResourcesState([]); setUsers([]); setTutoringSessions([]); setTutorAssignments([]); setCompletedLessonIds([])
      setApiError('Your session has expired. Please sign in again.')
    }
    window.addEventListener('skillbridge:session-expired', expireSession)
    return () => window.removeEventListener('skillbridge:session-expired', expireSession)
  }, [])

  const loadBootstrap = useCallback(async () => {
    const data = await apiRequest<BootstrapPayload>('/api/bootstrap')
    setModules(data.modules)
    setAttempts(data.attempts)
    setBlueprintsState(data.blueprints)
    setQuestionsState(data.questions)
    setResourcesState(data.resources)
    setUsers(data.users)
    setTutoringSessions(data.tutoringSessions)
    setTutorAssignments(data.tutorAssignments)
    if (data.modules.length) setApiError('')
    const progress = await apiRequest<{ completedLessonIds: string[] }>('/api/lesson-progress').catch(() => ({ completedLessonIds: [] }))
    setCompletedLessonIds(progress.completedLessonIds)
  }, [])

  const refresh = useCallback(async () => {
    if (!user) return
    try {
      await loadBootstrap()
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Unable to load application data.')
      throw error
    }
  }, [loadBootstrap, user])

  useEffect(() => {
    let active = true
    const initialize = async () => {
      try {
        const session = await apiRequest<{ user: User }>('/api/auth/me')
        if (!active) return
        setUser(session.user)
        try {
          const bootstrap = await apiRequest<BootstrapPayload>('/api/bootstrap')
          if (!active) return
          setModules(bootstrap.modules)
          setAttempts(bootstrap.attempts)
          setBlueprintsState(bootstrap.blueprints)
          setQuestionsState(bootstrap.questions)
          setResourcesState(bootstrap.resources)
          setUsers(bootstrap.users)
          setTutoringSessions(bootstrap.tutoringSessions)
          setTutorAssignments(bootstrap.tutorAssignments)
          const progress = await apiRequest<{ completedLessonIds: string[] }>('/api/lesson-progress').catch(() => ({ completedLessonIds: [] }))
          if (active) setCompletedLessonIds(progress.completedLessonIds)
        } catch (error) {
          if (active) setApiError(error instanceof Error ? error.message : 'Your session is valid, but application data could not be loaded.')
        }
      } catch (error) {
        if (active) {
          setUser(null)
          if (!(error instanceof Error && 'status' in error && error.status === 401)) setApiError(error instanceof Error ? error.message : 'Cannot connect to the SkillBridge API.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void initialize()
    return () => { active = false }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    setApiError('')
    const result = await apiRequest<{ user: User }>('/api/auth/login', {
      method: 'POST', body: JSON.stringify({ email, password }),
    })
    setUser(result.user)
    setLoading(true)
    try {
      const data = await apiRequest<BootstrapPayload>('/api/bootstrap')
      setModules(data.modules); setAttempts(data.attempts); setBlueprintsState(data.blueprints)
      setQuestionsState(data.questions); setResourcesState(data.resources); setUsers(data.users)
      setTutoringSessions(data.tutoringSessions); setTutorAssignments(data.tutorAssignments)
      const progress = await apiRequest<{ completedLessonIds: string[] }>('/api/lesson-progress').catch(() => ({ completedLessonIds: [] }))
      setCompletedLessonIds(progress.completedLessonIds)
    } catch (error) {
      await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined)
      setUser(null)
      setApiError(error instanceof Error ? error.message : 'Could not load the account workspace.')
      throw error
    } finally { setLoading(false) }
    return result.user
  }, [])

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined)
    setUser(null); setAttempts([]); setModules([]); setBlueprintsState([]); setQuestionsState([])
    setResourcesState([]); setUsers([]); setTutoringSessions([]); setTutorAssignments([]); setCompletedLessonIds([])
  }, [])

  const setBlueprints = useCallback(async (items: AssessmentBlueprint[]) => {
    setApiError('')
    try {
      await apiRequest('/api/admin/blueprints', { method: 'PUT', body: JSON.stringify({ blueprints: items }) })
      setBlueprintsState(items)
    } catch (error) { setApiError(error instanceof Error ? error.message : 'Unable to save assessment blueprints.'); throw error }
  }, [])

  const setQuestions = useCallback(async (items: Question[]) => {
    setApiError('')
    try {
      await apiRequest('/api/admin/questions', { method: 'PUT', body: JSON.stringify({ questions: items }) })
      setQuestionsState(items)
    } catch (error) { setApiError(error instanceof Error ? error.message : 'Unable to save question bank.'); throw error }
  }, [])

  const setResources = useCallback(async (items: Resource[]) => {
    setApiError('')
    try {
      await apiRequest('/api/admin/resources', { method: 'PUT', body: JSON.stringify({ resources: items }) })
      setResourcesState(items)
    } catch (error) { setApiError(error instanceof Error ? error.message : 'Unable to save learning resources.'); throw error }
  }, [])

  const startAssessment = useCallback(async (blueprintId: string) => {
    const data = await apiRequest<{ attempt: ActiveAssessment }>('/api/attempts/start', {
      method: 'POST', body: JSON.stringify({ blueprintId }),
    })
    return data.attempt
  }, [])

  const getAttempt = useCallback(async (attemptId: string) => {
    const data = await apiRequest<{ attempt: ActiveAssessment & Partial<Omit<AssessmentAttempt, 'status'>> & { status?: 'in_progress' | AssessmentAttempt['status'] } }>(`/api/attempts/${attemptId}`)
    return data.attempt
  }, [])

  const saveResponses = useCallback(async (attemptId: string, responses: StudentResponse[]) => {
    await apiRequest(`/api/attempts/${attemptId}/responses`, {
      method: 'PUT', body: JSON.stringify({ responses }),
    })
  }, [])

  const submitAssessment = useCallback(async (attemptId: string) => {
    const data = await apiRequest<{ attempt: AssessmentAttempt }>(`/api/attempts/${attemptId}/submit`, { method: 'POST' })
    setAttempts((current) => [data.attempt, ...current.filter((item) => item.id !== data.attempt.id)])
    return data.attempt
  }, [])

  const setLessonCompleted = useCallback(async (lessonId: string, completed: boolean) => {
    await apiRequest(`/api/lesson-progress/${encodeURIComponent(lessonId)}`, { method: 'PUT', body: JSON.stringify({ completed }) })
    setCompletedLessonIds((current) => completed ? [...new Set([...current, lessonId])] : current.filter((id) => id !== lessonId))
  }, [])

  const createUser = useCallback(async (data: { name: string; email: string; role: string; password: string; studentNumber?: string; course?: string; yearLevel?: string }) => {
    const result = await apiRequest<{ user: User }>('/api/admin/users', { method: 'POST', body: JSON.stringify(data) })
    setUsers((current) => [result.user, ...current])
    return result.user
  }, [])

  const updateAdminUser = useCallback(async (id: string, data: { name: string; email: string; studentNumber?: string; course?: string; yearLevel?: string }) => {
    const result = await apiRequest<{ user: User & { isActive?: boolean } }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
    setUsers((current) => current.map((item) => item.id === id ? result.user : item))
    setUser((current) => current?.id === id ? result.user : current)
    return result.user
  }, [])

  const searchLearners = useCallback(async (query: string) => {
    const result = await apiRequest<{ students: Pick<User, 'id' | 'name' | 'studentNumber' | 'course' | 'yearLevel' | 'initials'>[] }>(`/api/learners/search?q=${encodeURIComponent(query)}`)
    return result.students
  }, [])

  const addLearnerToMyList = useCallback(async (studentId: string) => {
    await apiRequest('/api/learners/assign', { method: 'POST', body: JSON.stringify({ studentId }) })
    await loadBootstrap()
  }, [loadBootstrap])

  const updateStudentNumber = useCallback(async (studentNumber: string) => {
    const result = await apiRequest<{ user: User }>('/api/student/student-number', { method: 'PATCH', body: JSON.stringify({ studentNumber }) })
    setUser(result.user)
  }, [])

  const setUserStatus = useCallback(async (id: string, isActive: boolean) => {
    await apiRequest(`/api/admin/users/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ isActive }) })
    setUsers((current) => current.map((item) => item.id === id ? { ...item, isActive } : item))
  }, [])

  const createTutorAssignment = useCallback(async (tutorId: string, studentId: string) => {
    await apiRequest('/api/tutoring/assignments', { method: 'POST', body: JSON.stringify({ tutorId, studentId }) })
    const data = await apiRequest<{ assignments: BootstrapPayload['tutorAssignments'] }>('/api/tutoring/assignments')
    setTutorAssignments(data.assignments)
  }, [])

  const createTutoringSession = useCallback(async (data: { tutorId: string; studentId: string; title: string; date: string; time: string; mode: 'Online' | 'In person'; notes?: string }) => {
    await apiRequest('/api/tutoring/sessions', { method: 'POST', body: JSON.stringify(data) })
    await loadBootstrap()
  }, [loadBootstrap])

  const updateTutoringSessionStatus = useCallback(async (sessionId: string, status: TutoringSession['status']) => {
    await apiRequest(`/api/tutoring/sessions/${encodeURIComponent(sessionId)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
    await loadBootstrap()
  }, [loadBootstrap])

  const saveModules = useCallback(async (items: Module[]) => {
    await apiRequest('/api/admin/modules', { method: 'PUT', body: JSON.stringify({ modules: items.map(({ id, number, title, description, color, lessons }) => ({ id, number, title, description, color, lessons: lessons.map(({ id: lessonId, title: lessonTitle, duration, summary }) => ({ id: lessonId, title: lessonTitle, duration, summary })) })) }) })
    await loadBootstrap()
  }, [loadBootstrap])

  const saveSkills = useCallback(async (items: Skill[]) => {
    await apiRequest('/api/admin/skills', { method: 'PUT', body: JSON.stringify({ skills: items }) })
    await loadBootstrap()
  }, [loadBootstrap])

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await apiRequest('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) })
  }, [])

  const resetDemo = useCallback(async () => {
    // No destructive database reset is exposed in the client. A user can sign out safely.
    await logout()
  }, [logout])

  const addAttempt = useCallback((attempt: AssessmentAttempt) => {
    setAttempts((current) => [attempt, ...current.filter((item) => item.id !== attempt.id)])
  }, [])

  const value = useMemo(() => ({
    user, loading, apiError, modules, attempts, addAttempt, blueprints, setBlueprints,
    questions, setQuestions, resources, setResources, users, tutoringSessions, tutorAssignments,
    completedLessonIds, login, logout, refresh, startAssessment, getAttempt, saveResponses,
    submitAssessment, setLessonCompleted, createUser, updateAdminUser, searchLearners, addLearnerToMyList, updateStudentNumber, setUserStatus, createTutorAssignment, createTutoringSession, updateTutoringSessionStatus, saveModules, saveSkills, changePassword, resetDemo,
  }), [user, loading, apiError, modules, attempts, addAttempt, blueprints, setBlueprints,
    questions, setQuestions, resources, setResources, users, tutoringSessions, tutorAssignments,
    completedLessonIds, login, logout, refresh, startAssessment, getAttempt, saveResponses,
    submitAssessment, setLessonCompleted, createUser, updateAdminUser, searchLearners, addLearnerToMyList, updateStudentNumber, setUserStatus, createTutorAssignment, createTutoringSession, updateTutoringSessionStatus, saveModules, saveSkills, changePassword, resetDemo])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used within AppProvider')
  return context
}
