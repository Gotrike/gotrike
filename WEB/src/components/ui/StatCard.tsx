import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: number | string;
  icon: ReactNode;
  accent: 'green' | 'blue' | 'amber' | 'violet';
}

const accentStyles = {
  green: {
    card: 'border-blue-100 bg-white',
    icon: 'bg-blue-100 text-blue-600',
    value: 'text-[#0d2344]',
  },
  blue: {
    card: 'border-sky-100 bg-white',
    icon: 'bg-sky-100 text-sky-600',
    value: 'text-[#0d2344]',
  },
  amber: {
    card: 'border-amber-100 bg-white',
    icon: 'bg-amber-100 text-amber-600',
    value: 'text-[#0d2344]',
  },
  violet: {
    card: 'border-violet-100 bg-white',
    icon: 'bg-violet-100 text-violet-600',
    value: 'text-[#0d2344]',
  },
};

export default function StatCard({ label, value, icon, accent }: StatCardProps) {
  const styles = accentStyles[accent];

  return (
    <div
      className={`rounded-3xl border p-6 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-1 ${styles.card}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className={`mt-2 text-3xl font-bold tracking-tight ${styles.value}`}>{value}</p>
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${styles.icon}`}>
          <span className="h-5 w-5">{icon}</span>
        </div>
      </div>
    </div>
  );
}
