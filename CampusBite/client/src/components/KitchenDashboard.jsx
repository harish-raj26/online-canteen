import { useCallback, useEffect, useState } from 'react'
import { apiRequest, getErrorMessage } from '../api'
import {
  formatCurrency,
  formatRelativeTime,
  ORDER_STATUS_META,
} from '../format'
import { IconEdit, IconPlus, IconRefresh, IconTrash, VegBadge } from './Icons'

const EMPTY_FORM = {
  canteenId: '',
  name: '',
  category: 'Snacks',
  description: '',
  image: '',
  price: '',
  prepTime: '10',
  isVeg: true,
  popular: false,
  available: true,
}

const NEXT_STATUS = {
  pending: { status: 'accepted', label: 'Accept' },
  accepted: { status: 'preparing', label: 'Start preparing' },
  preparing: { status: 'ready', label: 'Mark ready' },
  ready: { status: 'completed', label: 'Complete pickup' },
}

export default function KitchenDashboard({
  user,
  canteens = [],
  menuItems,
  onRefreshMenu,
  onOpenAuth,
  onToast,
}) {
  const [tab, setTab] = useState('queue')
  const [statusFilter, setStatusFilter] = useState('active')
  const [canteenFilter, setCanteenFilter] = useState('all')
  const [orders, setOrders] = useState([])
  const [stats, setStats] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  // Menu form
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [savingItem, setSavingItem] = useState(false)

  const isStaff = ['staff', 'shopkeeper'].includes(user?.role)
  const ownedCanteen =
    isStaff && canteens.length > 0
      ? canteens.find(
          (c) =>
            String(c.id) === String(user?.canteenId) ||
            (user?.studentId &&
              (c.shortCode?.toLowerCase() === user.studentId.toLowerCase() ||
                c.name.toLowerCase().includes(user.studentId.toLowerCase()))),
        ) || canteens[0]
      : null
  const activeCanteenId = ownedCanteen ? String(ownedCanteen.id) : 'all'
  const [prepTimes, setPrepTimes] = useState({})

  const loadData = useCallback(async (silent = false) => {
    if (!isStaff) return
    if (!silent) {
      setIsLoading(true)
      setError('')
    }
    try {
      const qs = activeCanteenId !== 'all' ? `?canteenId=${activeCanteenId}` : ''
      const [ordersData, statsData] = await Promise.all([
        apiRequest(`/api/orders${qs}`),
        apiRequest(`/api/stats${qs}`),
      ])
      setOrders(Array.isArray(ordersData) ? ordersData : [])
      setStats(statsData)
    } catch (err) {
      if (!silent) setError(getErrorMessage(err))
    } finally {
      if (!silent) setIsLoading(false)
    }
  }, [isStaff, activeCanteenId])

  useEffect(() => {
    if (!isStaff) return undefined
    loadData()
    const timer = window.setInterval(() => loadData(true), 5000)
    return () => window.clearInterval(timer)
  }, [isStaff, loadData])

  if (!isStaff) {
    return (
      <section className="page-section">
        <div className="empty-state-card staff-gate">
          <p className="eyebrow">STAFF PORTAL</p>
          <h3>Kitchen &amp; Canteen Management</h3>
          <p>
            Sign in with a staff account to manage live orders, toggle menu
            availability, edit items, and view daily sales insights.
          </p>
          <p className="staff-demo-hint">
            Demo staff account: <code>staff@campusbite.edu</code> /{' '}
            <code>staff123</code>
          </p>
          <button
            type="button"
            className="checkout-button inline-btn"
            onClick={onOpenAuth}
          >
            Sign in as staff
          </button>
        </div>
      </section>
    )
  }

  const filteredOrders = orders.filter((order) => {
    if (statusFilter === 'active') {
      return ['pending', 'accepted', 'preparing', 'ready'].includes(order.status)
    }
    if (statusFilter === 'all') return true
    return order.status === statusFilter
  })

  async function handleStatusChange(orderId, nextStatus, orderCode) {
    try {
      const prepMinutes = Number(prepTimes[orderId]) || 10
      await apiRequest(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          ...(nextStatus === 'accepted' ? { prepTime: prepMinutes } : {}),
        }),
      })
      if (nextStatus === 'accepted') {
        onToast(`Sent ${orderCode || `#${orderId}`} · Ready in ~${prepMinutes} min.`)
      } else if (nextStatus === 'cancelled') {
        onToast(`Rejected order ${orderCode || `#${orderId}`}.`)
      } else {
        onToast(`Order ${orderCode || `#${orderId}`} moved to ${nextStatus}.`)
      }
      loadData(true)
    } catch (err) {
      onToast(getErrorMessage(err), 'error')
    }
  }

  async function handleToggleAvailable(item) {
    try {
      await apiRequest(`/api/menu/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ available: !item.available }),
      })
      onToast(
        `${item.name} marked ${!item.available ? 'available' : 'sold out'}.`,
      )
      onRefreshMenu()
    } catch (err) {
      onToast(getErrorMessage(err), 'error')
    }
  }

  function startEdit(item) {
    setEditingId(item.id)
    setForm({
      canteenId: String(item.canteenId || canteens[0]?.id || ''),
      name: item.name,
      category: item.category,
      description: item.description,
      image: item.image || '',
      price: String(item.price),
      prepTime: String(item.prepTime || 10),
      isVeg: item.isVeg,
      popular: item.popular,
      available: item.available,
    })
    setFormError('')
    setShowForm(true)
  }

  function startCreate() {
    setEditingId(null)
    setForm({
      ...EMPTY_FORM,
      canteenId:
        canteenFilter !== 'all'
          ? canteenFilter
          : String(canteens[0]?.id || ''),
    })
    setFormError('')
    setShowForm(true)
  }

  async function handleSaveMenuItem(event) {
    event.preventDefault()
    if (savingItem) return
    setSavingItem(true)
    setFormError('')

    try {
      const payload = {
        canteenId: form.canteenId ? Number(form.canteenId) : undefined,
        name: form.name.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
        image: form.image.trim(),
        price: Number(form.price),
        prepTime: Number(form.prepTime),
        isVeg: form.isVeg,
        popular: form.popular,
        available: form.available,
      }

      if (editingId) {
        await apiRequest(`/api/menu/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        onToast('Menu item updated.')
      } else {
        await apiRequest('/api/menu', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        onToast('New menu item added.')
      }

      setShowForm(false)
      setEditingId(null)
      setForm(EMPTY_FORM)
      onRefreshMenu()
      loadData(true)
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setSavingItem(false)
    }
  }

  async function handleDeleteMenuItem(item) {
    if (!window.confirm(`Remove "${item.name}" from the menu?`)) return
    try {
      const res = await apiRequest(`/api/menu/${item.id}`, {
        method: 'DELETE',
      })
      onToast(
        res.markedUnavailable
          ? res.message
          : `${item.name} deleted from the menu.`,
      )
      onRefreshMenu()
      loadData(true)
    } catch (err) {
      onToast(getErrorMessage(err), 'error')
    }
  }

  const filteredMenuList =
    activeCanteenId === 'all'
      ? menuItems
      : menuItems.filter((item) => String(item.canteenId) === activeCanteenId)

  const maxUnits = Math.max(
    1,
    ...(stats?.topItems || []).map((item) => item.unitsSold),
  )

  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">STAFF OPERATIONS</p>
          <h2>Kitchen Portal</h2>
        </div>
        <div className="portal-head-actions">
          {ownedCanteen && (
            <span className="status-pill tone-accepted">
              {ownedCanteen.name}
            </span>
          )}
          <button
            type="button"
            className="secondary-button icon-btn"
            onClick={() => {
              loadData()
              onRefreshMenu()
            }}
          >
            <IconRefresh size={14} />
            Sync now
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card highlight">
          <span>Today&apos;s revenue</span>
          <strong>{formatCurrency(stats?.revenueToday || 0)}</strong>
          <small>{stats?.ordersToday || 0} orders today</small>
        </div>
        <div className="kpi-card">
          <span>Active queue</span>
          <strong>{stats?.activeQueue || 0}</strong>
          <small>
            {stats?.statusCounts?.pending || 0} pending ·{' '}
            {stats?.statusCounts?.preparing || 0} cooking
          </small>
        </div>
        <div className="kpi-card">
          <span>Ready for pickup</span>
          <strong>{stats?.statusCounts?.ready || 0}</strong>
          <small>Waiting at Counter 1</small>
        </div>
        <div className="kpi-card">
          <span>Total revenue</span>
          <strong>{formatCurrency(stats?.totalRevenue || 0)}</strong>
          <small>{stats?.totalOrders || 0} all-time orders</small>
        </div>
      </div>

      {/* Tabs */}
      <div className="portal-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'queue'}
          className={tab === 'queue' ? 'portal-tab active' : 'portal-tab'}
          onClick={() => setTab('queue')}
        >
          Live Orders ({stats?.activeQueue || 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'menu'}
          className={tab === 'menu' ? 'portal-tab active' : 'portal-tab'}
          onClick={() => setTab('menu')}
        >
          Menu Manager ({filteredMenuList.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'insights'}
          className={tab === 'insights' ? 'portal-tab active' : 'portal-tab'}
          onClick={() => setTab('insights')}
        >
          Sales Insights
        </button>
      </div>

      {/* Live Queue Tab */}
      {tab === 'queue' && (
        <div>
          <div className="queue-filters">
            {[
              ['active', 'Active'],
              ['pending', 'Pending'],
              ['accepted', 'Accepted'],
              ['preparing', 'Preparing'],
              ['ready', 'Ready'],
              ['completed', 'Completed'],
              ['cancelled', 'Cancelled'],
              ['all', 'All'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={
                  statusFilter === key
                    ? 'category-button active'
                    : 'category-button'
                }
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {isLoading && <p className="notice">Loading kitchen queue...</p>}
          {!isLoading && error && <p className="notice notice-error">{error}</p>}

          {!isLoading && !error && filteredOrders.length === 0 && (
            <div className="empty-state-card">
              <h3>All caught up!</h3>
              <p>No orders match this filter right now.</p>
            </div>
          )}

          {!isLoading && !error && filteredOrders.length > 0 && (
            <div className="kitchen-grid">
              {filteredOrders.map((order) => {
                const meta =
                  ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending
                const nextAction = NEXT_STATUS[order.status]

                return (
                  <article
                    className={`kitchen-card tone-border-${meta.tone}`}
                    key={order.id}
                  >
                    <div className="kitchen-card-top">
                      <div>
                        <h3>{order.orderCode}</h3>
                        <p>
                          {order.customerName}
                          {order.studentId ? ` · ${order.studentId}` : ''}
                        </p>
                      </div>
                      <span className={`status-pill tone-${meta.tone}`}>
                        {meta.label}
                      </span>
                    </div>

                    <div className="kitchen-meta-row">
                      <strong>{order.canteenName}</strong>
                      <span>{formatRelativeTime(order.createdAt)}</span>
                      <span>Pickup: {order.pickupSlot}</span>
                    </div>

                    <ul className="kitchen-items">
                      {order.items.map((item) => (
                        <li key={item.id}>
                          <strong>{item.quantity}×</strong>
                          <span>{item.name}</span>
                        </li>
                      ))}
                    </ul>

                    {order.notes && (
                      <p className="kitchen-notes">Note: {order.notes}</p>
                    )}

                    <div className="kitchen-card-bottom">
                      <strong>{formatCurrency(order.total)}</strong>
                      <div className="kitchen-actions">
                        {order.status === 'pending' && (
                          <input
                            type="number"
                            min="1"
                            max="120"
                            aria-label="Preparation time in minutes"
                            title="Prep time (mins)"
                            value={prepTimes[order.id] ?? 10}
                            onChange={(e) =>
                              setPrepTimes((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            style={{ width: 58, padding: '6px 8px', borderRadius: 8, border: '1px solid #d9dfd1', fontSize: 12 }}
                          />
                        )}
                        {nextAction && (
                          <button
                            type="button"
                            className="add-button"
                            onClick={() =>
                              handleStatusChange(order.id, nextAction.status, order.orderCode)
                            }
                          >
                            {order.status === 'pending'
                              ? `Accept & Send ${prepTimes[order.id] ?? 10}m`
                              : nextAction.label}
                          </button>
                        )}
                        {['pending', 'accepted'].includes(order.status) && (
                          <button
                            type="button"
                            className="secondary-button"
                            title="Already prepared (e.g., puffs, cake) — mark ready immediately"
                            onClick={() =>
                              handleStatusChange(order.id, 'ready', order.orderCode)
                            }
                          >
                            Ready to take away
                          </button>
                        )}
                        {['pending', 'accepted', 'preparing'].includes(order.status) && (
                          <button
                            type="button"
                            className="danger-ghost-btn"
                            onClick={() =>
                              handleStatusChange(order.id, 'cancelled', order.orderCode)
                            }
                          >
                            {order.status === 'pending' ? 'Reject' : 'Cancel'}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Menu Manager Tab */}
      {tab === 'menu' && (
        <div>
          <div className="menu-mgr-header">
            <p className="muted-copy">
              {stats?.menuAvailable ?? menuItems.filter((i) => i.available).length}{' '}
              of {menuItems.length} items currently available on the menu.
            </p>
            <button
              type="button"
              className="add-button"
              onClick={startCreate}
            >
              <IconPlus size={14} /> Add dish
            </button>
          </div>

          {showForm && (
            <form className="menu-form-card" onSubmit={handleSaveMenuItem}>
              <h3>{editingId ? 'Edit menu item' : 'Add new menu item'}</h3>
              <div className="menu-form-grid">
                <label>
                  <span>Canteen</span>
                  <select
                    value={form.canteenId}
                    onChange={(e) =>
                      setForm({ ...form, canteenId: e.target.value })
                    }
                    required
                  >
                    {canteens.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Dish name</span>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Aloo Paratha"
                  />
                </label>
                <label>
                  <span>Category</span>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                  >
                    <option value="Snacks">Snacks</option>
                    <option value="Meals">Meals</option>
                    <option value="Drinks">Drinks</option>
                    <option value="Desserts">Desserts</option>
                  </select>
                </label>
                <label>
                  <span>Price (INR)</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                  />
                </label>
                <label>
                  <span>Prep time (mins)</span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.prepTime}
                    onChange={(e) =>
                      setForm({ ...form, prepTime: e.target.value })
                    }
                  />
                </label>
              </div>
              <label className="menu-form-full">
                <span>Description</span>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Short appetizing description..."
                />
              </label>

              <label className="menu-form-full">
                <span>Image URL (optional)</span>
                <input
                  type="url"
                  value={form.image}
                  onChange={(e) =>
                    setForm({ ...form, image: e.target.value })
                  }
                  placeholder="https://example.com/dish.jpg"
                />
              </label>

              <div className="checkbox-row">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.isVeg}
                    onChange={(e) =>
                      setForm({ ...form, isVeg: e.target.checked })
                    }
                  />
                  Vegetarian
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.popular}
                    onChange={(e) =>
                      setForm({ ...form, popular: e.target.checked })
                    }
                  />
                  Popular badge
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.available}
                    onChange={(e) =>
                      setForm({ ...form, available: e.target.checked })
                    }
                  />
                  Available now
                </label>
              </div>

              {formError && <p className="order-error">{formError}</p>}

              <div className="menu-form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="checkout-button inline-btn"
                  disabled={savingItem}
                >
                  {savingItem
                    ? 'Saving...'
                    : editingId
                      ? 'Save changes'
                      : 'Create item'}
                </button>
              </div>
            </form>
          )}

          <div className="menu-table-wrap">
            <table className="menu-table">
              <thead>
                <tr>
                  <th>Dish</th>
                  <th>Canteen</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Prep</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredMenuList.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="table-dish">
                        <VegBadge isVeg={item.isVeg} />
                        <div>
                          <strong>{item.name}</strong>
                          <span>{item.description}</span>
                        </div>
                      </div>
                    </td>
                    <td>{item.canteenName || '—'}</td>
                    <td>{item.category}</td>
                    <td>{formatCurrency(item.price)}</td>
                    <td>{item.prepTime} min</td>
                    <td>
                      <button
                        type="button"
                        className={
                          item.available
                            ? 'toggle-pill on'
                            : 'toggle-pill off'
                        }
                        onClick={() => handleToggleAvailable(item)}
                      >
                        {item.available ? 'Available' : 'Sold out'}
                      </button>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="icon-action-btn"
                          title="Edit"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => startEdit(item)}
                        >
                          <IconEdit size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-action-btn danger"
                          title="Delete"
                          aria-label={`Delete ${item.name}`}
                          onClick={() => handleDeleteMenuItem(item)}
                        >
                          <IconTrash size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sales Insights Tab */}
      {tab === 'insights' && (
        <div className="insights-grid">
          <div className="insight-card">
            <h3>Top selling dishes</h3>
            {(!stats?.topItems || stats.topItems.length === 0) ? (
              <p className="muted-copy">No sales recorded yet.</p>
            ) : (
              <ul className="bar-list">
                {stats.topItems.map((item) => (
                  <li key={item.name}>
                    <div className="bar-label-row">
                      <strong>{item.name}</strong>
                      <span>
                        {item.unitsSold} sold · {formatCurrency(item.revenue)}
                      </span>
                    </div>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.round((item.unitsSold / maxUnits) * 100)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="insight-card">
            <h3>Revenue by category</h3>
            {(!stats?.categoryBreakdown ||
              stats.categoryBreakdown.length === 0) ? (
              <p className="muted-copy">No category data yet.</p>
            ) : (
              <ul className="category-stat-list">
                {stats.categoryBreakdown.map((cat) => (
                  <li key={cat.category}>
                    <div>
                      <strong>{cat.category}</strong>
                      <span>{cat.unitsSold} items sold</span>
                    </div>
                    <strong>{formatCurrency(cat.revenue)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
