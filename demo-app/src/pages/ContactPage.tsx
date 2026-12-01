import { useState } from 'react'
import { CheckCircle2, Mail, MessageSquare } from 'lucide-react'
import { clsx } from 'clsx'
import { useUXMode } from '../context/UXModeContext'
import type { ValidationErrors } from '../types'

export default function ContactPage() {
  const { issueMode } = useUXMode()
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [errors, setErrors] = useState<ValidationErrors>({})
  const [sent, setSent] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const next: ValidationErrors = {}

    if (!form.name.trim()) next.name = issueMode ? 'Err' : 'Please enter your name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = issueMode ? 'Bad email' : 'Please enter a valid email address.'
    }
    if (!form.subject.trim()) next.subject = issueMode ? 'Err' : 'Please enter a subject.'
    if (form.message.trim().length < 10) {
      next.message = issueMode ? 'Short' : 'Message must be at least 10 characters.'
    }

    setErrors(next)
    if (Object.keys(next).length === 0) {
      setSent(true)
    }
  }

  if (sent) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center" data-testid="contact-success">
        <div className="bg-white rounded-2xl border border-gray-200 p-8">
          <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Message Sent!</h1>
          <p className="text-gray-600 text-sm mb-6">
            Thank you for reaching out, <strong>{form.name}</strong>. Our demo support team will reply to {form.email} shortly.
          </p>
          <button
            type="button"
            onClick={() => { setSent(false); setForm({ name: '', email: '', subject: '', message: '' }) }}
            data-testid="contact-send-another"
            className="px-6 py-2.5 bg-shop-primary text-white rounded-xl font-semibold hover:bg-shop-primary-dark"
          >
            Send Another Message
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10" data-testid="contact-page">
      <div className="bg-white rounded-2xl border border-gray-200 p-8">
        <div className="flex items-center gap-3 mb-2">
          <MessageSquare className={clsx('w-6 h-6', issueMode ? 'text-gray-300' : 'text-shop-primary')} />
          <h1 className={clsx('font-bold', issueMode ? 'text-xs text-gray-300' : 'text-2xl text-gray-900')}>
            {issueMode ? 'Msg' : 'Contact Support'}
          </h1>
        </div>
        {!issueMode && (
          <p className="text-sm text-gray-500 mb-6 flex items-center gap-2">
            <Mail className="w-4 h-4" /> Have a question about an order or product? Send us a message below.
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate data-testid="contact-form" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className={clsx(issueMode && 'ux-hidden-label')}>
              <label htmlFor="contact-name" className="block text-sm font-medium text-gray-700 mb-1">Your Name</label>
              <input
                id="contact-name"
                type="text"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder={issueMode ? 'Name' : 'Jordan Lee'}
                data-testid="contact-name"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
              {errors.name && <p data-testid="error-contact-name" className="text-red-600 text-xs mt-1">{errors.name}</p>}
            </div>

            <div className={clsx(issueMode && 'ux-hidden-label')}>
              <label htmlFor="contact-email" className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                id="contact-email"
                type="email"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder={issueMode ? 'Email' : 'jordan@example.com'}
                data-testid="contact-email"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
              {errors.email && <p data-testid="error-contact-email" className="text-red-600 text-xs mt-1">{errors.email}</p>}
            </div>
          </div>

          <div className={clsx(issueMode && 'ux-hidden-label')}>
            <label htmlFor="contact-subject" className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <input
              id="contact-subject"
              type="text"
              value={form.subject}
              onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
              placeholder={issueMode ? 'Subj' : 'Order inquiry or product question'}
              data-testid="contact-subject"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
            {errors.subject && <p data-testid="error-contact-subject" className="text-red-600 text-xs mt-1">{errors.subject}</p>}
          </div>

          <div className={clsx(issueMode && 'ux-hidden-label')}>
            <label htmlFor="contact-message" className="block text-sm font-medium text-gray-700 mb-1">
              Message {!issueMode && <span className="text-gray-400 font-normal">(at least 10 characters)</span>}
            </label>
            <textarea
              id="contact-message"
              rows={4}
              value={form.message}
              onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
              placeholder={issueMode ? 'Text' : 'How can we help you today?'}
              data-testid="contact-message"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
            {errors.message && <p data-testid="error-contact-message" className="text-red-600 text-xs mt-1">{errors.message}</p>}
          </div>

          <button
            type="submit"
            data-testid="contact-submit-btn"
            className={clsx(
              'w-full font-semibold transition-colors',
              issueMode ? 'ux-btn-issue py-1' : 'bg-shop-primary hover:bg-shop-primary-dark text-white py-3 rounded-xl'
            )}
          >
            {issueMode ? 'Send' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  )
}
