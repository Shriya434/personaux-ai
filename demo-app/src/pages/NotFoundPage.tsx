import { Link } from 'react-router-dom'
import { Home } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center" data-testid="not-found-page">
      <p className="text-6xl font-extrabold text-gray-200 mb-2">404</p>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Page Not Found</h1>
      <p className="text-gray-500 text-sm mb-6">
        The page you requested could not be found on ShopEasy.
      </p>
      <Link
        to="/"
        data-testid="not-found-home-btn"
        className="inline-flex items-center gap-2 px-6 py-3 bg-shop-primary text-white rounded-xl font-semibold hover:bg-shop-primary-dark"
      >
        <Home className="w-4 h-4" /> Back to Home
      </Link>
    </div>
  )
}
