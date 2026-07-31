import type { ReactNode } from 'react';

interface AuthBrandPanelProps {
  headline: ReactNode;
  description: string;
}

export default function AuthBrandPanel({ headline, description }: AuthBrandPanelProps) {
  return (
    <div className="hidden w-[45%] shrink-0 flex-col items-center justify-center bg-blue-900 px-16 xl:px-20 lg:flex">
      <div className="max-w-md text-center">
        <img
          src="/images/logo.png"
          alt="GoTrike"
          className="mx-auto h-36 w-36 rounded-full bg-white p-3 shadow-lg"
        />
        <h2 className="mt-10 text-4xl font-bold leading-tight text-white">{headline}</h2>
        <p className="mt-5 text-base leading-relaxed text-blue-200/90">{description}</p>
        <p className="mt-16 text-xs text-blue-300/60">
          &copy; {new Date().getFullYear()} GoTrike. Admin access only.
        </p>
      </div>
    </div>
  );
}
