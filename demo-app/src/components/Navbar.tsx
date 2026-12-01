import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, Search, Menu, X, Zap } from 'lucide-react'
import { useState } from 'react'
import { useCart } from '../context/CartContext'
import { useUXMode } from '../context/UXModeContext'
import { clsx } from 'clsx'

export default function Navbar() {
  const { totalItems } = useCart()
  const { issueMode, toggleIssueMode } = useUXMode()
  const [searchQuery, setSearchQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`)
      setSearchQuery('')
      setMenuOpen(false)
    }
  }

  return (
    <nav
      data-testid="navbar"
      className={clsx(
        'sticky top-0 z-50 bg-white shadow-sm border-b',
        issueMode && 'ux-nav-issue'
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link
            to="/"
            data-testid="nav-logo"
            className={clsx(
              'font-bold text-shop-primary flex items-center gap-2',
              issueMode ? 'text-xs text-gray-400' : 'text-xl'
            )}
          >
            🛍️ {issueMode ? 'SE' : 'ShopEasy'}
          </Link>

          {/* Search — desktop */}
          <form
            onSubmit={handleSearch}
            className="hidden md:flex flex-1 mx-8 max-w-lg"
            data-testid="search-form"
            role="search"
          >
            <div className="relative w-full">
              <input
                type="search"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={issueMode ? '...' : 'Search products…'}
                aria-label={issueMode ? undefined : 'Search products'}
                data-testid="search-input"
                className={clsx(
                  'w-full border rounded-lg pr-10 focus:ring-2 focus:ring-shop-primary focus:border-transparent outline-none transition',
                  issueMode
                    ? 'px-1 py-0.5 text-gray-300 border-gray-100 text-xs placeholder-gray-200'
                    : 'px-4 py-2 border-gray-300 text-sm'
                )}
              />
              <button
                type="submit"
                data-testid="search-btn"
                aria-label={issueMode ? undefined : 'Submit search'}
                className={clsx(
                  'absolute right-2 top-1/2 -translate-y-1/2',
                  issueMode ? 'text-gray-200' : 'text-gray-400 hover:text-shop-primary'
                )}
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Nav links — desktop */}
          <div className="hidden md:flex items-center gap-6">
            {[
              { to: '/products', label: 'Products' },
              { to: '/register', label: 'Register' },
              { to: '/contact', label: 'Contact' },
            ].map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                data-testid={`nav-${label.toLowerCase()}`}
                className={clsx(
                  'transition-colors',
                  issueMode
                    ? 'text-xs text-gray-300 hover:text-gray-200'
                    : 'text-sm font-medium text-gray-600 hover:text-shop-primary'
                )}
              >
                {issueMode ? label[0] : label}
              </Link>
            ))}

            {/* Cart */}
            <Link
              to="/cart"
              data-testid="nav-cart"
              aria-label={`Shopping cart, ${totalItems} items`}
              className="relative p-2 text-gray-600 hover:text-shop-primary transition-colors"
            >
              <ShoppingCart className={clsx(issueMode ? 'w-3 h-3 text-gray-300' : 'w-5 h-5')} />
              {totalItems > 0 && (
                <span
                  data-testid="cart-count"
                  className={clsx(
                    'absolute rounded-full font-bold flex items-center justify-center',
                    issueMode
                      ? '-top-0.5 -right-0.5 w-2 h-2 text-[6px] bg-gray-300 text-gray-200'
                      : '-top-1 -right-1 w-5 h-5 text-xs bg-shop-primary text-white'
                  )}
                >
                  {issueMode ? '' : totalItems}
                </span>
              )}
            </Link>
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden p-2"
            onClick={() => setMenuOpen(o => !o)}
            aria-label="Toggle menu"
            data-testid="mobile-menu-btn"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden py-3 border-t space-y-2" data-testid="mobile-menu">
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search products…"
                aria-label="Search products"
                data-testid="mobile-search-input"
                className="flex-1 border border-gray-300 rounded px-3 py-1.5 text-sm"
              />
              <button type="submit" className="px-3 py-1.5 bg-shop-primary text-white rounded text-sm">Go</button>
            </form>
            {[
              { to: '/', label: 'Home' },
              { to: '/products', label: 'Products' },
              { to: '/cart', label: `Cart (${totalItems})` },
              { to: '/register', label: 'Register' },
              { to: '/contact', label: 'Contact' },
            ].map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMenuOpen(false)}
                className="block py-1.5 text-sm text-gray-700 hover:text-shop-primary"
              >
                {label}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* UX Issue Mode Banner */}
      <div
        data-testid="ux-mode-banner"
        className={clsx(
          'flex items-center justify-between px-4 py-1.5 text-xs font-medium',
          issueMode
            ? 'bg-red-600 text-white'
            : 'bg-emerald-600 text-white'
        )}
      >
        <div className="flex items-center gap-2">
          <Zap className="w-3 h-3" />
          <span>
            {issueMode
              ? '🔴 UX Issue Mode ON — Usability problems active for testing'
              : '🟢 UX Issue Mode OFF — Accessible, well-designed UI active'}
          </span>
        </div>
        <button
          onClick={toggleIssueMode}
          data-testid="ux-mode-toggle"
          className="underline hover:no-underline font-semibold"
          aria-label={issueMode ? 'Disable UX issue mode' : 'Enable UX issue mode'}
        >
          {issueMode ? 'Disable Issues' : 'Enable Issues'}
        </button>
      </div>
    </nav>
  )
}
