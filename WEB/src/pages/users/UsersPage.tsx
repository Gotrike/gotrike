import { useCallback, useEffect, useMemo, useState } from 'react';
import PageShell from '@/components/layout/PageShell';
import PageSection from '@/components/ui/PageSection';
import DataTable from '@/components/ui/DataTable';
import EmptyState from '@/components/ui/EmptyState';
import SummaryPill from '@/components/ui/SummaryPill';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Dialog from '@/components/ui/Dialog';
import { ActiveBadge, RoleBadge, VerifiedBadge } from '@/components/ui/Badges';
import ProfileAvatar from '@/components/ui/ProfileAvatar';
import { IconPlus, IconTrash, IconUsers } from '@/components/icons/Icons';
import usersService, { type AdminUser } from '@/services/usersService';

type RoleFilter = 'all' | 'passenger' | 'driver' | 'admin';

const emptyForm = {
  email: '',
  phone: '',
  password: '',
  role: 'passenger' as 'passenger' | 'driver',
  firstName: '',
  lastName: '',
};

export default function UsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<RoleFilter>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<{ url: string; name: string } | null>(null);

  const loadUsers = useCallback(() => {
    setLoading(true);
    usersService
      .getUsers()
      .then(setUsers)
      .catch((err: unknown) => {
        const message =
          typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: string }).message)
            : 'Failed to load users';
        setError(message);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filtered = useMemo(
    () => (filter === 'all' ? users : users.filter((u) => u.role === filter)),
    [users, filter]
  );

  const counts = useMemo(
    () => ({
      total: users.length,
      passengers: users.filter((u) => u.role === 'passenger').length,
      drivers: users.filter((u) => u.role === 'driver').length,
      verified: users.filter((u) => u.is_verified).length,
    }),
    [users]
  );

  const displayName = (user: AdminUser) => {
    if (user.role === 'passenger') {
      return [user.passenger_first_name, user.passenger_last_name].filter(Boolean).join(' ') || '—';
    }
    if (user.role === 'driver') {
      return [user.driver_first_name, user.driver_last_name].filter(Boolean).join(' ') || '—';
    }
    return user.email?.split('@')[0] ?? '—';
  };

  const profilePicture = (user: AdminUser) => {
    if (user.role === 'passenger') return user.passenger_profile_picture;
    if (user.role === 'driver') return user.driver_profile_picture;
    return null;
  };

  const filters: { key: RoleFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'passenger', label: 'Passengers' },
    { key: 'driver', label: 'Drivers' },
    { key: 'admin', label: 'Admins' },
  ];

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      await usersService.createUser({
        email: form.email,
        phone: form.phone,
        password: form.password,
        role: form.role,
        firstName: form.firstName || undefined,
        lastName: form.lastName || undefined,
      });
      setAddOpen(false);
      setForm(emptyForm);
      loadUsers();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await usersService.deleteUser(deleteTarget.id);
      setDeleteTarget(null);
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageShell
      title="Users"
      description="Manage passengers, drivers, and admin accounts."
      actions={
        <Button onClick={() => setAddOpen(true)} className="gap-1.5">
          <IconPlus className="h-4 w-4" />
          Add user
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryPill label="Total users" value={counts.total} />
        <SummaryPill label="Passengers" value={counts.passengers} accent="blue" />
        <SummaryPill label="Drivers" value={counts.drivers} accent="blue" />
        <SummaryPill label="Verified" value={counts.verified} accent="violet" />
      </div>

      <PageSection
        title="User directory"
        description={`${filtered.length} user${filtered.length !== 1 ? 's' : ''} in this view`}
        icon={<IconUsers className="h-5 w-5" />}
        actions={
          <div className="flex max-w-full flex-wrap gap-1.5 overflow-x-auto">
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  filter === f.key
                    ? 'bg-[#0d2344] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
      >
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {!error && !loading && filtered.length === 0 && (
          <EmptyState
            icon={<IconUsers className="h-6 w-6" />}
            title="No users found"
            description="Add a user or wait for sign-ups from the mobile app."
          />
        )}

        {(loading || filtered.length > 0) && (
          <DataTable
            loading={loading}
            data={filtered}
            rowKey={(u) => u.id}
            columns={[
              {
                key: 'name',
                header: 'Name',
                render: (u) => {
                  const name = displayName(u);
                  const photo = profilePicture(u);
                  return (
                    <div className="flex items-center gap-3">
                      <ProfileAvatar
                        src={photo}
                        name={name}
                        role={u.role}
                        size={36}
                        onClick={
                          photo
                            ? () => setPhotoPreview({ url: photo, name })
                            : undefined
                        }
                      />
                      <span className="font-medium">{name}</span>
                    </div>
                  );
                },
              },
              {
                key: 'email',
                header: 'Email',
                render: (u) => <span className="text-slate-600">{u.email}</span>,
              },
              {
                key: 'role',
                header: 'Role',
                render: (u) => <RoleBadge role={u.role} />,
              },
              {
                key: 'verified',
                header: 'Verified',
                render: (u) => <VerifiedBadge verified={u.is_verified} />,
              },
              {
                key: 'status',
                header: 'Status',
                render: (u) => <ActiveBadge active={u.is_active} />,
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (u) =>
                  u.role === 'admin' ? (
                    <span className="text-xs text-slate-400">—</span>
                  ) : (
                    <Button
                      variant="ghost"
                      className="!px-2 !py-1.5 text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() => setDeleteTarget(u)}
                    >
                      <IconTrash className="h-4 w-4" />
                    </Button>
                  ),
              },
            ]}
          />
        )}
      </PageSection>

      <Dialog
        isOpen={addOpen}
        title="Add user"
        icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"/></svg>}
        onClose={() => {
          setAddOpen(false);
          setForm(emptyForm);
          setFormError('');
        }}
      >
        <form onSubmit={handleAddUser} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
              {formError}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="First name"
              value={form.firstName}
              onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
            />
            <Input
              label="Last name"
              value={form.lastName}
              onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
            />
          </div>
          <Input
            label="Email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
          <Input
            label="Phone"
            required
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
          />
          <Input
            label="Password"
            type="password"
            required
            minLength={6}
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="user-role" className="text-sm font-medium text-gray-700">
              Role
            </label>
            <select
              id="user-role"
              value={form.role}
              onChange={(e) =>
                setForm((f) => ({ ...f, role: e.target.value as 'passenger' | 'driver' }))
              }
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            >
              <option value="passenger">Passenger</option>
              <option value="driver">Driver</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create user
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        isOpen={!!deleteTarget}
        title="Delete user"
        icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>}
        onClose={() => setDeleteTarget(null)}
      >
        <p className="text-sm text-slate-600">
          Delete <span className="font-semibold text-[#0d2344]">{deleteTarget && displayName(deleteTarget)}</span>?
          This will also remove their profile and booking history. This cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={handleDeleteUser}>
            Delete
          </Button>
        </div>
      </Dialog>

      <Dialog
        isOpen={!!photoPreview}
        title={photoPreview ? `${photoPreview.name} — Profile photo` : 'Profile photo'}
        icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>}
        onClose={() => setPhotoPreview(null)}
        className="max-w-md"
      >
        {photoPreview && (
          <div className="flex flex-col items-center gap-4">
            <div className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              <img
                src={photoPreview.url}
                alt={`${photoPreview.name} profile`}
                className="mx-auto max-h-[min(60vh,420px)] w-full object-contain"
              />
            </div>
          </div>
        )}
      </Dialog>
    </PageShell>
  );
}

