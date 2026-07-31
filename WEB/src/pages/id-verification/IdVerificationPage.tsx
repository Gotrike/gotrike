import { useCallback, useEffect, useState } from 'react';
import PageShell from '@/components/layout/PageShell';
import PageSection from '@/components/ui/PageSection';
import DataTable from '@/components/ui/DataTable';
import EmptyState from '@/components/ui/EmptyState';
import SummaryPill from '@/components/ui/SummaryPill';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import { RoleBadge, VerifiedBadge } from '@/components/ui/Badges';
import ProfileAvatar from '@/components/ui/ProfileAvatar';
import { IconCheckCircle, IconIdVerification } from '@/components/icons/Icons';
import idVerificationService, {
  type IdVerificationProfile,
} from '@/services/idVerificationService';
import { formatDate, toReadableDate } from '@/utils/helpers';
import { useSocket } from '@/contexts/SocketContext';

function fullName(profile: IdVerificationProfile) {
  return [profile.first_name, profile.middle_name, profile.last_name].filter(Boolean).join(' ') || '—';
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-slate-800">{value?.trim() || '—'}</p>
    </div>
  );
}

function DocumentImage({ label, url }: { label: string; url?: string | null }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-slate-700">{label}</p>
      {url ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          <img src={url} alt={label} className="max-h-80 w-full object-contain" />
        </div>
      ) : (
        <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50">
          <p className="text-sm text-slate-400">Not uploaded</p>
        </div>
      )}
    </div>
  );
}

export default function IdVerificationPage() {
  const [profiles, setProfiles] = useState<IdVerificationProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionId, setActionId] = useState<string | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<IdVerificationProfile | null>(null);
  const [docsLoading, setDocsLoading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<{ url: string; name: string } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<IdVerificationProfile | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [approveTarget, setApproveTarget] = useState<IdVerificationProfile | null>(null);
  const { lastActivity } = useSocket();

  const loadProfiles = useCallback(() => {
    setLoading(true);
    idVerificationService
      .getPendingProfiles()
      .then(setProfiles)
      .catch((err: unknown) => {
        const message =
          typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: string }).message)
            : 'Failed to load pending verifications';
        setError(message);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  useEffect(() => {
    if (lastActivity?.type === 'booking' || lastActivity?.action?.includes('verif')) {
      loadProfiles();
    }
  }, [lastActivity, loadProfiles]);

  const passengerCount = profiles.filter((p) => p.role === 'passenger').length;
  const driverCount = profiles.filter((p) => p.role === 'driver').length;

  const handleVerify = async (
    profile: IdVerificationProfile,
    status: 'approved' | 'rejected',
    notes?: string
  ) => {
    const key = `${profile.role}-${profile.user_id}`;
    setActionId(key);
    try {
      await idVerificationService.verifyProfile(
        profile.user_id,
        profile.role as 'passenger' | 'driver',
        status,
        notes
      );
      setProfiles((prev) => prev.filter((p) => `${p.role}-${p.user_id}` !== key));
      if (selectedProfile && `${selectedProfile.role}-${selectedProfile.user_id}` === key) {
        setSelectedProfile(null);
      }
      if (status === 'rejected') {
        setRejectTarget(null);
        setRejectReason('');
        setRejectError('');
      }
      if (status === 'approved') {
        setApproveTarget(null);
      }
    } catch {
      setError(`Failed to ${status === 'approved' ? 'approve' : 'reject'} verification`);
    } finally {
      setActionId(null);
    }
  };

  const openRejectDialog = (profile: IdVerificationProfile) => {
    setRejectTarget(profile);
    setRejectReason('');
    setRejectError('');
  };

  const openApproveDialog = (profile: IdVerificationProfile) => {
    setApproveTarget(profile);
  };

  const handleConfirmApprove = async () => {
    if (!approveTarget) return;
    await handleVerify(approveTarget, 'approved');
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (!reason) {
      setRejectError('Please provide a reason for rejection');
      return;
    }
    await handleVerify(rejectTarget, 'rejected', reason);
  };

  const handleViewDocuments = async (profile: IdVerificationProfile) => {
    setSelectedProfile(profile);
    setDocsLoading(true);
    try {
      const fullProfile = await idVerificationService.getUserProfile(
        profile.user_id,
        profile.role as 'passenger' | 'driver'
      );
      setSelectedProfile(fullProfile);
    } catch {
      setError('Failed to load applicant documents');
      setSelectedProfile(null);
    } finally {
      setDocsLoading(false);
    }
  };

  return (
    <PageShell
      title="Verification"
      description="Review and approve driver and passenger identity documents."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryPill label="Pending total" value={profiles.length} accent="amber" />
        <SummaryPill label="Passengers" value={passengerCount} accent="blue" />
        <SummaryPill label="Drivers" value={driverCount} accent="blue" />
      </div>

      <PageSection
        title="Pending reviews"
        description="Users who submitted documents awaiting admin approval"
        icon={<IconIdVerification className="h-5 w-5" />}
      >
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {!error && !loading && profiles.length === 0 && (
          <EmptyState
            icon={<IconCheckCircle className="h-6 w-6" />}
            title="All caught up"
            description="No pending verifications. New submissions from the mobile app will appear here."
          />
        )}

        {(loading || profiles.length > 0) && (
          <DataTable
            loading={loading}
            data={profiles}
            rowKey={(p) => `${p.role}-${p.user_id}`}
            columns={[
              {
                key: 'name',
                header: 'Applicant',
                render: (p) => {
                  const name = fullName(p);
                  return (
                    <div className="flex items-center gap-3">
                      <ProfileAvatar
                        src={p.profile_picture}
                        name={name}
                        role={p.role === 'driver' ? 'driver' : 'passenger'}
                        size={36}
                        onClick={
                          p.profile_picture
                            ? () => setPhotoPreview({ url: p.profile_picture!, name })
                            : undefined
                        }
                      />
                      <div>
                        <p className="font-medium">{name}</p>
                        <p className="text-xs text-slate-500">{p.email ?? '—'}</p>
                      </div>
                    </div>
                  );
                },
              },
              {
                key: 'role',
                header: 'Role',
                render: (p) => <RoleBadge role={p.role ?? 'passenger'} />,
              },
              {
                key: 'id',
                header: 'ID number',
                render: (p) => (
                  <span className="font-mono text-sm">{p.id_number ?? '—'}</span>
                ),
              },
              {
                key: 'docs',
                header: 'Documents',
                render: (p) => (
                  <Button
                    variant="secondary"
                    className="!px-3 !py-1.5 text-xs flex items-center"
                    onClick={() => handleViewDocuments(p)}
                  >
                    <svg className="mr-1.5 h-3.5 w-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                    </svg>
                    View documents
                  </Button>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (p) => {
                  const key = `${p.role}-${p.user_id}`;
                  const busy = actionId === key;
                  return (
                    <div className="flex gap-2">
                      <Button
                        variant="primary"
                        loading={busy}
                        className="!px-3 !py-1.5 text-xs flex items-center"
                        onClick={() => openApproveDialog(p)}
                      >
                        <svg className="mr-1 h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/>
                        </svg>
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        loading={busy}
                        className="!px-3 !py-1.5 text-xs flex items-center"
                        onClick={() => openRejectDialog(p)}
                      >
                        <svg className="mr-1 h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
                        </svg>
                        Reject
                      </Button>
                    </div>
                  );
                },
              },
            ]}
          />
        )}
      </PageSection>

      {selectedProfile && (
        <Dialog
          isOpen={!!selectedProfile}
          title="Applicant documents"
          icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>}
          onClose={() => setSelectedProfile(null)}
          className="max-w-4xl"
        >
          {docsLoading ? (
            <p className="py-12 text-center text-sm text-slate-500">Loading applicant details...</p>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-start sm:text-left">
                <ProfileAvatar
                  src={selectedProfile.profile_picture}
                  name={fullName(selectedProfile)}
                  role={selectedProfile.role === 'driver' ? 'driver' : 'passenger'}
                  size={72}
                  onClick={
                    selectedProfile.profile_picture
                      ? () =>
                          setPhotoPreview({
                            url: selectedProfile.profile_picture!,
                            name: fullName(selectedProfile),
                          })
                      : undefined
                  }
                />
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-semibold text-[#0d2344]">{fullName(selectedProfile)}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <RoleBadge role={selectedProfile.role ?? 'passenger'} />
                    <VerifiedBadge verified={selectedProfile.is_verified ?? false} />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold text-[#0d2344]">Account information</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <InfoRow label="Email" value={selectedProfile.email} />
                  <InfoRow label="Phone" value={selectedProfile.phone} />
                  <InfoRow label="Role" value={selectedProfile.role} />
                  <InfoRow label="Account created" value={formatDate(selectedProfile.account_created_at)} />
                  <InfoRow label="Profile created" value={formatDate(selectedProfile.profile_created_at)} />
                  {selectedProfile.role === 'driver' && (
                    <InfoRow
                      label="Driver online"
                      value={selectedProfile.is_online ? 'Online' : 'Offline'}
                    />
                  )}
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold text-[#0d2344]">Personal information</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <InfoRow label="First name" value={selectedProfile.first_name} />
                  <InfoRow label="Middle name" value={selectedProfile.middle_name} />
                  <InfoRow label="Last name" value={selectedProfile.last_name} />
                  <InfoRow label="Birthdate" value={toReadableDate(selectedProfile.birthdate)} />
                  <div className="sm:col-span-2">
                    <InfoRow label="Address" value={selectedProfile.address} />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold text-[#0d2344]">Government ID</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <InfoRow label="ID type" value={selectedProfile.valid_id_name} />
                  <InfoRow label="ID number" value={selectedProfile.id_number} />
                  <InfoRow
                    label="ID expiration"
                    value={toReadableDate(selectedProfile.id_expiration_date)}
                  />
                  <InfoRow
                    label="Verification status"
                    value={selectedProfile.is_verified ? 'Verified' : 'Pending review'}
                  />
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold text-[#0d2344]">Uploaded documents</h3>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <DocumentImage label="ID front" url={selectedProfile.id_front_image_url} />
                  <DocumentImage label="ID back" url={selectedProfile.id_back_image_url} />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button variant="secondary" onClick={() => setSelectedProfile(null)}>
                  Close
                </Button>
                <Button
                  variant="danger"
                  loading={actionId === `${selectedProfile.role}-${selectedProfile.user_id}`}
                  onClick={() => openRejectDialog(selectedProfile)}
                >
                  Reject
                </Button>
                <Button
                  variant="primary"
                  loading={actionId === `${selectedProfile.role}-${selectedProfile.user_id}`}
                  onClick={() => openApproveDialog(selectedProfile)}
                >
                  Approve
                </Button>
              </div>
            </div>
          )}
        </Dialog>
      )}

      <Dialog
        isOpen={!!approveTarget}
        title="Approve verification"
        icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>}
        onClose={() => {
          if (actionId) return;
          setApproveTarget(null);
        }}
      >
        {approveTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Approve identity verification for{' '}
              <span className="font-semibold text-[#0d2344]">{fullName(approveTarget)}</span>?
              They will be notified and can{' '}
              {approveTarget.role === 'driver' ? 'go online and accept rides' : 'book rides'} once approved.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                onClick={() => setApproveTarget(null)}
                disabled={!!actionId}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={!!actionId}
                onClick={handleConfirmApprove}
              >
                Confirm approval
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        isOpen={!!rejectTarget}
        title="Reject verification"
        icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z"/></svg>}
        onClose={() => {
          if (actionId) return;
          setRejectTarget(null);
          setRejectReason('');
          setRejectError('');
        }}
      >
        {rejectTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Rejecting verification for{' '}
              <span className="font-semibold text-[#0d2344]">{fullName(rejectTarget)}</span>.
              The user will be notified with your reason and must upload their ID again.
            </p>
            <div className="flex flex-col gap-1">
              <label htmlFor="reject-reason" className="text-sm font-medium text-slate-700">
                Reason for rejection
              </label>
              <textarea
                id="reject-reason"
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  if (rejectError) setRejectError('');
                }}
                rows={4}
                placeholder="e.g. ID photo is blurry, document expired, name does not match..."
                className={`rounded-lg border px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 ${
                  rejectError ? 'border-red-500' : 'border-slate-300'
                }`}
              />
              {rejectError && <span className="text-xs text-red-500">{rejectError}</span>}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                  setRejectError('');
                }}
                disabled={!!actionId}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={!!actionId}
                onClick={handleConfirmReject}
              >
                Confirm rejection
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        isOpen={!!photoPreview}
        title={photoPreview ? `${photoPreview.name} — Profile photo` : 'Profile photo'}
        icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>}
        onClose={() => setPhotoPreview(null)}
        className="max-w-md"
      >
        {photoPreview && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            <img
              src={photoPreview.url}
              alt={`${photoPreview.name} profile`}
              className="mx-auto max-h-[min(60vh,420px)] w-full object-contain"
            />
          </div>
        )}
      </Dialog>
    </PageShell>
  );
}
