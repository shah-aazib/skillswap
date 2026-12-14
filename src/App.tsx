import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { MarketplaceView } from './components/MarketplaceView';
import { MentorDeskView } from './components/MentorDeskView';
import { MySessionsView } from './components/MySessionsView';
import { Navbar, type ActiveTab } from './components/Navbar';
import { WalletLedgerView } from './components/WalletLedgerView';
import {
  addSlotToOffer,
  bookSession,
  cancelBooking,
  completeSessionAsMentor,
  createInitialState,
  createValidatedOffer,
  getActiveBookingsForMember,
  rateCompletedSession,
  ROLL_NUMBER,
} from './engine/skillswap';
import type { CreateOfferInput, SkillSwapState } from './engine/types';
import {
  loadStateFromLocalStorage,
  resetLocalStorageState,
  saveStateToLocalStorage,
} from './services/storage';
import {
  fetchStateFromSupabase,
  isSupabaseConfigured,
  pushFullStateToSupabase,
  syncBookingMutation,
  syncNewOffer,
  syncNewSlot,
} from './services/supabaseSync';

interface FeedbackBanner {
  id: number;
  kind: 'success' | 'error';
  message: string;
}

export function App() {
  const [state, setState] = useState<SkillSwapState>(() => {
    const existing = loadStateFromLocalStorage();
    if (existing) return existing;
    const fresh = createInitialState();
    saveStateToLocalStorage(fresh);
    return fresh;
  });

  const [hadLocalCacheOnBoot] = useState(() => Boolean(loadStateFromLocalStorage()));
  const [activeTab, setActiveTab] = useState<ActiveTab>('marketplace');
  const [banner, setBanner] = useState<FeedbackBanner | null>(null);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'offline'>(
    isSupabaseConfigured ? 'syncing' : 'offline',
  );

  const showFeedback = useCallback((kind: 'success' | 'error', message: string) => {
    setBanner({ id: Date.now(), kind, message });
  }, []);

  // Auto-dismiss success banners after 6s; keep errors slightly longer (9s)
  useEffect(() => {
    if (!banner) return;
    const timer = window.setTimeout(
      () => setBanner((prev) => (prev?.id === banner.id ? null : prev)),
      banner.kind === 'error' ? 9000 : 6000,
    );
    return () => window.clearTimeout(timer);
  }, [banner]);

  // Persist every state change to localStorage immediately
  useEffect(() => {
    saveStateToLocalStorage(state);
  }, [state]);

  // Sync with Supabase on initial mount
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setSyncStatus('offline');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const remote = await fetchStateFromSupabase(state.activeMemberId);
        if (cancelled) return;
        if (!remote) {
          // First time connecting to empty Supabase DB: seed with initial state
          await pushFullStateToSupabase(state);
        } else if (!hadLocalCacheOnBoot) {
          // Fresh browser without localStorage cache: hydrate from Supabase
          setState(remote);
          saveStateToLocalStorage(remote);
        }
        if (!cancelled) setSyncStatus('synced');
      } catch {
        if (!cancelled) setSyncStatus('offline');
      }
    })();

    return () => {
      cancelled = true;
    };
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runCloudSync = useCallback(async (task: () => Promise<void>) => {
    if (!isSupabaseConfigured) return;
    setSyncStatus('syncing');
    try {
      await task();
      setSyncStatus('synced');
    } catch {
      setSyncStatus('offline');
    }
  }, []);

  const activeMember = useMemo(
    () =>
      state.members.find((m) => m.id === state.activeMemberId) ?? state.members[0],
    [state.members, state.activeMemberId],
  );

  const activeBookingsCount = useMemo(
    () => getActiveBookingsForMember(state, activeMember.id).length,
    [state, activeMember.id],
  );

  const mentorReadyCount = useMemo(() => {
    const nowMs = Date.now();
    return state.bookings.filter(
      (b) =>
        b.mentorId === activeMember.id &&
        b.status === 'confirmed' &&
        nowMs >= new Date(b.slotStartIso).getTime(),
    ).length;
  }, [state.bookings, activeMember.id]);

  const handleSelectMember = (memberId: string) => {
    const target = state.members.find((m) => m.id === memberId);
    if (!target) return;
    setState((prev) => ({ ...prev, activeMemberId: memberId }));
    showFeedback(
      'success',
      `Switched active member to ${target.name} (${target.credits} credits).`,
    );
  };

  const handleBookSlot = (offerId: string, slotId: string) => {
    const result = bookSession(state, offerId, slotId);
    if (!result.ok || !result.data) {
      showFeedback('error', result.message);
      return;
    }
    setState(result.state);
    showFeedback('success', result.message);

    const newBooking = result.data;
    const updatedStudent = result.state.members.find(
      (m) => m.id === newBooking.studentId,
    );
    const tx = result.state.transactions[0];
    void runCloudSync(() =>
      syncBookingMutation({
        booking: newBooking,
        slotStatus: 'booked',
        member: updatedStudent,
        tx,
      }),
    );
  };

  const handleCancelBooking = (bookingId: string) => {
    const result = cancelBooking(state, bookingId);
    if (!result.ok || !result.data) {
      showFeedback('error', result.message);
      return;
    }
    setState(result.state);
    showFeedback('success', result.message);

    const updatedBooking = result.data.booking;
    const updatedStudent = result.state.members.find(
      (m) => m.id === updatedBooking.studentId,
    );
    const tx = result.state.transactions[0];
    void runCloudSync(() =>
      syncBookingMutation({
        booking: updatedBooking,
        slotStatus: 'open',
        member: updatedStudent,
        tx,
      }),
    );
  };

  const handleRateSession = (bookingId: string, rating: number, comment: string) => {
    const result = rateCompletedSession(state, bookingId, rating, comment);
    if (!result.ok || !result.data) {
      showFeedback('error', result.message);
      return;
    }
    setState(result.state);
    showFeedback('success', result.message);

    const ratedBooking = result.data;
    void runCloudSync(() => syncBookingMutation({ booking: ratedBooking }));
  };

  const handleCompleteSession = (bookingId: string) => {
    const result = completeSessionAsMentor(state, bookingId);
    if (!result.ok || !result.data) {
      showFeedback('error', result.message);
      return;
    }
    setState(result.state);
    showFeedback('success', result.message);

    const completedBooking = result.data;
    const updatedMentor = result.state.members.find(
      (m) => m.id === completedBooking.mentorId,
    );
    const tx = result.state.transactions[0];
    void runCloudSync(() =>
      syncBookingMutation({
        booking: completedBooking,
        member: updatedMentor,
        tx,
      }),
    );
  };

  const handleCreateOffer = (input: CreateOfferInput) => {
    const result = createValidatedOffer(state, input);
    if (!result.ok || !result.data) {
      showFeedback('error', result.message);
      return { ok: false, fieldErrors: result.fieldErrors };
    }
    setState(result.state);
    showFeedback('success', result.message);

    const createdOffer = result.data;
    void runCloudSync(() => syncNewOffer(createdOffer));
    return { ok: true };
  };

  const handleAddSlot = (offerId: string, slotStartIso: string) => {
    const result = addSlotToOffer(state, offerId, slotStartIso);
    if (!result.ok || !result.data) {
      showFeedback('error', result.message);
      return false;
    }
    setState(result.state);
    showFeedback('success', result.message);

    const createdSlot = result.data;
    void runCloudSync(() => syncNewSlot(createdSlot));
    return true;
  };

  const handleResetDemo = () => {
    const fresh = resetLocalStorageState();
    setState(fresh);
    showFeedback(
      'success',
      'Demo reset complete: all 6 wallets restored to starting credits, 14 offers & ledger reset.',
    );
    void runCloudSync(() => pushFullStateToSupabase(fresh));
  };

  return (
    <div className="min-h-screen bg-[#f8f7f4] pb-24 md:pb-12">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        members={state.members}
        activeMember={activeMember}
        activeBookingsCount={activeBookingsCount}
        mentorReadyCount={mentorReadyCount}
        onSelectMember={handleSelectMember}
        onResetDemo={handleResetDemo}
        syncStatus={syncStatus}
      />

      {/* Global Feedback Banner */}
      {banner && (
        <div className="sticky top-[65px] z-30 mx-auto max-w-7xl px-4 pt-3 sm:px-6">
          <div
            role="status"
            aria-live="polite"
            className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-md sm:text-sm ${
              banner.kind === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-rose-300 bg-rose-50 text-rose-950'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.kind === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              )}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setBanner(null)}
              className="rounded-lg p-1 opacity-70 hover:bg-black/5 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {activeTab === 'marketplace' && (
          <MarketplaceView
            state={state}
            activeMember={activeMember}
            onBookSlot={handleBookSlot}
            onGoToMentorDesk={() => setActiveTab('mentor')}
          />
        )}
        {activeTab === 'sessions' && (
          <MySessionsView
            state={state}
            activeMember={activeMember}
            onCancelBooking={handleCancelBooking}
            onRateSession={handleRateSession}
            onGoToMarketplace={() => setActiveTab('marketplace')}
          />
        )}
        {activeTab === 'mentor' && (
          <MentorDeskView
            state={state}
            activeMember={activeMember}
            onCreateOffer={handleCreateOffer}
            onAddSlot={handleAddSlot}
            onCompleteSession={handleCompleteSession}
          />
        )}
        {activeTab === 'wallet' && (
          <WalletLedgerView state={state} activeMember={activeMember} />
        )}
      </main>

      <footer className="mx-auto mt-10 flex max-w-7xl flex-col items-center justify-between gap-2 border-t border-stone-200 px-4 pt-5 text-xs text-stone-500 sm:flex-row sm:px-6">
        <span>
          SkillSwap Campus • Persisted in localStorage &amp; Supabase Postgres
        </span>
        <span className="font-mono-code font-semibold text-stone-700">
          Student Roll No: {ROLL_NUMBER}
        </span>
      </footer>
    </div>
  );
}
export default App;
