import ProfileAvatar from '@/components/ui/ProfileAvatar';
import type { DriverLeader } from '@/services/dashboardService';
import { formatCurrency } from '@/utils/helpers';

function driverName(driver: DriverLeader) {
  return [driver.first_name, driver.last_name].filter(Boolean).join(' ') || 'Driver';
}

function RankBadge({ rank }: { rank: number }) {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
      {rank}
    </span>
  );
}

interface DriverLeaderboardProps {
  title: string;
  drivers: DriverLeader[];
  variant: 'trips' | 'rating';
  emptyMessage: string;
}

export default function DriverLeaderboard({
  title,
  drivers,
  variant,
  emptyMessage,
}: DriverLeaderboardProps) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-[#0d2344]">{title}</h3>
      {drivers.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          {emptyMessage}
        </p>
      ) : (
        <ul className="space-y-2">
          {drivers.map((driver, index) => (
            <li
              key={driver.user_id}
              className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5"
            >
              <RankBadge rank={index + 1} />
              <ProfileAvatar
                src={driver.profile_picture}
                name={driverName(driver)}
                role="driver"
                size={36}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#0d2344]">{driverName(driver)}</p>
                {variant === 'trips' ? (
                  <p className="text-xs text-slate-500">
                    {driver.completed_trips ?? 0} completed trip
                    {(driver.completed_trips ?? 0) !== 1 ? 's' : ''}
                    {driver.total_fare != null && driver.total_fare > 0 && (
                      <> · {formatCurrency(driver.total_fare)} earned</>
                    )}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    {driver.review_count ?? 0} review{(driver.review_count ?? 0) !== 1 ? 's' : ''}
                  </p>
                )}
              </div>
              {variant === 'rating' && (
                <div className="shrink-0 text-right">
                  <p className="text-sm font-bold text-amber-600">
                    {(driver.average_rating ?? 0).toFixed(1)}
                  </p>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                    / 5
                  </p>
                </div>
              )}
              {variant === 'trips' && (
                <div className="shrink-0 text-right">
                  <p className="text-lg font-bold text-sky-700">{driver.completed_trips ?? 0}</p>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                    trips
                  </p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
