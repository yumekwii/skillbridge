export type Role = 'student' | 'tutor' | 'instructor' | 'admin'
export type QuestionType = 'multiple-choice' | 'numerical'
export type ResponseState = 'correct' | 'incorrect' | 'unanswered'
export type AssessmentType = 'module' | 'midterm' | 'final'
export type AttemptStatus = 'valid' | 'incomplete'

export interface User {
  id: string
  name: string
  email: string
  studentNumber?: string
  role: Role
  initials: string
  course?: string
  yearLevel?: string
}

export interface Skill {
  id: string
  moduleId: string
  name: string
  description: string
  order: number
}

export interface Module {
  id: string
  number: number
  title: string
  description: string
  color: string
  lessons: Lesson[]
  skills: Skill[]
}

export interface Lesson {
  id: string
  title: string
  duration: string
  summary: string
}

export interface NumericalAcceptance {
  acceptedAnswer: number
  precision: number
  tolerance: number
}

export interface Question {
  id: string
  moduleId: string
  primarySkillId: string
  supportingSkillIds: string[]
  type: QuestionType
  prompt: string
  choices?: string[]
  correctAnswer: string | number
  numericalAcceptance?: NumericalAcceptance
  explanation: string
  difficulty: 'Foundational' | 'Developing' | 'Advanced'
  sourceReference: string
  verified: boolean
  active?: boolean
}

export interface AssessmentBlueprint {
  id: string
  title: string
  type: AssessmentType
  totalItems: number
  moduleCoverage: string[]
  skillAllocation: Record<string, number>
  instructions: string[]
  active: boolean
}

export interface Resource {
  id: string
  title: string
  description: string
  moduleId: string
  skillId: string
  type: 'Lesson' | 'Article' | 'Video' | 'Worked example' | 'Practice exercise'
  publisher: string
  url: string
  active: boolean
}

export interface StudentResponse {
  questionId: string
  value: string
  flagged: boolean
}

export interface SkillResult {
  skillId: string
  moduleId: string
  skillName: string
  correct: number
  incorrect: number
  unanswered: number
  answered: number
  errorRate: number | null
  rank: number | null
  /** Curriculum position used to keep tied priorities deterministic. */
  curriculumOrder?: number
}

export interface AssessmentAttempt {
  id: string
  studentId: string
  blueprintId: string
  assessmentTitle: string
  assessmentType: AssessmentType
  moduleId?: string
  questionIds: string[]
  responses: Record<string, StudentResponse>
  correctCount: number
  incorrectCount: number
  unansweredCount: number
  answeredCount: number
  completionRate: number
  status: AttemptStatus
  submittedAt: string
  skillResults: SkillResult[]
  overallScore: number
}

export interface TutoringSession {
  id: string
  studentId: string
  tutorId: string
  title: string
  date: string
  time: string
  mode: 'Online' | 'In person'
  status: 'Scheduled' | 'Completed' | 'Cancelled'
  notes?: string
}
