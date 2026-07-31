import { useState } from 'react';
import { IconDriver, IconPassenger, IconUsers } from '@/components/icons/Icons';

interface ProfileAvatarProps {
  src?: string | null;
  name?: string;
  size?: number;
  role?: 'passenger' | 'driver' | 'admin';
  className?: string;
  onClick?: () => void;
}

export default function ProfileAvatar({
  src,
  name,
  size = 32,
  role = 'passenger',
  className = '',
  onClick,
}: ProfileAvatarProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;
  const isClickable = Boolean(onClick && showImage);

  const roleStyles = {
    passenger: 'bg-emerald-100 text-emerald-600',
    driver: 'bg-sky-100 text-sky-600',
    admin: 'bg-violet-100 text-violet-600',
  };

  const RoleIcon =
    role === 'driver' ? IconDriver : role === 'admin' ? IconUsers : IconPassenger;

  const content = showImage ? (
    <img
      src={src!}
      alt={name ? `${name} profile` : 'Profile'}
      className="h-full w-full object-cover"
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="flex h-full w-full items-center justify-center">
      <RoleIcon style={{ width: size * 0.45, height: size * 0.45 }} />
    </span>
  );

  const sharedClassName = `relative shrink-0 overflow-hidden rounded-full ring-1 ring-slate-200/80 ${roleStyles[role]} ${className} ${
    isClickable ? 'cursor-pointer transition hover:ring-2 hover:ring-emerald-300' : ''
  }`;

  if (isClickable) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={sharedClassName}
        style={{ width: size, height: size }}
        title={`View ${name ?? 'profile'} photo`}
        aria-label={`View ${name ?? 'profile'} photo`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={sharedClassName}
      style={{ width: size, height: size }}
      title={name}
    >
      {content}
    </div>
  );
}
