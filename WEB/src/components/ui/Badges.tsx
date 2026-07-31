const roleStyles: Record<string, string> = {
  admin: 'bg-violet-50 text-violet-700 ring-violet-200',
  driver: 'bg-sky-50 text-sky-700 ring-sky-200',
  passenger: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

export function RoleBadge({ role }: { role: string }) {
  const style = roleStyles[role] ?? 'bg-slate-100 text-slate-600 ring-slate-200';
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${style}`}
    >
      {role}
    </span>
  );
}

const bookingStatusStyles: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  accepted: 'bg-sky-50 text-sky-700 ring-sky-200',
  arriving: 'bg-violet-50 text-violet-700 ring-violet-200',
  picked_up: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  cancelled: 'bg-red-50 text-red-700 ring-red-200',
};

export function BookingStatusBadge({ status }: { status: string }) {
  const style = bookingStatusStyles[status] ?? 'bg-slate-100 text-slate-600 ring-slate-200';
  const label = status.replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${style}`}
    >
      {label}
    </span>
  );
}

export function VerifiedBadge({ verified }: { verified: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
        verified
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
          : 'bg-amber-50 text-amber-700 ring-amber-200'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${verified ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      {verified ? 'Verified' : 'Pending'}
    </span>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
        active
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
          : 'bg-slate-100 text-slate-500 ring-slate-200'
      }`}
    >
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}
