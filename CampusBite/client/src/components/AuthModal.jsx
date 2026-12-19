import { useState } from 'react'
import { apiRequest, getErrorMessage, setStoredToken } from '../api'
import { IconClose } from './Icons'

export default function AuthModal({ open, onClose, onSuccess, defaultStaffHint = false }) {
  const [mode, setMode] = useState('login')
  const [role, setRole] = useState(defaultStaffHint ? 'shopkeeper' : 'student')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [studentId, setStudentId] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    setIsSubmitting(true)
    setError('')

    try {
      const payload =
        mode === 'register'
          ? { name, email, password, studentId, role }
          : { email, password }
      const data = await apiRequest(
        mode === 'register' ? '/api/auth/register' : '/api/auth/login',
        { method: 'POST', body: JSON.stringify(payload) },
      )
      setStoredToken(data.token)
      onSuccess(data.user)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  function fillDemo(demoRole) {
    setMode('login')
    setRole(demoRole)
    setError('')
    if (demoRole === 'shopkeeper') {
      setEmail('staff@campusbite.edu')
      setPassword('staff123')
    } else if (demoRole === 'teacher') {
      setEmail('teacher@campusbite.edu')
      setPassword('teacher123')
    } else {
      setEmail('student@campusbite.edu')
      setPassword('student123')
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
      <div className="modal-card">
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close sign in dialog"
        >
          <IconClose size={18} />
        </button>

        <p className="eyebrow">
          {mode === 'login' ? 'WELCOME BACK' : 'JOIN CAMPUSBITE'}
        </p>
        <h2 id="auth-modal-title">
          {mode === 'login' ? 'Sign in to your account' : 'Create student account'}
        </h2>
        <p className="modal-subtitle">
          {defaultStaffHint
            ? 'Sign in with a staff account to manage orders, menu, and sales.'
            : 'Track all your past orders and reorder favorites in one click.'}
        </p>

        <div className="auth-tabs">
          <button
            type="button"
            className={mode === 'login' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => {
              setMode('login')
              setError('')
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => {
              setMode('register')
              setError('')
            }}
          >
            Create account
          </button>
        </div>

        <div className="payment-pills" style={{ marginBottom: 14 }} role="radiogroup" aria-label="Select role">
          {[
            ['student', 'Student'],
            ['teacher', 'Teacher'],
            ['shopkeeper', 'Shopkeeper'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={role === key ? 'payment-pill active' : 'payment-pill'}
              aria-pressed={role === key}
              onClick={() => setRole(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field-row">
              <label>
                <span>Full name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  required
                />
              </label>
              <label>
                <span>{role === 'shopkeeper' ? 'Shop / Counter' : role === 'teacher' ? 'Faculty ID' : 'Student ID'}</span>
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="Optional"
                />
              </label>
            </div>
          )}

          <label>
            <span>Campus email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@campusbite.edu"
              required
            />
          </label>

          <label>
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 6 characters"
              required
              minLength={6}
            />
          </label>

          {error && (
            <p className="order-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="checkout-button" disabled={isSubmitting}>
            {isSubmitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>

        <div className="demo-accounts">
          <span>Quick demo login:</span>
          <div className="demo-buttons">
            <button type="button" onClick={() => fillDemo('student')}>
              Student demo
            </button>
            <button type="button" onClick={() => fillDemo('teacher')}>
              Teacher demo
            </button>
            <button type="button" onClick={() => fillDemo('shopkeeper')}>
              Shopkeeper demo
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
