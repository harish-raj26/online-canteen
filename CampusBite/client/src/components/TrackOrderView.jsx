import { useCallback, useEffect, useState } from 'react'
import { apiRequest, getErrorMessage } from '../api'
import {
  formatCurrency,
  formatDateTime,
  ORDER_STATUS_META,
  PAYMENT_LABELS,
  STATUS_STEPS,
} from '../format'
import { IconCheck, IconRefresh, IconSearch } from './Icons'

export default function TrackOrderView({ initialCode, recentOrders = [] }) {
  const [query, setQuery] = useState(initialCode || '')
  const [order, setOrder] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const lookupOrder = useCallback(async (codeOrId, silent = false) => {
    const cleaned = String(codeOrId || '').trim()
    if (!cleaned) return
    if (!silent) {
      setIsLoading(true)
      setError('')
    }

    try {
      const data = await apiRequest(
        `/api/orders/track/${encodeURIComponent(cleaned)}`,
      )
      setOrder(data)
      setError('')
    } catch (err) {
      if (!silent) {
        setOrder(null)
        setError(getErrorMessage(err))
      }
    } finally {
      if (!silent) {
        setIsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (initialCode) {
      setQuery(initialCode)
      lookupOrder(initialCode)
    }
  }, [initialCode, lookupOrder])

  // Auto-poll active orders every 5s
  useEffect(() => {
    if (!order || order.status === 'completed' || order.status === 'cancelled') {
      return undefined
    }
    const timer = window.setInterval(() => {
      lookupOrder(order.orderCode, true)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [order, lookupOrder])

  function handleSubmit(event) {
    event.preventDefault()
    lookupOrder(query)
  }

  const [isUpdating, setIsUpdating] = useState(false)

  async function handleCompleteOrder() {
    if (!order || isUpdating) return
    setIsUpdating(true)
    setError('')
    try {
      const updated = await apiRequest(`/api/orders/${order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'completed' }),
      })
      setOrder(updated)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setIsUpdating(false)
    }
  }

  const meta = order ? ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending : null

  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">LIVE KITCHEN UPDATES</p>
          <h2>Track your order</h2>
        </div>
        {order && (
          <button
            type="button"
            className="secondary-button icon-btn"
            onClick={() => lookupOrder(order.orderCode)}
          >
            <IconRefresh size={14} />
            Refresh
          </button>
        )}
      </div>

      <form className="track-search-bar" onSubmit={handleSubmit}>
        <label className="menu-search">
          <IconSearch size={16} />
          <span className="sr-only">Order code or number</span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter order code (e.g. CB-1001) or ID..."
          />
        </label>
        <button type="submit" className="checkout-button track-submit" disabled={isLoading}>
          {isLoading ? 'Checking...' : 'Track order'}
        </button>
      </form>

      {recentOrders.length > 0 && !order && (
        <div className="recent-chips">
          <span>Recent orders:</span>
          {recentOrders.slice(0, 5).map((code) => (
            <button
              key={code}
              type="button"
              className="chip-button"
              onClick={() => {
                setQuery(code)
                lookupOrder(code)
              }}
            >
              {code}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      {order && (
        <div className="track-card">
          <div className="track-card-header">
            <div>
              <p className="eyebrow">ORDER CODE</p>
              <h3>{order.orderCode}</h3>
              <p className="track-meta">
                <strong>{order.canteenName}</strong> · Placed{' '}
                {formatDateTime(order.createdAt)} · Pickup:{' '}
                <strong>{order.pickupSlot}</strong>
              </p>
            </div>
            <span className={`status-pill tone-${meta.tone}`}>
              {meta.label}
            </span>
          </div>

          <p className="track-status-copy">{meta.description}</p>

          {order.status !== 'cancelled' && (
            <ol className="status-stepper" aria-label="Order progress">
              {STATUS_STEPS.map((stepKey, idx) => {
                const done =
                  meta.step > idx ||
                  (order.status === 'completed' && idx === meta.step)
                const active = meta.step === idx && order.status !== 'completed'
                return (
                  <li
                    key={stepKey}
                    className={
                      done ? 'step done' : active ? 'step active' : 'step'
                    }
                  >
                    <span className="step-dot">
                      {done ? <IconCheck size={13} /> : idx + 1}
                    </span>
                    <span className="step-label">
                      {ORDER_STATUS_META[stepKey].label}
                    </span>
                  </li>
                )
              })}
            </ol>
          )}

          <div className="track-grid">
            <div className="track-items-box">
              <h4>Items ordered</h4>
              <ul>
                {order.items.map((item) => (
                  <li key={item.id}>
                    <span>
                      {item.quantity} × {item.name}
                    </span>
                    <strong>{formatCurrency(item.lineTotal)}</strong>
                  </li>
                ))}
              </ul>
              <div className="track-total">
                <span>Total</span>
                <strong>{formatCurrency(order.total)}</strong>
              </div>
            </div>

            <div className="track-info-box">
              <h4>Pickup details</h4>
              <dl>
                <div>
                  <dt>Customer</dt>
                  <dd>{order.customerName}</dd>
                </div>
                {order.studentId && (
                  <div>
                    <dt>Student ID</dt>
                    <dd>{order.studentId}</dd>
                  </div>
                )}
                <div>
                  <dt>Payment</dt>
                  <dd>
                    {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}{' '}
                    ({order.paymentStatus})
                  </dd>
                </div>
                {order.notes && (
                  <div>
                    <dt>Notes</dt>
                    <dd>{order.notes}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {order.status === 'ready' && (
            <button
              type="button"
              className="checkout-button"
              style={{ marginTop: 14 }}
              disabled={isUpdating}
              onClick={handleCompleteOrder}
            >
              {isUpdating ? 'Updating...' : 'Mark as picked up (Complete)'}
            </button>
          )}

          {order.status !== 'completed' && order.status !== 'cancelled' && (
            <p className="live-indicator">
              <span className="status-dot pulse" aria-hidden="true" />
              Auto-updating live every 5 seconds
            </p>
          )}
        </div>
      )}

      {!order && !error && !isLoading && (
        <div className="empty-state-card">
          <h3>Have an order code?</h3>
          <p>
            Enter your code (like <strong>CB-1001</strong>) above to watch it
            move from kitchen prep to pickup ready in real time.
          </p>
        </div>
      )}
    </section>
  )
}
