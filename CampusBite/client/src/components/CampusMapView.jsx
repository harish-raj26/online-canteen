import { useState } from 'react'
import { IconClock, IconPlus } from './Icons'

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
            <div className="map-viewport">
              <div
                className="map-zoom-stage"
                style={{ transform: `scale(${zoom})` }}
              >
                <svg
                  className="campus-svg"
                  viewBox="0 0 1000 620"
                  role="img"
                  aria-label="Interactive map of college campus showing canteens and buildings"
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

                  {/* Green lawn zones */}
                  <rect x="330" y="195" width="290" height="190" rx="26" fill="#dcedc8" />
                  <rect x="115" y="110" width="180" height="165" rx="22" fill="#e4f0d6" />
                  <rect x="650" y="365" width="240" height="155" rx="22" fill="#dcecd0" />
                  <ellipse cx="475" cy="290" rx="58" ry="38" fill="#cde3b8" />

                  {/* Campus roads / walkways */}
                  <g fill="none" stroke="#ffffff" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M 40 315 L 960 315" strokeWidth="26" />
                    <path d="M 475 50 L 475 585" strokeWidth="26" />
                    <path d="M 240 160 L 240 485" strokeWidth="16" />
                    <path d="M 740 155 L 740 480" strokeWidth="16" />
                    <path d="M 240 455 L 740 455" strokeWidth="16" />
                    <path d="M 240 185 L 740 185" strokeWidth="14" />
                  </g>

                  {/* Road center dashes */}
                  <g fill="none" stroke="#d5ddd0" strokeWidth="2" strokeDasharray="8 10">
                    <path d="M 40 315 L 960 315" />
                    <path d="M 475 50 L 475 585" />
                  </g>

                  {/* Decorative trees */}
                  {[
                    [95, 220], [105, 365], [150, 520], [360, 120],
                    [585, 115], [615, 225], [350, 355], [595, 365],
                    [875, 250], [895, 395], [645, 535], [405, 525],
                  ].map(([tx, ty], i) => (
                    <g key={i} transform={`translate(${tx}, ${ty})`}>
                      <circle r="13" fill="#b4d299" opacity="0.7" />
                      <circle r="8" cx="-2" cy="-2" fill="#8cb66e" opacity="0.75" />
                    </g>
                  ))}

                  {/* Buildings */}
                  <g filter="url(#bldgShadow)">
                    {/* CS & IT Block */}
                    <rect x="135" y="128" width="185" height="92" rx="12" fill="#fffdf8" stroke="#c8d6c0" strokeWidth="2" />
                    <text x="227" y="160" textAnchor="middle" className="map-bldg-title">CS &amp; IT Block</text>
                    <text x="227" y="178" textAnchor="middle" className="map-bldg-sub">Labs · Atrium</text>

                    {/* Central Library */}
                    <rect x="385" y="70" width="180" height="82" rx="12" fill="#fffdf8" stroke="#c8d6c0" strokeWidth="2" />
                    <text x="475" y="108" textAnchor="middle" className="map-bldg-title">Central Library</text>
                    <text x="475" y="125" textAnchor="middle" className="map-bldg-sub">Reading Halls</text>

                    {/* Central Academic Block */}
                    <rect x="372" y="218" width="206" height="96" rx="12" fill="#e9f2df" stroke="#8eae7a" strokeWidth="2" />
                    <text x="475" y="255" textAnchor="middle" className="map-bldg-title">Central Quad</text>
                    <text x="475" y="272" textAnchor="middle" className="map-bldg-sub">Academic Block</text>

                    {/* Mechanical & Civil Wing */}
                    <rect x="648" y="140" width="192" height="96" rx="12" fill="#fffdf8" stroke="#c8d6c0" strokeWidth="2" />
                    <text x="744" y="176" textAnchor="middle" className="map-bldg-title">Mech &amp; Civil Wing</text>
                    <text x="744" y="194" textAnchor="middle" className="map-bldg-sub">Workshops · Studios</text>

                    {/* Auditorium */}
                    <rect x="60" y="340" width="130" height="85" rx="12" fill="#fffdf8" stroke="#c8d6c0" strokeWidth="2" />
                    <text x="125" y="380" textAnchor="middle" className="map-bldg-title">Auditorium</text>
                    <text x="125" y="396" textAnchor="middle" className="map-bldg-sub">Main Hall</text>

                    {/* Admin Block */}
                    <rect x="405" y="488" width="140" height="72" rx="12" fill="#fffdf8" stroke="#c8d6c0" strokeWidth="2" />
                    <text x="475" y="520" textAnchor="middle" className="map-bldg-title">Admin Block</text>
                    <text x="475" y="536" textAnchor="middle" className="map-bldg-sub">Admissions · Office</text>

                    {/* Hostel Zone */}
                    <rect x="165" y="422" width="195" height="98" rx="12" fill="#fffdf8" stroke="#c8d6c0" strokeWidth="2" />
                    <text x="262" y="458" textAnchor="middle" className="map-bldg-title">Hostel Zone</text>
                    <text x="262" y="476" textAnchor="middle" className="map-bldg-sub">Blocks A, B &amp; C</text>

                    {/* Sports Complex */}
                    <rect x="665" y="386" width="195" height="114" rx="12" fill="#e6f3ea" stroke="#85b592" strokeWidth="2" />
                    <rect x="688" y="406" width="148" height="74" rx="6" fill="none" stroke="#a6cba9" strokeWidth="2" />
                    <line x1="762" y1="406" x2="762" y2="480" stroke="#a6cba9" strokeWidth="2" />
                    <circle cx="762" cy="443" r="14" fill="none" stroke="#a6cba9" strokeWidth="2" />
                    <text x="762" y="520" textAnchor="middle" className="map-bldg-title">Sports Complex</text>
                  </g>

                  {/* Main Gate Marker */}
                  <g transform="translate(475, 594)">
                    <rect x="-56" y="-14" width="112" height="24" rx="12" fill="#173c30" />
                    <text x="0" y="2" textAnchor="middle" fill="#d6ef8d" fontSize="11" fontWeight="700">
                      MAIN GATE
                    </text>
                  </g>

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
