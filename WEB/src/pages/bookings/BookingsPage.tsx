import { useCallback, useEffect, useMemo, useState } from 'react';
import PageShell from '@/components/layout/PageShell';
import PageSection from '@/components/ui/PageSection';
import DataTable from '@/components/ui/DataTable';
import EmptyState from '@/components/ui/EmptyState';
import SummaryPill from '@/components/ui/SummaryPill';
import Button from '@/components/ui/Button';
import BookingMapDialog, { bookingHasMapCoords } from '@/components/bookings/BookingMapDialog';
import { BookingStatusBadge } from '@/components/ui/Badges';
import { IconBookings, IconMap } from '@/components/icons/Icons';
import bookingService from '@/services/bookingService';
import { formatCurrency, formatDate } from '@/utils/helpers';
import { useSocket } from '@/contexts/SocketContext';
import type { Booking } from '@/types/booking';

type StatusFilter = 'all' | Booking['status'];

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [mapBooking, setMapBooking] = useState<Booking | null>(null);
  const { lastActivity } = useSocket();

  const loadBookings = useCallback(() => {
    setLoading(true);
    bookingService
      .getBookings()
      .then(setBookings)
      .catch((err: unknown) => {
        const message =
          typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: string }).message)
            : 'Failed to load bookings';
        setError(message);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (lastActivity?.type === 'booking') loadBookings();
  }, [lastActivity, loadBookings]);

  const filtered = useMemo(
    () => (filter === 'all' ? bookings : bookings.filter((b) => b.status === filter)),
    [bookings, filter]
  );

  const counts = useMemo(
    () => ({
      total: bookings.length,
      active: bookings.filter((b) => !['completed', 'cancelled'].includes(b.status)).length,
      pending: bookings.filter((b) => b.status === 'pending').length,
      completed: bookings.filter((b) => b.status === 'completed').length,
      revenue: bookings
        .filter((b) => b.status === 'completed' && b.fare != null)
        .reduce((sum, b) => sum + Number(b.fare), 0),
    }),
    [bookings]
  );

  const filters: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'accepted', label: 'Accepted' },
    { key: 'arriving', label: 'Arriving' },
    { key: 'picked_up', label: 'Picked up' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelled', label: 'Cancelled' },
  ];

  return (
    <PageShell
      title="Bookings"
      description="View and manage all platform ride bookings."
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <SummaryPill label="Total" value={counts.total} />
        <SummaryPill label="Active" value={counts.active} accent="blue" />
        <SummaryPill label="Pending" value={counts.pending} accent="amber" />
        <SummaryPill label="Completed" value={counts.completed} accent="blue" />
        <SummaryPill label="Total fare" value={formatCurrency(counts.revenue)} accent="violet" />
      </div>

      <PageSection
        title="All bookings"
        description={`${filtered.length} booking${filtered.length !== 1 ? 's' : ''} shown`}
        icon={<IconBookings className="h-5 w-5" />}
        actions={
          <div className="flex max-w-full flex-wrap gap-1.5 overflow-x-auto">
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  filter === f.key
                    ? 'bg-[#0d2344] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
      >
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {!error && !loading && filtered.length === 0 && (
          <EmptyState
            icon={<IconBookings className="h-6 w-6" />}
            title="No bookings found"
            description={
              filter === 'all'
                ? 'Bookings will appear here when passengers request rides.'
                : `No bookings with status "${filter.replace(/_/g, ' ')}".`
            }
          />
        )}

        {(loading || filtered.length > 0) && (
          <DataTable
            loading={loading}
            data={filtered}
            rowKey={(b) => b.id}
            columns={[
              {
                key: 'id',
                header: 'Booking ID',
                render: (b) => (
                  <span className="font-mono text-xs text-slate-500">{b.id.slice(0, 8)}…</span>
                ),
              },
              {
                key: 'pickup',
                header: 'Pickup',
                className: 'max-w-[180px]',
                render: (b) => <span className="line-clamp-2 text-sm">{b.pickup_address}</span>,
              },
              {
                key: 'dropoff',
                header: 'Dropoff',
                className: 'max-w-[180px]',
                render: (b) => <span className="line-clamp-2 text-sm">{b.dropoff_address}</span>,
              },
              {
                key: 'status',
                header: 'Status',
                render: (b) => <BookingStatusBadge status={b.status} />,
              },
              {
                key: 'fare',
                header: 'Fare',
                render: (b) => (
                  <div>
                    <span className="font-semibold tabular-nums">{formatCurrency(b.fare)}</span>
                    {b.fare_is_estimated && b.fare != null && (
                      <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-wide text-slate-400">
                        Estimated
                      </span>
                    )}
                    {b.status === 'completed' && b.fare != null && !b.fare_is_estimated && (
                      <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-wide text-blue-600">
                        Paid
                      </span>
                    )}
                  </div>
                ),
              },
              {
                key: 'booked',
                header: 'Booked at',
                render: (b) => <span className="text-slate-500">{formatDate(b.booked_at)}</span>,
              },
              {
                key: 'map',
                header: 'Map',
                render: (b) => (
                  <Button
                    variant="secondary"
                    className="!px-2.5 !py-1.5 text-xs"
                    disabled={!bookingHasMapCoords(b)}
                    onClick={() => setMapBooking(b)}
                    title={
                      bookingHasMapCoords(b)
                        ? 'View pickup and dropoff on map'
                        : 'No coordinates for this booking'
                    }
                  >
                    <IconMap className="h-4 w-4" />
                  </Button>
                ),
              },
            ]}
          />
        )}
      </PageSection>

      <BookingMapDialog booking={mapBooking} onClose={() => setMapBooking(null)} />
    </PageShell>
  );
}
