import { useRef, useState } from 'react'
import { apiRequest, getErrorMessage } from '../api'
import { IconClose, IconPlus, IconTrash } from './Icons'

const COLOR_SWATCHES = [
  '#173c30',
  '#2b5b7a',
  '#7a4d22',
  '#5b3b75',
  '#2b7346',
  '#9c3d35',
]

export default function AddCanteenModal({
  open,
  onClose,
  campus,
  existingCanteens = [],
  onCreated,
}) {
  const svgRef = useRef(null)
  const [name, setName] = useState('')
  const [building, setBuilding] = useState('Main Academic Block')
  const [location, setLocation] = useState('Ground Floor')
  const [specialty, setSpecialty] = useState('')
  const [hours, setHours] = useState('8:00 AM – 8:00 PM')
  const [avgPrep, setAvgPrep] = useState('8')
  const [walkMins, setWalkMins] = useState('3')
  const [accentColor, setAccentColor] = useState('#2b5b7a')
  const [mapX, setMapX] = useState(50)
  const [mapY, setMapY] = useState(50)
  const [items, setItems] = useState([
    { name: '', category: 'Snacks', price: '', isVeg: true },
  ])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  function handleMapClick(event) {
    if (!svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const xPct = ((event.clientX - rect.left) / rect.width) * 100
    const yPct = ((event.clientY - rect.top) / rect.height) * 100
    setMapX(Math.round(Math.min(92, Math.max(8, xPct))))
    setMapY(Math.round(Math.min(88, Math.max(12, yPct))))
  }

  function updateItem(idx, patch) {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    )
  }

  function resetAndClose() {
    setName('')
    setBuilding('Main Academic Block')
    setLocation('Ground Floor')
    setSpecialty('')
    setHours('8:00 AM – 8:00 PM')
    setAvgPrep('8')
    setWalkMins('3')
    setAccentColor('#2b5b7a')
    setMapX(50)
    setMapY(50)
    setItems([{ name: '', category: 'Snacks', price: '', isVeg: true }])
    setError('')
    onClose()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return
    if (name.trim().length < 2) {
      setError('Please enter a canteen name.')
      return
    }

    setIsSubmitting(true)
    setError('')

    try {
      const preparedItems = items
        .filter((it) => it.name.trim() && it.price !== '' && Number(it.price) >= 0)
        .map((it) => ({
          name: it.name.trim(),
          category: it.category || 'Snacks',
          price: Number(it.price),
          isVeg: it.isVeg,
        }))

      const created = await apiRequest('/api/canteens', {
        method: 'POST',
        body: JSON.stringify({
          campusId: campus?.id,
          name: name.trim(),
          building: building.trim() || 'Main Block',
          location: location.trim() || 'Ground Floor',
          specialty: specialty.trim() || 'Snacks, Meals & Drinks',
          hours: hours.trim() || '8:00 AM – 8:00 PM',
          avgPrep: Number(avgPrep) || 8,
          walkMins: Number(walkMins) || 3,
          accentColor,
          mapX,
          mapY,
          items: preparedItems,
        }),
      })

      onCreated(created)
      resetAndClose()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-canteen-title"
    >
      <div className="modal-card modal-wide">
        <button
          type="button"
          className="modal-close"
          onClick={resetAndClose}
          aria-label="Close add canteen modal"
        >
          <IconClose size={18} />
        </button>

        <p className="eyebrow">{campus ? campus.name.toUpperCase() : 'NEW CANTEEN'}</p>
        <h2 id="add-canteen-title">Add a canteen on the map</h2>
        <p className="modal-subtitle">
          Click anywhere on the mini campus map below to place your canteen pin.
        </p>

        <form className="modal-form" onSubmit={handleSubmit}>
          {/* Interactive Click-to-Place Mini Map */}
          <div className="mini-map-picker">
            <svg
              ref={svgRef}
              viewBox="0 0 1000 420"
              className="mini-map-svg"
              onClick={handleMapClick}
              role="application"
              aria-label="Click to place canteen pin on campus map"
            >
              <defs>
                <pattern id="miniGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#dde4d3" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="1000" height="420" rx="14" fill="#eef3e6" />
              <rect width="1000" height="420" rx="14" fill="url(#miniGrid)" />
              {(() => {
                let layout = { blocks: [], roads: [] }
                try {
                  const raw = window.localStorage.getItem(`campusbite_layout_${campus?.id || 'default'}`)
                  if (raw) layout = JSON.parse(raw)
                } catch {
                  // ignore
                }
                return (
                  <>
                    {(layout.roads || []).map((r) =>
                      r.dir === 'h' ? (
                        <line
                          key={r.id}
                          x1="20"
                          y1={(r.pos / 620) * 420}
                          x2="980"
                          y2={(r.pos / 620) * 420}
                          stroke="#ffffff"
                          strokeWidth="16"
                        />
                      ) : (
                        <line
                          key={r.id}
                          x1={r.pos}
                          y1="20"
                          x2={r.pos}
                          y2="400"
                          stroke="#ffffff"
                          strokeWidth="16"
                        />
                      ),
                    )}
                    {(layout.blocks || []).map((b) => {
                      const w = b.w || 150
                      const h = ((b.h || 76) / 620) * 420
                      const bx = b.w ? b.x : b.x - w / 2
                      const by = b.h ? (b.y / 620) * 420 : (b.y / 620) * 420 - h / 2
                      return (
                        <g key={b.id}>
                          <rect
                            x={bx}
                            y={by}
                            width={w}
                            height={h}
                            rx="10"
                            fill="#ffffff"
                            stroke="#8eae7a"
                            strokeWidth="1.5"
                          />
                          <text
                            x={bx + w / 2}
                            y={by + h / 2 + 5}
                            textAnchor="middle"
                            fontSize="13"
                            fontWeight="700"
                            fill="#355232"
                          >
                            {b.label}
                          </text>
                        </g>
                      )
                    })}
                  </>
                )
              })()}

              {/* Existing canteen pins (muted) */}
              {existingCanteens.map((c) => (
                <circle
                  key={c.id}
                  cx={(c.mapX / 100) * 1000}
                  cy={(c.mapY / 100) * 420}
                  r="11"
                  fill={c.accentColor}
                  opacity="0.35"
                  stroke="#fff"
                  strokeWidth="2"
                />
              ))}

              {/* New dropped pin */}
              <g transform={`translate(${(mapX / 100) * 1000}, ${(mapY / 100) * 420})`}>
                <circle r="24" fill={accentColor} opacity="0.22" />
                <circle r="16" fill={accentColor} stroke="#d6ef8d" strokeWidth="3.5" />
                <text y="5" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="800">
                  {name.trim() ? name.trim().slice(0, 2).toUpperCase() : '+'}
                </text>
              </g>
            </svg>
            <div className="mini-map-coords">
              Pin placed at <strong>X: {mapX}% · Y: {mapY}%</strong> (click map to move)
            </div>
          </div>

          <div className="field-row">
            <label>
              <span>Canteen name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Library Espresso Corner"
              />
            </label>
            <label>
              <span>Building *</span>
              <input
                type="text"
                required
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                placeholder="e.g. Central Library"
              />
            </label>
          </div>

          <div className="field-row">
            <label>
              <span>Location / Floor</span>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Ground Floor Lobby"
              />
            </label>
            <label>
              <span>Specialty</span>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="e.g. Cold Coffee & Puffs"
              />
            </label>
          </div>

          <div className="field-row-3">
            <label>
              <span>Open hours</span>
              <input
                type="text"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
              />
            </label>
            <label>
              <span>Avg prep (min)</span>
              <input
                type="number"
                min="1"
                value={avgPrep}
                onChange={(e) => setAvgPrep(e.target.value)}
              />
            </label>
            <label>
              <span>Walk (min)</span>
              <input
                type="number"
                min="1"
                value={walkMins}
                onChange={(e) => setWalkMins(e.target.value)}
              />
            </label>
          </div>

          <div className="swatch-group">
            <span className="field-label">Pin color</span>
            <div className="swatch-row">
              {COLOR_SWATCHES.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={
                    accentColor === color ? 'color-swatch active' : 'color-swatch'
                  }
                  style={{ background: color }}
                  aria-label={`Select color ${color}`}
                  onClick={() => setAccentColor(color)}
                />
              ))}
            </div>
          </div>

          <div className="quick-items-area">
            <span className="field-label">Add menu items now (optional)</span>
            {items.map((it, idx) => (
              <div className="quick-item-row with-remove" key={idx}>
                <input
                  type="text"
                  value={it.name}
                  onChange={(e) => updateItem(idx, { name: e.target.value })}
                  placeholder="Dish name (e.g. Veg Puff)"
                />
                <select
                  value={it.category}
                  onChange={(e) => updateItem(idx, { category: e.target.value })}
                >
                  <option value="Snacks">Snacks</option>
                  <option value="Meals">Meals</option>
                  <option value="Drinks">Drinks</option>
                  <option value="Desserts">Desserts</option>
                </select>
                <input
                  type="number"
                  min="0"
                  value={it.price}
                  onChange={(e) => updateItem(idx, { price: e.target.value })}
                  placeholder="₹ Price"
                />
                {items.length > 1 && (
                  <button
                    type="button"
                    className="icon-action-btn danger"
                    onClick={() =>
                      setItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove item row"
                  >
                    <IconTrash size={13} />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="text-button add-row-link"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  { name: '', category: 'Snacks', price: '', isVeg: true },
                ])
              }
            >
              <IconPlus size={12} /> Add another dish
            </button>
          </div>

          {error && (
            <p className="order-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-footer-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={resetAndClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="checkout-button inline-btn"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Adding canteen...' : 'Add canteen to map'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
