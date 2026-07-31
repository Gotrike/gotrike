import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50">
      <h1 className="text-6xl font-bold text-gray-300">404</h1>
      <p className="text-gray-500">Page not found</p>
      <Link to="/dashboard/overview" className="text-sm text-green-600 hover:underline">
        Back to dashboard
      </Link>
    </div>
  );
}
