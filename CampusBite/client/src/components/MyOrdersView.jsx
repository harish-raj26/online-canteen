import { useCallback, useEffect, useState } from 'react'
import { apiRequest, getErrorMessage } from '../api'
import {
  formatCurrency,
  formatDateTime,
  ORDER_STATUS_META,
  PAYMENT_LABELS,
} from '../format'
import { IconRefresh } from './Icons'

export default function MyOrdersView({ user, onTrackOrder, onReorder, onBrowseMenu }) {
  const [orders, setOrders] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const loadOrders = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      const data = await apiRequest('/api/orders')
      setOrders(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) {
      loadOrders()
    }
  }, [user, loadOrders])

  if (!user) {
    return (
      <section className="page-section">
        <div className="empty-state-card">
          <h3>Sign in to see your orders</h3>
          <p>Your past campus orders and one-click reordering live here.</p>
        </div>
      </section>
    )
  }

  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">ORDER HISTORY</p>
          <h2>My orders</h2>
        </div>
        <button
          type="button"
          className="secondary-button icon-btn"
          onClick={loadOrders}
        >
          <IconRefresh size={14} />
          Refresh
        </button>
      </div>

      {isLoading && <p className="notice">Loading your orders...</p>}
      {!isLoading && error && <p className="notice notice-error">{error}</p>}

      {!isLoading && !error && orders.length === 0 && (
        <div className="empty-state-card">
          <h3>No orders yet</h3>
          <p>When you place an order while signed in, it will appear right here.</p>
          <button type="button" className="checkout-button inline-btn" onClick={onBrowseMenu}>
            Browse today&apos;s menu
          </button>
        </div>
      )}

      {!isLoading && !error && orders.length > 0 && (
        <div className="history-grid">
          {orders.map((order) => {
            const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending
            return (
              <article className="history-card" key={order.id}>
                <div className="history-card-top">
                  <div>
                    <h3>{order.orderCode}</h3>
                    <p className="history-date">
                      <strong>{order.canteenName}</strong> ·{' '}
                      {formatDateTime(order.createdAt)} · {order.pickupSlot}
                    </p>
                  </div>
                  <span className={`status-pill tone-${meta.tone}`}>
                    {meta.label}
                  </span>
                </div>

                <ul className="history-items">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      <span>
                        {item.quantity} × {item.name}
                      </span>
                      <span>{formatCurrency(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>

                <div className="history-card-bottom">
                  <div>
                    <span className="history-payment">
                      {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod} ·{' '}
                      {order.paymentStatus}
                    </span>
                    <strong className="history-total">
                      {formatCurrency(order.total)}
                    </strong>
                  </div>
                  <div className="history-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => onTrackOrder(order.orderCode)}
                    >
                      Track
                    </button>
                    <button
                      type="button"
                      className="add-button"
                      onClick={() => onReorder(order.items)}
                    >
                      Reorder
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
