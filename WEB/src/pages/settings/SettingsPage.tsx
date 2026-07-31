import { useEffect, useState } from 'react';
import authService from '@/services/authService';
import PageShell from '@/components/layout/PageShell';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useSocket } from '@/contexts/SocketContext';
import {
  IconCheckCircle,
  IconLogout,
  IconSettings,
  IconShield,
} from '@/components/icons/Icons';
import type { User } from '@/types/user';

function SettingsSection({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <div className="flex items-start gap-3 border-b border-slate-100 px-6 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          {icon}
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-800">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      <div className="px-6 py-5">{children}</div>
    </section>
  );
}

function InfoRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-1 border-b border-slate-100 py-3 last:border-0 last:pb-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd
        className={`text-sm font-medium text-slate-800 ${mono ? 'font-mono text-xs sm:text-sm' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}

function StatusBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        ok
          ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
          : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-blue-600' : 'bg-slate-400'}`} />
      {label}
    </span>
  );
}

export default function SettingsPage() {
  const [user, setUser] = useState<User | null>(authService.getUser());
  const [loading, setLoading] = useState(true);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const { connected } = useSocket();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    authService
      .getCurrentUser()
      .then(setUser)
      .catch(() => setUser(authService.getUser()))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => {
    authService.logout();
    window.location.href = '/login';
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters');
      return;
    }

    setPasswordLoading(true);
    try {
      await authService.updatePassword(currentPassword, newPassword);
      setPasswordSuccess('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setPasswordError('Failed to change password. Check your current password.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const displayName = user?.email?.split('@')[0] ?? 'Admin';

  return (
    <PageShell
      title="Settings"
      description="Manage your admin account and security preferences."
    >
      {/* Profile banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-700 via-blue-600 to-blue-500 p-6 text-white shadow-md sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-blue-400/20 blur-2xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <img
              src="/images/logo.png"
              alt="GoTrike"
              className="h-16 w-16 rounded-full bg-white p-1.5 shadow-lg"
            />
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-blue-200">
                Administrator
              </p>
              <h2 className="mt-0.5 text-xl font-bold capitalize sm:text-2xl">{displayName}</h2>
              <p className="mt-1 text-sm text-blue-100">{user?.email ?? '—'}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatusBadge ok={user?.role === 'admin'} label="Admin access" />
            <StatusBadge ok={!!user?.isVerified} label={user?.isVerified ? 'Verified' : 'Unverified'} />
            <StatusBadge ok={connected} label={connected ? 'Live sync' : 'Offline'} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Account — spans 2 cols */}
        <div className="space-y-6 lg:col-span-2">
          <SettingsSection
            title="Account details"
            description="Your signed-in administrator profile."
            icon={<IconSettings className="h-5 w-5" />}
          >
            {loading ? (
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : (
              <dl>
                <InfoRow label="Email address" value={user?.email ?? '—'} />
                <InfoRow label="Phone number" value={user?.phone ?? '—'} />
                <InfoRow label="Role" value={user?.role ?? '—'} />
                <InfoRow
                  label="Account status"
                  value={user?.isVerified ? 'Verified' : 'Pending verification'}
                />
              </dl>
            )}
          </SettingsSection>
        </div>

        {/* Sidebar column */}
        <div className="space-y-6">
          <SettingsSection
            title="Change Password"
            description="Update your admin account password."
            icon={<IconShield className="h-5 w-5" />}
          >
            <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
              {passwordSuccess && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                  <span className="flex items-center gap-2">
                    <IconCheckCircle className="h-4 w-4" />
                    {passwordSuccess}
                  </span>
                </div>
              )}
              {passwordError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                  {passwordError}
                </div>
              )}
              <Input
                label="Current password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <Input
                label="New password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <Input
                label="Confirm new password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <Button type="submit" loading={passwordLoading} className="mt-2 self-start">
                Update password
              </Button>
            </form>
          </SettingsSection>
        </div>
      </div>

      {/* Sign out */}
      <section className="rounded-2xl border border-red-100 bg-gradient-to-br from-white to-red-50/40 p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
              <IconLogout className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800">Sign out</h3>
              <p className="mt-0.5 text-sm text-slate-500">
                End your admin session on this device. You will need to sign in again.
              </p>
            </div>
          </div>
          <Button
            variant="danger"
            onClick={handleLogout}
            className="shrink-0 rounded-xl px-5 py-2.5 shadow-sm"
          >
            <span className="flex items-center gap-2">
              <IconLogout className="h-4 w-4" />
              Sign out
            </span>
          </Button>
        </div>
      </section>
    </PageShell>
  );
}
