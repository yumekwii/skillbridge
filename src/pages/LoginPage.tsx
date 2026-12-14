import { useState, type FormEvent } from 'react'
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, GraduationCap, IdCard, LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { ApiError, apiRequest } from '../lib/api'
import { BrandMark } from '../components/Layout'

const courses = [
  { code: 'BSEntrep', label: 'BSEntrep — Bachelor of Science in Entrepreneurship' },
  { code: 'BSIT', label: 'BSIT — Bachelor of Science in Information Technology' },
  { code: 'BSCS', label: 'BSCS — Bachelor of Science in Computer Science' },
  { code: 'BSHM', label: 'BSHM — Bachelor of Science in Hospitality Management' },
  { code: 'BSTM', label: 'BSTM — Bachelor of Science in Tourism Management' },
  { code: 'BSOA', label: 'BSOA — Bachelor of Science in Office Administration' },
  { code: 'BECEd', label: 'BECEd — Bachelor of Early Childhood Education' },
  { code: 'BTLEd-ICT', label: 'BTLEd-ICT — Bachelor of Technology and Livelihood Education (Major in Information and Communication Technology)' },
] as const

type AuthMode = 'login' | 'register'

export function LoginPage() {
  const { login, apiError } = useApp()
  const navigate = useNavigate()
  const [mode, setMode] = useState<AuthMode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [studentNumber, setStudentNumber] = useState('')
  const [course, setCourse] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loginFeedback, setLoginFeedback] = useState<{ title: string; message: string; tone: 'error' | 'warning' | 'info' } | null>(null)
  const [loginFieldErrors, setLoginFieldErrors] = useState<{ email?: string; password?: string }>({})
  const [credentialsRejected, setCredentialsRejected] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const normalizedEmail = email.trim().toLowerCase()

  const switchMode = (next: AuthMode) => {
    setMode(next)
    setError('')
    setNotice('')
    setLoginFeedback(null)
    setLoginFieldErrors({})
    setCredentialsRejected(false)
    setPassword('')
    setConfirmPassword('')
  }

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setLoginFeedback(null)
    setLoginFieldErrors({})
    setCredentialsRejected(false)

    const nextFieldErrors: { email?: string; password?: string } = {}
    if (!normalizedEmail) nextFieldErrors.email = 'Enter your email address.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      nextFieldErrors.email = 'Enter a valid email address, such as name@gmail.com.'
    }
    if (!password) nextFieldErrors.password = 'Enter your password.'

    if (Object.keys(nextFieldErrors).length > 0) {
      setLoginFieldErrors(nextFieldErrors)
      setLoginFeedback({
        title: 'A few details need attention',
        message: 'Check the fields marked below, then try signing in again.',
        tone: 'warning',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const user = await login(normalizedEmail, password)
      navigate(`/${user.role}/dashboard`, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Keep the response generic to avoid revealing whether an email is registered.
        setCredentialsRejected(true)
        setLoginFeedback({
          title: 'Email or password is incorrect',
          message: 'The sign-in details do not match our records. Check your email address and password, then try again.',
          tone: 'error',
        })
      } else if (err instanceof ApiError && err.status === 429) {
        setLoginFeedback({
          title: 'Too many sign-in attempts',
          message: 'For your security, please wait a few minutes before trying again.',
          tone: 'warning',
        })
      } else if (err instanceof ApiError && err.status >= 500) {
        setLoginFeedback({
          title: 'We could not sign you in',
          message: 'SkillBridge is having a temporary server problem. Please try again shortly.',
          tone: 'error',
        })
      } else {
        setLoginFeedback({
          title: 'Unable to sign in',
          message: err instanceof Error ? err.message : 'Check your connection and try again.',
          tone: 'error',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!normalizedEmail.endsWith('@gmail.com')) {
      setError('Please enter an email address ending in @gmail.com.')
      return
    }
    if (!/^PDM-\d{4}-\d{4}$/.test(studentNumber.trim().toUpperCase())) {
      setError('Enter your student ID in the format PDM-2021-0036.')
      return
    }
    if (password.length < 8) {
      setError('Use a password with at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      await apiRequest<{ message: string; user: { id: string } }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), email: normalizedEmail, studentNumber: studentNumber.trim().toUpperCase(), course, password }),
      })
      const user = await login(normalizedEmail, password)
      navigate(`/${user.role}/dashboard`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create your account. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const isLogin = mode === 'login'
  const isRegister = mode === 'register'

  return (
    <div className="login-page">
      <aside className="login-left">
        <div className="login-brand"><BrandMark /></div>
        <div className="login-hero-copy">
          <div className="eyebrow light">MMW LEARNING AND PEER TUTORING SUPPORT</div>
          <h1>Learning is a journey.<br /><em>Find your direction.</em></h1>
          <p>SkillBridge brings your MMW learning materials, assessments, and peer support into one thoughtful space.</p>
          <div className="login-workflow">
            <div className="workflow-step"><span className="workflow-number">01</span><div><strong>Understand your skills</strong><small>See performance by mathematical skill.</small></div></div>
            <div className="workflow-line" />
            <div className="workflow-step"><span className="workflow-number">02</span><div><strong>Choose what to review</strong><small>Use learning priorities and resources.</small></div></div>
            <div className="workflow-line" />
            <div className="workflow-step"><span className="workflow-number">03</span><div><strong>Keep moving forward</strong><small>Practice again and track your history.</small></div></div>
          </div>
        </div>
      </aside>

      <main className="login-right">
        <div className="login-right-stack">
        <section className={`login-panel${isRegister ? ' login-panel-register' : ''}`} aria-labelledby="login-title">
          <div className="login-overline">{isLogin ? 'WELCOME BACK' : 'JOIN SKILLBRIDGE'}</div>
          <h2 id="login-title">{isLogin ? 'Sign in to SkillBridge' : 'Create your account'}</h2>
          <p className="login-intro">{isLogin ? 'Enter your account credentials to continue to your learning workspace.' : 'Create a student account to access MMW lessons, assessments, and learning support.'}</p>

          {apiError && isLogin && <div className="auth-feedback auth-feedback-error" role="alert"><AlertCircle size={18} /><div><strong>Session notice</strong><span>{apiError}</span></div></div>}
          {isRegister && error && <div className="auth-feedback auth-feedback-error" role="alert"><AlertCircle size={18} /><div><strong>We could not create your account</strong><span>{error}</span></div></div>}
          {notice && <div className="login-success" role="status"><CheckCircle2 size={16} /><span>{notice}</span></div>}

          {isLogin && <form className="login-form" onSubmit={handleLogin} noValidate>
            <div className="login-field">
              <label htmlFor="login-email">Email address</label>
              <div className={`login-input-wrap${loginFieldErrors.email || credentialsRejected ? ' is-invalid' : ''}`}>
                <Mail size={18} aria-hidden="true" />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  placeholder="you@gmail.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setLoginFieldErrors((current) => ({ ...current, email: undefined }))
                    setCredentialsRejected(false)
                    setLoginFeedback(null)
                  }}
                  required
                  maxLength={254}
                  aria-invalid={Boolean(loginFieldErrors.email || credentialsRejected)}
                  aria-describedby={loginFieldErrors.email ? 'login-email-error' : credentialsRejected ? 'login-feedback' : undefined}
                />
              </div>
              {loginFieldErrors.email && <small className="auth-field-error" id="login-email-error">{loginFieldErrors.email}</small>}
            </div>
            <div className="login-field">
              <label htmlFor="login-password">Password</label>
              <div className={`login-input-wrap${loginFieldErrors.password || credentialsRejected ? ' is-invalid' : ''}`}>
                <LockKeyhole size={18} aria-hidden="true" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setLoginFieldErrors((current) => ({ ...current, password: undefined }))
                    setCredentialsRejected(false)
                    setLoginFeedback(null)
                  }}
                  required
                  maxLength={128}
                  aria-invalid={Boolean(loginFieldErrors.password || credentialsRejected)}
                  aria-describedby={loginFieldErrors.password ? 'login-password-error' : credentialsRejected ? 'login-feedback' : undefined}
                />
                <button className="login-password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
              {loginFieldErrors.password && <small className="auth-field-error" id="login-password-error">{loginFieldErrors.password}</small>}
            </div>
            {loginFeedback && <div className={`auth-feedback auth-feedback-${loginFeedback.tone}`} id="login-feedback" role="alert" aria-live="assertive"><AlertCircle size={19} /><div><strong>{loginFeedback.title}</strong><span>{loginFeedback.message}</span></div></div>}
            <button className="login-submit" type="submit" disabled={isSubmitting} aria-busy={isSubmitting}><span>{isSubmitting ? 'Signing in…' : 'Sign in'}</span>{isSubmitting ? <LoaderCircle size={18} className="auth-spinner" /> : <ArrowRight size={18} />}</button>
          </form>}

          {isRegister && <form className="login-form login-register-form" onSubmit={handleRegister}>
            <div className="login-field">
              <label htmlFor="register-name">Complete name</label>
              <div className="login-input-wrap"><UserRound size={17} aria-hidden="true" /><input id="register-name" name="name" type="text" autoComplete="name" placeholder="Your complete name" value={name} onChange={(e) => { setName(e.target.value); setError('') }} required minLength={2} maxLength={100} /></div>
            </div>
            <div className="login-field">
              <label htmlFor="register-student-number">Student ID number</label>
              <div className="login-input-wrap"><IdCard size={17} aria-hidden="true" /><input id="register-student-number" name="studentNumber" type="text" autoComplete="off" placeholder="PDM-2021-0036" value={studentNumber} onChange={(e) => { setStudentNumber(e.target.value.toUpperCase()); setError('') }} required minLength={13} maxLength={13} pattern="^PDM-[0-9]{4}-[0-9]{4}$" title="Use the format PDM-2021-0036." /></div>
              <small className="login-field-hint">Enter your official student ID. Format: PDM-YYYY-NNNN.</small>
            </div>
            <div className="login-field">
              <label htmlFor="register-email">Email address</label>
              <div className="login-input-wrap"><Mail size={17} aria-hidden="true" /><input id="register-email" name="email" type="email" autoComplete="email" placeholder="you@gmail.com" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} required maxLength={254} pattern="^[^\s@]+@gmail\.com$" title="Use a Gmail address ending in @gmail.com." /></div>
              <small className="login-field-hint">Use your Gmail address. Email ownership is not verified.</small>
            </div>
            <div className="login-field">
              <label htmlFor="register-course">Course / Program</label>
              <div className="login-input-wrap"><GraduationCap size={17} aria-hidden="true" /><select id="register-course" name="course" value={course} onChange={(e) => { setCourse(e.target.value); setError('') }} required><option value="" disabled>Select your course</option>{courses.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></div>
            </div>
            <div className="login-field">
              <label htmlFor="register-password">Password</label>
              <div className="login-input-wrap"><LockKeyhole size={17} aria-hidden="true" /><input id="register-password" name="new-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(e) => { setPassword(e.target.value); setError('') }} required minLength={8} maxLength={128} /><button className="login-password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            </div>
            <div className="login-field">
              <label htmlFor="register-confirm-password">Confirm password</label>
              <div className="login-input-wrap"><LockKeyhole size={17} aria-hidden="true" /><input id="register-confirm-password" name="confirm-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter your password" value={confirmPassword} onChange={(e) => { setConfirmPassword(e.target.value); setError('') }} required minLength={8} maxLength={128} /></div>
            </div>
            <p className="login-password-hint">Use at least 8 characters. Your account will be registered as a Student.</p>
            <button className="login-submit" type="submit" disabled={isSubmitting} aria-busy={isSubmitting}><span>{isSubmitting ? 'Creating account…' : 'Create account'}</span>{isSubmitting ? <LoaderCircle size={18} className="auth-spinner" /> : <ArrowRight size={17} />}</button>
          </form>}

          <div className="login-mode-switch">
            {isLogin ? <><span>New to SkillBridge?</span><button type="button" onClick={() => switchMode('register')}>Create an account</button></> : <><span>Already have an account?</span><button type="button" onClick={() => switchMode('login')}>Sign in</button></>}
          </div>


        </section>
        </div>
      </main>
    </div>
  )
}
