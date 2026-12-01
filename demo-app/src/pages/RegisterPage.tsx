import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import { clsx } from 'clsx'
import { useUXMode } from '../context/UXModeContext'
import type { ValidationErrors } from '../types'

export default function RegisterPage() {
  const { issueMode } = useUXMode()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    agreeTerms: false,
  })
  const [errors, setErrors] = useState<ValidationErrors>({})
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const next: ValidationErrors = {}

    if (!form.name.trim() || form.name.trim().length < 2) {
      next.name = issueMode ? 'Bad field 1' : 'Full name must be at least 2 characters.'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = issueMode ? 'Invalid' : 'Please enter a valid email address.'
    }
    if (form.password.length < 8) {
      next.password = issueMode ? 'Weak' : 'Password must be at least 8 characters long.'
    }
    if (form.password !== form.confirmPassword) {
      next.confirmPassword = issueMode ? 'Mismatch' : 'Passwords do not match.'
    }
    if (!form.agreeTerms) {
      next.agreeTerms = issueMode ? 'Check box' : 'You must agree to the terms and conditions.'
    }

    setErrors(next)
    if (Object.keys(next).length === 0) {
      setSubmitted(true)
    }
  }

  if (submitted) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center" data-testid="register-success">
        <div className="bg-white rounded-2xl border border-gray-200 p-8">
          <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Account Created!</h1>
          <p className="text-gray-600 text-sm mb-6">
            Welcome to ShopEasy, <strong>{form.name}</strong>. Your demo account ({form.email}) is ready.
          </p>
          <Link
            to="/products"
            data-testid="register-continue-shopping"
            className="inline-block w-full py-3 bg-shop-primary text-white rounded-xl font-semibold hover:bg-shop-primary-dark"
          >
            Start Shopping
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12" data-testid="register-page">
      <div className="bg-white rounded-2xl border border-gray-200 p-8">
        <h1 className={clsx('font-bold mb-2', issueMode ? 'text-xs text-gray-300' : 'text-2xl text-gray-900')}>
          {issueMode ? 'Sign up' : 'Create Your Account'}
        </h1>
        {!issueMode && (
          <p className="text-sm text-gray-500 mb-6">
            Join ShopEasy for faster checkout and order tracking.
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate data-testid="register-form" className="space-y-4">
          <div className={clsx(issueMode && 'ux-hidden-label')}>
            <label htmlFor="reg-name" className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input
              id="reg-name"
              type="text"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder={issueMode ? 'Name' : 'Alex Morgan'}
              data-testid="register-name"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
            {errors.name && (
              <p data-testid="error-reg-name" className="text-red-600 text-xs mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {errors.name}
              </p>
            )}
          </div>

          <div className={clsx(issueMode && 'ux-hidden-label')}>
            <label htmlFor="reg-email" className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
            <input
              id="reg-email"
              type="email"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder={issueMode ? 'Mail' : 'alex@example.com'}
              data-testid="register-email"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
            {errors.email && <p data-testid="error-reg-email" className="text-red-600 text-xs mt-1">{errors.email}</p>}
          </div>

          <div className={clsx(issueMode && 'ux-hidden-label')}>
            <label htmlFor="reg-password" className="block text-sm font-medium text-gray-700 mb-1">
              Password {!issueMode && <span className="text-gray-400 font-normal">(min. 8 characters)</span>}
            </label>
            <input
              id="reg-password"
              type="password"
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              placeholder={issueMode ? 'Pass' : '••••••••'}
              data-testid="register-password"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
            {errors.password && <p data-testid="error-reg-password" className="text-red-600 text-xs mt-1">{errors.password}</p>}
          </div>

          <div className={clsx(issueMode && 'ux-hidden-label')}>
            <label htmlFor="reg-confirm" className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
            <input
              id="reg-confirm"
              type="password"
              value={form.confirmPassword}
              onChange={e => setForm(f => ({ ...f, confirmPassword: e.target.value }))}
              placeholder={issueMode ? 'Pass2' : '••••••••'}
              data-testid="register-confirm-password"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
            {errors.confirmPassword && (
              <p data-testid="error-reg-confirm" className="text-red-600 text-xs mt-1">{errors.confirmPassword}</p>
            )}
          </div>

          <div>
            <label className="flex items-start gap-2 text-sm text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                checked={form.agreeTerms}
                onChange={e => setForm(f => ({ ...f, agreeTerms: e.target.checked }))}
                data-testid="register-terms"
                className="mt-1 rounded border-gray-300 text-shop-primary"
              />
              <span className={clsx(issueMode && 'text-[9px] text-gray-300')}>
                {issueMode ? 'Agree' : 'I agree to the Demo Terms of Service and Privacy Policy.'}
              </span>
            </label>
            {errors.agreeTerms && (
              <p data-testid="error-reg-terms" className="text-red-600 text-xs mt-1">{errors.agreeTerms}</p>
            )}
          </div>

          <button
            type="submit"
            data-testid="register-submit-btn"
            className={clsx(
              'w-full font-semibold transition-colors',
              issueMode ? 'ux-btn-issue py-1' : 'bg-shop-primary hover:bg-shop-primary-dark text-white py-3 rounded-xl'
            )}
          >
            {issueMode ? 'Do' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  )
}
