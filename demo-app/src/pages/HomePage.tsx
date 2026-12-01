import { Link } from 'react-router-dom'
import { ArrowRight, ShieldCheck, Truck, RefreshCw } from 'lucide-react'
import { clsx } from 'clsx'
import { PRODUCTS, CATEGORIES } from '../data/products'
import ProductCard from '../components/ProductCard'
import { useUXMode } from '../context/UXModeContext'

export default function HomePage() {
  const { issueMode } = useUXMode()
  const featured = PRODUCTS.slice(0, 4)

  return (
    <div data-testid="home-page">
      {/* Hero Section */}
      <section
        data-testid="hero-section"
        className={clsx(
          'py-16 px-4',
          issueMode
            ? 'bg-gray-200 text-gray-300 py-4'
            : 'bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 text-white'
        )}
      >
        <div className="max-w-7xl mx-auto text-center">
          <h1
            data-testid="hero-title"
            className={clsx(
              'font-extrabold tracking-tight mb-4',
              issueMode ? 'text-sm text-gray-300' : 'text-4xl sm:text-5xl'
            )}
          >
            {issueMode ? 'Welcome to Store' : 'Discover Quality Products You Love'}
          </h1>
          <p
            data-testid="hero-subtitle"
            className={clsx(
              'max-w-2xl mx-auto mb-8',
              issueMode ? 'text-[9px] text-gray-300 mb-2' : 'text-lg sm:text-xl text-blue-100'
            )}
          >
            {issueMode
              ? 'Buy things here.'
              : 'Curated electronics, home office gear, fitness essentials, and more with fast, free shipping over $50.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/products"
              data-testid="hero-cta"
              className={clsx(
                'inline-flex items-center gap-2 font-semibold transition-all',
                issueMode
                  ? 'ux-btn-issue text-[9px]'
                  : 'bg-white text-blue-700 hover:bg-blue-50 px-6 py-3 rounded-xl shadow-lg'
              )}
            >
              {issueMode ? 'Go' : <>Shop All Products <ArrowRight className="w-4 h-4" /></>}
            </Link>
            {!issueMode && (
              <Link
                to="/register"
                data-testid="hero-register-cta"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-white/30 text-white hover:bg-white/10 font-semibold transition-all"
              >
                Create Free Account
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Value Props */}
      <section className="max-w-7xl mx-auto px-4 py-10" data-testid="value-props">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { icon: Truck, title: 'Free Shipping', desc: 'Free delivery on all orders over $50.' },
            { icon: ShieldCheck, title: '2-Year Warranty', desc: 'Full coverage on all electronics.' },
            { icon: RefreshCw, title: '30-Day Returns', desc: 'Hassle-free returns if you are not satisfied.' },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className={clsx(
                'flex items-start gap-4 p-5 rounded-xl bg-white border border-gray-100',
                issueMode && 'p-1 ux-contrast-issue'
              )}
            >
              <div className={clsx('p-2.5 rounded-lg shrink-0', issueMode ? 'bg-gray-200 text-gray-300' : 'bg-blue-50 text-shop-primary')}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h2 className={clsx('font-semibold', issueMode ? 'text-xs text-gray-300' : 'text-gray-900 text-base')}>{title}</h2>
                <p className={clsx('mt-1', issueMode ? 'text-[9px] text-gray-300' : 'text-sm text-gray-500')}>{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="max-w-7xl mx-auto px-4 py-6" data-testid="categories-section">
        <h2 className={clsx('font-bold mb-4', issueMode ? 'text-xs text-gray-300' : 'text-2xl text-gray-900')}>
          Browse by Category
        </h2>
        <div className="flex flex-wrap gap-3">
          {CATEGORIES.filter(c => c !== 'All').map(cat => (
            <Link
              key={cat}
              to={`/products?category=${encodeURIComponent(cat)}`}
              data-testid={`category-chip-${cat.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
              className={clsx(
                'px-4 py-2 rounded-full font-medium transition-colors',
                issueMode
                  ? 'text-[9px] bg-gray-200 text-gray-300 px-1 py-0.5'
                  : 'text-sm bg-white border border-gray-200 text-gray-700 hover:border-shop-primary hover:text-shop-primary'
              )}
            >
              {cat}
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-4 py-8" data-testid="featured-products">
        <div className="flex items-center justify-between mb-6">
          <h2 className={clsx('font-bold', issueMode ? 'text-xs text-gray-300' : 'text-2xl text-gray-900')}>
            Featured Products
          </h2>
          <Link
            to="/products"
            data-testid="view-all-link"
            className={clsx(
              'font-medium flex items-center gap-1',
              issueMode ? 'text-[9px] text-gray-300' : 'text-sm text-shop-primary hover:underline'
            )}
          >
            {issueMode ? 'More' : <>View all <ArrowRight className="w-4 h-4" /></>}
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featured.map(product => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </div>
  )
}
