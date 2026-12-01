import { Link } from 'react-router-dom'
import { Trash2, Plus, Minus, ArrowRight, ShoppingBag } from 'lucide-react'
import { clsx } from 'clsx'
import { useCart } from '../context/CartContext'
import { useUXMode } from '../context/UXModeContext'

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart, totalItems, totalPrice } = useCart()
  const { issueMode } = useUXMode()

  const shipping = totalPrice >= 50 || totalPrice === 0 ? 0 : 7.99
  const grandTotal = totalPrice + shipping

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center" data-testid="cart-empty-state">
        {issueMode ? (
          <div className="py-8">
            <p className="text-[10px] text-gray-300">Nothing.</p>
            <Link to="/products" data-testid="empty-cart-cta" className="text-[9px] text-gray-300 underline">
              back
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 p-12">
            <div className="w-16 h-16 bg-blue-50 text-shop-primary rounded-full flex items-center justify-center mx-auto mb-4">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Your shopping cart is empty</h1>
            <p className="text-gray-500 text-sm mb-6">
              Looks like you haven&apos;t added any products yet. Browse our catalog to find something you love!
            </p>
            <Link
              to="/products"
              data-testid="empty-cart-cta"
              className="inline-flex items-center gap-2 px-6 py-3 bg-shop-primary text-white rounded-xl font-semibold hover:bg-shop-primary-dark transition-colors"
            >
              Browse Products <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8" data-testid="cart-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className={clsx('font-bold', issueMode ? 'text-xs text-gray-300' : 'text-3xl text-gray-900')}>
          {issueMode ? `Cart (${totalItems})` : `Shopping Cart (${totalItems} ${totalItems === 1 ? 'item' : 'items'})`}
        </h1>
        <button
          type="button"
          onClick={clearCart}
          data-testid="clear-cart-btn"
          className={clsx(
            'font-medium transition-colors',
            issueMode ? 'text-[9px] text-gray-300' : 'text-sm text-red-600 hover:text-red-700'
          )}
        >
          {issueMode ? 'X' : 'Clear Cart'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Cart Items */}
        <div className="lg:col-span-2 space-y-4" data-testid="cart-items-list">
          {items.map(({ product, quantity }) => (
            <div
              key={product.id}
              data-testid={`cart-item-${product.id}`}
              className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4"
            >
              <div className="w-20 h-20 bg-blue-50 rounded-lg flex items-center justify-center text-4xl shrink-0">
                {product.emoji}
              </div>

              <div className="flex-1 min-w-0">
                <Link
                  to={`/products/${product.slug}`}
                  className={clsx(
                    'font-semibold block truncate',
                    issueMode ? 'text-xs text-gray-300' : 'text-base text-gray-900 hover:text-shop-primary'
                  )}
                >
                  {product.name}
                </Link>
                <p className={clsx(issueMode ? 'text-[9px] text-gray-300' : 'text-sm text-gray-500')}>
                  ${product.price.toFixed(2)} each
                </p>

                {/* Quantity controls */}
                <div className="flex items-center gap-3 mt-3">
                  <div className="inline-flex items-center border border-gray-300 rounded-lg">
                    <button
                      type="button"
                      onClick={() => updateQuantity(product.id, quantity - 1)}
                      aria-label={issueMode ? undefined : `Decrease quantity of ${product.name}`}
                      data-testid={`cart-dec-${product.id}`}
                      className="p-1.5 hover:bg-gray-100 text-gray-600"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span data-testid={`cart-qty-${product.id}`} className="px-3 text-sm font-medium">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(product.id, quantity + 1)}
                      aria-label={issueMode ? undefined : `Increase quantity of ${product.name}`}
                      data-testid={`cart-inc-${product.id}`}
                      className="p-1.5 hover:bg-gray-100 text-gray-600"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(product.id)}
                    aria-label={issueMode ? undefined : `Remove ${product.name} from cart`}
                    data-testid={`cart-remove-${product.id}`}
                    className={clsx(
                      'p-1.5 rounded-lg transition-colors',
                      issueMode ? 'text-gray-300' : 'text-gray-400 hover:text-red-600 hover:bg-red-50'
                    )}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p
                  data-testid={`cart-item-total-${product.id}`}
                  className={clsx('font-bold', issueMode ? 'text-xs text-gray-300' : 'text-lg text-gray-900')}
                >
                  ${(product.price * quantity).toFixed(2)}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Order Summary */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 h-fit space-y-4" data-testid="cart-summary">
          <h2 className={clsx('font-bold', issueMode ? 'text-xs text-gray-300' : 'text-lg text-gray-900')}>
            Order Summary
          </h2>

          <div className="space-y-2 text-sm border-b border-gray-100 pb-4">
            <div className="flex justify-between">
              <span className="text-gray-600">Subtotal</span>
              <span data-testid="cart-subtotal" className="font-medium">${totalPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Shipping</span>
              <span data-testid="cart-shipping" className="font-medium">
                {shipping === 0 ? 'Free' : `$${shipping.toFixed(2)}`}
              </span>
            </div>
            {!issueMode && totalPrice < 50 && (
              <p className="text-xs text-blue-600 bg-blue-50 p-2 rounded-lg">
                Add ${(50 - totalPrice).toFixed(2)} more to qualify for free shipping!
              </p>
            )}
          </div>

          <div className="flex justify-between items-baseline">
            <span className="font-bold text-gray-900">Total</span>
            <span data-testid="cart-total" className="text-2xl font-extrabold text-shop-primary">
              ${grandTotal.toFixed(2)}
            </span>
          </div>

          <Link
            to="/checkout"
            data-testid="proceed-to-checkout-btn"
            className={clsx(
              'w-full flex items-center justify-center gap-2 font-semibold transition-colors',
              issueMode
                ? 'ux-btn-issue py-1'
                : 'bg-shop-primary hover:bg-shop-primary-dark text-white py-3 px-6 rounded-xl'
            )}
          >
            {issueMode ? 'Next' : <>Proceed to Checkout <ArrowRight className="w-4 h-4" /></>}
          </Link>
        </div>
      </div>
    </div>
  )
}
