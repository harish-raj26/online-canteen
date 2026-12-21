import { useState } from 'react'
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

function suggestShortCode(name, max = 3) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length >= 2) {
    return words
      .slice(0, max)
      .map((w) => w[0].toUpperCase())
      .join('')
  }
  return String(name || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, max)
    .toUpperCase()
}

export default function AddCampusModal({ open, onClose, onCreated }) {
  const [step, setStep] = useState(1)
  const [name, setName] = useState('')
  const [shortCode, setShortCode] = useState('')
  const [city, setCity] = useState('')
  const [description, setDescription] = useState('')
  const [accentColor, setAccentColor] = useState('#173c30')

  // Optional starter canteens
  const [canteens, setCanteens] = useState([
    {
      name: '',
      building: 'Main Block',
      specialty: 'Snacks, Meals & Chai',
      hours: '8:00 AM – 8:00 PM',
      accentColor: '#173c30',
      items: [{ name: '', category: 'Snacks', price: '' }],
    },
  ])

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [tool, setTool] = useState('block')
  const [blockLabel, setBlockLabel] = useState('Academic Block')
  const [selectedBlockId, setSelectedBlockId] = useState(null)
  const [layout, setLayout] = useState({ blocks: [], roads: [] })
  const [draftRect, setDraftRect] = useState(null)
  const [dragOp, setDragOp] = useState(null)

  if (!open) return null

  const snap = (v) => Math.round(v / 10) * 10

  function getSvgPoint(event) {
    const svg = event.currentTarget
    const ctm = svg.getScreenCTM()
    if (ctm) {
      const pt = svg.createSVGPoint()
      pt.x = event.clientX
      pt.y = event.clientY
      const transformed = pt.matrixTransform(ctm.inverse())
      return {
        x: snap(Math.max(0, Math.min(1000, transformed.x))),
        y: snap(Math.max(0, Math.min(620, transformed.y))),
      }
    }
    const rect = svg.getBoundingClientRect()
    return {
      x: snap(Math.max(0, Math.min(1000, ((event.clientX - rect.left) / rect.width) * 1000))),
      y: snap(Math.max(0, Math.min(620, ((event.clientY - rect.top) / rect.height) * 620))),
    }
  }

  function findBlockAt(pt) {
    return [...layout.blocks].reverse().find((b) => {
      const w = b.w || 160
      const h = b.h || 72
      const bx = b.w ? b.x : b.x - w / 2
      const by = b.h ? b.y : b.y - h / 2
      return pt.x >= bx && pt.x <= bx + w && pt.y >= by && pt.y <= by + h
    })
  }

  function handleCanvasDown(event) {
    const pt = getSvgPoint(event)
    if (tool === 'move') {
      const sel = layout.blocks.find((b) => b.id === selectedBlockId)
      if (sel) {
        const w = sel.w || 160
        const h = sel.h || 72
        const bx = sel.w ? sel.x : sel.x - w / 2
        const by = sel.h ? sel.y : sel.y - h / 2
        if (pt.x >= bx + w - 22 && pt.x <= bx + w + 10 && pt.y >= by + h - 22 && pt.y <= by + h + 10) {
          setDragOp({ type: 'resize', id: sel.id, bx, by })
          return
        }
      }
      const hit = findBlockAt(pt)
      if (hit) {
        const bx = hit.w ? hit.x : hit.x - 80
        const by = hit.h ? hit.y : hit.y - 36
        setSelectedBlockId(hit.id)
        setBlockLabel(hit.label)
        setDragOp({ type: 'move', id: hit.id, ox: pt.x - bx, oy: pt.y - by })
      } else {
        setSelectedBlockId(null)
      }
      return
    }
    if (tool === 'block') {
      setSelectedBlockId(null)
      setDraftRect({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y })
      return
    }
    if (tool === 'road-h') {
      setLayout((prev) => ({ ...prev, roads: [...prev.roads, { id: Date.now(), dir: 'h', pos: pt.y }] }))
    } else if (tool === 'road-v') {
      setLayout((prev) => ({ ...prev, roads: [...prev.roads, { id: Date.now(), dir: 'v', pos: pt.x }] }))
    }
  }

  function handleCanvasMove(event) {
    if (!draftRect && !dragOp) return
    const pt = getSvgPoint(event)
    if (draftRect) {
      setDraftRect((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null))
    } else if (dragOp?.type === 'move') {
      setLayout((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b) =>
          b.id === dragOp.id
            ? {
                ...b,
                w: b.w || 160,
                h: b.h || 72,
                x: Math.max(10, Math.min(990 - (b.w || 160), pt.x - dragOp.ox)),
                y: Math.max(10, Math.min(610 - (b.h || 72), pt.y - dragOp.oy)),
              }
            : b,
        ),
      }))
    } else if (dragOp?.type === 'resize') {
      setLayout((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b) =>
          b.id === dragOp.id
            ? {
                ...b,
                x: dragOp.bx,
                y: dragOp.by,
                w: Math.max(70, Math.min(990 - dragOp.bx, pt.x - dragOp.bx)),
                h: Math.max(40, Math.min(610 - dragOp.by, pt.y - dragOp.by)),
              }
            : b,
        ),
      }))
    }
  }

  function handleCanvasUp() {
    if (dragOp) {
      setDragOp(null)
      return
    }
    if (!draftRect) return
    const x = Math.min(draftRect.startX, draftRect.curX)
    const y = Math.min(draftRect.startY, draftRect.curY)
    const w = Math.abs(draftRect.curX - draftRect.startX)
    const h = Math.abs(draftRect.curY - draftRect.startY)
    setDraftRect(null)
    const finalW = w < 30 ? 110 : w
    const finalH = h < 24 ? 52 : h
    const finalX = w < 30 ? Math.max(10, Math.min(880, x - 55)) : x
    const finalY = h < 24 ? Math.max(10, Math.min(558, y - 26)) : y
    const newId = Date.now()
    const label = blockLabel.trim() || `Block ${layout.blocks.length + 1}`
    setLayout((prev) => ({
      ...prev,
      blocks: [...prev.blocks, { id: newId, x: finalX, y: finalY, w: finalW, h: finalH, label }],
    }))
    setSelectedBlockId(newId)
  }

  function handleDeleteSelected() {
    if (!selectedBlockId) return
    setLayout((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== selectedBlockId),
    }))
    setSelectedBlockId(null)
  }

  function handleUndoLayout() {
    setLayout((prev) => {
      if (prev.blocks.length > 0 && prev.roads.length > 0) {
        return prev.blocks[prev.blocks.length - 1].id >= prev.roads[prev.roads.length - 1].id
          ? { ...prev, blocks: prev.blocks.slice(0, -1) }
          : { ...prev, roads: prev.roads.slice(0, -1) }
      }
      if (prev.blocks.length > 0) return { ...prev, blocks: prev.blocks.slice(0, -1) }
      if (prev.roads.length > 0) return { ...prev, roads: prev.roads.slice(0, -1) }
      return prev
    })
  }

  function resetAndClose() {
    setStep(1)
    setName('')
    setShortCode('')
    setCity('')
    setDescription('')
    setAccentColor('#173c30')
    setLayout({ blocks: [], roads: [] })
    setTool('block')
    setCanteens([
      {
        name: '',
        building: 'Main Block',
        specialty: 'Snacks, Meals & Chai',
        hours: '8:00 AM – 8:00 PM',
        accentColor: '#173c30',
        items: [{ name: '', category: 'Snacks', price: '' }],
      },
    ])
    setError('')
    onClose()
  }

  function updateCanteen(index, patch) {
    setCanteens((prev) =>
      prev.map((c, i) => (i === index ? { ...c, ...patch } : c)),
    )
  }

  function addCanteenRow() {
    setCanteens((prev) => [
      ...prev,
      {
        name: '',
        building: 'Academic Block',
        specialty: 'Coffee & Quick Bites',
        hours: '8:30 AM – 8:30 PM',
        accentColor: COLOR_SWATCHES[prev.length % COLOR_SWATCHES.length],
        items: [{ name: '', category: 'Snacks', price: '' }],
      },
    ])
  }

  function removeCanteenRow(index) {
    setCanteens((prev) => prev.filter((_, i) => i !== index))
  }

  function updateItem(cIdx, iIdx, patch) {
    setCanteens((prev) =>
      prev.map((c, i) =>
        i === cIdx
          ? {
              ...c,
              items: c.items.map((it, j) =>
                j === iIdx ? { ...it, ...patch } : it,
              ),
            }
          : c,
      ),
    )
  }

  function addItemRow(cIdx) {
    setCanteens((prev) =>
      prev.map((c, i) =>
        i === cIdx
          ? {
              ...c,
              items: [...c.items, { name: '', category: 'Snacks', price: '' }],
            }
          : c,
      ),
    )
  }

  function handleNextStep(event) {
    event.preventDefault()
    if (name.trim().length < 3) {
      setError('Please enter your college or campus name (at least 3 characters).')
      return
    }
    setError('')
    setStep(2)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return
    setIsSubmitting(true)
    setError('')

    try {
      const preparedCanteens = canteens
        .filter((c) => c.name.trim().length >= 2)
        .map((c) => ({
          name: c.name.trim(),
          building: c.building.trim() || 'Main Block',
          specialty: c.specialty.trim() || 'Campus favorites',
          hours: c.hours.trim() || '8:00 AM – 8:00 PM',
          accentColor: c.accentColor || accentColor,
          items: c.items
            .filter((it) => it.name.trim() && Number(it.price) >= 0 && it.price !== '')
            .map((it) => ({
              name: it.name.trim(),
              category: it.category || 'Snacks',
              price: Number(it.price),
              isVeg: true,
            })),
        }))

      const created = await apiRequest('/api/campuses', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          shortCode: shortCode.trim() || suggestShortCode(name, 3),
          city: city.trim(),
          description: description.trim(),
          accentColor,
          canteens: preparedCanteens,
        }),
      })

      try {
        window.localStorage.setItem(`campusbite_layout_${created.id}`, JSON.stringify(layout))
      } catch {
        // ignore storage errors
      }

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
      aria-labelledby="add-campus-title"
    >
      <div className="modal-card modal-wide">
        <button
          type="button"
          className="modal-close"
          onClick={resetAndClose}
          aria-label="Close add campus modal"
        >
          <IconClose size={18} />
        </button>

        <div className="wizard-steps">
          <span className={step === 1 ? 'w-step active' : 'w-step done'}>
            1. College details
          </span>
          <span className={step === 2 ? 'w-step active' : 'w-step'}>
            2. Add canteens (optional)
          </span>
        </div>

        <h2 id="add-campus-title">
          {step === 1 ? 'Add your college campus' : 'Add canteens to your campus'}
        </h2>
        <p className="modal-subtitle">
          {step === 1
            ? 'Anyone can add their college in seconds and get their own interactive campus map.'
            : 'Add one or more canteens now — or skip and drop pins directly on the map later.'}
        </p>

        {step === 1 ? (
          <form className="modal-form" onSubmit={handleNextStep}>
            <label>
              <span>College / University name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value
                  setName(val)
                  if (!shortCode) {
                    setShortCode(suggestShortCode(val, 3))
                  }
                }}
                placeholder="e.g. RV College of Engineering"
              />
            </label>

            <div className="field-row">
              <label>
                <span>Short code</span>
                <input
                  type="text"
                  maxLength={4}
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                  placeholder="e.g. RVCE"
                />
              </label>
              <label>
                <span>City</span>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Bengaluru"
                />
              </label>
            </div>

            <label>
              <span>Short description</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Engineering campus with 4 buzzing food spots"
              />
            </label>

            <div className="swatch-group">
              <span className="field-label">Campus theme color</span>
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
              <button type="submit" className="checkout-button inline-btn">
                Next: Add canteens →
              </button>
            </div>
          </form>
        ) : (
          <form className="modal-form" onSubmit={handleSubmit}>
            <div style={{ border: '1px solid #dfe5d5', borderRadius: 12, overflow: 'hidden', marginBottom: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', padding: '8px 10px', background: '#f8faf4', borderBottom: '1px solid #e4eadb' }}>
                <strong style={{ fontSize: 11, color: '#173c30', marginRight: 2 }}>Layout:</strong>
                {[['block', 'Draw Block'], ['move', 'Move / Resize'], ['road-h', '+ Road H'], ['road-v', '+ Road V']].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={tool === key ? 'category-button active' : 'category-button'}
                    style={{ minHeight: 28, padding: '0 10px', fontSize: 11 }}
                    onClick={() => setTool(key)}
                  >
                    {label}
                  </button>
                ))}
                <input
                  type="text"
                  value={blockLabel}
                  onChange={(e) => {
                    const val = e.target.value
                    setBlockLabel(val)
                    if (selectedBlockId && tool === 'move') {
                      setLayout((prev) => ({
                        ...prev,
                        blocks: prev.blocks.map((b) =>
                          b.id === selectedBlockId ? { ...b, label: val || 'Block' } : b,
                        ),
                      }))
                    }
                  }}
                  placeholder="Block name"
                  aria-label="Block name"
                  style={{ height: 28, borderRadius: 8, border: '1px solid #d5dcc9', padding: '0 8px', fontSize: 11, width: 120, background: '#fff' }}
                />
                {selectedBlockId && (
                  <button
                    type="button"
                    className="category-button"
                    style={{ minHeight: 28, padding: '0 10px', fontSize: 11, color: '#a0473a' }}
                    onClick={handleDeleteSelected}
                  >
                    Delete
                  </button>
                )}
                <button
                  type="button"
                  className="category-button"
                  style={{ minHeight: 28, padding: '0 10px', fontSize: 11 }}
                  onClick={handleUndoLayout}
                  disabled={layout.blocks.length === 0 && layout.roads.length === 0}
                >
                  Undo
                </button>
                <button
                  type="button"
                  className="category-button"
                  style={{ minHeight: 28, padding: '0 10px', fontSize: 11 }}
                  onClick={() => {
                    setLayout({ blocks: [], roads: [] })
                    setSelectedBlockId(null)
                  }}
                  disabled={layout.blocks.length === 0 && layout.roads.length === 0}
                >
                  Clear
                </button>
              </div>
              <svg
                viewBox="0 0 1000 620"
                style={{ width: '100%', maxWidth: 480, aspectRatio: '1000 / 620', margin: '0 auto', display: 'block', background: '#f1f5ea', cursor: tool === 'move' ? (dragOp ? 'grabbing' : 'grab') : 'crosshair', userSelect: 'none', touchAction: 'none' }}
                onPointerDown={handleCanvasDown}
                onPointerMove={handleCanvasMove}
                onPointerUp={handleCanvasUp}
                onPointerLeave={handleCanvasUp}
                role="application"
                aria-label="Drag to draw, move, or resize blocks and click to add roads"
              >
                <defs>
                  <pattern id="setupGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e3e9da" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="1000" height="620" fill="url(#setupGrid)" />
                {layout.roads.map((r) =>
                  r.dir === 'h' ? (
                    <g key={r.id}>
                      <line x1="20" y1={r.pos} x2="980" y2={r.pos} stroke="#ffffff" strokeWidth="24" />
                      <line x1="20" y1={r.pos} x2="980" y2={r.pos} stroke="#d5ddd0" strokeWidth="2" strokeDasharray="8 10" />
                    </g>
                  ) : (
                    <g key={r.id}>
                      <line x1={r.pos} y1="20" x2={r.pos} y2="600" stroke="#ffffff" strokeWidth="24" />
                      <line x1={r.pos} y1="20" x2={r.pos} y2="600" stroke="#d5ddd0" strokeWidth="2" strokeDasharray="8 10" />
                    </g>
                  ),
                )}
                {layout.blocks.map((b) => {
                  const w = b.w || 160
                  const h = b.h || 72
                  const bx = b.w ? b.x : b.x - w / 2
                  const by = b.h ? b.y : b.y - h / 2
                  const isSel = b.id === selectedBlockId
                  return (
                    <g key={b.id}>
                      <rect
                        x={bx}
                        y={by}
                        width={w}
                        height={h}
                        rx="12"
                        fill="#fffdf8"
                        stroke={isSel ? '#173c30' : '#8eae7a'}
                        strokeWidth={isSel ? 3 : 2}
                      />
                      <text x={bx + w / 2} y={by + h / 2 + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="#23392f">
                        {b.label}
                      </text>
                      {isSel && tool === 'move' && (
                        <rect
                          x={bx + w - 14}
                          y={by + h - 14}
                          width="14"
                          height="14"
                          rx="4"
                          fill="#173c30"
                          stroke="#d6ef8d"
                          strokeWidth="2"
                          style={{ cursor: 'nwse-resize' }}
                        />
                      )}
                    </g>
                  )
                })}
                {draftRect && (
                  <rect
                    x={Math.min(draftRect.startX, draftRect.curX)}
                    y={Math.min(draftRect.startY, draftRect.curY)}
                    width={Math.abs(draftRect.curX - draftRect.startX)}
                    height={Math.abs(draftRect.curY - draftRect.startY)}
                    rx="10"
                    fill="rgba(23, 60, 48, 0.12)"
                    stroke="#173c30"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                  />
                )}
                {layout.blocks.length === 0 && layout.roads.length === 0 && !draftRect && (
                  <text x="500" y="315" textAnchor="middle" fill="#7c8e74" fontSize="16" fontWeight="600">
                    Click &amp; drag like Paint to draw custom blocks, or use Move Block to reposition
                  </text>
                )}
              </svg>
            </div>

            <div className="starter-canteens-scroll">
              {canteens.map((c, cIdx) => (
                <div className="starter-canteen-box" key={cIdx}>
                  <div className="starter-box-head">
                    <strong>Canteen #{cIdx + 1}</strong>
                    {canteens.length > 1 && (
                      <button
                        type="button"
                        className="icon-action-btn danger"
                        onClick={() => removeCanteenRow(cIdx)}
                        aria-label="Remove canteen"
                      >
                        <IconTrash size={13} />
                      </button>
                    )}
                  </div>
                  <div className="field-row">
                    <label>
                      <span>Canteen name</span>
                      <input
                        type="text"
                        value={c.name}
                        onChange={(e) =>
                          updateCanteen(cIdx, { name: e.target.value })
                        }
                        placeholder="e.g. Mingos Food Court"
                      />
                    </label>
                    <label>
                      <span>Building</span>
                      <input
                        type="text"
                        value={c.building}
                        onChange={(e) =>
                          updateCanteen(cIdx, { building: e.target.value })
                        }
                        placeholder="e.g. CS Block"
                      />
                    </label>
                  </div>

                  <div className="field-row">
                    <label>
                      <span>Specialty</span>
                      <input
                        type="text"
                        value={c.specialty}
                        onChange={(e) =>
                          updateCanteen(cIdx, { specialty: e.target.value })
                        }
                        placeholder="e.g. Rolls, Coffee & Dosa"
                      />
                    </label>
                    <label>
                      <span>Hours</span>
                      <input
                        type="text"
                        value={c.hours}
                        onChange={(e) =>
                          updateCanteen(cIdx, { hours: e.target.value })
                        }
                      />
                    </label>
                  </div>

                  <div className="quick-items-area">
                    <span className="field-label">Starter menu items (optional)</span>
                    {c.items.map((it, iIdx) => (
                      <div className="quick-item-row" key={iIdx}>
                        <input
                          type="text"
                          value={it.name}
                          onChange={(e) =>
                            updateItem(cIdx, iIdx, { name: e.target.value })
                          }
                          placeholder="Dish name (e.g. Masala Chai)"
                        />
                        <select
                          value={it.category}
                          onChange={(e) =>
                            updateItem(cIdx, iIdx, { category: e.target.value })
                          }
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
                          onChange={(e) =>
                            updateItem(cIdx, iIdx, { price: e.target.value })
                          }
                          placeholder="₹ Price"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      className="text-button add-row-link"
                      onClick={() => addItemRow(cIdx)}
                    >
                      + Add another dish
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="secondary-button full-width"
              onClick={addCanteenRow}
            >
              <IconPlus size={14} /> Add another canteen
            </button>

            {error && (
              <p className="order-error" role="alert">
                {error}
              </p>
            )}

            <div className="modal-footer-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setStep(1)}
              >
                ← Back
              </button>
              <button
                type="submit"
                className="checkout-button inline-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Creating campus...' : 'Create campus'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
