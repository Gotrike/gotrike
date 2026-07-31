import type { ReactNode } from 'react';

interface CardProps {
  title?: string;
  children: ReactNode;
  className?: string;
}

export default function Card({ title, children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm ${className}`}
    >
      {title && <h2 className="mb-4 text-lg font-semibold text-[#0d2344]">{title}</h2>}
      {children}
    </div>
  );
}
