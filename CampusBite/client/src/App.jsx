import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest, getErrorMessage, getStoredToken, setStoredToken } from './api'
import AddCampusModal from './components/AddCampusModal'
import AddCanteenModal from './components/AddCanteenModal'
import AddDishModal from './components/AddDishModal'
import AuthModal from './components/AuthModal'
import CampusMapView from './components/CampusMapView'
import CartPanel from './components/CartPanel'
import Header from './components/Header'
import KitchenDashboard from './components/KitchenDashboard'
import MenuView from './components/MenuView'
import MyOrdersView from './components/MyOrdersView'
import TrackOrderView from './components/TrackOrderView'
import './App.css'

const CART_STORAGE_KEY = 'campusbite_cart'
const CAMPUS_STORAGE_KEY = 'campusbite_selected_campus'
const CANTEEN_STORAGE_KEY = 'campusbite_selected_canteen'
const RECENT_ORDERS_KEY = 'campusbite_recent_orders'

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export default function App() {
  const [activeView, setActiveView] = useState('map')
  const [campuses, setCampuses] = useState([])
  const [selectedCampusId, setSelectedCampusId] = useState(() =>
    readJsonStorage(CAMPUS_STORAGE_KEY, null),
  )
  const [canteens, setCanteens] = useState([])
  const [selectedCanteenId, setSelectedCanteenId] = useState(() =>
    readJsonStorage(CANTEEN_STORAGE_KEY, null),
  )
  const [menuItems, setMenuItems] = useState([])
  const [isLoadingData, setIsLoadingData] = useState(true)
  const [dataError, setDataError] = useState('')
  const [cart, setCart] = useState(() => readJsonStorage(CART_STORAGE_KEY, {}))
  const [recentOrders, setRecentOrders] = useState(() =>
    readJsonStorage(RECENT_ORDERS_KEY, []),
  )
  const [trackCode, setTrackCode] = useState('')
  const [mobileCartOpen, setMobileCartOpen] = useState(false)

  const [user, setUser] = useState(null)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [staffAuthHint, setStaffAuthHint] = useState(false)
  const [addCampusOpen, setAddCampusOpen] = useState(false)
  const [addCanteenOpen, setAddCanteenOpen] = useState(false)
  const [addDishOpen, setAddDishOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone, id: Date.now() })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    } catch {
      // ignore storage errors
    }
  }, [cart])

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CAMPUS_STORAGE_KEY,
        JSON.stringify(selectedCampusId),
      )
    } catch {
      // ignore storage errors
    }
  }, [selectedCampusId])

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CANTEEN_STORAGE_KEY,
        JSON.stringify(selectedCanteenId),
      )
    } catch {
      // ignore storage errors
    }
  }, [selectedCanteenId])

  useEffect(() => {
    try {
      window.localStorage.setItem(
        RECENT_ORDERS_KEY,
        JSON.stringify(recentOrders.slice(0, 8)),
      )
    } catch {
      // ignore storage errors
    }
  }, [recentOrders])

  const loadData = useCallback(async (preferredCampusId, preferredCanteenId) => {
    setIsLoadingData(true)
    setDataError('')
    try {
      const [campusData, canteenData, itemsData] = await Promise.all([
        apiRequest('/api/campuses'),
        apiRequest('/api/canteens'),
        apiRequest('/api/menu'),
      ])
      if (
        !Array.isArray(campusData) ||
        !Array.isArray(canteenData) ||
        !Array.isArray(itemsData)
      ) {
        throw new Error('The server returned invalid data.')
      }

      setCampuses(campusData)
      setCanteens(canteenData)
      setMenuItems(itemsData)

      setSelectedCampusId((prev) => {
        const candidate = preferredCampusId ?? prev
        return campusData.some((cp) => cp.id === candidate)
          ? candidate
          : campusData[0]?.id ?? null
      })

      setSelectedCanteenId((prev) => {
        if (preferredCanteenId && canteenData.some((c) => c.id === preferredCanteenId)) {
          return preferredCanteenId
        }
        if (prev && canteenData.some((c) => c.id === prev)) {
          return prev
        }
        return canteenData[0]?.id ?? null
      })
    } catch (error) {
      setDataError(getErrorMessage(error))
    } finally {
      setIsLoadingData(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Restore session on mount
  useEffect(() => {
    if (!getStoredToken()) return
    apiRequest('/api/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setStoredToken(''))
  }, [])

  const selectedCampus = useMemo(
    () => campuses.find((cp) => cp.id === selectedCampusId) || campuses[0] || null,
    [campuses, selectedCampusId],
  )

  const campusCanteens = useMemo(() => {
    if (!selectedCampus) return canteens
    return canteens.filter((c) => c.campusId === selectedCampus.id)
  }, [canteens, selectedCampus])

  const selectedCanteen = useMemo(
    () =>
      campusCanteens.find((c) => c.id === selectedCanteenId) ||
      campusCanteens[0] ||
      null,
    [campusCanteens, selectedCanteenId],
  )

  const canteenMenuItems = useMemo(() => {
    if (!selectedCanteen) return []
    return menuItems.filter((item) => item.canteenId === selectedCanteen.id)
  }, [menuItems, selectedCanteen])

  const cartItems = useMemo(
    () =>
      menuItems
        .filter((item) => cart[item.id] && item.available)
        .map((item) => ({ ...item, quantity: cart[item.id] })),
    [menuItems, cart],
  )

  const cartCanteen = useMemo(() => {
    if (cartItems.length === 0) return selectedCanteen
    const cid = cartItems[0].canteenId
    return canteens.find((c) => c.id === cid) || selectedCanteen
  }, [cartItems, canteens, selectedCanteen])

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)

  function handleSelectCampus(campusId) {
    setSelectedCampusId(campusId)
    const firstInCampus = canteens.find((c) => c.campusId === campusId)
    setSelectedCanteenId(firstInCampus ? firstInCampus.id : null)
  }

  function handleChangeQuantity(menuItemId, amount) {
    setCart((current) => {
      const next = (current[menuItemId] || 0) + amount
      if (next <= 0) {
        const copy = { ...current }
        delete copy[menuItemId]
        return copy
      }
      return { ...current, [menuItemId]: Math.min(99, next) }
    })
  }

  function handleClearCart() {
    setCart({})
  }

  function handleOrderPlaced(ordersOrOrder) {
    const list = Array.isArray(ordersOrOrder) ? ordersOrOrder : [ordersOrOrder]
    setCart({})
    setRecentOrders((prev) => [
      ...list.map((o) => o.orderCode),
      ...prev.filter((c) => !list.some((o) => o.orderCode === c)),
    ])
    loadData(selectedCampusId, selectedCanteenId)
    showToast(
      list.length > 1
        ? `Sent ${list.length} requests for owner approval!`
        : `Request ${list[0].orderCode} sent to ${list[0].canteenName}!`,
    )
  }

  function handleOpenMenuForCanteen(canteenId) {
    setSelectedCanteenId(canteenId)
    setActiveView('menu')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleTrackOrder(code) {
    setTrackCode(code || '')
    setActiveView('track')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleReorder(items) {
    const nextCart = {}
    let added = 0
    let targetCanteenId = null
    for (const orderItem of items) {
      const menuItem = menuItems.find(
        (m) => m.id === orderItem.menuItemId && m.available,
      )
      if (menuItem) {
        nextCart[menuItem.id] =
          (nextCart[menuItem.id] || 0) + orderItem.quantity
        added += orderItem.quantity
        if (!targetCanteenId) targetCanteenId = menuItem.canteenId
      }
    }
    if (added === 0) {
      showToast('None of those items are currently available.', 'error')
      return
    }
    if (targetCanteenId) {
      setSelectedCanteenId(targetCanteenId)
      const targetCanteen = canteens.find((c) => c.id === targetCanteenId)
      if (targetCanteen?.campusId) setSelectedCampusId(targetCanteen.campusId)
    }
    setCart(nextCart)
    setActiveView('menu')
    showToast(`Added ${added} item(s) back to your tray.`)
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' })
    } catch {
      // ignore error
    }
    setStoredToken('')
    setUser(null)
    if (activeView === 'orders' || activeView === 'kitchen') setActiveView('map')
    showToast('Signed out.')
  }

  function openAuth(isStaff = false) {
    setStaffAuthHint(isStaff)
    setAuthModalOpen(true)
  }

  if (!user) {
    return (
      <div className="app-shell">
        <AuthModal
          standalone
          open
          onClose={() => {}}
          defaultStaffHint={staffAuthHint}
          campuses={campuses}
          selectedCampusId={selectedCampus?.id ?? null}
          onSelectCampus={handleSelectCampus}
          onOpenAddCampus={() => setAddCampusOpen(true)}
          onSuccess={(signedInUser) => {
            setUser(signedInUser)
            showToast(`Welcome, ${signedInUser.name}!`)
            if (['staff', 'shopkeeper'].includes(signedInUser.role)) {
              setActiveView('kitchen')
            } else {
              setActiveView('map')
            }
          }}
        />
        <AddCampusModal
          open={addCampusOpen}
          onClose={() => setAddCampusOpen(false)}
          onCreated={(campus) => {
            loadData(campus.id, null)
            setSelectedCampusId(campus.id)
            setAddCanteenOpen(true)
            showToast(`${campus.name} created! Now add a canteen/shop to it.`)
          }}
        />
        <AddCanteenModal
          open={addCanteenOpen}
          onClose={() => setAddCanteenOpen(false)}
          campus={selectedCampus}
          existingCanteens={campusCanteens}
          onCreated={(canteen) => {
            loadData(canteen.campusId || selectedCampusId, canteen.id)
            showToast(`${canteen.name} added to ${selectedCampus?.name}!`)
          }}
        />
        {toast && (
          <div
            className={toast.tone === 'error' ? 'toast error' : 'toast'}
            role="status"
          >
            {toast.message}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="app-shell">
      <Header
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view)
          setMobileCartOpen(false)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        cartCount={cartCount}
        user={user}
        onOpenAuth={() => openAuth(false)}
        onLogout={handleLogout}
        onOpenCart={() => setMobileCartOpen(true)}
      />

      <main className="page-main">
        {activeView === 'map' && (
          <CampusMapView
            campuses={campuses}
            selectedCampus={selectedCampus}
            onSelectCampus={handleSelectCampus}
            onOpenAddCampus={() => setAddCampusOpen(true)}
            onOpenAddCanteen={() => setAddCanteenOpen(true)}
            canteens={campusCanteens}
            selectedCanteenId={selectedCanteen?.id ?? null}
            onSelectCanteen={setSelectedCanteenId}
            onOpenMenu={handleOpenMenuForCanteen}
            isLoading={isLoadingData}
            error={dataError}
            onRetry={() => loadData(selectedCampusId, selectedCanteenId)}
          />
        )}

        {activeView === 'menu' && (
          <MenuView
            canteens={campusCanteens}
            selectedCanteen={selectedCanteen}
            onSelectCanteen={setSelectedCanteenId}
            onOpenMap={() => setActiveView('map')}
            onOpenAddDish={['staff', 'shopkeeper'].includes(user?.role) ? () => setAddDishOpen(true) : undefined}
            menuItems={canteenMenuItems}
            isLoading={isLoadingData}
            error={dataError}
            onRetry={() => loadData(selectedCampusId, selectedCanteenId)}
            cart={cart}
            onChangeQuantity={handleChangeQuantity}
            onQuickTrack={() => handleTrackOrder(recentOrders[0] || '')}
          >
            <CartPanel
              cartItems={cartItems}
              cartCanteen={cartCanteen}
              canteens={canteens}
              user={user}
              onChangeQuantity={handleChangeQuantity}
              onClearCart={handleClearCart}
              onOrderPlaced={handleOrderPlaced}
              onTrackOrder={handleTrackOrder}
              mobileOpen={mobileCartOpen}
              onCloseMobile={() => setMobileCartOpen(false)}
            />
          </MenuView>
        )}

        {activeView === 'track' && (
          <TrackOrderView
            initialCode={trackCode}
            recentOrders={recentOrders}
          />
        )}

        {activeView === 'orders' && (
          <MyOrdersView
            user={user}
            onTrackOrder={handleTrackOrder}
            onReorder={handleReorder}
            onBrowseMenu={() => setActiveView('map')}
          />
        )}

        {activeView === 'kitchen' && (
          <KitchenDashboard
            user={user}
            canteens={campusCanteens}
            menuItems={menuItems}
            onRefreshMenu={() => loadData(selectedCampusId, selectedCanteenId)}
            onOpenAuth={() => openAuth(true)}
            onToast={showToast}
          />
        )}

        <footer className="site-footer">
          <span>CampusBite</span>
          <span>
            {campuses.length} {campuses.length === 1 ? 'campus' : 'campuses'} ·{' '}
            {canteens.length} canteens · Interactive map &amp; live tracking
          </span>
        </footer>
      </main>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultStaffHint={staffAuthHint}
        onSuccess={(signedInUser) => {
          setUser(signedInUser)
          showToast(`Welcome, ${signedInUser.name}!`)
          if (['staff', 'shopkeeper'].includes(signedInUser.role)) {
            setActiveView('kitchen')
          } else if (activeView === 'kitchen') {
            setActiveView('map')
          }
        }}
      />

      <AddCampusModal
        open={addCampusOpen}
        onClose={() => setAddCampusOpen(false)}
        onCreated={(campus) => {
          loadData(campus.id, null)
          setSelectedCampusId(campus.id)
          setActiveView('map')
          setAddCanteenOpen(true)
          showToast(`${campus.name} created! Now add a canteen/shop to it.`)
        }}
      />

      <AddCanteenModal
        open={addCanteenOpen}
        onClose={() => setAddCanteenOpen(false)}
        campus={selectedCampus}
        existingCanteens={campusCanteens}
        onCreated={(canteen) => {
          loadData(canteen.campusId || selectedCampusId, canteen.id)
          setActiveView('map')
          showToast(`${canteen.name} pinned on the campus map!`)
        }}
      />

      <AddDishModal
        open={addDishOpen}
        onClose={() => setAddDishOpen(false)}
        canteen={selectedCanteen}
        onCreated={(item) => {
          loadData(selectedCampusId, selectedCanteenId)
          showToast(`${item.name} added to ${selectedCanteen?.name}!`)
        }}
      />

      {toast && (
        <div
          className={toast.tone === 'error' ? 'toast error' : 'toast'}
          role="status"
        >
          {toast.message}
        </div>
      )}
    </div>
  )
}
