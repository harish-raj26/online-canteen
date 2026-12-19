import { useMemo, useState } from 'react'
import { formatCurrency } from '../format'
import {
  CategoryIllustration,
  IconClock,
  IconMinus,
  IconPlus,
  IconSearch,
  VegBadge,
} from './Icons'

export default function MenuView({
  canteens = [],
  selectedCanteen,
  onSelectCanteen,
  onOpenMap,
  onOpenAddDish,
  menuItems,
  isLoading,
  error,
  onRetry,
  cart,
  onChangeQuantity,
  onQuickTrack,
  children,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const [vegOnly, setVegOnly] = useState(false)
  const [sortBy, setSortBy] = useState('popular')

  const categories = useMemo(
    () => ['All', ...new Set(menuItems.map((item) => item.category))],
    [menuItems],
  )

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = menuItems.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false
      if (vegOnly && !item.isVeg) return false
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price)
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price)
    if (sortBy === 'fastest') return [...list].sort((a, b) => a.prepTime - b.prepTime)
    return [...list].sort((a, b) => Number(b.popular) - Number(a.popular) || a.id - b.id)
  }, [menuItems, activeCategory, vegOnly, searchQuery, sortBy])

  const availableCount = menuItems.filter((item) => item.available).length

  return (
    <>
      <section
        className="hero-banner"
        aria-labelledby="hero-title"
        style={
          selectedCanteen
            ? { background: `radial-gradient(circle at 86% 22%, rgba(216, 240, 150, 0.2), transparent 26%), ${selectedCanteen.accentColor}` }
            : undefined
        }
      >
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="status-dot" aria-hidden="true" />
            {selectedCanteen
              ? `${selectedCanteen.building.toUpperCase()} · ${selectedCanteen.hours}`
              : 'CANTEEN OPEN · 8:00 AM – 8:00 PM'}
          </p>
          <h1 id="hero-title">
            {selectedCanteen ? selectedCanteen.name : 'CampusBite Menu'}
          </h1>
          <p className="hero-description">
            {selectedCanteen
              ? selectedCanteen.description
              : 'Skip the counter queue. Browse fresh campus favorites and track your order live.'}
          </p>
          <div className="hero-stats">
            <div>
              <strong>{availableCount}</strong>
              <span>Items ready</span>
            </div>
            <div>
              <strong>~{selectedCanteen?.avgPrep || 8} min</strong>
              <span>Avg. prep time</span>
            </div>
            <div>
              <strong>★ {selectedCanteen?.rating || 4.6}</strong>
              <span>Campus rating</span>
            </div>
            <div>
              <strong>{selectedCanteen?.activeOrders || 0}</strong>
              <span>In queue</span>
            </div>
          </div>
        </div>

        <div className="pickup-card">
          <span
            className="pickup-icon"
            aria-hidden="true"
            style={
              selectedCanteen
                ? { background: selectedCanteen.accentColor, color: '#d6ef8d' }
                : undefined
            }
          >
            {selectedCanteen?.shortCode || 'CB'}
          </span>
          <div>
            <p className="pickup-label">
              {selectedCanteen?.location || 'EXPRESS PICKUP'}
            </p>
            <p className="pickup-title">
              {selectedCanteen
                ? `${selectedCanteen.walkMins} min walk from Quad`
                : 'Order ahead, grab fast'}
            </p>
            <p className="pickup-description">
              Specialty: {selectedCanteen?.specialty || 'Campus favorites'}.
            </p>
            <div className="pickup-links">
              <button
                type="button"
                className="pickup-track-link"
                onClick={onOpenMap}
              >
                Switch on map →
              </button>
              <button
                type="button"
                className="pickup-track-link secondary"
                onClick={onQuickTrack}
              >
                Track order
              </button>
            </div>
          </div>
        </div>
      </section>

      {canteens.length > 0 && (
        <div className="canteen-switcher-strip" aria-label="Switch canteen">
          <span className="switcher-label">Canteens:</span>
          <div className="switcher-pills">
            {canteens.map((c) => (
              <button
                key={c.id}
                type="button"
                className={
                  selectedCanteen?.id === c.id
                    ? 'canteen-pill active'
                    : 'canteen-pill'
                }
                onClick={() => onSelectCanteen(c.id)}
              >
                <span
                  className="canteen-pill-dot"
                  style={{ background: c.accentColor }}
                />
                {c.name}
                <small>{c.availableCount}</small>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="content-layout">
        <section className="menu-section" aria-labelledby="menu-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">WHAT SOUNDS GOOD?</p>
              <h2 id="menu-title">Today&apos;s menu</h2>
            </div>
            <div className="menu-heading-right">
              <span className="menu-count">
                {filteredItems.length} of {menuItems.length}{' '}
                {menuItems.length === 1 ? 'item' : 'items'}
              </span>
              {selectedCanteen && onOpenAddDish && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={onOpenAddDish}
                >
                  <IconPlus size={13} /> Add dish
                </button>
              )}
            </div>
          </div>

          {!isLoading && !error && menuItems.length > 0 && (
            <div className="menu-controls">
              <div className="menu-controls-top">
                <label className="menu-search">
                  <IconSearch size={16} />
                  <span className="sr-only">Search the menu</span>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search dishes, snacks, drinks..."
                  />
                </label>

                <button
                  type="button"
                  className={vegOnly ? 'veg-toggle active' : 'veg-toggle'}
                  aria-pressed={vegOnly}
                  onClick={() => setVegOnly((prev) => !prev)}
                >
                  <VegBadge isVeg />
                  <span>Veg only</span>
                </button>

                <label className="sort-select">
                  <span className="sr-only">Sort menu</span>
                  <select
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value)}
                  >
                    <option value="popular">Popular first</option>
                    <option value="price-asc">Price: Low to high</option>
                    <option value="price-desc">Price: High to low</option>
                    <option value="fastest">Fastest prep</option>
                  </select>
                </label>
              </div>

              <div className="category-filter" aria-label="Filter by category">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    className={
                      activeCategory === category
                        ? 'category-button active'
                        : 'category-button'
                    }
                    aria-pressed={activeCategory === category}
                    onClick={() => setActiveCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isLoading && (
            <div className="menu-grid" aria-busy="true">
              {[1, 2, 3, 4].map((n) => (
                <div className="skeleton-card" key={n}>
                  <div className="skeleton-art" />
                  <div className="skeleton-line wide" />
                  <div className="skeleton-line" />
                </div>
              ))}
            </div>
          )}

          {!isLoading && error && (
            <div className="notice notice-error" role="alert">
              <p>{error}</p>
              <button className="text-button" type="button" onClick={onRetry}>
                Try again
              </button>
            </div>
          )}

          {!isLoading && !error && menuItems.length === 0 && (
            <div className="empty-state-card">
              <h3>No dishes on this menu yet</h3>
              <p>
                Be the first to add items for{' '}
                <strong>{selectedCanteen?.name || 'this canteen'}</strong>!
              </p>
              {selectedCanteen && (
                <button
                  type="button"
                  className="checkout-button inline-btn"
                  onClick={onOpenAddDish}
                >
                  <IconPlus size={14} /> Add first dish
                </button>
              )}
            </div>
          )}

          {!isLoading &&
            !error &&
            menuItems.length > 0 &&
            filteredItems.length === 0 && (
              <div className="notice empty-filter">
                <p>No dishes match your current search or filters.</p>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setSearchQuery('')
                    setActiveCategory('All')
                    setVegOnly(false)
                  }}
                >
                  Reset filters
                </button>
              </div>
            )}

          {!isLoading && !error && filteredItems.length > 0 && (
            <div className="menu-grid">
              {filteredItems.map((item, idx) => {
                const qty = cart[item.id] || 0
                const catKey = item.category.toLowerCase()

                return (
                  <article
                    className={
                      item.available
                        ? 'menu-card menu-card-anim'
                        : 'menu-card menu-card-anim is-unavailable'
                    }
                    style={{ '--stagger': `${Math.min(idx, 10) * 45}ms` }}
                    key={`${selectedCanteen?.id}-${activeCategory}-${item.id}`}
                  >
                    <div className={`menu-card-art cat-${catKey}`}>
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="menu-card-photo"
                          loading="lazy"
                        />
                      ) : (
                        <div className="menu-card-art-icon">
                          <CategoryIllustration category={item.category} />
                        </div>
                      )}
                      <div className="menu-card-badges">
                        {item.popular && (
                          <span className="badge-popular">Popular</span>
                        )}
                        <span className="menu-card-category">
                          {item.category}
                        </span>
                      </div>
                    </div>

                    <div className="menu-card-body">
                      <div className="menu-card-title-row">
                        <div className="menu-title-with-diet">
                          <VegBadge isVeg={item.isVeg} />
                          <h3>{item.name}</h3>
                        </div>
                        <span className="menu-price">
                          {formatCurrency(item.price)}
                        </span>
                      </div>

                      <p className="menu-description">{item.description}</p>

                      <div className="menu-card-footer">
                        <div className="menu-meta">
                          <span
                            className={
                              item.available
                                ? 'availability'
                                : 'availability unavailable'
                            }
                          >
                            {item.available ? 'Available' : 'Sold out'}
                          </span>
                          <span className="prep-time">
                            <IconClock size={12} />
                            {item.prepTime} min
                          </span>
                        </div>

                        {qty > 0 && item.available ? (
                          <div
                            className="card-stepper"
                            aria-label={`${item.name} quantity in cart`}
                          >
                            <button
                              type="button"
                              aria-label={`Remove one ${item.name}`}
                              onClick={() => onChangeQuantity(item.id, -1)}
                            >
                              <IconMinus size={13} />
                            </button>
                            <span>{qty}</span>
                            <button
                              type="button"
                              aria-label={`Add one more ${item.name}`}
                              onClick={() => onChangeQuantity(item.id, 1)}
                            >
                              <IconPlus size={13} />
                            </button>
                          </div>
                        ) : (
                          <button
                            className="add-button"
                            type="button"
                            disabled={!item.available}
                            onClick={() => onChangeQuantity(item.id, 1)}
                            aria-label={`Add ${item.name} to your order`}
                          >
                            Add <IconPlus size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {children}
      </div>
    </>
  )
}
