import type {
  ActionResult,
  Booking,
  CreateOfferInput,
  Member,
  OfferSlot,
  SkillCategory,
  SkillLevel,
  SkillOffer,
  SkillSwapState,
  Transaction,
} from './types';

export const ROLL_NUMBER = '2601040068';
export const STARTING_CREDITS = 10;
export const MAX_ACTIVE_BOOKINGS = 3;
export const FULL_REFUND_HOURS = 2;

export const SKILL_CATEGORIES: SkillCategory[] = [
  'Coding & CS',
  'Design & Media',
  'Math & Science',
  'Languages',
  'Career & Prep',
  'Music & Arts',
];

export const SKILL_LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

export function generateUniqueId(prefix: string, existingIds: Set<string>): string {
  for (let i = 0; i < 20; i++) {
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    const num = Math.floor(1000 + Math.random() * 9000);
    const candidate = `${prefix}-${num}${rand}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase()}`;
}

function collectAllIds(state: SkillSwapState): Set<string> {
  const ids = new Set<string>();
  for (const m of state.members) ids.add(m.id);
  for (const o of state.offers) {
    ids.add(o.id);
    for (const s of o.slots) ids.add(s.id);
  }
  for (const b of state.bookings) ids.add(b.id);
  for (const t of state.transactions) ids.add(t.id);
  return ids;
}

export function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && startB < endA;
}

export function getActiveBookingsForMember(
  state: SkillSwapState,
  memberId: string,
): Booking[] {
  return state.bookings.filter(
    (b) => b.studentId === memberId && b.status === 'confirmed',
  );
}

export function getOfferRatingStats(
  state: SkillSwapState,
  offerId: string,
): { average: number | null; count: number } {
  const rated = state.bookings.filter(
    (b) => b.offerId === offerId && b.status === 'completed' && typeof b.rating === 'number',
  );
  if (rated.length === 0) return { average: null, count: 0 };
  const sum = rated.reduce((acc, b) => acc + (b.rating ?? 0), 0);
  return { average: Number((sum / rated.length).toFixed(1)), count: rated.length };
}

export function getMentorRatingStats(
  state: SkillSwapState,
  mentorId: string,
): { average: number | null; count: number } {
  const rated = state.bookings.filter(
    (b) => b.mentorId === mentorId && b.status === 'completed' && typeof b.rating === 'number',
  );
  if (rated.length === 0) return { average: null, count: 0 };
  const sum = rated.reduce((acc, b) => acc + (b.rating ?? 0), 0);
  return { average: Number((sum / rated.length).toFixed(1)), count: rated.length };
}

export function calculateCancellationRefund(
  creditsPaid: number,
  slotStartIso: string,
  nowMs: number = Date.now(),
): { refundAmount: number; isFullRefund: boolean; hoursUntilStart: number } {
  const startMs = new Date(slotStartIso).getTime();
  const hoursUntilStart = (startMs - nowMs) / (1000 * 60 * 60);
  const isFullRefund = hoursUntilStart >= FULL_REFUND_HOURS;
  const refundAmount = isFullRefund ? creditsPaid : Math.floor(creditsPaid * 0.5);
  return { refundAmount, isFullRefund, hoursUntilStart };
}

export function bookSession(
  state: SkillSwapState,
  offerId: string,
  slotId: string,
  nowMs: number = Date.now(),
): ActionResult<Booking> {
  const member = state.members.find((m) => m.id === state.activeMemberId);
  if (!member) {
    return { ok: false, message: 'Active member not found.', state };
  }

  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, message: 'Selected skill offer could not be found.', state };
  }

  const slot = offer.slots.find((s) => s.id === slotId);
  if (!slot) {
    return { ok: false, message: 'Selected time slot could not be found.', state };
  }

  // 1. Self-booking check
  if (offer.mentorId === member.id) {
    return {
      ok: false,
      message: 'Self-booking is not allowed: you cannot book your own skill offer.',
      state,
    };
  }

  // 2. Taken slot check
  const existingConfirmedForSlot = state.bookings.some(
    (b) => b.slotId === slot.id && b.status === 'confirmed',
  );
  if (slot.status !== 'open' || existingConfirmedForSlot) {
    return {
      ok: false,
      message: 'Slot already taken: this time slot has already been booked.',
      state,
    };
  }

  // 3. Past slot check
  const slotStartMs = new Date(slot.startIso).getTime();
  const slotEndMs = new Date(slot.endIso).getTime();
  if (Number.isNaN(slotStartMs) || slotStartMs <= nowMs) {
    return {
      ok: false,
      message: 'Past slot check failed: you cannot book a time slot in the past.',
      state,
    };
  }

  // 4. 3-booking limit check (active confirmed learner bookings)
  const activeLearnerBookings = getActiveBookingsForMember(state, member.id);
  if (activeLearnerBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      message: `3-booking limit reached: ${member.name} already has ${MAX_ACTIVE_BOOKINGS} active confirmed sessions. Cancel or complete one first.`,
      state,
    };
  }

  // 5. Time clash check (against any confirmed session where member is student OR mentor)
  const confirmedMemberSessions = state.bookings.filter(
    (b) =>
      b.status === 'confirmed' &&
      (b.studentId === member.id || b.mentorId === member.id),
  );
  const clashingBooking = confirmedMemberSessions.find((b) =>
    intervalsOverlap(
      slotStartMs,
      slotEndMs,
      new Date(b.slotStartIso).getTime(),
      new Date(b.slotEndIso).getTime(),
    ),
  );
  if (clashingBooking) {
    const clashTime = new Date(clashingBooking.slotStartIso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      ok: false,
      message: `Time clash detected: overlaps with "${clashingBooking.offerTitle}" (${clashingBooking.id}) at ${clashTime}.`,
      state,
    };
  }

  // 6. Insufficient credits check
  if (member.credits < offer.credits) {
    return {
      ok: false,
      message: `Insufficient credits: "${offer.title}" costs ${offer.credits} credits, but ${member.name} only has ${member.credits}.`,
      state,
    };
  }

  const existingIds = collectAllIds(state);
  const bookingId = generateUniqueId('BK', existingIds);
  existingIds.add(bookingId);
  const txId = generateUniqueId('TX', existingIds);
  const nowIso = new Date(nowMs).toISOString();

  const newBalance = member.credits - offer.credits;
  const newBooking: Booking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    studentId: member.id,
    mentorId: offer.mentorId,
    offerTitle: offer.title,
    category: offer.category,
    slotStartIso: slot.startIso,
    slotEndIso: slot.endIso,
    creditsPaid: offer.credits,
    status: 'confirmed',
    refundAmount: null,
    rating: null,
    reviewComment: null,
    createdAt: nowIso,
    cancelledAt: null,
    completedAt: null,
    ratedAt: null,
  };

  const newTx: Transaction = {
    id: txId,
    memberId: member.id,
    bookingId,
    type: 'booking_hold',
    amount: -offer.credits,
    balanceAfter: newBalance,
    description: `Booked "${offer.title}" (${bookingId})`,
    createdAt: nowIso,
  };

  const nextState: SkillSwapState = {
    ...state,
    members: state.members.map((m) =>
      m.id === member.id ? { ...m, credits: newBalance } : m,
    ),
    offers: state.offers.map((o) =>
      o.id === offer.id
        ? {
            ...o,
            slots: o.slots.map((s) =>
              s.id === slot.id ? { ...s, status: 'booked' } : s,
            ),
          }
        : o,
    ),
    bookings: [newBooking, ...state.bookings],
    transactions: [newTx, ...state.transactions],
  };

  return {
    ok: true,
    message: `Booked "${offer.title}"! Unique Booking ID: ${bookingId} (${offer.credits} cr held until completion).`,
    data: newBooking,
    state: nextState,
  };
}

export function cancelBooking(
  state: SkillSwapState,
  bookingId: string,
  nowMs: number = Date.now(),
): ActionResult<{ booking: Booking; refundAmount: number; isFullRefund: boolean }> {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, message: 'Booking not found.', state };
  }
  if (booking.studentId !== state.activeMemberId) {
    return {
      ok: false,
      message: 'Only the student who booked this session can cancel it.',
      state,
    };
  }
  if (booking.status !== 'confirmed') {
    return {
      ok: false,
      message: `Cannot cancel a session that is already ${booking.status}.`,
      state,
    };
  }

  const student = state.members.find((m) => m.id === booking.studentId);
  if (!student) {
    return { ok: false, message: 'Student account not found.', state };
  }

  const { refundAmount, isFullRefund } = calculateCancellationRefund(
    booking.creditsPaid,
    booking.slotStartIso,
    nowMs,
  );
  const newBalance = student.credits + refundAmount;
  const nowIso = new Date(nowMs).toISOString();

  const existingIds = collectAllIds(state);
  const txId = generateUniqueId('TX', existingIds);

  const updatedBooking: Booking = {
    ...booking,
    status: 'cancelled',
    refundAmount,
    cancelledAt: nowIso,
  };

  const refundRuleText = isFullRefund
    ? 'Full refund (2+ hours before start)'
    : '50% rounded-down refund (<2 hours before start)';

  const newTx: Transaction = {
    id: txId,
    memberId: student.id,
    bookingId: booking.id,
    type: 'cancellation_refund',
    amount: refundAmount,
    balanceAfter: newBalance,
    description: `Cancelled "${booking.offerTitle}" (${booking.id}) — ${refundRuleText}`,
    createdAt: nowIso,
  };

  const nextState: SkillSwapState = {
    ...state,
    members: state.members.map((m) =>
      m.id === student.id ? { ...m, credits: newBalance } : m,
    ),
    offers: state.offers.map((o) =>
      o.id === booking.offerId
        ? {
            ...o,
            slots: o.slots.map((s) =>
              s.id === booking.slotId ? { ...s, status: 'open' } : s,
            ),
          }
        : o,
    ),
    bookings: state.bookings.map((b) =>
      b.id === booking.id ? updatedBooking : b,
    ),
    transactions: [newTx, ...state.transactions],
  };

  return {
    ok: true,
    message: `Session ${booking.id} cancelled & time slot released. ${refundRuleText}: +${refundAmount} credit${refundAmount === 1 ? '' : 's'} refunded.`,
    data: { booking: updatedBooking, refundAmount, isFullRefund },
    state: nextState,
  };
}

export function rateCompletedSession(
  state: SkillSwapState,
  bookingId: string,
  rating: number,
  reviewComment: string = '',
  nowMs: number = Date.now(),
): ActionResult<Booking> {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, message: 'Booking not found.', state };
  }
  if (booking.studentId !== state.activeMemberId) {
    return {
      ok: false,
      message: 'Only the learner who attended can rate this session.',
      state,
    };
  }
  if (booking.status !== 'completed') {
    return {
      ok: false,
      message: 'Ratings can only be submitted after the mentor completes the session.',
      state,
    };
  }
  if (typeof booking.rating === 'number') {
    return {
      ok: false,
      message: 'One rating per session: you have already rated this session.',
      state,
    };
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return {
      ok: false,
      message: 'Rating must be an integer between 1 and 5 stars.',
      state,
    };
  }

  const nowIso = new Date(nowMs).toISOString();
  const updatedBooking: Booking = {
    ...booking,
    rating,
    reviewComment: reviewComment.trim() || null,
    ratedAt: nowIso,
  };

  const nextState: SkillSwapState = {
    ...state,
    bookings: state.bookings.map((b) =>
      b.id === booking.id ? updatedBooking : b,
    ),
  };

  return {
    ok: true,
    message: `Submitted ${rating}/5 star rating for "${booking.offerTitle}" (${booking.id}).`,
    data: updatedBooking,
    state: nextState,
  };
}

export function completeSessionAsMentor(
  state: SkillSwapState,
  bookingId: string,
  nowMs: number = Date.now(),
): ActionResult<Booking> {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, message: 'Booking not found.', state };
  }
  if (booking.mentorId !== state.activeMemberId) {
    return {
      ok: false,
      message: 'Only the session mentor can mark this session completed.',
      state,
    };
  }
  if (booking.status !== 'confirmed') {
    return {
      ok: false,
      message: `Cannot complete a session that is already ${booking.status}.`,
      state,
    };
  }

  const startMs = new Date(booking.slotStartIso).getTime();
  if (nowMs < startMs) {
    const startLabel = new Date(startMs).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      ok: false,
      message: `Too early to complete: sessions can only be completed after they start (${startLabel}).`,
      state,
    };
  }

  const mentor = state.members.find((m) => m.id === booking.mentorId);
  if (!mentor) {
    return { ok: false, message: 'Mentor account not found.', state };
  }

  const nowIso = new Date(nowMs).toISOString();
  const newBalance = mentor.credits + booking.creditsPaid;
  const existingIds = collectAllIds(state);
  const txId = generateUniqueId('TX', existingIds);

  const updatedBooking: Booking = {
    ...booking,
    status: 'completed',
    completedAt: nowIso,
  };

  const newTx: Transaction = {
    id: txId,
    memberId: mentor.id,
    bookingId: booking.id,
    type: 'mentor_payout',
    amount: booking.creditsPaid,
    balanceAfter: newBalance,
    description: `Completed mentoring "${booking.offerTitle}" (${booking.id})`,
    createdAt: nowIso,
  };

  const nextState: SkillSwapState = {
    ...state,
    members: state.members.map((m) =>
      m.id === mentor.id ? { ...m, credits: newBalance } : m,
    ),
    bookings: state.bookings.map((b) =>
      b.id === booking.id ? updatedBooking : b,
    ),
    transactions: [newTx, ...state.transactions],
  };

  return {
    ok: true,
    message: `Session ${booking.id} marked completed! +${booking.creditsPaid} credit${booking.creditsPaid === 1 ? '' : 's'} credited to ${mentor.name}.`,
    data: updatedBooking,
    state: nextState,
  };
}

export function createValidatedOffer(
  state: SkillSwapState,
  input: CreateOfferInput,
  nowMs: number = Date.now(),
): ActionResult<SkillOffer> {
  const mentor = state.members.find((m) => m.id === state.activeMemberId);
  if (!mentor) {
    return { ok: false, message: 'Active mentor account not found.', state };
  }

  const fieldErrors: Record<string, string> = {};
  const title = input.title.trim();
  const description = input.description.trim();

  if (title.length < 5 || title.length > 80) {
    fieldErrors.title = 'Title must be between 5 and 80 characters.';
  }
  if (description.length < 15 || description.length > 400) {
    fieldErrors.description = 'Description must be between 15 and 400 characters.';
  }
  if (!SKILL_CATEGORIES.includes(input.category)) {
    fieldErrors.category = 'Please choose a valid category.';
  }
  if (!SKILL_LEVELS.includes(input.level)) {
    fieldErrors.level = 'Please choose a valid skill level.';
  }
  if (
    !Number.isInteger(input.durationMinutes) ||
    input.durationMinutes < 15 ||
    input.durationMinutes > 180
  ) {
    fieldErrors.durationMinutes = 'Duration must be an integer between 15 and 180 minutes.';
  }
  if (!Number.isInteger(input.credits) || input.credits < 1 || input.credits > 10) {
    fieldErrors.credits = 'Credits must be an integer between 1 and 10.';
  }

  if (!input.slotStartIsos || input.slotStartIsos.length === 0) {
    fieldErrors.slots = 'Add at least 1 upcoming time slot.';
  }

  const parsedSlots: Array<{ startMs: number; endMs: number }> = [];
  for (const iso of input.slotStartIsos) {
    const startMs = new Date(iso).getTime();
    if (Number.isNaN(startMs)) {
      fieldErrors.slots = 'One or more time slots have an invalid date/time.';
      break;
    }
    if (startMs <= nowMs) {
      fieldErrors.slots = 'All offer time slots must be scheduled in the future.';
      break;
    }
    const endMs = startMs + input.durationMinutes * 60 * 1000;
    const overlapsExisting = parsedSlots.some((existing) =>
      intervalsOverlap(startMs, endMs, existing.startMs, existing.endMs),
    );
    if (overlapsExisting) {
      fieldErrors.slots = 'Two slots on this offer overlap each other.';
      break;
    }
    parsedSlots.push({ startMs, endMs });
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMsg = Object.values(fieldErrors)[0];
    return {
      ok: false,
      message: `Offer validation failed: ${firstMsg}`,
      state,
      fieldErrors,
    };
  }

  const existingIds = collectAllIds(state);
  const offerId = generateUniqueId('OFF', existingIds);
  existingIds.add(offerId);

  const slots: OfferSlot[] = parsedSlots
    .sort((a, b) => a.startMs - b.startMs)
    .map(({ startMs, endMs }) => {
      const slotId = generateUniqueId('SLT', existingIds);
      existingIds.add(slotId);
      return {
        id: slotId,
        offerId,
        startIso: new Date(startMs).toISOString(),
        endIso: new Date(endMs).toISOString(),
        status: 'open',
      };
    });

  const cleanTags = Array.from(
    new Set(
      input.tags
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
        .slice(0, 5),
    ),
  );

  const newOffer: SkillOffer = {
    id: offerId,
    mentorId: mentor.id,
    title,
    description,
    category: input.category,
    level: input.level,
    durationMinutes: input.durationMinutes,
    credits: input.credits,
    tags: cleanTags.length > 0 ? cleanTags : [input.category.split(' ')[0]],
    slots,
    createdAt: new Date(nowMs).toISOString(),
  };

  const nextState: SkillSwapState = {
    ...state,
    offers: [newOffer, ...state.offers],
  };

  return {
    ok: true,
    message: `Published offer "${newOffer.title}" (${newOffer.id}) with ${slots.length} slot${slots.length === 1 ? '' : 's'}.`,
    data: newOffer,
    state: nextState,
  };
}

export function addSlotToOffer(
  state: SkillSwapState,
  offerId: string,
  slotStartIso: string,
  nowMs: number = Date.now(),
): ActionResult<OfferSlot> {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, message: 'Offer not found.', state };
  }
  if (offer.mentorId !== state.activeMemberId) {
    return { ok: false, message: 'Only the mentor who owns this offer can add slots.', state };
  }

  const startMs = new Date(slotStartIso).getTime();
  if (Number.isNaN(startMs) || startMs <= nowMs) {
    return { ok: false, message: 'New time slot must be a valid future date and time.', state };
  }
  const endMs = startMs + offer.durationMinutes * 60 * 1000;

  const overlaps = offer.slots.some((s) =>
    intervalsOverlap(
      startMs,
      endMs,
      new Date(s.startIso).getTime(),
      new Date(s.endIso).getTime(),
    ),
  );
  if (overlaps) {
    return { ok: false, message: 'This slot overlaps an existing slot on this offer.', state };
  }

  const existingIds = collectAllIds(state);
  const slotId = generateUniqueId('SLT', existingIds);
  const newSlot: OfferSlot = {
    id: slotId,
    offerId: offer.id,
    startIso: new Date(startMs).toISOString(),
    endIso: new Date(endMs).toISOString(),
    status: 'open',
  };

  const nextState: SkillSwapState = {
    ...state,
    offers: state.offers.map((o) =>
      o.id === offer.id
        ? {
            ...o,
            slots: [...o.slots, newSlot].sort(
              (a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime(),
            ),
          }
        : o,
    ),
  };

  return {
    ok: true,
    message: `Added new slot to "${offer.title}".`,
    data: newSlot,
    state: nextState,
  };
}

function offsetIso(nowMs: number, minutesFromNow: number): string {
  return new Date(nowMs + minutesFromNow * 60 * 1000).toISOString();
}

function makeSlot(
  id: string,
  offerId: string,
  nowMs: number,
  startOffsetMin: number,
  durationMin: number,
  status: 'open' | 'booked' = 'open',
): OfferSlot {
  return {
    id,
    offerId,
    startIso: offsetIso(nowMs, startOffsetMin),
    endIso: offsetIso(nowMs, startOffsetMin + durationMin),
    status,
  };
}

export function createInitialState(nowMs: number = Date.now()): SkillSwapState {
  const createdAt = offsetIso(nowMs, -60 * 24 * 3);

  const members: Member[] = [
    {
      id: 'mem-aazib',
      name: 'Aazib Shah',
      handle: '@aazib.cs',
      major: 'Computer Science',
      year: 'Junior',
      bio: 'Full-stack TypeScript & Postgres builder. Happy to trade system design and React debugging for design or ML prep.',
      avatarColor: '#059669',
      credits: STARTING_CREDITS,
      createdAt,
    },
    {
      id: 'mem-maya',
      name: 'Maya Lin',
      handle: '@maya.data',
      major: 'Data Science',
      year: 'Senior',
      bio: 'Kaggle competitor & teaching fellow for Python, Pandas, and applied ML evaluation.',
      avatarColor: '#0284c7',
      credits: 8, // 10 start - 2 booked (OFF-114 completed, unrated)
      createdAt,
    },
    {
      id: 'mem-devon',
      name: 'Devon Brooks',
      handle: '@devon.ux',
      major: 'Interaction Design',
      year: 'Sophomore',
      bio: 'Figma systems nerd, campus hackathon finalist, and conversational Spanish tutor.',
      avatarColor: '#d97706',
      credits: STARTING_CREDITS,
      createdAt,
    },
    {
      id: 'mem-priya',
      name: 'Priya Nair',
      handle: '@priya.ece',
      major: 'Electrical Engineering',
      year: 'Senior',
      bio: 'Embedded systems & FPGA lab TA. Plays fingerstyle acoustic guitar on weekends.',
      avatarColor: '#7c3aed',
      credits: 12, // 10 start + 2 earned from completed OFF-114 session with Maya
      createdAt,
    },
    {
      id: 'mem-lucas',
      name: 'Lucas Vance',
      handle: '@lucas.pm',
      major: 'Economics & CS',
      year: 'Junior',
      bio: 'Incoming PM intern helping peers polish resumes, portfolios, and product case interviews.',
      avatarColor: '#e11d48',
      credits: 8, // 10 start - 2 held on BK-DEMO-START
      createdAt,
    },
    {
      id: 'mem-sara',
      name: 'Sara Al-Mansoor',
      handle: '@sara.math',
      major: 'Applied Mathematics',
      year: 'Junior',
      bio: 'Honors math tutor making linear algebra, probability, and proof writing intuitive.',
      avatarColor: '#0d9488',
      credits: 8, // 10 start - 2 held on BK-DEMO-UPCOMING
      createdAt,
    },
  ];

  const offers: SkillOffer[] = [
    {
      id: 'OFF-101',
      mentorId: 'mem-aazib',
      title: 'React & TypeScript Architecture Clinic',
      description: 'Clean component boundaries, custom hooks, strict TypeScript patterns, and state management reviews for your project.',
      category: 'Coding & CS',
      level: 'Intermediate',
      durationMinutes: 60,
      credits: 2,
      tags: ['React', 'TypeScript', 'Frontend'],
      createdAt: offsetIso(nowMs, -60 * 48),
      slots: [
        // Already started 25 mins ago & booked by Lucas -> ready for Aazib to complete in Mentor Desk!
        makeSlot('SLT-101A', 'OFF-101', nowMs, -25, 60, 'booked'),
        makeSlot('SLT-101B', 'OFF-101', nowMs, 45, 60, 'open'),
        makeSlot('SLT-101C', 'OFF-101', nowMs, 300, 60, 'open'),
        makeSlot('SLT-101D', 'OFF-101', nowMs, 60 * 26, 60, 'open'),
      ],
    },
    {
      id: 'OFF-102',
      mentorId: 'mem-aazib',
      title: 'SQL & Postgres Schema Review',
      description: 'Normalize tables, design foreign key indexes, write RLS policies, and eliminate N+1 queries before demo day.',
      category: 'Coding & CS',
      level: 'Intermediate',
      durationMinutes: 60,
      credits: 2,
      tags: ['Postgres', 'Supabase', 'SQL'],
      createdAt: offsetIso(nowMs, -60 * 44),
      slots: [
        // Booked by Sara in +4h -> tests Mentor Desk guard against completing before start time
        makeSlot('SLT-102A', 'OFF-102', nowMs, 240, 60, 'booked'),
        makeSlot('SLT-102B', 'OFF-102', nowMs, 60 * 30, 60, 'open'),
        makeSlot('SLT-102C', 'OFF-102', nowMs, 60 * 52, 60, 'open'),
      ],
    },
    {
      id: 'OFF-103',
      mentorId: 'mem-maya',
      title: 'Python Data Wrangling & Pandas Lab',
      description: 'Master vectorized DataFrames, joins, missing-data cleanup, and crisp exploratory plots for coursework or research.',
      category: 'Coding & CS',
      level: 'Beginner',
      durationMinutes: 45,
      credits: 1,
      tags: ['Python', 'Pandas', 'Data'],
      createdAt: offsetIso(nowMs, -60 * 40),
      slots: [
        // Includes a past open slot (-90 min) so past-slot validation is directly testable
        makeSlot('SLT-103P', 'OFF-103', nowMs, -90, 45, 'open'),
        makeSlot('SLT-103A', 'OFF-103', nowMs, 50, 45, 'open'),
        makeSlot('SLT-103B', 'OFF-103', nowMs, 360, 45, 'open'),
      ],
    },
    {
      id: 'OFF-104',
      mentorId: 'mem-maya',
      title: 'Machine Learning Model Evaluation',
      description: 'Cross-validation, ROC-AUC, leakage prevention, and hyperparameter tuning strategies with scikit-learn.',
      category: 'Math & Science',
      level: 'Advanced',
      durationMinutes: 90,
      credits: 3,
      tags: ['ML', 'Scikit-Learn', 'Metrics'],
      createdAt: offsetIso(nowMs, -60 * 36),
      slots: [
        makeSlot('SLT-104A', 'OFF-104', nowMs, 75, 90, 'open'),
        makeSlot('SLT-104B', 'OFF-104', nowMs, 60 * 24, 90, 'open'),
        makeSlot('SLT-104C', 'OFF-104', nowMs, 60 * 48, 90, 'open'),
      ],
    },
    {
      id: 'OFF-105',
      mentorId: 'mem-devon',
      title: 'Figma Auto-Layout & Design Systems',
      description: 'Build responsive component variants, spacing tokens, and interactive prototypes that hand off cleanly to devs.',
      category: 'Design & Media',
      level: 'Intermediate',
      durationMinutes: 60,
      credits: 2,
      tags: ['Figma', 'UI', 'Prototyping'],
      createdAt: offsetIso(nowMs, -60 * 34),
      slots: [
        // Shares +300m start time with OFF-106 to make time-clash testing easy
        makeSlot('SLT-105A', 'OFF-105', nowMs, 300, 60, 'open'),
        makeSlot('SLT-105B', 'OFF-105', nowMs, 60 * 28, 60, 'open'),
        makeSlot('SLT-105C', 'OFF-105', nowMs, 60 * 72, 60, 'open'),
      ],
    },
    {
      id: 'OFF-106',
      mentorId: 'mem-devon',
      title: 'UI Typography & Accessible Contrast',
      description: 'Fix cramped spacing, muddy palettes, and WCAG contrast issues on your web app in one focused critique.',
      category: 'Design & Media',
      level: 'Beginner',
      durationMinutes: 45,
      credits: 1,
      tags: ['Accessibility', 'Typography', 'Design'],
      createdAt: offsetIso(nowMs, -60 * 30),
      slots: [
        makeSlot('SLT-106A', 'OFF-106', nowMs, 300, 45, 'open'),
        makeSlot('SLT-106B', 'OFF-106', nowMs, 60 * 36, 45, 'open'),
      ],
    },
    {
      id: 'OFF-107',
      mentorId: 'mem-priya',
      title: 'Digital Logic & Circuit Debugging',
      description: 'Walk through Karnaugh maps, flip-flops, timing diagrams, and breadboard troubleshooting step by step.',
      category: 'Math & Science',
      level: 'Intermediate',
      durationMinutes: 60,
      credits: 2,
      tags: ['Circuits', 'Logic', 'ECE'],
      createdAt: offsetIso(nowMs, -60 * 28),
      slots: [
        makeSlot('SLT-107A', 'OFF-107', nowMs, 180, 60, 'open'),
        makeSlot('SLT-107B', 'OFF-107', nowMs, 60 * 25, 60, 'open'),
      ],
    },
    {
      id: 'OFF-108',
      mentorId: 'mem-priya',
      title: 'Embedded C & ESP32 Hardware Setup',
      description: 'Configure I2C/SPI sensors, FreeRTOS tasks, and Wi-Fi telemetry on ESP32 microcontrollers without bricking pins.',
      category: 'Coding & CS',
      level: 'Advanced',
      durationMinutes: 90,
      credits: 4,
      tags: ['Embedded', 'ESP32', 'C'],
      createdAt: offsetIso(nowMs, -60 * 26),
      slots: [
        makeSlot('SLT-108A', 'OFF-108', nowMs, 390, 90, 'open'),
        makeSlot('SLT-108B', 'OFF-108', nowMs, 60 * 50, 90, 'open'),
      ],
    },
    {
      id: 'OFF-109',
      mentorId: 'mem-lucas',
      title: 'Tech Internship Resume & Portfolio Tear-Down',
      description: 'Rewrite bullet points with measurable impact and sharpen your project READMEs for recruiter screening.',
      category: 'Career & Prep',
      level: 'Beginner',
      durationMinutes: 45,
      credits: 2,
      tags: ['Resume', 'Internships', 'Portfolio'],
      createdAt: offsetIso(nowMs, -60 * 24),
      slots: [
        makeSlot('SLT-109A', 'OFF-109', nowMs, 210, 45, 'open'),
        makeSlot('SLT-109B', 'OFF-109', nowMs, 60 * 22, 45, 'open'),
        makeSlot('SLT-109C', 'OFF-109', nowMs, 60 * 96, 45, 'open'),
      ],
    },
    {
      id: 'OFF-110',
      mentorId: 'mem-lucas',
      title: 'Case Interview & Product Sense Drills',
      description: 'Live 1-on-1 mock product design and estimation prompt with structured scorecard feedback.',
      category: 'Career & Prep',
      level: 'Advanced',
      durationMinutes: 60,
      credits: 3,
      tags: ['Product', 'Mock Interview', 'Strategy'],
      createdAt: offsetIso(nowMs, -60 * 20),
      slots: [
        makeSlot('SLT-110A', 'OFF-110', nowMs, 480, 60, 'open'),
        makeSlot('SLT-110B', 'OFF-110', nowMs, 60 * 44, 60, 'open'),
      ],
    },
    {
      id: 'OFF-111',
      mentorId: 'mem-sara',
      title: 'Linear Algebra & Eigenvalues Intuition',
      description: 'Geometric intuition behind basis changes, SVD, and diagonalization so exam problems click naturally.',
      category: 'Math & Science',
      level: 'Beginner',
      durationMinutes: 60,
      credits: 2,
      tags: ['Linear Algebra', 'Math', 'SVD'],
      createdAt: offsetIso(nowMs, -60 * 16),
      slots: [
        makeSlot('SLT-111A', 'OFF-111', nowMs, 270, 60, 'open'),
        makeSlot('SLT-111B', 'OFF-111', nowMs, 60 * 27, 60, 'open'),
      ],
    },
    {
      id: 'OFF-112',
      mentorId: 'mem-sara',
      title: 'Probability & Bayes Theorem Bootcamp',
      description: 'Conditional probability, distributions, expectation tricks, and Markov chain fundamentals with worked examples.',
      category: 'Math & Science',
      level: 'Intermediate',
      durationMinutes: 60,
      credits: 2,
      tags: ['Probability', 'Bayes', 'Stats'],
      createdAt: offsetIso(nowMs, -60 * 12),
      slots: [
        makeSlot('SLT-112A', 'OFF-112', nowMs, 420, 60, 'open'),
        makeSlot('SLT-112B', 'OFF-112', nowMs, 60 * 64, 60, 'open'),
      ],
    },
    {
      id: 'OFF-113',
      mentorId: 'mem-devon',
      title: 'Conversational Spanish & Campus Travel Prep',
      description: 'Relaxed 45-minute spoken practice covering everyday idioms, ordering food, and confidence with native speed.',
      category: 'Languages',
      level: 'Beginner',
      durationMinutes: 45,
      credits: 1,
      tags: ['Spanish', 'Speaking', 'Culture'],
      createdAt: offsetIso(nowMs, -60 * 8),
      slots: [
        makeSlot('SLT-113A', 'OFF-113', nowMs, 60 * 20, 45, 'open'),
        makeSlot('SLT-113B', 'OFF-113', nowMs, 60 * 46, 45, 'open'),
      ],
    },
    {
      id: 'OFF-114',
      mentorId: 'mem-priya',
      title: 'Acoustic Guitar Fingerpicking Fundamentals',
      description: 'Learn alternating bass thumb patterns, chord transitions, and clean fretting technique for beginners.',
      category: 'Music & Arts',
      level: 'Beginner',
      durationMinutes: 45,
      credits: 2,
      tags: ['Guitar', 'Music', 'Acoustic'],
      createdAt: offsetIso(nowMs, -60 * 6),
      slots: [
        // Booked & already completed by Priya for Maya -> Maya can submit 1 rating!
        makeSlot('SLT-114C', 'OFF-114', nowMs, -60 * 18, 45, 'booked'),
        // Taken slot in future (booked by Devon? Let's keep SLT-114B open and SLT-114T booked by Maya or keep SLT-114C completed)
        makeSlot('SLT-114A', 'OFF-114', nowMs, 60 * 23, 45, 'open'),
        makeSlot('SLT-114B', 'OFF-114', nowMs, 60 * 68, 45, 'open'),
      ],
    },
  ];

  const bookings: Booking[] = [
    {
      id: 'BK-DEMO-101',
      offerId: 'OFF-101',
      slotId: 'SLT-101A',
      studentId: 'mem-lucas',
      mentorId: 'mem-aazib',
      offerTitle: 'React & TypeScript Architecture Clinic',
      category: 'Coding & CS',
      slotStartIso: offsetIso(nowMs, -25),
      slotEndIso: offsetIso(nowMs, 35),
      creditsPaid: 2,
      status: 'confirmed',
      refundAmount: null,
      rating: null,
      reviewComment: null,
      createdAt: offsetIso(nowMs, -180),
      cancelledAt: null,
      completedAt: null,
      ratedAt: null,
    },
    {
      id: 'BK-DEMO-102',
      offerId: 'OFF-102',
      slotId: 'SLT-102A',
      studentId: 'mem-sara',
      mentorId: 'mem-aazib',
      offerTitle: 'SQL & Postgres Schema Review',
      category: 'Coding & CS',
      slotStartIso: offsetIso(nowMs, 240),
      slotEndIso: offsetIso(nowMs, 300),
      creditsPaid: 2,
      status: 'confirmed',
      refundAmount: null,
      rating: null,
      reviewComment: null,
      createdAt: offsetIso(nowMs, -120),
      cancelledAt: null,
      completedAt: null,
      ratedAt: null,
    },
    {
      id: 'BK-DEMO-103',
      offerId: 'OFF-114',
      slotId: 'SLT-114C',
      studentId: 'mem-maya',
      mentorId: 'mem-priya',
      offerTitle: 'Acoustic Guitar Fingerpicking Fundamentals',
      category: 'Music & Arts',
      slotStartIso: offsetIso(nowMs, -60 * 18),
      slotEndIso: offsetIso(nowMs, -60 * 18 + 45),
      creditsPaid: 2,
      status: 'completed',
      refundAmount: null,
      rating: null,
      reviewComment: null,
      createdAt: offsetIso(nowMs, -60 * 24),
      cancelledAt: null,
      completedAt: offsetIso(nowMs, -60 * 17),
      ratedAt: null,
    },
  ];

  const transactions: Transaction[] = [
    // Initial 10-credit grants for all 6 members
    ...members.map((m, idx) => ({
      id: `TX-INIT-${idx + 1}`,
      memberId: m.id,
      bookingId: null,
      type: 'wallet_grant' as const,
      amount: STARTING_CREDITS,
      balanceAfter: STARTING_CREDITS,
      description: 'Starting student wallet grant',
      createdAt: offsetIso(nowMs, -60 * 72 + idx),
    })),
    {
      id: 'TX-DEMO-101',
      memberId: 'mem-lucas',
      bookingId: 'BK-DEMO-101',
      type: 'booking_hold' as const,
      amount: -2,
      balanceAfter: 8,
      description: 'Booked "React & TypeScript Architecture Clinic" (BK-DEMO-101)',
      createdAt: offsetIso(nowMs, -180),
    },
    {
      id: 'TX-DEMO-102',
      memberId: 'mem-sara',
      bookingId: 'BK-DEMO-102',
      type: 'booking_hold' as const,
      amount: -2,
      balanceAfter: 8,
      description: 'Booked "SQL & Postgres Schema Review" (BK-DEMO-102)',
      createdAt: offsetIso(nowMs, -120),
    },
    {
      id: 'TX-DEMO-103',
      memberId: 'mem-maya',
      bookingId: 'BK-DEMO-103',
      type: 'booking_hold' as const,
      amount: -2,
      balanceAfter: 8,
      description: 'Booked "Acoustic Guitar Fingerpicking Fundamentals" (BK-DEMO-103)',
      createdAt: offsetIso(nowMs, -60 * 24),
    },
    {
      id: 'TX-DEMO-104',
      memberId: 'mem-priya',
      bookingId: 'BK-DEMO-103',
      type: 'mentor_payout' as const,
      amount: 2,
      balanceAfter: 12,
      description: 'Completed mentoring "Acoustic Guitar Fingerpicking Fundamentals" (BK-DEMO-103)',
      createdAt: offsetIso(nowMs, -60 * 17),
    },
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    members,
    offers,
    bookings,
    transactions,
    activeMemberId: 'mem-aazib',
  };
}
