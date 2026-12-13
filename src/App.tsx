import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/Layout'
import { useApp } from './context/AppContext'
import { LoginPage } from './pages/LoginPage'
import {
  AssessmentHistoryPage, AssessmentInstructionsPage, AssessmentResultsPage, AssessmentReviewPage,
  AssessmentTakePage, AssessmentsPage, LearningPrioritiesPage, LessonPage, ModuleDetailPage,
  ModulesPage, ResourcesPage, StudentDashboard, StudentProfilePage, StudentTutoringPage,
} from './pages/StudentPages'
import {
  AdminBlueprintsPage, AdminDashboard, AdminModulesPage, AdminProfilePage, AdminQuestionBankPage,
  AdminQuestionEditorPage, AdminResourcesPage, AdminSettingsPage, AdminSkillsPage,
  AdminUsersPage, AlgorithmAnalysisPage,
} from './pages/AdminPages'
import {
  InstructorAssessmentOverviewPage, InstructorDashboard, InstructorLearningPrioritiesPage,
  InstructorProfilePage, InstructorStudentDetailPage, InstructorStudentsPage,
  TutorDashboard, TutorProfilePage, TutorSessionDetailPage, TutorSessionsPage,
  TutorStudentDetailPage, TutorStudentHistoryPage, TutorStudentPrioritiesPage, TutorStudentsPage,
} from './pages/WorkspacePages'
import type { Role } from './types'

function RequireRole({ role }: { role: Role }) {
  const { user, loading } = useApp()
  const location = useLocation()
  if (loading) return <div className="loading-state">Checking your session…</div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (user.role !== role) return <Navigate to={`/${user.role}/dashboard`} replace />
  return <Outlet />
}

function LoginGate() {
  const { user, loading } = useApp()
  if (loading) return <div className="loading-state">Loading SkillBridge…</div>
  return user ? <Navigate to={`/${user.role}/dashboard`} replace /> : <LoginPage />
}

function NotFound() {
  return <div className="not-found"><div className="not-found-code">404</div><h1>Page not found</h1><p>The page you are looking for is not available in this SkillBridge demo.</p><a href="/login" className="btn primary">Return to login</a></div>
}

export default function App() {
  return <Routes>
    <Route path="/" element={<Navigate to="/login" replace />} />
    <Route path="/login" element={<LoginGate />} />

    <Route element={<RequireRole role="student" />}>
      <Route path="/student" element={<AppShell />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<StudentDashboard />} />
        <Route path="modules" element={<ModulesPage />} />
        <Route path="modules/:moduleId" element={<ModuleDetailPage />} />
        <Route path="lessons/:lessonId" element={<LessonPage />} />
        <Route path="assessments" element={<AssessmentsPage />} />
        <Route path="assessment/:assessmentId/instructions" element={<AssessmentInstructionsPage />} />
        <Route path="assessment/:assessmentId/take" element={<AssessmentTakePage />} />
        <Route path="assessment/:assessmentId/review" element={<AssessmentReviewPage />} />
        <Route path="assessment/:assessmentId/results" element={<AssessmentResultsPage />} />
        <Route path="priorities" element={<LearningPrioritiesPage />} />
        <Route path="resources" element={<ResourcesPage />} />
        <Route path="history" element={<AssessmentHistoryPage />} />
        <Route path="tutoring" element={<StudentTutoringPage />} />
        <Route path="profile" element={<StudentProfilePage />} />
      </Route>
    </Route>

    <Route element={<RequireRole role="tutor" />}>
      <Route path="/tutor" element={<AppShell />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<TutorDashboard />} />
        <Route path="students" element={<TutorStudentsPage />} />
        <Route path="students/:studentId" element={<TutorStudentDetailPage />} />
        <Route path="students/:studentId/priorities" element={<TutorStudentPrioritiesPage />} />
        <Route path="students/:studentId/history" element={<TutorStudentHistoryPage />} />
        <Route path="sessions" element={<TutorSessionsPage />} />
        <Route path="sessions/:sessionId" element={<TutorSessionDetailPage />} />
        <Route path="profile" element={<TutorProfilePage />} />
      </Route>
    </Route>

    <Route element={<RequireRole role="instructor" />}>
      <Route path="/instructor" element={<AppShell />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<InstructorDashboard />} />
        <Route path="students" element={<InstructorStudentsPage />} />
        <Route path="students/:studentId" element={<InstructorStudentDetailPage />} />
        <Route path="learning-priorities" element={<InstructorLearningPrioritiesPage />} />
        <Route path="assessment-overview" element={<InstructorAssessmentOverviewPage />} />
        <Route path="profile" element={<InstructorProfilePage />} />
      </Route>
    </Route>

    <Route element={<RequireRole role="admin" />}>
      <Route path="/admin" element={<AppShell />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="modules" element={<AdminModulesPage />} />
        <Route path="skills" element={<AdminSkillsPage />} />
        <Route path="question-bank" element={<AdminQuestionBankPage />} />
        <Route path="question-bank/create" element={<AdminQuestionEditorPage />} />
        <Route path="question-bank/:questionId/edit" element={<AdminQuestionEditorPage />} />
        <Route path="assessment-blueprints" element={<AdminBlueprintsPage />} />
        <Route path="resources" element={<AdminResourcesPage />} />
        <Route path="algorithm-analysis" element={<AlgorithmAnalysisPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
        <Route path="profile" element={<AdminProfilePage />} />
      </Route>
    </Route>

    <Route path="*" element={<NotFound />} />
  </Routes>
}
