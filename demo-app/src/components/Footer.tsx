import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer data-testid="footer" className="bg-gray-900 text-gray-300 mt-16">
      <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div>
          <p className="text-white font-bold text-lg mb-3">🛍️ ShopEasy</p>
          <p className="text-sm text-gray-400">Your one-stop shop for everything you need.</p>
          <p className="text-xs text-gray-600 mt-3">PersonaUX AI Demo Target</p>
        </div>
        <div>
          <p className="text-sm font-semibold text-white mb-3">Shop</p>
          <ul className="space-y-1.5 text-sm">
            {['Products', 'Electronics', 'Home & Office', 'Sports & Fitness'].map(l => (
              <li key={l}><Link to="/products" className="hover:text-white transition-colors">{l}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-white mb-3">Account</p>
          <ul className="space-y-1.5 text-sm">
            {['Register', 'Contact', 'Returns', 'Help'].map(l => (
              <li key={l}><Link to={`/${l.toLowerCase()}`} className="hover:text-white transition-colors">{l}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-white mb-3">Legal</p>
          <ul className="space-y-1.5 text-sm text-gray-400">
            <li>Privacy Policy</li>
            <li>Terms of Service</li>
            <li>Cookie Settings</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-gray-800 py-4 text-center text-xs text-gray-600">
        © 2024 ShopEasy – This is a demo store for PersonaUX AI testing. No real transactions.
      </div>
    </footer>
  )
}
