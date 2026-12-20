import { useState } from 'react'
import { apiRequest, getErrorMessage, setStoredToken } from '../api'
import { IconClose } from './Icons'

export default function AuthModal({
  open,
  onClose,
  onSuccess,
  defaultStaffHint = false,
  standalone = false,
  campuses = [],
  selectedCampusId = null,
  onSelectCampus,
  onOpenAddCampus,
}) {
  const [mode, setMode] = useState('login')
  const [role, setRole] = useState(defaultStaffHint ? 'shopkeeper' : 'student')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [studentId, setStudentId] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!standalone && !open) return null

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    const cleanName = name.trim()
    const cleanEmail = email.trim().toLowerCase()
    if (mode === 'register' && cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address (e.g. name@college.edu).')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    setIsSubmitting(true)
    setError('')

    try {
      const payload =
        mode === 'register'
          ? { name: cleanName, email: cleanEmail, password, studentId: studentId.trim(), role }
          : { email: cleanEmail, password }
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
    <div
      className={standalone ? 'auth-page' : 'modal-backdrop'}
      role={standalone ? 'main' : 'dialog'}
      aria-modal={standalone ? undefined : 'true'}
      aria-labelledby="auth-modal-title"
    >
      <div className={standalone ? 'modal-card auth-page-card anim-pop-in' : 'modal-card'}>
        {!standalone && (
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close sign in dialog"
          >
            <IconClose size={18} />
          </button>
        )}

        <p className="eyebrow">
          {mode === 'login' ? 'WELCOME BACK' : 'JOIN CAMPUSBITE'}
        </p>
        <h2 id="auth-modal-title">
          {mode === 'login' ? 'Sign in to CampusBite' : `Create ${role} account`}
        </h2>
        <p className="modal-subtitle">
          {defaultStaffHint
            ? 'Sign in with a staff account to manage orders, menu, and sales.'
            : 'Track all your past orders and reorder favorites in one click.'}
        </p>

        {standalone && (
          <div style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: '#f5f7f0', border: '1px solid #e1e6d8' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, margin: 0 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#425548' }}>
                College campus
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <select
                  value={selectedCampusId || ''}
                  onChange={(e) => onSelectCampus && onSelectCampus(Number(e.target.value))}
                  style={{ flex: 1, height: 36, borderRadius: 8, border: '1px solid #d5dcc9', padding: '0 10px', background: '#fff' }}
                >
                  {campuses.map((cp) => (
                    <option key={cp.id} value={cp.id}>
                      {cp.name}{cp.city ? ` — ${cp.city}` : ''}
                    </option>
                  ))}
                </select>
                {onOpenAddCampus && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={onOpenAddCampus}
                    style={{ whiteSpace: 'nowrap', minHeight: 36, padding: '0 10px', fontSize: 11 }}
                  >
                    + New campus
                  </button>
                )}
              </div>
            </label>
          </div>
        )}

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
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 characters"
                required
                minLength={6}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="secondary-button"
                onClick={() => setShowPassword((prev) => !prev)}
                style={{ minHeight: 38, padding: '0 10px', fontSize: 11 }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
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
