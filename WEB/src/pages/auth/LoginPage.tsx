import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import authService from '@/services/authService';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import AuthBrandPanel from '@/components/auth/AuthBrandPanel';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authService.login({ email, password });

      if (response.data.user.role !== 'admin') {
        authService.logout();
        setError('Access denied. Admin accounts only.');
        return;
      }

      navigate('/dashboard/overview', { replace: true });
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: string }).message)
          : 'Login failed. Please check your credentials.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      <AuthBrandPanel
        headline={
          <>
            Manage your
            <br />
            <span className="text-blue-200">tricycle fleet</span>
          </>
        }
        description="Monitor bookings, verify drivers, and keep GoTrike running smoothly from one dashboard."
      />

      <div className="flex flex-1 items-center justify-center bg-gradient-to-tr from-slate-50 via-slate-100 to-blue-50/20 px-6 py-12">
        <div className="w-full max-w-[420px] rounded-3xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/50 sm:p-10">
          <div className="mb-8 flex flex-col items-center lg:hidden">
            <img
              src="/images/logo.png"
              alt="GoTrike"
              className="h-28 w-28 rounded-full bg-white p-2 shadow-md ring-2 ring-gray-200"
            />
          </div>

          <div className="text-center lg:text-left">
            <h1 className="text-2xl font-bold text-blue-900">Welcome back</h1>
            <p className="mt-1.5 text-sm text-gray-600">Sign in to your admin account</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
            <Input
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@gotrike.com"
              required
              autoComplete="email"
              className="py-2.5"
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              autoComplete="current-password"
              className="py-2.5"
            />

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                <span className="mt-0.5 shrink-0 text-red-500">!</span>
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            <Button
              type="submit"
              loading={loading}
              className="mt-1 w-full py-3 text-base font-semibold"
            >
              Sign in
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Need an admin account?{' '}
            <Link to="/register" className="font-medium text-blue-600 hover:text-blue-700 hover:underline">
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
