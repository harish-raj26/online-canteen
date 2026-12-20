import { useEffect, useState } from 'react'
import { IconClock, IconPlus } from './Icons'

const LAYOUT_KEY = (id) => `campusbite_layout_${id || 'default'}`

function loadLayout(campusId) {
  try {
    const raw = window.localStorage.getItem(LAYOUT_KEY(campusId))
    return raw ? JSON.parse(raw) : { blocks: [], roads: [] }
  } catch {
    return { blocks: [], roads: [] }
  }
}

export default function CampusMapView({
  campuses = [],
  selectedCampus,
  onSelectCampus,
  onOpenAddCampus,
  onOpenAddCanteen,
  canteens,
  selectedCanteenId,
  onSelectCanteen,
  onOpenMenu,
  isLoading,
  error,
  onRetry,
}) {
  const [hoveredId, setHoveredId] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [openOnly, setOpenOnly] = useState(false)
  const [tool, setTool] = useState('view') // 'view' | 'block' | 'road-h' | 'road-v'
  const [layout, setLayout] = useState(() => loadLayout(selectedCampus?.id))

  useEffect(() => {
    setLayout(loadLayout(selectedCampus?.id))
  }, [selectedCampus?.id])

  function saveLayout(next) {
    setLayout(next)
    try {
      window.localStorage.setItem(LAYOUT_KEY(selectedCampus?.id), JSON.stringify(next))
    } catch {
      // ignore storage errors
    }
  }

  function handleCanvasClick(event) {
    if (tool === 'view') return
    const svg = event.currentTarget
    const rect = svg.getBoundingClientRect()
    const x = Math.round(((event.clientX - rect.left) / rect.width) * 1000)
    const y = Math.round(((event.clientY - rect.top) / rect.height) * 620)

    if (tool === 'block') {
      const label = window.prompt('Block / Building name:', 'Academic Block')
      if (!label || !label.trim()) return
      saveLayout({
        ...layout,
        blocks: [
          ...layout.blocks,
          { id: Date.now(), x: Math.max(80, Math.min(920, x)), y: Math.max(50, Math.min(570, y)), label: label.trim() },
        ],
      })
    } else if (tool === 'road-h') {
      saveLayout({
        ...layout,
        roads: [...layout.roads, { id: Date.now(), dir: 'h', pos: y }],
      })
    } else if (tool === 'road-v') {
      saveLayout({
        ...layout,
        roads: [...layout.roads, { id: Date.now(), dir: 'v', pos: x }],
      })
    }
  }

  function handleUndoLayout() {
    if (layout.blocks.length > 0 && layout.roads.length > 0) {
      const lastB = layout.blocks[layout.blocks.length - 1].id
      const lastR = layout.roads[layout.roads.length - 1].id
      if (lastB >= lastR) {
        saveLayout({ ...layout, blocks: layout.blocks.slice(0, -1) })
      } else {
        saveLayout({ ...layout, roads: layout.roads.slice(0, -1) })
      }
    } else if (layout.blocks.length > 0) {
      saveLayout({ ...layout, blocks: layout.blocks.slice(0, -1) })
    } else if (layout.roads.length > 0) {
      saveLayout({ ...layout, roads: layout.roads.slice(0, -1) })
    }
  }

  const visibleCanteens = openOnly
    ? canteens.filter((c) => c.isOpen)
    : canteens

  const activeId = hoveredId ?? selectedCanteenId ?? visibleCanteens[0]?.id
  const activeCanteen =
    canteens.find((c) => c.id === activeId) || canteens[0] || null

  function handlePinClick(canteen) {
    onSelectCanteen(canteen.id)
  }

  return (
    <section className="page-section map-page">
      {/* Friendly Campus Switcher Bar */}
      <div className="campus-bar">
        <div className="campus-bar-left">
          <span className="campus-bar-label">College Campus</span>
          <div className="campus-select-row">
            <select
              className="campus-switcher-select"
              aria-label="Select your college campus"
              value={selectedCampus?.id || ''}
              onChange={(e) => onSelectCampus(Number(e.target.value))}
            >
              {campuses.map((cp) => (
                <option key={cp.id} value={cp.id}>
                  {cp.name}{cp.city ? ` · ${cp.city}` : ''} ({cp.canteenCount})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="campus-bar-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onOpenAddCampus}
          >
            <IconPlus size={14} /> Add your college
          </button>
          <button
            type="button"
            className="add-button"
            onClick={onOpenAddCanteen}
          >
            <IconPlus size={14} /> Add canteen
          </button>
        </div>
      </div>

      <div className="map-hero-row">
        <div>
          <p className="eyebrow">
            <span className="status-dot" aria-hidden="true" />
            {selectedCampus
              ? `${selectedCampus.shortCode} · ${selectedCampus.city || 'CAMPUS MAP'}`
              : 'INTERACTIVE VIRTUAL CAMPUS MAP'}
          </p>
          <h2>{selectedCampus ? selectedCampus.name : 'Explore campus canteens'}</h2>
          <p className="map-subtitle">
            {selectedCampus?.description ||
              'Click any glowing pin on the map to inspect wait times, ratings, and open that canteen\'s menu.'}
          </p>
        </div>

        <div className="map-toolbar">
          {[
            ['view', 'Select'],
            ['block', '+ Block'],
            ['road-h', '+ Road H'],
            ['road-v', '+ Road V'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={tool === key ? 'category-button active' : 'category-button'}
              onClick={() => setTool(key)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className="category-button"
            onClick={handleUndoLayout}
            disabled={layout.blocks.length === 0 && layout.roads.length === 0}
          >
            Undo
          </button>
          <button
            type="button"
            className="category-button"
            onClick={() => saveLayout({ blocks: [], roads: [] })}
            disabled={layout.blocks.length === 0 && layout.roads.length === 0}
          >
            Clear
          </button>
          <button
            type="button"
            className={openOnly ? 'category-button active' : 'category-button'}
            onClick={() => setOpenOnly((prev) => !prev)}
            aria-pressed={openOnly}
          >
            Open now only
          </button>
          <div className="zoom-controls" aria-label="Map zoom controls">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.9, +(z - 0.15).toFixed(2)))}
              aria-label="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Reset zoom"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
              aria-label="Zoom in"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {isLoading && (
        <div className="notice">Loading virtual campus map...</div>
      )}

      {!isLoading && error && (
        <div className="notice notice-error" role="alert">
          <p>{error}</p>
          <button type="button" className="text-button" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}

      {!isLoading && !error && (
        <div className="map-layout">
          {/* Interactive SVG Campus Map */}
          <div className="map-canvas-card">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '12px 14px', borderBottom: '1px solid #e4eadb', background: '#f8faf4' }}>
            <strong style={{ fontSize: 12, color: '#173c30', marginRight: 4 }}>Layout Builder:</strong>
            {[
              ['view', 'Select'],
              ['block', '+ Block'],
              ['road-h', '+ Road H'],
              ['road-v', '+ Road V'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={tool === key ? 'category-button active' : 'category-button'}
                onClick={() => setTool(key)}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="add-button"
              onClick={onOpenAddCanteen}
            >
              + Canteen block
            </button>
            <button
              type="button"
              className="category-button"
              onClick={handleUndoLayout}
              disabled={layout.blocks.length === 0 && layout.roads.length === 0}
            >
              Undo
            </button>
            <button
              type="button"
              className="category-button"
              onClick={() => saveLayout({ blocks: [], roads: [] })}
              disabled={layout.blocks.length === 0 && layout.roads.length === 0}
            >
              Clear
            </button>
          </div>
          <div className="map-viewport">
              <div
                className="map-zoom-stage"
                style={{ transform: `scale(${zoom})` }}
              >
                <svg
                  className="campus-svg"
                  viewBox="0 0 1000 620"
                  role="img"
                  aria-label="Custom interactive campus layout map"
                  onClick={handleCanvasClick}
                  style={{ cursor: tool === 'view' ? 'default' : 'crosshair' }}
                >
                  <defs>
                    <pattern
                      id="campusGrid"
                      width="40"
                      height="40"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M 40 0 L 0 0 0 40"
                        fill="none"
                        stroke="#e3e9da"
                        strokeWidth="1"
                      />
                    </pattern>
                    <filter id="bldgShadow" x="-10%" y="-10%" width="125%" height="125%">
                      <feDropShadow
                        dx="0"
                        dy="4"
                        stdDeviation="4"
                        floodColor="#1b3528"
                        floodOpacity="0.1"
                      />
                    </filter>
                    <filter id="pinShadow" x="-30%" y="-30%" width="160%" height="160%">
                      <feDropShadow
                        dx="0"
                        dy="5"
                        stdDeviation="5"
                        floodColor="#11241c"
                        floodOpacity="0.28"
                      />
                    </filter>
                  </defs>

                  {/* Base terrain */}
                  <rect width="1000" height="620" rx="18" fill="#f1f5ea" />
                  <rect width="1000" height="620" rx="18" fill="url(#campusGrid)" />

                  {/* Custom roads */}
                  <g fill="none" stroke="#ffffff" strokeLinecap="round">
                    {layout.roads.map((r) =>
                      r.dir === 'h' ? (
                        <g key={r.id}>
                          <line x1="20" y1={r.pos} x2="980" y2={r.pos} strokeWidth="24" />
                          <line x1="20" y1={r.pos} x2="980" y2={r.pos} stroke="#d5ddd0" strokeWidth="2" strokeDasharray="8 10" />
                        </g>
                      ) : (
                        <g key={r.id}>
                          <line x1={r.pos} y1="20" x2={r.pos} y2="600" strokeWidth="24" />
                          <line x1={r.pos} y1="20" x2={r.pos} y2="600" stroke="#d5ddd0" strokeWidth="2" strokeDasharray="8 10" />
                        </g>
                      ),
                    )}
                  </g>

                  {/* Custom blocks */}
                  <g filter="url(#bldgShadow)">
                    {layout.blocks.map((b) => (
                      <g key={b.id}>
                        <rect
                          x={b.x - 80}
                          y={b.y - 38}
                          width="160"
                          height="76"
                          rx="12"
                          fill="#fffdf8"
                          stroke="#8eae7a"
                          strokeWidth="2"
                        />
                        <text x={b.x} y={b.y + 4} textAnchor="middle" className="map-bldg-title">
                          {b.label}
                        </text>
                      </g>
                    ))}
                  </g>

                  {/* Empty hint */}
                  {layout.blocks.length === 0 && layout.roads.length === 0 && (
                    <text x="500" y="310" textAnchor="middle" fill="#7c8e74" fontSize="15" fontWeight="600">
                      Click &quot;+ Block&quot;, &quot;+ Road H&quot;, or &quot;+ Road V&quot; above, then click anywhere to design your campus
                    </text>
                  )}

                  {/* Compass Rose */}
                  <g transform="translate(925, 68)">
                    <circle r="24" fill="#fffdf8" stroke="#c9d5be" strokeWidth="1.5" />
                    <polygon points="0,-16 5,-2 0,-5 -5,-2" fill="#173c30" />
                    <polygon points="0,16 5,2 0,5 -5,2" fill="#c3cec0" />
                    <text x="0" y="-27" textAnchor="middle" fontSize="10" fontWeight="800" fill="#173c30">
                      N
                    </text>
                  </g>

                  {/* Canteen Pins */}
                  {visibleCanteens.map((canteen) => {
                    const px = (canteen.mapX / 100) * 1000
                    const py = (canteen.mapY / 100) * 620
                    const isSelected = canteen.id === selectedCanteenId
                    const isHovered = canteen.id === hoveredId
                    const scale = isSelected || isHovered ? 1.14 : 1

                    return (
                      <g
                        key={canteen.id}
                        className="map-pin-group"
                        transform={`translate(${px}, ${py}) scale(${scale})`}
                        onClick={() => handlePinClick(canteen)}
                        onMouseEnter={() => setHoveredId(canteen.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        role="button"
                        tabIndex={0}
                        aria-label={`Select ${canteen.name} in ${canteen.building}`}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            handlePinClick(canteen)
                          }
                        }}
                      >
                        {(isSelected || isHovered) && (
                          <circle
                            r="34"
                            fill={canteen.accentColor}
                            opacity="0.2"
                            className="pin-pulse-ring"
                          />
                        )}
                        <circle
                          r="24"
                          fill={canteen.accentColor}
                          stroke={isSelected ? '#d6ef8d' : '#ffffff'}
                          strokeWidth={isSelected ? 4 : 3}
                          filter="url(#pinShadow)"
                        />
                        <text
                          y="5"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="13"
                          fontWeight="800"
                        >
                          {canteen.shortCode}
                        </text>

                        {/* Open indicator dot */}
                        <circle
                          cx="17"
                          cy="-17"
                          r="6"
                          fill={canteen.isOpen ? '#65c445' : '#c95e4c'}
                          stroke="#fff"
                          strokeWidth="2"
                        />

                        {/* Pin Name Tag */}
                        <g transform="translate(0, 38)">
                          <rect
                            x="-74"
                            y="-12"
                            width="148"
                            height="22"
                            rx="11"
                            fill={isSelected ? '#173c30' : '#ffffff'}
                            stroke={isSelected ? '#173c30' : '#cbd6c2'}
                            strokeWidth="1.2"
                          />
                          <text
                            y="3"
                            textAnchor="middle"
                            fontSize="10.5"
                            fontWeight="700"
                            fill={isSelected ? '#d6ef8d' : '#23392f'}
                          >
                            {canteen.name}
                          </text>
                        </g>
                      </g>
                    )
                  })}
                </svg>
              </div>
            </div>

            <div className="map-legend">
              <span>
                <i className="legend-dot open" /> Open canteen
              </span>
              <span>
                <i className="legend-dot closed" /> Closed
              </span>
              <span>
                <i className="legend-dot selected" /> Selected canteen
              </span>
              <span className="map-legend-tip">
                Tip: click a pin or choose a card on the right
              </span>
            </div>
          </div>

          {/* Right Panel: Selected Canteen Detail + List */}
          <div className="map-sidebar">
            {activeCanteen && (
              <article
                className="canteen-spotlight"
                style={{ '--accent': activeCanteen.accentColor }}
              >
                <div className="spotlight-header">
                  <span
                    className="canteen-badge-lg"
                    style={{ background: activeCanteen.accentColor }}
                  >
                    {activeCanteen.shortCode}
                  </span>
                  <div className="spotlight-title">
                    <span
                      className={
                        activeCanteen.isOpen
                          ? 'canteen-status open'
                          : 'canteen-status closed'
                      }
                    >
                      {activeCanteen.isOpen ? 'Open now' : 'Closed'}
                    </span>
                    <h3>{activeCanteen.name}</h3>
                    <p>{activeCanteen.building} · {activeCanteen.location}</p>
                  </div>
                </div>

                <p className="spotlight-desc">{activeCanteen.description}</p>

                <div className="spotlight-stats">
                  <div>
                    <strong>{activeCanteen.availableCount}</strong>
                    <span>Dishes</span>
                  </div>
                  <div>
                    <strong>~{activeCanteen.avgPrep} min</strong>
                    <span>Avg prep</span>
                  </div>
                  <div>
                    <strong>{activeCanteen.walkMins} min</strong>
                    <span>Walk</span>
                  </div>
                  <div>
                    <strong>★ {activeCanteen.rating}</strong>
                    <span>Rating</span>
                  </div>
                </div>

                <div className="spotlight-meta">
                  <span>
                    <IconClock size={13} /> {activeCanteen.hours}
                  </span>
                  <span>
                    Queue: <strong>{activeCanteen.activeOrders}</strong> active
                  </span>
                </div>

                <button
                  type="button"
                  className="checkout-button"
                  onClick={() => onOpenMenu(activeCanteen.id)}
                >
                  View {activeCanteen.name} Menu →
                </button>
              </article>
            )}

            <div className="canteen-list">
              <p className="eyebrow">ALL CAMPUS CANTEENS ({visibleCanteens.length})</p>
              {visibleCanteens.length === 0 ? (
                <div className="empty-state-card compact">
                  <h3>No canteens yet</h3>
                  <p>
                    Drop your first canteen pin on {selectedCampus?.name || 'this campus'} to get started!
                  </p>
                  <button
                    type="button"
                    className="checkout-button inline-btn"
                    onClick={onOpenAddCanteen}
                  >
                    <IconPlus size={14} /> Add first canteen
                  </button>
                </div>
              ) : (
                visibleCanteens.map((canteen) => {
                  const isActive = canteen.id === selectedCanteenId
                  return (
                    <button
                      key={canteen.id}
                      type="button"
                      className={
                        isActive ? 'canteen-list-card active' : 'canteen-list-card'
                      }
                      onMouseEnter={() => setHoveredId(canteen.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => onSelectCanteen(canteen.id)}
                      onDoubleClick={() => onOpenMenu(canteen.id)}
                    >
                      <span
                        className="canteen-code-sm"
                        style={{ background: canteen.accentColor }}
                      >
                        {canteen.shortCode}
                      </span>
                      <span className="canteen-list-info">
                        <strong>{canteen.name}</strong>
                        <small>{canteen.specialty}</small>
                      </span>
                      <span className="canteen-list-right">
                        <b>★ {canteen.rating}</b>
                        <small>{canteen.availableCount} items</small>
                      </span>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
