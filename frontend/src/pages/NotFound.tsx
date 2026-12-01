import { Link } from 'react-router-dom'
import { Home } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
      <div className="text-6xl font-black text-gray-800">404</div>
      <h2 className="text-xl font-semibold text-white">Page Not Found</h2>
      <p className="text-gray-400 text-sm">This page doesn't exist yet — it'll be built in an upcoming stage.</p>
      <Link to="/" className="btn-primary flex items-center gap-2 mt-2">
        <Home className="w-4 h-4" />
        Back to Dashboard
      </Link>
    </div>
  )
}
