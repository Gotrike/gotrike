import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import authService from '@/services/authService';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import AuthBrandPanel from '@/components/auth/AuthBrandPanel';

function getErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    if ('message' in err && typeof (err as { message: string }).message === 'string') {
      return (err as { message: string }).message;
    }
    if ('errors' in err && typeof err === 'object') {
      const errors = (err as { errors: Record<string, string> }).errors;
      const first = Object.values(errors)[0];
      if (first) return first;
    }
  }
  return 'Registration failed. Please try again.';
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupSecret, setSetupSecret] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authService.register({
        firstName,
        lastName,
        email,
        phone,
        password,
        confirmPassword,
        setupSecret: setupSecret || undefined,
      });

      if (response.data.user.role !== 'admin') {
        authService.logout();
        setError('Registration failed. Admin role was not assigned.');
        return;
      }

      navigate('/dashboard/overview', { replace: true });
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      <AuthBrandPanel
        headline={
          <>
            Join the
            <br />
            <span className="text-blue-200">admin team</span>
          </>
        }
        description="Create an administrator account to manage bookings, users, and platform operations."
      />

      <div className="flex flex-1 items-center justify-center bg-gradient-to-tr from-slate-50 via-slate-100 to-blue-50/20 px-6 py-12">
        <div className="w-full max-w-[420px] rounded-3xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/50 sm:p-10">
          <div className="mb-8 flex flex-col items-center lg:hidden">
            <img
              src="/images/logo.png"
              alt="GoTrike"
              className="h-24 w-24 rounded-full bg-white p-2 shadow-md ring-2 ring-gray-200"
            />
          </div>

          <div className="text-center lg:text-left">
            <h1 className="text-2xl font-bold text-blue-900">Create admin account</h1>
            <p className="mt-1.5 text-sm text-gray-600">Register to access the GoTrike dashboard</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="First name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Juan"
                required
                autoComplete="given-name"
                className="py-2.5"
              />
              <Input
                label="Last name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Dela Cruz"
                required
                autoComplete="family-name"
                className="py-2.5"
              />
            </div>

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
              label="Phone number"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09171234567"
              required
              autoComplete="tel"
              className="py-2.5"
            />

            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              required
              autoComplete="new-password"
              className="py-2.5"
            />

            <Input
              label="Confirm password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              required
              autoComplete="new-password"
              className="py-2.5"
            />

            <Input
              label="Setup key (optional)"
              type="password"
              value={setupSecret}
              onChange={(e) => setSetupSecret(e.target.value)}
              placeholder="Required after first admin exists"
              autoComplete="off"
              className="py-2.5"
            />
            <p className="-mt-2 text-xs text-gray-500">
              First admin can register without a key. Additional admins need the setup key from
              your server config.
            </p>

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
              Create account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-blue-600 hover:text-blue-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
