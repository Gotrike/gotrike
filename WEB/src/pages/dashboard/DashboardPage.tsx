import { Link } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import PageShell from '@/components/layout/PageShell';
import DriverLeaderboard from '@/components/dashboard/DriverLeaderboard';
import StatCard from '@/components/ui/StatCard';
import PageSection from '@/components/ui/PageSection';
import {
  IconActivity,
  IconBookings,
  IconClipboard,
  IconDriver,
  IconIdVerification,
  IconPassenger,
  IconShield,
  IconSignal,
  IconUsers,
} from '@/components/icons/Icons';
import dashboardService, {
  type ChartDataPoint,
  type DashboardStats,
  type DriverLeadersData,
} from '@/services/dashboardService';
import { useSocket } from '@/contexts/SocketContext';

const PIE_COLORS = ['#0C73ED', '#0ea5e9', '#f59e0b', '#8b5cf6'];
const WEEKLY_COMPLETED_COLOR = '#0C73ED';
const WEEKLY_CANCELLED_COLOR = '#ef4444';

function formatTodayDate() {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [weeklyBookings, setWeeklyBookings] = useState<ChartDataPoint[]>([]);
  const [driverLeaders, setDriverLeaders] = useState<DriverLeadersData>({
    topDrivers: [],
    topRatedDrivers: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { lastActivity } = useSocket();

  const loadStats = useCallback(() => {
    dashboardService
      .getStats()
      .then(setStats)
      .catch((err: unknown) => {
        const message =
          typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: string }).message)
            : 'Failed to load dashboard stats';
        setError(message);
      })
      .finally(() => setLoading(false));
  }, []);

  const loadCharts = useCallback(() => {
    dashboardService.getWeeklyBookings().then(setWeeklyBookings);
    dashboardService.getDriverLeaders().then(setDriverLeaders);
  }, []);

  useEffect(() => {
    loadStats();
    loadCharts();
  }, [loadStats, loadCharts]);

  useEffect(() => {
    if (lastActivity) {
      loadStats();
      loadCharts();
    }
  }, [lastActivity, loadStats, loadCharts]);

  const bookingPieData = stats
    ? [
        { name: 'In progress', value: Math.max(0, stats.bookings.active - stats.bookings.pending) },
        { name: 'Pending', value: stats.bookings.pending },
        { name: 'Completed', value: stats.bookings.completed },
      ].filter((d) => d.value > 0)
    : [];

  const quickLinks = [
    {
      to: '/dashboard/bookings',
      label: 'Bookings',
      Icon: IconBookings,
      desc: 'Manage rides',
      accent: 'bg-blue-500/15 text-blue-700 ring-blue-200',
    },
    {
      to: '/dashboard/users',
      label: 'Users',
      Icon: IconUsers,
      desc: 'Accounts & roles',
      accent: 'bg-sky-500/15 text-sky-700 ring-sky-200',
    },
    {
      to: '/dashboard/id-verification',
      label: 'Verification',
      Icon: IconIdVerification,
      desc: 'Review documents',
      accent: 'bg-amber-500/15 text-amber-700 ring-amber-200',
    },
  ];

  return (
    <PageShell
      title="Overview"
      description="Monitor bookings, users, and platform activity in real time."
    >
      {loading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/60" />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {!loading && !error && stats && (
        <div className="space-y-6">
          <p className="text-sm text-slate-500">{formatTodayDate()}</p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Bookings"
              value={stats.bookings.total}
              accent="green"
              icon={<IconClipboard className="h-5 w-5" />}
            />
            <StatCard
              label="Active Rides"
              value={stats.bookings.active}
              accent="blue"
              icon={<IconActivity className="h-5 w-5" />}
            />
            <StatCard
              label="Pending Verifications"
              value={stats.pendingVerifications}
              accent="amber"
              icon={<IconShield className="h-5 w-5" />}
            />
            <StatCard
              label="Online Drivers"
              value={stats.onlineDrivers}
              accent="violet"
              icon={<IconSignal className="h-5 w-5" />}
            />
          </div>

          {/* Quick actions */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {quickLinks.map(({ to, label, Icon, desc, accent }) => (
              <Link
                key={to}
                to={to}
                className="group flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${accent}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0d2344] group-hover:text-blue-700">
                    {label}
                  </p>
                  <p className="text-xs text-slate-500">{desc}</p>
                </div>
              </Link>
            ))}
          </div>

          {/* Charts row 1 */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <PageSection
              title="Weekly Bookings"
              description="Booking volume over the past 7 days"
              icon={<IconActivity className="h-5 w-5" />}
            >
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyBookings}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '13px',
                        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                      }}
                    />
                    <Bar
                      dataKey="completed"
                      name="Completed"
                      stackId="bookings"
                      fill={WEEKLY_COMPLETED_COLOR}
                      maxBarSize={48}
                    />
                    <Bar
                      dataKey="cancelled"
                      name="Cancelled"
                      stackId="bookings"
                      fill={WEEKLY_CANCELLED_COLOR}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={48}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: WEEKLY_COMPLETED_COLOR }}
                  />
                  Completed
                </span>
                <span className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: WEEKLY_CANCELLED_COLOR }}
                  />
                  Cancelled
                </span>
              </div>
            </PageSection>

            <PageSection
              title="Top Drivers"
              description="Most completed trips and highest-rated drivers"
              icon={<IconDriver className="h-5 w-5" />}
            >
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <DriverLeaderboard
                  title="Most trips completed"
                  drivers={driverLeaders.topDrivers}
                  variant="trips"
                  emptyMessage="No completed trips yet. Drivers will appear here after finishing rides."
                />
                <DriverLeaderboard
                  title="Highest rated"
                  drivers={driverLeaders.topRatedDrivers}
                  variant="rating"
                  emptyMessage="No driver ratings yet. Ratings appear after passengers review completed trips."
                />
              </div>
            </PageSection>
          </div>

          {/* Insights row */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
            <PageSection
              className="xl:col-span-2"
              title="Booking Status"
              description="Current distribution"
              icon={<IconBookings className="h-5 w-5" />}
            >
              <div className="flex flex-col items-center">
                <div className="h-52 w-full max-w-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={bookingPieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {bookingPieData.map((_, index) => (
                          <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #e2e8f0',
                          fontSize: '13px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  {bookingPieData.map((d, i) => (
                    <span key={d.name} className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[i] }}
                      />
                      {d.name}: <span className="font-semibold text-slate-700">{d.value}</span>
                    </span>
                  ))}
                </div>
              </div>
            </PageSection>

            <PageSection
              className="xl:col-span-3"
              title="Platform Users"
              description="Registered passengers and drivers"
              icon={<IconUsers className="h-5 w-5" />}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Total users</p>
                    <IconUsers className="h-4 w-4 text-slate-400" />
                  </div>
                  <p className="mt-2 text-3xl font-bold text-slate-800">{stats.users.total}</p>
                </div>
                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-blue-700/80">Passengers</p>
                    <IconPassenger className="h-4 w-4 text-blue-600" />
                  </div>
                  <p className="mt-2 text-3xl font-bold text-blue-800">{stats.users.passengers}</p>
                </div>
                <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-sky-700/80">Drivers</p>
                    <IconDriver className="h-4 w-4 text-sky-600" />
                  </div>
                  <p className="mt-2 text-3xl font-bold text-sky-800">{stats.users.drivers}</p>
                </div>
              </div>
            </PageSection>
          </div>

          {lastActivity && (
            <PageSection
              title="Latest activity"
              description="Most recent platform event from live sync"
              icon={<IconSignal className="h-5 w-5" />}
            >
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3.5">
                <span className="rounded-full bg-[#0d2344]/8 px-2.5 py-0.5 text-xs font-semibold capitalize text-[#0d2344]">
                  {lastActivity.type}
                </span>
                <span className="text-sm text-slate-600">
                  Action:{' '}
                  <span className="font-medium capitalize text-slate-800">{lastActivity.action}</span>
                </span>
                <span className="ml-auto text-xs text-slate-400">
                  {new Date(lastActivity.timestamp).toLocaleTimeString()}
                </span>
              </div>
            </PageSection>
          )}
        </div>
      )}
    </PageShell>
  );
}
