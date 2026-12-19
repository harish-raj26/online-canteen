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

  if (!open) return null

  function resetAndClose() {
    setStep(1)
    setName('')
    setShortCode('')
    setCity('')
    setDescription('')
    setAccentColor('#173c30')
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
