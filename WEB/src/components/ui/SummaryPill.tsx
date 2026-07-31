interface SummaryPillProps {
  label: string;
  value: number | string;
  accent?: 'navy' | 'green' | 'blue' | 'amber' | 'violet';
}

const accents = {
  navy: 'border-slate-200/80 bg-white text-[#0d2344] shadow-sm',
  green: 'border-blue-100 bg-blue-50/40 text-blue-800 shadow-sm shadow-blue-500/5',
  blue: 'border-blue-100 bg-blue-50/40 text-blue-800 shadow-sm shadow-blue-500/5',
  amber: 'border-amber-100 bg-amber-50/40 text-amber-800 shadow-sm shadow-amber-500/5',
  violet: 'border-violet-100 bg-violet-50/40 text-violet-800 shadow-sm shadow-violet-500/5',
};

export default function SummaryPill({ label, value, accent = 'navy' }: SummaryPillProps) {
  return (
    <div className={`rounded-2xl border p-4 transition-all duration-300 hover:shadow-md ${accents[accent]}`}>
      <p className="text-xs font-semibold uppercase tracking-wider opacity-60">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight">{value}</p>
    </div>
  );
}
