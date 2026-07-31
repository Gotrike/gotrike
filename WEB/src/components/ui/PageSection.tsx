import type { ReactNode } from 'react';

interface PageSectionProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export default function PageSection({
  title,
  description,
  icon,
  actions,
  children,
  className = '',
}: PageSectionProps) {
  return (
    <section className={`rounded-2xl border border-slate-200/80 bg-white shadow-sm ${className}`}>
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
        <div className="flex items-start gap-3">
          {icon && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0d2344]/8 text-[#0d2344]">
              {icon}
            </div>
          )}
          <div>
            <h2 className="text-base font-semibold text-[#0d2344]">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
          </div>
        </div>
        {actions}
      </div>
      <div className="px-6 py-5">{children}</div>
    </section>
  );
}
