import { useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Coins,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { SKILL_CATEGORIES, SKILL_LEVELS } from '../engine/skillswap';
import type {
  CreateOfferInput,
  Member,
  SkillCategory,
  SkillLevel,
  SkillSwapState,
} from '../engine/types';

interface MentorDeskViewProps {
  state: SkillSwapState;
  activeMember: Member;
  onCreateOffer: (input: CreateOfferInput) => {
    ok: boolean;
    fieldErrors?: Record<string, string>;
  };
  onAddSlot: (offerId: string, slotStartIso: string) => boolean;
  onCompleteSession: (bookingId: string) => void;
}

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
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

export function MentorDeskView({
  state,
  activeMember,
  onCreateOffer,
  onAddSlot,
  onCompleteSession,
}: MentorDeskViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SkillCategory>('Coding & CS');
  const [level, setLevel] = useState<SkillLevel>('Intermediate');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [credits, setCredits] = useState(2);
  const [tagsText, setTagsText] = useState('React, Mentoring');

  const defaultSlot = toLocalDateTimeInputValue(
    new Date(Date.now() + 4 * 60 * 60 * 1000),
  );
  const [slotInputs, setSlotInputs] = useState<string[]>([defaultSlot]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [newSlotDraftByOffer, setNewSlotDraftByOffer] = useState<Record<string, string>>({});

  const nowMs = Date.now();

  const membersById = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of state.members) map.set(m.id, m);
    return map;
  }, [state.members]);

  const myOffers = useMemo(
    () => state.offers.filter((o) => o.mentorId === activeMember.id),
    [state.offers, activeMember.id],
  );

  const mentorBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.mentorId === activeMember.id)
      .sort((a, b) => new Date(a.slotStartIso).getTime() - new Date(b.slotStartIso).getTime());
  }, [state.bookings, activeMember.id]);

  const handleAddPresetSlot = (hoursAhead: number) => {
    const val = toLocalDateTimeInputValue(
      new Date(Date.now() + hoursAhead * 60 * 60 * 1000),
    );
    setSlotInputs((prev) => [...prev, val]);
  };

  const handleSubmitOffer = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onCreateOffer({
      title,
      description,
      category,
      level,
      durationMinutes: Number(durationMinutes),
      credits: Number(credits),
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      slotStartIsos: slotInputs
        .filter(Boolean)
        .map((localVal) => new Date(localVal).toISOString()),
    });

    if (res.ok) {
      setTitle('');
      setDescription('');
      setTagsText('');
      setSlotInputs([
        toLocalDateTimeInputValue(new Date(Date.now() + 4 * 60 * 60 * 1000)),
      ]);
      setFieldErrors({});
    } else {
      setFieldErrors(res.fieldErrors ?? {});
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-emerald-600" />
          <h1 className="text-xl font-extrabold text-stone-900">
            Mentor Desk — {activeMember.name}
          </h1>
        </div>
        <p className="mt-1 text-xs text-stone-500 sm:text-sm">
          Publish validated skill offers with future slots, manage incoming bookings, and mark sessions completed <strong>only after they start</strong> to receive your time credits.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Create Validated Offer */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs lg:col-span-5">
          <h2 className="text-base font-bold text-stone-900">
            Create New Skill Offer
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            All fields and future time slots are validated before publishing.
          </p>

          <form onSubmit={handleSubmitOffer} className="mt-4 space-y-3.5" noValidate>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Offer Title (5–80 chars)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Docker & CI/CD Pipeline Setup"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
              {fieldErrors.title && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.title}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Description (15–400 chars)
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will the student learn or build during this session?"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.description}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SkillCategory)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2 text-xs font-medium text-stone-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                >
                  {SKILL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Level
                </label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as SkillLevel)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2 text-xs font-medium text-stone-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                >
                  {SKILL_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Duration (15–180 min)
                </label>
                <input
                  type="number"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
                {fieldErrors.durationMinutes && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {fieldErrors.durationMinutes}
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Credits (1–10)
                </label>
                <input
                  type="number"
                  value={credits}
                  onChange={(e) => setCredits(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
                {fieldErrors.credits && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {fieldErrors.credits}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Docker, GitHub Actions, Linux"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            {/* Future Slots */}
            <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-stone-800">
                  Scheduled Future Slots
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddPresetSlot(3)}
                    className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100"
                  >
                    +3h
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddPresetSlot(24)}
                    className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100"
                  >
                    +1d
                  </button>
                </div>
              </div>

              {slotInputs.map((val, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="datetime-local"
                    value={val}
                    onChange={(e) => {
                      const next = [...slotInputs];
                      next[idx] = e.target.value;
                      setSlotInputs(next);
                    }}
                    className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-emerald-500 focus:outline-none"
                  />
                  {slotInputs.length > 1 && (
                    <button
                      type="button"
                      aria-label="Remove slot"
                      onClick={() =>
                        setSlotInputs((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={() => handleAddPresetSlot(48)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Add another slot
              </button>

              {fieldErrors.slots && (
                <p className="text-xs font-medium text-rose-600">
                  {fieldErrors.slots}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-stone-900 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
            >
              Publish Validated Offer
            </button>
          </form>
        </section>

        {/* Right: Incoming Mentor Sessions + Published Offers */}
        <div className="space-y-6 lg:col-span-7">
          {/* Mentor Sessions Queue */}
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
            <h2 className="text-base font-bold text-stone-900">
              Sessions You&apos;re Mentoring ({mentorBookings.length})
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Credits are added to your wallet only after the session start time passes and you mark it completed.
            </p>

            {mentorBookings.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-stone-200 p-6 text-center text-xs text-stone-500">
                No student bookings on your offers yet.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {mentorBookings.map((b) => {
                  const student = membersById.get(b.studentId);
                  const hasStarted = nowMs >= new Date(b.slotStartIso).getTime();

                  return (
                    <div
                      key={b.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-code rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-stone-700 ring-1 ring-stone-200">
                            {b.id}
                          </span>
                          {b.status === 'confirmed' && hasStarted && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                              Started — Ready to Complete
                            </span>
                          )}
                          {b.status === 'confirmed' && !hasStarted && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                              Upcoming — Not Started Yet
                            </span>
                          )}
                          {b.status === 'completed' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Completed (+{b.creditsPaid} cr)
                            </span>
                          )}
                          {b.status === 'cancelled' && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                              Cancelled by Student
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2 text-sm font-bold text-stone-900">
                          {b.offerTitle}
                        </h3>
                        <p className="mt-0.5 text-xs text-stone-600">
                          Learner: <strong>{student?.name ?? 'Student'}</strong> •{' '}
                          {formatDateTime(b.slotStartIso)} •{' '}
                          <span className="font-semibold text-emerald-700">
                            {b.creditsPaid} cr payout
                          </span>
                        </p>
                        {typeof b.rating === 'number' && (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                            Rated {b.rating}/5
                            {b.reviewComment ? ` — "${b.reviewComment}"` : ''}
                          </p>
                        )}
                      </div>

                      {b.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => onCompleteSession(b.id)}
                          className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition ${
                            hasStarted
                              ? 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
                              : 'border border-stone-300 bg-white text-stone-700 hover:bg-amber-50'
                          }`}
                        >
                          {hasStarted
                            ? `Mark Completed (+${b.creditsPaid} cr)`
                            : 'Complete (Blocked Before Start)'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* My Published Offers */}
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
            <h2 className="text-base font-bold text-stone-900">
              Your Published Offers ({myOffers.length})
            </h2>
            <div className="mt-3 space-y-3">
              {myOffers.map((offer) => {
                const draftSlot =
                  newSlotDraftByOffer[offer.id] ??
                  toLocalDateTimeInputValue(new Date(Date.now() + 24 * 60 * 60 * 1000));
                return (
                  <div
                    key={offer.id}
                    className="rounded-xl border border-stone-200 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-code text-[11px] font-semibold text-stone-400">
                          {offer.id}
                        </span>
                        <h3 className="text-sm font-bold text-stone-900">
                          {offer.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 text-stone-700">
                          <Clock className="h-3.5 w-3.5" />
                          {offer.durationMinutes}m
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700">
                          <Coins className="h-3.5 w-3.5" />
                          {offer.credits} cr
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {offer.slots.map((s) => (
                        <span
                          key={s.id}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                            s.status === 'booked'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {formatDateTime(s.startIso)} ({s.status})
                        </span>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
                      <CalendarPlus className="h-4 w-4 text-stone-400" />
                      <input
                        type="datetime-local"
                        value={draftSlot}
                        onChange={(e) =>
                          setNewSlotDraftByOffer((prev) => ({
                            ...prev,
                            [offer.id]: e.target.value,
                          }))
                        }
                        className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs text-stone-900"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!draftSlot) return;
                          onAddSlot(offer.id, new Date(draftSlot).toISOString());
                        }}
                        className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        + Add Slot
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
