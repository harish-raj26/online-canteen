import { useState } from 'react'
import { apiRequest, getErrorMessage } from '../api'
import { IconClose } from './Icons'

export default function AddDishModal({ open, onClose, canteen, onCreated }) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Snacks')
  const [price, setPrice] = useState('')
  const [prepTime, setPrepTime] = useState('8')
  const [description, setDescription] = useState('')
  const [image, setImage] = useState('')
  const [isVeg, setIsVeg] = useState(true)
  const [popular, setPopular] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!open || !canteen) return null

  function resetAndClose() {
    setName('')
    setCategory('Snacks')
    setPrice('')
    setPrepTime('8')
    setDescription('')
    setImage('')
    setIsVeg(true)
    setPopular(false)
    setError('')
    onClose()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return
    setIsSubmitting(true)
    setError('')

    try {
      const created = await apiRequest(`/api/canteens/${canteen.id}/items`, {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          category,
          price: Number(price),
          prepTime: Number(prepTime) || 8,
          description: description.trim(),
          image: image.trim(),
          isVeg,
          popular,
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
      aria-labelledby="add-dish-title"
    >
      <div className="modal-card">
        <button
          type="button"
          className="modal-close"
          onClick={resetAndClose}
          aria-label="Close add dish modal"
        >
          <IconClose size={18} />
        </button>

        <p className="eyebrow">{canteen.name.toUpperCase()}</p>
        <h2 id="add-dish-title">Add a dish to the menu</h2>
        <p className="modal-subtitle">
          Help keep your campus canteen menu up to date for everyone.
        </p>

        <form className="modal-form" onSubmit={handleSubmit}>
          <label>
            <span>Dish name *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cheese Grilled Toast"
            />
          </label>

          <div className="field-row-3">
            <label>
              <span>Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="Snacks">Snacks</option>
                <option value="Meals">Meals</option>
                <option value="Drinks">Drinks</option>
                <option value="Desserts">Desserts</option>
              </select>
            </label>
            <label>
              <span>Price (₹) *</span>
              <input
                type="number"
                min="0"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="60"
              />
            </label>
            <label>
              <span>Prep (min)</span>
              <input
                type="number"
                min="1"
                value={prepTime}
                onChange={(e) => setPrepTime(e.target.value)}
              />
            </label>
          </div>

          <label>
            <span>Description</span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short tasty description..."
            />
          </label>

          <label>
            <span>Image URL (optional)</span>
            <input
              type="url"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://example.com/dish.jpg"
            />
          </label>

          <div className="checkbox-row">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={isVeg}
                onChange={(e) => setIsVeg(e.target.checked)}
              />
              Vegetarian
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={popular}
                onChange={(e) => setPopular(e.target.checked)}
              />
              Mark as popular
            </label>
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
              {isSubmitting ? 'Adding...' : 'Add dish'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
