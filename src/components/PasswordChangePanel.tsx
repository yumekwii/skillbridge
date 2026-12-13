import { useState, type FormEvent } from 'react'
import { LockKeyhole } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Button } from './UI'

export function PasswordChangePanel() {
  const { changePassword } = useApp()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (newPassword.length < 8) {
      setError('Use at least 8 characters for your new password.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('The new password and confirmation do not match.')
      return
    }
    setSaving(true)
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccess('Your password has been updated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update your password.')
    } finally {
      setSaving(false)
    }
  }

  return <section className="panel password-security-panel" aria-labelledby="password-security-title">
    <div className="password-security-heading-bar">
      <span className="password-security-heading">
        <span className="password-security-icon"><LockKeyhole size={18} aria-hidden="true" /></span>
        <span className="password-security-heading-copy">
          <strong id="password-security-title">Password and security</strong>
          <small>Change your account password and keep your sign-in details secure.</small>
        </span>
      </span>
    </div>
    <form className="password-security-form" onSubmit={submit}>
      <div className="password-security-scroll-area" role="region" aria-label="Password fields" tabIndex={0}>
        <fieldset className="password-security-fields">
          <label className="field-label">
            Current password
            <input className="password-security-input" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
          </label>
          <label className="field-label">
            New password
            <input className="password-security-input" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={8} maxLength={128} />
          </label>
          <label className="field-label">
            Confirm new password
            <input className="password-security-input" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={8} maxLength={128} />
          </label>
          {error && <div className="login-error password-security-message" role="alert">{error}</div>}
          {success && <div className="success-inline password-security-message" role="status"><LockKeyhole size={15} /> {success}</div>}
        </fieldset>
      </div>
      <div className="password-security-footer">
        <Button type="submit" disabled={saving}>{saving ? 'Updating…' : 'Update password'}</Button>
      </div>
    </form>
  </section>
}
