import { useCallback, useEffect, useMemo, useState } from 'react';
import PageShell from '@/components/layout/PageShell';
import PageSection from '@/components/ui/PageSection';
import DataTable from '@/components/ui/DataTable';
import EmptyState from '@/components/ui/EmptyState';
import SummaryPill from '@/components/ui/SummaryPill';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Dialog from '@/components/ui/Dialog';
import { ActiveBadge } from '@/components/ui/Badges';
import { IconIdVerification, IconPlus, IconTrash } from '@/components/icons/Icons';
import validIdsService, { type ValidIdRecord } from '@/services/validIdsService';

const emptyForm = {
  name: '',
  description: '',
  isActive: true,
};

export default function ValidIdsPage() {
  const [items, setItems] = useState<ValidIdRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ValidIdRecord | null>(null);
  const [editing, setEditing] = useState<ValidIdRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadItems = useCallback(() => {
    setLoading(true);
    validIdsService
      .getAll()
      .then(setItems)
      .catch((err: unknown) => {
        const message =
          typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: string }).message)
            : 'Failed to load valid IDs';
        setError(message);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const counts = useMemo(
    () => ({
      total: items.length,
      active: items.filter((item) => item.is_active).length,
      inUse: items.filter((item) => Number(item.usage_count || 0) > 0).length,
    }),
    [items]
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (item: ValidIdRecord) => {
    setEditing(item);
    setForm({
      name: item.name,
      description: item.description ?? '',
      isActive: item.is_active,
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.name.trim()) {
      setFormError('Name is required');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await validIdsService.update(editing.id, {
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          isActive: form.isActive,
        });
      } else {
        await validIdsService.create({
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          isActive: form.isActive,
        });
      }
      setFormOpen(false);
      loadItems();
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: string }).message)
          : 'Failed to save valid ID';
      setFormError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: ValidIdRecord) => {
    try {
      await validIdsService.update(item.id, { isActive: !item.is_active });
      loadItems();
    } catch {
      setError('Failed to update status');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await validIdsService.remove(deleteTarget.id);
      setDeleteTarget(null);
      loadItems();
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: string }).message)
          : 'Failed to delete valid ID';
      setError(message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageShell
      title="Valid IDs"
      description="Manage government ID types available during mobile registration."
      actions={
        <Button onClick={openCreate}>
          <span className="inline-flex items-center gap-2">
            <IconPlus className="h-4 w-4" />
            Add ID type
          </span>
        </Button>
      }
    >
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryPill label="Total" value={counts.total} />
        <SummaryPill label="Active" value={counts.active} accent="blue" />
        <SummaryPill label="In use" value={counts.inUse} accent="blue" />
      </div>

      <PageSection
        title="ID types"
        description="Passengers can choose any active ID. Drivers are limited to National ID, Driver's License, and Voter's ID during registration."
        icon={<IconIdVerification className="h-5 w-5" />}
      >
        {!loading && items.length === 0 ? (
          <EmptyState
            icon={<IconIdVerification className="h-6 w-6" />}
            title="No valid ID types"
            description="Add ID types that users can select when registering on the mobile app."
          />
        ) : (
          <DataTable
            loading={loading}
            data={items}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'name',
                header: 'Name',
                render: (row) => <span className="font-medium">{row.name}</span>,
              },
              {
                key: 'description',
                header: 'Description',
                render: (row) => (
                  <span className="text-slate-600">{row.description || '—'}</span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (row) => <ActiveBadge active={row.is_active} />,
              },
              {
                key: 'usage',
                header: 'Profiles',
                render: (row) => (
                  <span className="font-medium text-slate-700">{row.usage_count}</span>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                className: 'text-right',
                render: (row) => (
                  <div className="flex justify-end gap-2">
                    <Button variant="secondary" className="flex items-center" onClick={() => openEdit(row)}>
                      <svg className="mr-1 h-3.5 w-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                      </svg>
                      Edit
                    </Button>
                    <Button variant="ghost" className="flex items-center" onClick={() => handleToggleActive(row)}>
                      {row.is_active ? (
                        <>
                          <svg className="mr-1 h-3.5 w-3.5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"/>
                          </svg>
                          Deactivate
                        </>
                      ) : (
                        <>
                          <svg className="mr-1 h-3.5 w-3.5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                          </svg>
                          Activate
                        </>
                      )}
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => setDeleteTarget(row)}
                      disabled={Number(row.usage_count || 0) > 0}
                      title={
                        Number(row.usage_count || 0) > 0
                          ? 'Cannot delete while assigned to profiles'
                          : 'Delete ID type'
                      }
                    >
                      <IconTrash className="h-4 w-4" />
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </PageSection>

      <Dialog
        isOpen={formOpen}
        title={editing ? 'Edit valid ID' : 'Add valid ID'}
        icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0"/></svg>}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {formError}
            </div>
          )}
          <Input
            label="Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. National ID"
            required
          />
          <Input
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Optional description"
          />
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-slate-700">Active (visible during registration)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save changes' : 'Add ID type'}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        isOpen={!!deleteTarget}
        title="Delete valid ID"
        icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>}
        onClose={() => setDeleteTarget(null)}
      >
        <p className="text-sm text-slate-600">
          Delete <span className="font-semibold text-[#0d2344]">{deleteTarget?.name}</span>? This
          cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={handleDelete}>
            Delete
          </Button>
        </div>
      </Dialog>
    </PageShell>
  );
}
