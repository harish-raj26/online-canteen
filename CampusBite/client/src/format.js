export const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function formatCurrency(amount) {
  const num = Number(amount || 0)
  return currencyFormatter.format(num)
}

export function formatDateTime(value) {
  if (!value) return ''
  const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function formatRelativeTime(value) {
  if (!value) return ''
  const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return ''
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000)
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHrs = Math.floor(diffMin / 60)
  if (diffHrs < 24) return `${diffHrs}h ago`
  return formatDateTime(value)
}

export const ORDER_STATUS_META = {
  pending: {
    label: 'Pending',
    description: 'Waiting for the canteen admin to accept your order.',
    step: 0,
    tone: 'pending',
  },
  accepted: {
    label: 'Accepted',
    description: 'Confirmed by the canteen and queued for the kitchen.',
    step: 1,
    tone: 'accepted',
  },
  preparing: {
    label: 'Preparing',
    description: 'Freshly cooking your items right now.',
    step: 2,
    tone: 'preparing',
  },
  ready: {
    label: 'Ready for pickup',
    description: 'Head over to Counter 1 with your order code.',
    step: 3,
    tone: 'ready',
  },
  completed: {
    label: 'Completed',
    description: 'Picked up — enjoy your meal!',
    step: 4,
    tone: 'completed',
  },
  cancelled: {
    label: 'Cancelled',
    description: 'This order was rejected or cancelled.',
    step: -1,
    tone: 'cancelled',
  },
}

export const STATUS_STEPS = [
  'pending',
  'accepted',
  'preparing',
  'ready',
  'completed',
]

export const PAYMENT_LABELS = {
  upi: 'UPI / QR',
  card: 'Campus Card',
  cash: 'Pay at Counter',
}

export const PICKUP_SLOTS = [
  'ASAP',
  '15 mins',
  '30 mins',
  'Lunch break (1:00 PM)',
]
