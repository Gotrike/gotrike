import type { ReactNode } from 'react';

interface PageShellProps {
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
}

export default function PageShell({ title, description, children, actions }: PageShellProps) {
  return (
    <div className="flex flex-col gap-5 sm:gap-7">
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:pb-5">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-[#0d2344] sm:text-2xl">{title}</h1>
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
