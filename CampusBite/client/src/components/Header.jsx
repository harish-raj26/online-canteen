import { IconBag, IconUser } from './Icons'

export default function Header({
  activeView,
  onNavigate,
  cartCount,
  user,
  onOpenAuth,
  onLogout,
  onOpenCart,
}) {
  const isShopkeeper = ['staff', 'shopkeeper'].includes(user?.role)

  const navItems = isShopkeeper
    ? [{ id: 'kitchen', label: 'Shopkeeper Portal' }]
    : [
        { id: 'map', label: 'Campus Map' },
        { id: 'menu', label: 'Menu' },
        { id: 'track', label: 'Track Order' },
        ...(user ? [{ id: 'orders', label: 'My Orders' }] : []),
      ]

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <button
          type="button"
          className="brand"
          onClick={() => onNavigate('map')}
          aria-label="CampusBite home"
        >
          <span className="brand-mark" aria-hidden="true">
            CB
          </span>
          <span className="brand-name">
            Campus<span>Bite</span>
          </span>
        </button>

        <nav className="site-nav" aria-label="Primary navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={
                activeView === item.id ? 'nav-link active' : 'nav-link'
              }
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="header-actions">
          {user ? (
            <div className="user-pill">
              <span className="user-avatar" aria-hidden="true">
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span className="user-name">{user.name.split(' ')[0]}</span>
              <button
                type="button"
                className="logout-btn"
                onClick={onLogout}
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="auth-btn"
              onClick={onOpenAuth}
            >
              <IconUser size={14} />
              <span>Sign in</span>
            </button>
          )}

          {!isShopkeeper && (
            <button
              type="button"
              className="header-cart"
              onClick={() => {
                if (activeView !== 'menu') {
                  onNavigate('menu')
                }
                onOpenCart()
              }}
              aria-label={`Open order cart with ${cartCount} items`}
            >
              <IconBag size={15} />
              <span className="header-cart-label">Order</span>
              <span className="header-cart-badge">{cartCount}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
