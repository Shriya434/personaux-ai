import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Lock, AlertCircle, ArrowLeft } from 'lucide-react'
import { clsx } from 'clsx'
import { useCart } from '../context/CartContext'
import { useUXMode } from '../context/UXModeContext'
import type { ValidationErrors } from '../types'

export default function CheckoutPage() {
  const { items, totalPrice, clearCart } = useCart()
  const { issueMode } = useUXMode()
  const navigate = useNavigate()

  // Unnecessary extra step in UX Issue Mode
  const [step, setStep] = useState<'shipping' | 'survey' | 'payment'>('shipping')

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    address: '',
    city: '',
    postalCode: '',
    surveyAnswer: '',
    cardName: '',
    cardNumber: '',
    expiry: '',
    cvv: '',
  })

  const [errors, setErrors] = useState<ValidationErrors>({})

  const shipping = totalPrice >= 50 || totalPrice === 0 ? 0 : 7.99
  const grandTotal = totalPrice + shipping

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center" data-testid="checkout-empty">
        <h1 className="text-2xl font-bold text-gray-900 mb-3">Your cart is empty</h1>
        <p className="text-gray-500 mb-6">Add items to your cart before checking out.</p>
        <Link to="/products" className="px-6 py-3 bg-shop-primary text-white rounded-xl font-semibold">
          Browse Products
        </Link>
      </div>
    )
  }

  const updateField = (key: keyof typeof form, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }))
    if (errors[key]) {
      setErrors(prev => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    }
  }

  const validateShipping = (): boolean => {
    const next: ValidationErrors = {}
    if (!form.fullName.trim()) {
      next.fullName = issueMode ? 'Err: F1' : 'Please enter your full name.'
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      next.email = issueMode ? 'Bad string' : 'Please enter a valid email address (e.g. alex@example.com).'
    }
    if (!form.address.trim()) {
      next.address = issueMode ? 'Required' : 'Please enter your street address.'
    }
    if (!form.city.trim()) {
      next.city = issueMode ? 'Required' : 'Please enter your city.'
    }
    if (!form.postalCode.trim()) {
      next.postalCode = issueMode ? 'Err' : 'Please enter your postal or ZIP code.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const validatePayment = (): boolean => {
    const next: ValidationErrors = {}
    if (!form.cardName.trim()) {
      next.cardName = issueMode ? 'Err' : 'Please enter the name on the card.'
    }
    const digits = form.cardNumber.replace(/\s+/g, '')
    if (!/^\d{16}$/.test(digits)) {
      next.cardNumber = issueMode ? 'Code 402' : 'Enter a 16-digit demo card number (e.g. 4242 4242 4242 4242).'
    }
    if (!/^\d{2}\/\d{2}$/.test(form.expiry.trim())) {
      next.expiry = issueMode ? 'Format!' : 'Use MM/YY format (e.g. 12/28).'
    }
    if (!/^\d{3,4}$/.test(form.cvv.trim())) {
      next.cvv = issueMode ? 'Err' : 'Enter a 3 or 4 digit security code.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleShippingNext = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateShipping()) return
    setStep(issueMode ? 'survey' : 'payment')
  }

  const handleSurveyNext = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.surveyAnswer.trim()) {
      setErrors({ surveyAnswer: 'Must answer' })
      return
    }
    setErrors({})
    setStep('payment')
  }

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validatePayment()) return
    const orderId = `SE-${Math.floor(100000 + Math.random() * 900000)}`
    clearCart()
    navigate('/order-success', { state: { orderId, total: grandTotal, email: form.email } })
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8" data-testid="checkout-page">
      <Link
        to="/cart"
        className={clsx('inline-flex items-center gap-1.5 mb-6 font-medium', issueMode ? 'text-[9px] text-gray-300' : 'text-sm text-gray-600 hover:text-shop-primary')}
      >
        <ArrowLeft className="w-4 h-4" /> Back to Cart
      </Link>

      <h1 className={clsx('font-bold mb-6', issueMode ? 'text-xs text-gray-300' : 'text-3xl text-gray-900')}>
        {issueMode ? 'Pay' : 'Demo Checkout'}
      </h1>

      {!issueMode && (
        <div className="mb-6 bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center gap-3 text-sm text-blue-800">
          <Lock className="w-4 h-4 shrink-0" />
          <span><strong>Demo Mode:</strong> No real payment is processed. Use any 16-digit test card number.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-6">
          {/* Step 1: Shipping */}
          {step === 'shipping' && (
            <form onSubmit={handleShippingNext} noValidate data-testid="checkout-shipping-form" className="space-y-4">
              <h2 className={clsx('font-bold mb-2', issueMode ? 'text-xs text-gray-300' : 'text-xl text-gray-900')}>
                1. Shipping Details
              </h2>

              <div className={clsx(issueMode && 'ux-hidden-label')}>
                <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input
                  id="fullName"
                  type="text"
                  value={form.fullName}
                  onChange={e => updateField('fullName', e.target.value)}
                  placeholder={issueMode ? 'Name' : 'Jane Doe'}
                  data-testid="checkout-fullname"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
                {errors.fullName && (
                  <p data-testid="error-fullname" className="text-red-600 text-xs mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {errors.fullName}
                  </p>
                )}
              </div>

              <div className={clsx(issueMode && 'ux-hidden-label')}>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                <input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={e => updateField('email', e.target.value)}
                  placeholder={issueMode ? 'Email' : 'jane@example.com'}
                  data-testid="checkout-email"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
                {errors.email && (
                  <p data-testid="error-email" className="text-red-600 text-xs mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {errors.email}
                  </p>
                )}
              </div>

              <div className={clsx(issueMode && 'ux-hidden-label')}>
                <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-1">Street Address</label>
                <input
                  id="address"
                  type="text"
                  value={form.address}
                  onChange={e => updateField('address', e.target.value)}
                  placeholder={issueMode ? 'Addr' : '123 Main Street'}
                  data-testid="checkout-address"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
                {errors.address && (
                  <p data-testid="error-address" className="text-red-600 text-xs mt-1">{errors.address}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className={clsx(issueMode && 'ux-hidden-label')}>
                  <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-1">City</label>
                  <input
                    id="city"
                    type="text"
                    value={form.city}
                    onChange={e => updateField('city', e.target.value)}
                    placeholder={issueMode ? 'City' : 'San Francisco'}
                    data-testid="checkout-city"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                  {errors.city && <p data-testid="error-city" className="text-red-600 text-xs mt-1">{errors.city}</p>}
                </div>

                <div className={clsx(issueMode && 'ux-hidden-label')}>
                  <label htmlFor="postalCode" className="block text-sm font-medium text-gray-700 mb-1">Postal Code</label>
                  <input
                    id="postalCode"
                    type="text"
                    value={form.postalCode}
                    onChange={e => updateField('postalCode', e.target.value)}
                    placeholder={issueMode ? 'Zip' : '94102'}
                    data-testid="checkout-postal"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                  {errors.postalCode && (
                    <p data-testid="error-postal" className="text-red-600 text-xs mt-1">{errors.postalCode}</p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                data-testid="checkout-continue-btn"
                className={clsx(
                  'w-full font-semibold transition-colors mt-4',
                  issueMode ? 'ux-btn-issue py-1' : 'bg-shop-primary hover:bg-shop-primary-dark text-white py-3 rounded-xl'
                )}
              >
                {issueMode ? 'Go' : 'Continue to Payment'}
              </button>
            </form>
          )}

          {/* Unnecessary Step 2 in UX Issue Mode */}
          {step === 'survey' && (
            <form onSubmit={handleSurveyNext} data-testid="checkout-survey-form" className="space-y-4">
              <h2 className="text-xs text-gray-300 font-bold">2. Mandatory Marketing Survey</h2>
              <p className="text-[9px] text-gray-300">Tell us how you heard about us before you can pay:</p>
              <input
                type="text"
                value={form.surveyAnswer}
                onChange={e => updateField('surveyAnswer', e.target.value)}
                placeholder="Type here"
                data-testid="checkout-survey-input"
                className="w-full border border-gray-200 rounded px-2 py-1 text-xs"
              />
              {errors.surveyAnswer && <p className="text-red-500 text-xs">{errors.surveyAnswer}</p>}
              <button type="submit" data-testid="checkout-survey-next" className="ux-btn-issue px-4 py-1">
                Next
              </button>
            </form>
          )}

          {/* Step 2 (or 3 in Issue Mode): Payment */}
          {step === 'payment' && (
            <form onSubmit={handlePlaceOrder} noValidate data-testid="checkout-payment-form" className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className={clsx('font-bold', issueMode ? 'text-xs text-gray-300' : 'text-xl text-gray-900')}>
                  {issueMode ? '3. Card' : '2. Demo Payment Details'}
                </h2>
                <button
                  type="button"
                  onClick={() => setStep('shipping')}
                  className="text-xs text-shop-primary hover:underline"
                >
                  Edit Shipping
                </button>
              </div>

              <div className={clsx(issueMode && 'ux-hidden-label')}>
                <label htmlFor="cardName" className="block text-sm font-medium text-gray-700 mb-1">Name on Card</label>
                <input
                  id="cardName"
                  type="text"
                  value={form.cardName}
                  onChange={e => updateField('cardName', e.target.value)}
                  placeholder={issueMode ? 'Card' : 'Jane Doe'}
                  data-testid="checkout-card-name"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
                {errors.cardName && <p data-testid="error-card-name" className="text-red-600 text-xs mt-1">{errors.cardName}</p>}
              </div>

              <div className={clsx(issueMode && 'ux-hidden-label')}>
                <label htmlFor="cardNumber" className="block text-sm font-medium text-gray-700 mb-1">
                  Card Number {!issueMode && <span className="text-gray-400 font-normal">(16-digit demo number)</span>}
                </label>
                <input
                  id="cardNumber"
                  type="text"
                  value={form.cardNumber}
                  onChange={e => updateField('cardNumber', e.target.value)}
                  placeholder={issueMode ? '####' : '4242 4242 4242 4242'}
                  data-testid="checkout-card-number"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
                {errors.cardNumber && (
                  <p data-testid="error-card-number" className="text-red-600 text-xs mt-1">{errors.cardNumber}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className={clsx(issueMode && 'ux-hidden-label')}>
                  <label htmlFor="expiry" className="block text-sm font-medium text-gray-700 mb-1">Expiry (MM/YY)</label>
                  <input
                    id="expiry"
                    type="text"
                    value={form.expiry}
                    onChange={e => updateField('expiry', e.target.value)}
                    placeholder={issueMode ? 'MMYY' : '12/28'}
                    data-testid="checkout-expiry"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                  {errors.expiry && <p data-testid="error-expiry" className="text-red-600 text-xs mt-1">{errors.expiry}</p>}
                </div>

                <div className={clsx(issueMode && 'ux-hidden-label')}>
                  <label htmlFor="cvv" className="block text-sm font-medium text-gray-700 mb-1">CVV</label>
                  <input
                    id="cvv"
                    type="text"
                    value={form.cvv}
                    onChange={e => updateField('cvv', e.target.value)}
                    placeholder={issueMode ? 'Code' : '123'}
                    data-testid="checkout-cvv"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                  {errors.cvv && <p data-testid="error-cvv" className="text-red-600 text-xs mt-1">{errors.cvv}</p>}
                </div>
              </div>

              <button
                type="submit"
                data-testid="place-order-btn"
                className={clsx(
                  'w-full font-semibold transition-colors mt-4',
                  issueMode ? 'ux-btn-issue py-1' : 'bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl'
                )}
              >
                {issueMode ? 'OK' : `Place Demo Order ($${grandTotal.toFixed(2)})`}
              </button>
            </form>
          )}
        </div>

        {/* Summary */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 h-fit space-y-4">
          <h2 className="font-bold text-gray-900">Order Summary</h2>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {items.map(({ product, quantity }) => (
              <div key={product.id} className="flex justify-between text-sm">
                <span className="text-gray-600 truncate pr-2">{product.name} × {quantity}</span>
                <span className="font-medium shrink-0">${(product.price * quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-gray-100 pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Shipping</span>
              <span>{shipping === 0 ? 'Free' : `$${shipping.toFixed(2)}`}</span>
            </div>
            <div className="flex justify-between font-bold text-base text-gray-900 pt-2">
              <span>Total</span>
              <span data-testid="checkout-total">${grandTotal.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
