import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Coins,
  Lock,
  Star,
  XCircle,
} from 'lucide-react';
import {
  calculateCancellationRefund,
  MAX_ACTIVE_BOOKINGS,
} from '../engine/skillswap';
import type { BookingStatus, Member, SkillSwapState } from '../engine/types';

interface MySessionsViewProps {
  state: SkillSwapState;
  activeMember: Member;
  onCancelBooking: (bookingId: string) => void;
  onRateSession: (bookingId: string, rating: number, comment: string) => void;
  onGoToMarketplace: () => void;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MySessionsView({
  state,
  activeMember,
  onCancelBooking,
  onRateSession,
  onGoToMarketplace,
}: MySessionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [ratingDrafts, setRatingDrafts] = useState<
    Record<string, { stars: number; comment: string }>
  >({});

  const nowMs = Date.now();

  const membersById = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of state.members) map.set(m.id, m);
    return map;
  }, [state.members]);

  const myBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.studentId === activeMember.id)
      .filter((b) => (statusFilter === 'all' ? true : b.status === statusFilter))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [state.bookings, activeMember.id, statusFilter]);

  const confirmedCount = state.bookings.filter(
    (b) => b.studentId === activeMember.id && b.status === 'confirmed',
  ).length;

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-emerald-600" />
            <h1 className="text-xl font-extrabold text-stone-900">My Sessions</h1>
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-700">
              {confirmedCount}/{MAX_ACTIVE_BOOKINGS} active limit
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-500 sm:text-sm">
            Cancel 2+ hours before start for a 100% refund, or &lt;2 hours before for 50% rounded down (slot is released automatically). Rate completed sessions once.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Bookings List */}
      {myBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-stone-800">
            No {statusFilter === 'all' ? '' : statusFilter} sessions yet for {activeMember.name}
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Browse the Marketplace to book a session, or switch members in the top bar to view Maya&apos;s completed session or Lucas&apos;s upcoming session.
          </p>
          <button
            type="button"
            onClick={onGoToMarketplace}
            className="mt-4 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            Explore Marketplace
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {myBookings.map((booking) => {
            const mentor = membersById.get(booking.mentorId);
            const refundInfo = calculateCancellationRefund(
              booking.creditsPaid,
              booking.slotStartIso,
              nowMs,
            );
            const draft = ratingDrafts[booking.id] ?? { stars: 5, comment: '' };

            return (
              <div
                key={booking.id}
                className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700">
                        {booking.id}
                      </span>
                      <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                        {booking.category}
                      </span>
                    </div>

                    {booking.status === 'confirmed' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirmed
                      </span>
                    )}
                    {booking.status === 'completed' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completed
                      </span>
                    )}
                    {booking.status === 'cancelled' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                        <XCircle className="h-3.5 w-3.5" />
                        Cancelled
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-stone-900">
                    {booking.offerTitle}
                  </h2>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600">
                    <span>
                      Mentor: <strong className="text-stone-900">{mentor?.name ?? 'Mentor'}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-stone-400" />
                      {formatDateTime(booking.slotStartIso)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <Coins className="h-3.5 w-3.5" />
                      {booking.creditsPaid} cr
                    </span>
                  </div>
                </div>

                {/* Status-specific Actions */}
                <div className="mt-4 border-t border-stone-100 pt-4">
                  {booking.status === 'confirmed' && (
                    <div className="space-y-3">
                      <div
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                          refundInfo.isFullRefund
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                            : 'border-amber-200 bg-amber-50 text-amber-900'
                        }`}
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-semibold">
                            {refundInfo.isFullRefund
                              ? `Full refund eligible (${refundInfo.refundAmount} cr)`
                              : `Late cancellation (<2h): 50% rounded down = ${refundInfo.refundAmount} cr refund`}
                          </p>
                          <p className="text-[11px] opacity-80">
                            Cancelling releases this slot back to the Marketplace.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCancelBooking(booking.id)}
                        className="w-full rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-600 hover:text-white"
                      >
                        Cancel Session & Release Slot (+{refundInfo.refundAmount} cr)
                      </button>
                    </div>
                  )}

                  {booking.status === 'cancelled' && (
                    <div className="rounded-xl bg-stone-50 px-3 py-2.5 text-xs text-stone-600">
                      Slot released. Refund issued:{' '}
                      <strong className="text-stone-900">
                        +{booking.refundAmount ?? 0} cr
                      </strong>
                      {booking.cancelledAt && ` on ${formatDateTime(booking.cancelledAt)}`}
                    </div>
                  )}

                  {booking.status === 'completed' && (
                    <div>
                      {typeof booking.rating === 'number' ? (
                        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`h-4 w-4 ${
                                    star <= (booking.rating ?? 0)
                                      ? 'fill-amber-400 text-amber-500'
                                      : 'text-stone-300'
                                  }`}
                                />
                              ))}
                              <span className="ml-1.5 text-xs font-bold text-stone-900">
                                {booking.rating}/5
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800">
                              <Lock className="h-3 w-3" />
                              Rated (1 max)
                            </span>
                          </div>
                          {booking.reviewComment && (
                            <p className="mt-1.5 text-xs text-stone-700">
                              &ldquo;{booking.reviewComment}&rdquo;
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50 p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-stone-800">
                              Rate this completed session (one-time)
                            </span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  aria-label={`Rate ${star} stars`}
                                  onClick={() =>
                                    setRatingDrafts((prev) => ({
                                      ...prev,
                                      [booking.id]: { ...draft, stars: star },
                                    }))
                                  }
                                  className="p-0.5 transition hover:scale-110"
                                >
                                  <Star
                                    className={`h-5 w-5 ${
                                      star <= draft.stars
                                        ? 'fill-amber-400 text-amber-500'
                                        : 'text-stone-300'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={draft.comment}
                            onChange={(e) =>
                              setRatingDrafts((prev) => ({
                                ...prev,
                                [booking.id]: { ...draft, comment: e.target.value },
                              }))
                            }
                            placeholder="Optional short feedback for your mentor..."
                            className="w-full rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onRateSession(booking.id, draft.stars, draft.comment)
                            }
                            className="w-full rounded-xl bg-stone-900 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                          >
                            Submit {draft.stars}/5 Rating
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
