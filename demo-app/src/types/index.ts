// ── Shared types for the ShopEasy demo app ───────────────────────────────

export interface Product {
  id: string
  name: string
  slug: string
  category: string
  price: number
  originalPrice?: number
  rating: number
  reviewCount: number
  description: string
  longDescription: string
  features: string[]
  emoji: string
  badge?: string
  inStock: boolean
  stockCount: number
}

export interface CartItem {
  product: Product
  quantity: number
}

export interface CartContextType {
  items: CartItem[]
  addItem: (product: Product, quantity?: number) => void
  removeItem: (productId: string) => void
  updateQuantity: (productId: string, quantity: number) => void
  clearCart: () => void
  totalItems: number
  totalPrice: number
}

export interface UXModeContextType {
  issueMode: boolean
  toggleIssueMode: () => void
}

export interface ValidationErrors {
  [key: string]: string
}
