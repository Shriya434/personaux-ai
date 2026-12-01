import { Link, useLocation } from 'react-router-dom'
import { CheckCircle2, ArrowRight } from 'lucide-react'

export default function OrderSuccessPage() {
  const location = useLocation()
  const state = (location.state as { orderId?: string; total?: number; email?: string } | null) ?? {}
  const orderId = state.orderId ?? 'SE-DEMO-001'
  const total = state.total ?? 0

  return (
    <div className="max-w-lg mx-auto px-4 py-16 text-center" data-testid="order-success-page">
      <div className="bg-white rounded-2xl border border-gray-200 p-10">
        <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Order Confirmed!</h1>
        <p className="text-gray-600 text-sm mb-6">
          Thank you for your demo order. No real payment was charged.
        </p>

        <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-2 mb-8 text-left">
          <div className="flex justify-between">
            <span className="text-gray-500">Order Reference</span>
            <span data-testid="order-id" className="font-mono font-bold text-gray-900">{orderId}</span>
          </div>
          {total > 0 && (
            <div className="flex justify-between">
              <span className="text-gray-500">Demo Total</span>
              <span className="font-bold text-gray-900">${total.toFixed(2)}</span>
            </div>
          )}
          {state.email && (
            <div className="flex justify-between">
              <span className="text-gray-500">Confirmation sent to</span>
              <span className="font-medium text-gray-900">{state.email}</span>
            </div>
          )}
        </div>

        <Link
          to="/products"
          data-testid="order-success-continue"
          className="inline-flex items-center justify-center gap-2 w-full py-3 bg-shop-primary text-white rounded-xl font-semibold hover:bg-shop-primary-dark"
        >
          Continue Shopping <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  )
}
