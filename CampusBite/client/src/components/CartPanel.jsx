import { useEffect, useState } from 'react'
import { apiRequest, getErrorMessage } from '../api'
import { formatCurrency, PAYMENT_LABELS, PICKUP_SLOTS } from '../format'
import { IconCheck, IconClose, IconMinus, IconPlus } from './Icons'

export default function CartPanel({
  cartItems,
  cartCanteen,
  canteens = [],
  user,
  onChangeQuantity,
  onClearCart,
  onOrderPlaced,
  onTrackOrder,
  mobileOpen,
  onCloseMobile,
}) {
  const [customerName, setCustomerName] = useState(user?.name || '')
  const [studentId, setStudentId] = useState(user?.studentId || '')
  const [pickupSlot, setPickupSlot] = useState('ASAP')
  const [paymentMethod, setPaymentMethod] = useState('upi')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [orderError, setOrderError] = useState('')
  const [placedOrders, setPlacedOrders] = useState([])

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name)
      setStudentId((prev) => prev || user.studentId || '')
    }
  }, [user])

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  )

  const groupedByCanteen = cartItems.reduce((groups, item) => {
    const cid = item.canteenId || cartCanteen?.id || 'default'
    if (!groups[cid]) {
      const meta = canteens.find((c) => c.id === cid)
      groups[cid] = {
        canteenId: item.canteenId || cartCanteen?.id,
        canteenName: meta?.name || item.canteenName || cartCanteen?.name || 'Canteen',
        accentColor: meta?.accentColor || '#173c30',
        items: [],
      }
    }
    groups[cid].items.push(item)
    return groups
  }, {})
  const canteenGroups = Object.values(groupedByCanteen)

  async function handleSubmit(event) {
    event.preventDefault()
    if (cartItems.length === 0 || isSubmitting) return

    setIsSubmitting(true)
    setOrderError('')

    try {
      const created = await Promise.all(
        canteenGroups.map((group) =>
          apiRequest('/api/orders', {
            method: 'POST',
            body: JSON.stringify({
              canteenId: group.canteenId || undefined,
              items: group.items.map((item) => ({
                menuItemId: item.id,
                quantity: item.quantity,
              })),
              customerName: customerName.trim() || 'Guest',
              studentId: studentId.trim(),
              pickupSlot,
              paymentMethod,
              notes: notes.trim(),
            }),
          }),
        ),
      )

      setPlacedOrders(created)
      setNotes('')
      onOrderPlaced(created)
    } catch (error) {
      setOrderError(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  const placedOrder = placedOrders[0] || null
  const totalPlaced = placedOrders.reduce((s, o) => s + Number(o.total || 0), 0)

  return (
    <>
      {mobileOpen && (
        <div
          className="cart-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={mobileOpen ? 'order-panel mobile-open' : 'order-panel'}
        id="order"
        aria-labelledby="order-title"
      >
        <button
          type="button"
          className="cart-close-mobile"
          onClick={onCloseMobile}
          aria-label="Close order drawer"
        >
          <IconClose size={18} />
        </button>

        {placedOrder ? (
          <section className="order-success anim-pop-in" role="status">
            <span className="success-mark" aria-hidden="true">
              <IconCheck size={22} />
            </span>
            <p className="eyebrow">
              {placedOrders.length > 1
                ? `${placedOrders.length} REQUESTS SENT`
                : 'SENT FOR APPROVAL'}
            </p>
            <h2 id="order-title">
              {placedOrders.length > 1
                ? `${placedOrders.length} Canteens Notified`
                : placedOrder.orderCode}
            </h2>
            <p className="success-copy">
              Waiting for the canteen owner{placedOrders.length > 1 ? 's' : ''} to
              approve your request for <strong>{placedOrder.pickupSlot}</strong>.
            </p>

            <dl className="order-details">
              {placedOrders.map((o) => (
                <div key={o.orderCode}>
                  <dt>{o.canteenName}</dt>
                  <dd>
                    {o.orderCode} · <span className="status-value">{o.status}</span>
                  </dd>
                </div>
              ))}
              <div>
                <dt>Payment</dt>
                <dd>
                  {PAYMENT_LABELS[placedOrder.paymentMethod] ||
                    placedOrder.paymentMethod}{' '}
                  ({placedOrder.paymentStatus})
                </dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd>{formatCurrency(totalPlaced)}</dd>
              </div>
            </dl>

            <button
              type="button"
              className="checkout-button"
              onClick={() => {
                onTrackOrder(placedOrder.orderCode)
                setPlacedOrders([])
                onCloseMobile()
              }}
            >
              Track approval live
            </button>
            <button
              type="button"
              className="secondary-button full-width"
              onClick={() => setPlacedOrders([])}
            >
              Start another order
            </button>
          </section>
        ) : (
          <>
            <div className="order-panel-heading">
              <div>
                <p className="eyebrow">
                  {canteenGroups.length > 1
                    ? `${canteenGroups.length} CANTEENS IN TRAY`
                    : canteenGroups[0]?.canteenName?.toUpperCase() ||
                      (cartCanteen ? cartCanteen.name.toUpperCase() : 'READY WHEN YOU ARE')}
                </p>
                <h2 id="order-title">Your tray</h2>
              </div>
              <div className="order-heading-right">
                {cartItems.length > 0 && (
                  <button
                    type="button"
                    className="clear-link"
                    onClick={onClearCart}
                  >
                    Clear
                  </button>
                )}
                <span className="order-count anim-bump" key={cartCount}>
                  {cartCount}
                </span>
              </div>
            </div>

            {cartItems.length === 0 ? (
              <div className="empty-cart anim-fade-in">
                <span className="empty-cart-icon" aria-hidden="true">
                  <IconPlus size={20} />
                </span>
                <p>Your tray is empty</p>
                <span>Add dishes from any canteen to request an order.</span>
              </div>
            ) : (
              <form className="checkout-form" onSubmit={handleSubmit}>
                <div className="cart-groups">
                  {canteenGroups.map((group) => (
                    <div className="cart-canteen-group anim-slide-in" key={group.canteenName}>
                      <div className="cart-canteen-header">
                        <span
                          className="canteen-pill-dot"
                          style={{ background: group.accentColor }}
                        />
                        <strong>{group.canteenName}</strong>
                        <small>
                          {group.items.reduce((s, i) => s + i.quantity, 0)} item(s)
                        </small>
                      </div>
                      <ul className="cart-list">
                        {group.items.map((item) => (
                          <li className="cart-item anim-slide-in" key={item.id}>
                            <div className="cart-item-info">
                              <h3>{item.name}</h3>
                              <p>
                                {formatCurrency(item.price)} × {item.quantity} ={' '}
                                <strong>
                                  {formatCurrency(item.price * item.quantity)}
                                </strong>
                              </p>
                            </div>
                            <div
                              className="quantity-control"
                              aria-label={`${item.name} quantity`}
                            >
                              <button
                                type="button"
                                aria-label={`Remove one ${item.name}`}
                                onClick={() => onChangeQuantity(item.id, -1)}
                              >
                                <IconMinus size={12} />
                              </button>
                              <span key={item.quantity} className="anim-bump-sm">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Add one ${item.name}`}
                                onClick={() => onChangeQuantity(item.id, 1)}
                              >
                                <IconPlus size={12} />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="checkout-fields">
                  <div className="field-row">
                    <label>
                      <span>Pickup name</span>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Your name"
                        required
                      />
                    </label>
                    <label>
                      <span>Student ID</span>
                      <input
                        type="text"
                        value={studentId}
                        onChange={(e) => setStudentId(e.target.value)}
                        placeholder="Optional"
                      />
                    </label>
                  </div>

                  <label>
                    <span>Pickup slot</span>
                    <select
                      value={pickupSlot}
                      onChange={(e) => setPickupSlot(e.target.value)}
                    >
                      {PICKUP_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="payment-group">
                    <span className="field-label">Payment method</span>
                    <div className="payment-pills">
                      {Object.entries(PAYMENT_LABELS).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          className={
                            paymentMethod === key
                              ? 'payment-pill active'
                              : 'payment-pill'
                          }
                          aria-pressed={paymentMethod === key}
                          onClick={() => setPaymentMethod(key)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label>
                    <span>Special instructions</span>
                    <input
                      type="text"
                      value={notes}
                      maxLength={200}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Less spicy, extra chutney..."
                    />
                  </label>
                </div>

                <div className="order-summary">
                  <div className="order-total">
                    <span>Total to pay</span>
                    <strong>{formatCurrency(subtotal)}</strong>
                  </div>
                  <p className="total-note">
                    {paymentMethod === 'cash'
                      ? 'Pay at Counter 1 when picking up your order.'
                      : 'Simulated instant campus payment confirmation.'}
                  </p>
                </div>

                {orderError && (
                  <p className="order-error" role="alert">
                    {orderError}
                  </p>
                )}

                <button
                  className="checkout-button"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? 'Sending request...'
                    : canteenGroups.length > 1
                      ? `Request ${canteenGroups.length} canteens · ${formatCurrency(subtotal)}`
                      : `Request owner approval · ${formatCurrency(subtotal)}`}
                </button>
              </form>
            )}
          </>
        )}
      </aside>
    </>
  )
}
