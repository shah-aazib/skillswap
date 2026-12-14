import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Calendar,
  Clock,
  Coins,
  Filter,
  Search,
  Sparkles,
  Star,
  Tag,
  User,
} from 'lucide-react';
import {
  getOfferRatingStats,
  ROLL_NUMBER,
  SKILL_CATEGORIES,
  SKILL_LEVELS,
} from '../engine/skillswap';
import type {
  MarketplaceSort,
  Member,
  OfferSlot,
  SkillCategory,
  SkillLevel,
  SkillSwapState,
} from '../engine/types';

interface MarketplaceViewProps {
  state: SkillSwapState;
  activeMember: Member;
  onBookSlot: (offerId: string, slotId: string) => void;
  onGoToMentorDesk: () => void;
}

function formatSlotDate(iso: string): string {
  return new Date(iso).toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getSlotBadge(slot: OfferSlot, nowMs: number): {
  label: string;
  tone: string;
} {
  const startMs = new Date(slot.startIso).getTime();
  if (slot.status === 'booked') {
    return { label: 'Taken', tone: 'bg-amber-100 text-amber-800 border-amber-200' };
  }
  if (startMs <= nowMs) {
    return { label: 'Past', tone: 'bg-stone-200 text-stone-600 border-stone-300' };
  }
  return { label: 'Open', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
}

export function MarketplaceView({
  state,
  activeMember,
  onBookSlot,
  onGoToMentorDesk,
}: MarketplaceViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<SkillCategory | 'All'>('All');
  const [selectedLevel, setSelectedLevel] = useState<SkillLevel | 'All'>('All');
  const [sortBy, setSortBy] = useState<MarketplaceSort>('soonest');
  const [selectedSlotByOffer, setSelectedSlotByOffer] = useState<Record<string, string>>({});

  const nowMs = Date.now();

  const membersById = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of state.members) map.set(m.id, m);
    return map;
  }, [state.members]);

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = state.offers.filter((offer) => {
      if (selectedCategory !== 'All' && offer.category !== selectedCategory) {
        return false;
      }
      if (selectedLevel !== 'All' && offer.level !== selectedLevel) {
        return false;
      }
      if (!q) return true;
      const mentor = membersById.get(offer.mentorId);
      return (
        offer.title.toLowerCase().includes(q) ||
        offer.description.toLowerCase().includes(q) ||
        offer.category.toLowerCase().includes(q) ||
        offer.tags.some((t) => t.toLowerCase().includes(q)) ||
        (mentor?.name.toLowerCase().includes(q) ?? false)
      );
    });

    const getSoonestOpenSlotMs = (slots: OfferSlot[]) => {
      const openFuture = slots
        .filter((s) => s.status === 'open' && new Date(s.startIso).getTime() > nowMs)
        .map((s) => new Date(s.startIso).getTime());
      return openFuture.length > 0 ? Math.min(...openFuture) : Number.MAX_SAFE_INTEGER;
    };

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'credits_asc':
          return a.credits - b.credits;
        case 'credits_desc':
          return b.credits - a.credits;
        case 'duration_asc':
          return a.durationMinutes - b.durationMinutes;
        case 'rating_desc': {
          const ra = getOfferRatingStats(state, a.id).average ?? 0;
          const rb = getOfferRatingStats(state, b.id).average ?? 0;
          return rb - ra;
        }
        case 'newest':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'soonest':
        default:
          return getSoonestOpenSlotMs(a.slots) - getSoonestOpenSlotMs(b.slots);
      }
    });
  }, [state, search, selectedCategory, selectedLevel, sortBy, membersById, nowMs]);

  const openOfferCount = state.offers.filter((o) =>
    o.slots.some((s) => s.status === 'open' && new Date(s.startIso).getTime() > nowMs),
  ).length;

  return (
    <div className="space-y-6">
      {/* Hero Banner with Roll Number prominently displayed in top-right corner */}
      <section className="relative overflow-hidden rounded-3xl border border-stone-200 bg-gradient-to-br from-stone-900 via-stone-900 to-emerald-950 p-6 text-white shadow-lg sm:p-8">
        {/* Corner Roll Number Badge (Always visible on desktop & mobile) */}
        <div
          data-testid="roll-number-badge"
          className="font-mono-code absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-xs font-bold tracking-wide text-amber-200 backdrop-blur-sm sm:top-6 sm:right-6 sm:text-sm"
        >
          <span className="h-2 w-2 rounded-full bg-amber-300" />
          Roll No: {ROLL_NUMBER}
        </div>

        <div className="max-w-3xl pt-8 sm:pt-0">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Peer-to-Peer Campus Skill Marketplace</span>
          </div>
          <h1 className="font-serif-display mt-3 text-3xl leading-tight font-normal tracking-tight text-white sm:text-5xl">
            Trade what you know for what you want to learn.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-300 sm:text-base">
            Every student starts with <strong className="text-white">10 time credits</strong>. Book 1-on-1 campus sessions, earn credits by mentoring peers, and track every credit in your ledger.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-3.5 py-2 text-xs font-medium text-stone-200">
              <span className="font-bold text-emerald-300">{state.offers.length}</span> Skill Offers
              <span className="text-white/30">•</span>
              <span className="font-bold text-emerald-300">{openOfferCount}</span> With Open Slots
            </div>
            <button
              type="button"
              onClick={onGoToMentorDesk}
              className="rounded-2xl bg-emerald-500 px-4 py-2 text-xs font-bold text-stone-950 shadow-sm transition hover:bg-emerald-400"
            >
              + Offer a Skill in Mentor Desk
            </button>
          </div>
        </div>
      </section>

      {/* Search, Category, Level & Sort Controls */}
      <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search */}
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search skills, mentors, tags (e.g. React, ML, Figma)..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2.5 pr-3 pl-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Level Filter */}
          <div className="flex items-center gap-2 md:col-span-3">
            <Filter className="h-4 w-4 shrink-0 text-stone-400" />
            <select
              aria-label="Filter by skill level"
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value as SkillLevel | 'All')}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-medium text-stone-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              <option value="All">All Levels</option>
              {SKILL_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="flex items-center gap-2 md:col-span-4">
            <ArrowUpDown className="h-4 w-4 shrink-0 text-stone-400" />
            <select
              aria-label="Sort offers"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as MarketplaceSort)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-medium text-stone-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              <option value="soonest">Sort: Soonest Open Slot</option>
              <option value="credits_asc">Sort: Credits (Low to High)</option>
              <option value="credits_desc">Sort: Credits (High to Low)</option>
              <option value="rating_desc">Sort: Highest Rated</option>
              <option value="duration_asc">Sort: Shortest Duration</option>
              <option value="newest">Sort: Newest Offers</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-0.5">
          {(['All', ...SKILL_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 hover:text-stone-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Results Count */}
      <div className="flex items-center justify-between px-1 text-xs font-medium text-stone-500">
        <span>
          Showing <strong className="text-stone-900">{filteredOffers.length}</strong> of{' '}
          {state.offers.length} skill offers
        </span>
        {(search || selectedCategory !== 'All' || selectedLevel !== 'All') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedCategory('All');
              setSelectedLevel('All');
            }}
            className="font-semibold text-emerald-700 hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Offers Grid */}
      {filteredOffers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-stone-800">
            No matching skill offers found
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Try clearing your search or category/level filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredOffers.map((offer) => {
            const mentor = membersById.get(offer.mentorId);
            const ratingStats = getOfferRatingStats(state, offer.id);
            const isOwnOffer = offer.mentorId === activeMember.id;

            const defaultSlotId =
              offer.slots.find(
                (s) => s.status === 'open' && new Date(s.startIso).getTime() > nowMs,
              )?.id ??
              offer.slots[0]?.id ??
              '';
            const selectedSlotId =
              selectedSlotByOffer[offer.id] &&
              offer.slots.some((s) => s.id === selectedSlotByOffer[offer.id])
                ? selectedSlotByOffer[offer.id]
                : defaultSlotId;

            return (
              <article
                key={offer.id}
                className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs transition hover:border-stone-300 hover:shadow-md"
              >
                <div>
                  {/* Header Meta */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700">
                        {offer.category}
                      </span>
                      <span
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          offer.level === 'Beginner'
                            ? 'bg-emerald-50 text-emerald-700'
                            : offer.level === 'Intermediate'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-purple-50 text-purple-700'
                        }`}
                      >
                        {offer.level}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">
                      <Coins className="h-3.5 w-3.5" />
                      <span>{offer.credits} cr</span>
                    </div>
                  </div>

                  {/* Title & Description */}
                  <h2 className="mt-3 text-lg leading-snug font-bold text-stone-900">
                    {offer.title}
                  </h2>
                  <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-stone-600">
                    {offer.description}
                  </p>

                  {/* Tags */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {offer.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-stone-600"
                      >
                        <Tag className="h-2.5 w-2.5 text-stone-400" />
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 space-y-3 border-t border-stone-100 pt-4">
                  {/* Mentor + Duration + Rating */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <div
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{ backgroundColor: mentor?.avatarColor ?? '#52525b' }}
                      >
                        {mentor?.name
                          .split(' ')
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2) ?? <User className="h-3 w-3" />}
                      </div>
                      <span className="font-semibold text-stone-800">
                        {mentor?.name ?? 'Mentor'}
                      </span>
                      {isOwnOffer && (
                        <span className="rounded-md bg-stone-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          Your Offer
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-stone-500">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Clock className="h-3.5 w-3.5" />
                        {offer.durationMinutes}m
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {ratingStats.average !== null
                          ? `${ratingStats.average} (${ratingStats.count})`
                          : 'New'}
                      </span>
                    </div>
                  </div>

                  {/* Slot Picker */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-stone-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Available & Scheduled Slots
                      </span>
                      <span className="font-mono-code text-[10px] text-stone-400">
                        {offer.id}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {offer.slots.map((slot) => {
                        const badge = getSlotBadge(slot, nowMs);
                        const isSelected = selectedSlotId === slot.id;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() =>
                              setSelectedSlotByOffer((prev) => ({
                                ...prev,
                                [offer.id]: slot.id,
                              }))
                            }
                            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                              isSelected
                                ? 'border-stone-900 bg-stone-900/5 ring-1 ring-stone-900'
                                : 'border-stone-200 bg-stone-50/70 hover:bg-stone-100'
                            }`}
                          >
                            <span className="font-medium text-stone-800">
                              {formatSlotDate(slot.startIso)}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.tone}`}
                            >
                              {badge.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Book Action Button (always triggers full engine checks + feedback) */}
                  <button
                    type="button"
                    disabled={!selectedSlotId}
                    onClick={() => onBookSlot(offer.id, selectedSlotId)}
                    className={`w-full rounded-xl py-2.5 text-xs font-bold transition ${
                      isOwnOffer
                        ? 'border border-stone-300 bg-stone-100 text-stone-700 hover:bg-stone-200'
                        : 'bg-stone-900 text-white shadow-xs hover:bg-emerald-700'
                    }`}
                  >
                    {isOwnOffer
                      ? 'Your Own Offer (Self-Booking Blocked)'
                      : `Book Session (${offer.credits} cr)`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
