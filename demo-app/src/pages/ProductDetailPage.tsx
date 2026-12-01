import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ShoppingCart, Star, Check, Minus, Plus } from 'lucide-react'
import { clsx } from 'clsx'
import { getProductBySlug } from '../data/products'
import { useCart } from '../context/CartContext'
import { useUXMode } from '../context/UXModeContext'

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { addItem } = useCart()
  const { issueMode } = useUXMode()
  const [quantity, setQuantity] = useState(1)
  const [addedFeedback, setAddedFeedback] = useState(false)

  const product = slug ? getProductBySlug(slug) : undefined

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center" data-testid="product-not-found">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          {issueMode ? 'Err 404' : 'Product Not Found'}
        </h1>
        <p className="text-gray-500 mb-6">
          {issueMode ? 'Missing.' : 'The product you are looking for does not exist or has been removed.'}
        </p>
        <Link
          to="/products"
          data-testid="back-to-products"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-shop-primary text-white rounded-lg font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Products
        </Link>
      </div>
    )
  }

  const handleAddToCart = () => {
    addItem(product, quantity)
    setAddedFeedback(true)
    setTimeout(() => setAddedFeedback(false), 2000)
  }

  const handleBuyNow = () => {
    addItem(product, quantity)
    navigate('/cart')
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8" data-testid="product-detail-page">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link
          to="/products"
          data-testid="breadcrumb-products"
          className={clsx(
            'inline-flex items-center gap-1.5 font-medium',
            issueMode ? 'text-[9px] text-gray-300' : 'text-sm text-gray-600 hover:text-shop-primary'
          )}
        >
          <ArrowLeft className="w-4 h-4" /> {issueMode ? 'Back' : 'Back to Products'}
        </Link>
      </nav>

      <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-10 grid grid-cols-1 md:grid-cols-2 gap-10">
        {/* Product Image */}
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl flex items-center justify-center min-h-[320px]">
          <span className="text-9xl select-none" role="img" aria-label={issueMode ? undefined : product.name}>
            {product.emoji}
          </span>
        </div>

        {/* Product Info */}
        <div className="flex flex-col">
          <span className={clsx('text-xs font-semibold uppercase tracking-wider mb-2', issueMode ? 'text-gray-300' : 'text-shop-primary')}>
            {product.category}
          </span>

          <h1
            data-testid="detail-product-name"
            className={clsx('font-bold mb-3', issueMode ? 'text-sm text-gray-300' : 'text-3xl text-gray-900')}
          >
            {product.name}
          </h1>

          {/* Rating */}
          <div className={clsx('flex items-center gap-2 mb-4', issueMode && 'hidden')}>
            <div className="flex items-center">
              {[1,2,3,4,5].map(s => (
                <Star
                  key={s}
                  className={clsx(
                    'w-4 h-4',
                    s <= Math.round(product.rating) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'
                  )}
                />
              ))}
            </div>
            <span className="text-sm font-medium text-gray-700">{product.rating}</span>
            <span className="text-sm text-gray-400">({product.reviewCount.toLocaleString()} reviews)</span>
          </div>

          {/* Price */}
          <div className="flex items-baseline gap-3 mb-6">
            <span
              data-testid="detail-product-price"
              className={clsx('font-extrabold', issueMode ? 'text-xs text-gray-300' : 'text-3xl text-shop-primary')}
            >
              ${product.price.toFixed(2)}
            </span>
            {product.originalPrice && !issueMode && (
              <span className="text-lg text-gray-400 line-through">${product.originalPrice.toFixed(2)}</span>
            )}
          </div>

          <p className={clsx('mb-6 leading-relaxed', issueMode ? 'text-[9px] text-gray-300' : 'text-gray-600')}>
            {product.longDescription}
          </p>

          {/* Features */}
          {!issueMode && (
            <div className="mb-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-2">Key Features</h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {product.features.map(f => (
                  <li key={f} className="flex items-center gap-2 text-sm text-gray-600">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="mt-auto space-y-4 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-4">
              {!issueMode && <span className="text-sm font-medium text-gray-700">Quantity:</span>}
              <div className="inline-flex items-center border border-gray-300 rounded-lg">
                <button
                  type="button"
                  onClick={() => setQuantity(q => Math.max(1, q - 1))}
                  aria-label={issueMode ? undefined : 'Decrease quantity'}
                  data-testid="qty-decrease"
                  className="p-2 hover:bg-gray-100 text-gray-600"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span data-testid="qty-value" className="px-4 py-1.5 font-semibold text-sm">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(q => Math.min(product.stockCount, q + 1))}
                  aria-label={issueMode ? undefined : 'Increase quantity'}
                  data-testid="qty-increase"
                  className="p-2 hover:bg-gray-100 text-gray-600"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {!issueMode && (
                <span className="text-xs text-emerald-600 font-medium">
                  In stock ({product.stockCount} available)
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleAddToCart}
                data-testid="detail-add-to-cart"
                className={clsx(
                  'flex-1 flex items-center justify-center gap-2 font-semibold transition-colors',
                  issueMode
                    ? 'ux-btn-issue py-1'
                    : addedFeedback
                    ? 'bg-emerald-600 text-white py-3 px-6 rounded-xl'
                    : 'bg-shop-primary hover:bg-shop-primary-dark text-white py-3 px-6 rounded-xl'
                )}
              >
                {issueMode ? (
                  '+'
                ) : addedFeedback ? (
                  <><Check className="w-5 h-5" /> Added to Cart!</>
                ) : (
                  <><ShoppingCart className="w-5 h-5" /> Add to Cart</>
                )}
              </button>

              <button
                type="button"
                onClick={handleBuyNow}
                data-testid="detail-buy-now"
                className={clsx(
                  'flex-1 font-semibold transition-colors',
                  issueMode
                    ? 'ux-btn-issue py-1'
                    : 'border-2 border-shop-primary text-shop-primary hover:bg-blue-50 py-3 px-6 rounded-xl'
                )}
              >
                {issueMode ? 'Go' : 'Buy Now'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
