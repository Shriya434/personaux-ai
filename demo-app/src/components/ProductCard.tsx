import { Link } from 'react-router-dom'
import { ShoppingCart, Star } from 'lucide-react'
import { clsx } from 'clsx'
import type { Product } from '../types'
import { useCart } from '../context/CartContext'
import { useUXMode } from '../context/UXModeContext'

interface ProductCardProps {
  product: Product
}

export default function ProductCard({ product }: ProductCardProps) {
  const { addItem } = useCart()
  const { issueMode } = useUXMode()

  return (
    <div
      data-testid="product-card"
      data-product-id={product.id}
      className={clsx(
        'bg-white rounded-xl overflow-hidden transition-shadow group',
        issueMode
          ? 'shadow-none border border-gray-100'
          : 'shadow-sm hover:shadow-md border border-gray-100'
      )}
    >
      {/* Image area */}
      <Link
        to={`/products/${product.slug}`}
        data-testid={`product-link-${product.id}`}
        aria-label={issueMode ? undefined : `View ${product.name}`}
        className="block"
      >
        <div
          className={clsx(
            'flex items-center justify-center',
            issueMode ? 'h-28 bg-gray-50' : 'h-44 bg-gradient-to-br from-blue-50 to-indigo-50'
          )}
        >
          <span
            className={clsx(
              'select-none',
              issueMode ? 'text-2xl opacity-30' : 'text-6xl group-hover:scale-110 transition-transform'
            )}
          >
            {product.emoji}
          </span>
        </div>

        {/* Badge */}
        {product.badge && !issueMode && (
          <div className="px-4 pt-2">
            <span
              data-testid={`badge-${product.id}`}
              className={clsx(
                'inline-block text-xs font-semibold px-2 py-0.5 rounded-full',
                product.badge === 'Sale' ? 'bg-red-100 text-red-700' :
                product.badge === 'Best Seller' ? 'bg-amber-100 text-amber-700' :
                product.badge === 'Top Rated' ? 'bg-green-100 text-green-700' :
                'bg-blue-100 text-blue-700'
              )}
            >
              {product.badge}
            </span>
          </div>
        )}
      </Link>

      {/* Info */}
      <div className={clsx('p-4', issueMode && 'p-1')}>
        <Link to={`/products/${product.slug}`}>
          <h3
            data-testid={`product-name-${product.id}`}
            className={clsx(
              'font-semibold mb-1 line-clamp-2 leading-snug',
              issueMode
                ? 'text-gray-300 text-xs'
                : 'text-gray-900 text-sm hover:text-shop-primary transition-colors'
            )}
          >
            {product.name}
          </h3>
        </Link>

        {/* Rating */}
        <div
          className={clsx('flex items-center gap-1 mb-2', issueMode && 'hidden')}
          aria-label={`Rating: ${product.rating} out of 5`}
        >
          {[1,2,3,4,5].map(s => (
            <Star
              key={s}
              className={clsx(
                'w-3 h-3',
                s <= Math.round(product.rating)
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-gray-200'
              )}
            />
          ))}
          <span className="text-xs text-gray-400">({product.reviewCount.toLocaleString()})</span>
        </div>

        {/* Price */}
        <div className={clsx('flex items-baseline gap-2 mb-3', issueMode && 'mb-1')}>
          <span
            data-testid={`product-price-${product.id}`}
            className={clsx(
              'font-bold',
              issueMode ? 'text-gray-300 text-xs' : 'text-shop-primary text-lg'
            )}
          >
            ${product.price.toFixed(2)}
          </span>
          {product.originalPrice && !issueMode && (
            <span className="text-sm text-gray-400 line-through">
              ${product.originalPrice.toFixed(2)}
            </span>
          )}
        </div>

        {/* Add to cart */}
        <button
          onClick={() => addItem(product)}
          data-testid={`add-to-cart-${product.id}`}
          aria-label={issueMode ? undefined : `Add ${product.name} to cart`}
          disabled={!product.inStock}
          className={clsx(
            'w-full flex items-center justify-center gap-2 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
            issueMode
              ? 'ux-btn-issue py-0.5 text-gray-200'
              : 'bg-shop-primary hover:bg-shop-primary-dark text-white py-2 px-4 rounded-lg text-sm'
          )}
        >
          {issueMode
            ? '+'
            : (<><ShoppingCart className="w-4 h-4" /> Add to Cart</>)
          }
        </button>
      </div>
    </div>
  )
}
