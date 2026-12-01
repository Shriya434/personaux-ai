import { useState, useMemo, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { clsx } from 'clsx'
import { PRODUCTS, CATEGORIES } from '../data/products'
import ProductCard from '../components/ProductCard'
import { useUXMode } from '../context/UXModeContext'

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { issueMode } = useUXMode()

  const initialSearch = searchParams.get('search') || ''
  const initialCategory = searchParams.get('category') || 'All'

  const [query, setQuery] = useState(initialSearch)
  const [selectedCategory, setSelectedCategory] = useState(initialCategory)
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating'>('featured')

  useEffect(() => {
    setQuery(searchParams.get('search') || '')
    setSelectedCategory(searchParams.get('category') || 'All')
  }, [searchParams])

  const filteredProducts = useMemo(() => {
    let list = [...PRODUCTS]

    if (selectedCategory && selectedCategory !== 'All') {
      list = list.filter(p => p.category === selectedCategory)
    }

    if (query.trim()) {
      const q = query.toLowerCase().trim()
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      )
    }

    if (sortBy === 'price-asc') list.sort((a, b) => a.price - b.price)
    if (sortBy === 'price-desc') list.sort((a, b) => b.price - a.price)
    if (sortBy === 'rating') list.sort((a, b) => b.rating - a.rating)

    return list
  }, [query, selectedCategory, sortBy])

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat)
    const next = new URLSearchParams(searchParams)
    if (cat === 'All') next.delete('category')
    else next.set('category', cat)
    setSearchParams(next)
  }

  const clearFilters = () => {
    setQuery('')
    setSelectedCategory('All')
    setSortBy('featured')
    setSearchParams({})
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8" data-testid="products-page">
      <div className="mb-6">
        <h1 className={clsx('font-bold', issueMode ? 'text-xs text-gray-300' : 'text-3xl text-gray-900')}>
          {issueMode ? 'Items' : 'All Products'}
        </h1>
        {!issueMode && (
          <p className="text-gray-500 text-sm mt-1">
            Showing {filteredProducts.length} of {PRODUCTS.length} products
          </p>
        )}
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 mb-8 space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
          {/* Search input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={issueMode ? 'filter' : 'Search by name, category, or keyword…'}
              aria-label={issueMode ? undefined : 'Filter products'}
              data-testid="products-search-input"
              className={clsx(
                'w-full pl-9 pr-8 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-shop-primary',
                issueMode ? 'text-[9px] text-gray-300 border-gray-100' : 'text-sm border-gray-300'
              )}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                data-testid="clear-search-btn"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Sort dropdown */}
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-gray-400" />
            {!issueMode && (
              <label htmlFor="sort-select" className="text-sm text-gray-600 font-medium">
                Sort by:
              </label>
            )}
            <select
              id="sort-select"
              value={sortBy}
              onChange={e => setSortBy(e.target.value as typeof sortBy)}
              aria-label={issueMode ? undefined : 'Sort products'}
              data-testid="sort-select"
              className={clsx(
                'border rounded-lg px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-shop-primary',
                issueMode ? 'text-[9px] text-gray-300 border-gray-100' : 'text-sm border-gray-300'
              )}
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Product categories">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => handleCategoryChange(cat)}
              data-testid={`filter-category-${cat.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
              className={clsx(
                'px-3 py-1.5 rounded-lg font-medium transition-colors',
                issueMode
                  ? 'text-[9px] bg-gray-100 text-gray-300 px-1 py-0.5'
                  : selectedCategory === cat
                  ? 'bg-shop-primary text-white text-sm'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200 text-sm'
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid or Empty State */}
      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" data-testid="products-grid">
          {filteredProducts.map(product => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div
          data-testid="products-empty-state"
          className="text-center py-16 bg-white rounded-xl border border-gray-200"
        >
          {issueMode ? (
            // Confusing empty state
            <p className="text-[10px] text-gray-300">0</p>
          ) : (
            <>
              <p className="text-4xl mb-3">🔍</p>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">No products found</h2>
              <p className="text-gray-500 text-sm mb-6">
                We couldn&apos;t find any products matching &ldquo;{query}&rdquo; in {selectedCategory}.
              </p>
              <button
                onClick={clearFilters}
                data-testid="reset-filters-btn"
                className="px-5 py-2.5 bg-shop-primary text-white rounded-lg font-medium hover:bg-shop-primary-dark transition-colors"
              >
                Reset All Filters
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
