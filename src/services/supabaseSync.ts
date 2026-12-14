import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  Booking,
  Member,
  OfferSlot,
  SkillOffer,
  SkillSwapState,
  Transaction,
} from '../engine/types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY
) as string | undefined;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL!, SUPABASE_KEY!)
  : null;

interface DbMemberRow {
  id: string;
  name: string;
  handle: string;
  major: string;
  year: string;
  bio: string;
  avatar_color: string;
  credits: number;
  created_at: string;
}

interface DbOfferRow {
  id: string;
  mentor_id: string;
  title: string;
  description: string;
  category: SkillOffer['category'];
  level: SkillOffer['level'];
  duration_minutes: number;
  credits: number;
  tags: string[];
  created_at: string;
}

interface DbSlotRow {
  id: string;
  offer_id: string;
  start_iso: string;
  end_iso: string;
  status: OfferSlot['status'];
}

interface DbBookingRow {
  id: string;
  offer_id: string;
  slot_id: string;
  student_id: string;
  mentor_id: string;
  offer_title: string;
  category: Booking['category'];
  slot_start_iso: string;
  slot_end_iso: string;
  credits_paid: number;
  status: Booking['status'];
  refund_amount: number | null;
  rating: number | null;
  review_comment: string | null;
  created_at: string;
  cancelled_at: string | null;
  completed_at: string | null;
  rated_at: string | null;
}

interface DbTxRow {
  id: string;
  member_id: string;
  booking_id: string | null;
  type: Transaction['type'];
  amount: number;
  balance_after: number;
  description: string;
  created_at: string;
}

function toDbMember(m: Member): DbMemberRow {
  return {
    id: m.id,
    name: m.name,
    handle: m.handle,
    major: m.major,
    year: m.year,
    bio: m.bio,
    avatar_color: m.avatarColor,
    credits: m.credits,
    created_at: m.createdAt,
  };
}

function toDbOffer(o: SkillOffer): DbOfferRow {
  return {
    id: o.id,
    mentor_id: o.mentorId,
    title: o.title,
    description: o.description,
    category: o.category,
    level: o.level,
    duration_minutes: o.durationMinutes,
    credits: o.credits,
    tags: o.tags,
    created_at: o.createdAt,
  };
}

function toDbSlot(s: OfferSlot): DbSlotRow {
  return {
    id: s.id,
    offer_id: s.offerId,
    start_iso: s.startIso,
    end_iso: s.endIso,
    status: s.status,
  };
}

function toDbBooking(b: Booking): DbBookingRow {
  return {
    id: b.id,
    offer_id: b.offerId,
    slot_id: b.slotId,
    student_id: b.studentId,
    mentor_id: b.mentorId,
    offer_title: b.offerTitle,
    category: b.category,
    slot_start_iso: b.slotStartIso,
    slot_end_iso: b.slotEndIso,
    credits_paid: b.creditsPaid,
    status: b.status,
    refund_amount: b.refundAmount ?? null,
    rating: b.rating ?? null,
    review_comment: b.reviewComment ?? null,
    created_at: b.createdAt,
    cancelled_at: b.cancelledAt ?? null,
    completed_at: b.completedAt ?? null,
    rated_at: b.ratedAt ?? null,
  };
}

function toDbTx(t: Transaction): DbTxRow {
  return {
    id: t.id,
    member_id: t.memberId,
    booking_id: t.bookingId ?? null,
    type: t.type,
    amount: t.amount,
    balance_after: t.balanceAfter,
    description: t.description,
    created_at: t.createdAt,
  };
}

export async function fetchStateFromSupabase(
  preferredActiveMemberId = 'mem-aazib',
): Promise<SkillSwapState | null> {
  if (!supabase) return null;

  const [mRes, oRes, sRes, bRes, tRes] = await Promise.all([
    supabase.from('skillswap_members').select('*').order('created_at', { ascending: true }),
    supabase.from('skillswap_offers').select('*').order('created_at', { ascending: false }),
    supabase.from('skillswap_slots').select('*').order('start_iso', { ascending: true }),
    supabase.from('skillswap_bookings').select('*').order('created_at', { ascending: false }),
    supabase.from('skillswap_transactions').select('*').order('created_at', { ascending: false }),
  ]);

  if (mRes.error || oRes.error || sRes.error || bRes.error || tRes.error) {
    throw new Error(
      mRes.error?.message ||
        oRes.error?.message ||
        sRes.error?.message ||
        bRes.error?.message ||
        tRes.error?.message ||
        'Failed to load from Supabase',
    );
  }

  const memberRows = (mRes.data ?? []) as DbMemberRow[];
  if (memberRows.length === 0) return null;

  const slotRows = (sRes.data ?? []) as DbSlotRow[];
  const slotsByOffer = new Map<string, OfferSlot[]>();
  for (const s of slotRows) {
    const list = slotsByOffer.get(s.offer_id) ?? [];
    list.push({
      id: s.id,
      offerId: s.offer_id,
      startIso: s.start_iso,
      endIso: s.end_iso,
      status: s.status,
    });
    slotsByOffer.set(s.offer_id, list);
  }

  const members: Member[] = memberRows.map((m) => ({
    id: m.id,
    name: m.name,
    handle: m.handle,
    major: m.major,
    year: m.year,
    bio: m.bio,
    avatarColor: m.avatar_color,
    credits: m.credits,
    createdAt: m.created_at,
  }));

  const offers: SkillOffer[] = ((oRes.data ?? []) as DbOfferRow[]).map((o) => ({
    id: o.id,
    mentorId: o.mentor_id,
    title: o.title,
    description: o.description,
    category: o.category,
    level: o.level,
    durationMinutes: o.duration_minutes,
    credits: o.credits,
    tags: o.tags ?? [],
    slots: slotsByOffer.get(o.id) ?? [],
    createdAt: o.created_at,
  }));

  const bookings: Booking[] = ((bRes.data ?? []) as DbBookingRow[]).map((b) => ({
    id: b.id,
    offerId: b.offer_id,
    slotId: b.slot_id,
    studentId: b.student_id,
    mentorId: b.mentor_id,
    offerTitle: b.offer_title,
    category: b.category,
    slotStartIso: b.slot_start_iso,
    slotEndIso: b.slot_end_iso,
    creditsPaid: b.credits_paid,
    status: b.status,
    refundAmount: b.refund_amount,
    rating: b.rating,
    reviewComment: b.review_comment,
    createdAt: b.created_at,
    cancelledAt: b.cancelled_at,
    completedAt: b.completed_at,
    ratedAt: b.rated_at,
  }));

  const transactions: Transaction[] = ((tRes.data ?? []) as DbTxRow[]).map((t) => ({
    id: t.id,
    memberId: t.member_id,
    bookingId: t.booking_id,
    type: t.type,
    amount: t.amount,
    balanceAfter: t.balance_after,
    description: t.description,
    createdAt: t.created_at,
  }));

  const activeMemberId = members.some((m) => m.id === preferredActiveMemberId)
    ? preferredActiveMemberId
    : members[0].id;

  return {
    members,
    offers,
    bookings,
    transactions,
    activeMemberId,
  };
}

export async function pushFullStateToSupabase(state: SkillSwapState): Promise<void> {
  if (!supabase) return;

  // Clear existing rows in dependency-safe order, then re-insert current state
  const delTx = await supabase.from('skillswap_transactions').delete().neq('id', '');
  if (delTx.error) throw new Error(delTx.error.message);

  const delBk = await supabase.from('skillswap_bookings').delete().neq('id', '');
  if (delBk.error) throw new Error(delBk.error.message);

  const delSlots = await supabase.from('skillswap_slots').delete().neq('id', '');
  if (delSlots.error) throw new Error(delSlots.error.message);

  const delOffers = await supabase.from('skillswap_offers').delete().neq('id', '');
  if (delOffers.error) throw new Error(delOffers.error.message);

  const delMembers = await supabase.from('skillswap_members').delete().neq('id', '');
  if (delMembers.error) throw new Error(delMembers.error.message);

  const insMembers = await supabase
    .from('skillswap_members')
    .insert(state.members.map(toDbMember));
  if (insMembers.error) throw new Error(insMembers.error.message);

  if (state.offers.length > 0) {
    const insOffers = await supabase
      .from('skillswap_offers')
      .insert(state.offers.map(toDbOffer));
    if (insOffers.error) throw new Error(insOffers.error.message);

    const allSlots = state.offers.flatMap((o) => o.slots.map(toDbSlot));
    if (allSlots.length > 0) {
      const insSlots = await supabase.from('skillswap_slots').insert(allSlots);
      if (insSlots.error) throw new Error(insSlots.error.message);
    }
  }

  if (state.bookings.length > 0) {
    const insBookings = await supabase
      .from('skillswap_bookings')
      .insert(state.bookings.map(toDbBooking));
    if (insBookings.error) throw new Error(insBookings.error.message);
  }

  if (state.transactions.length > 0) {
    const insTx = await supabase
      .from('skillswap_transactions')
      .insert(state.transactions.map(toDbTx));
    if (insTx.error) throw new Error(insTx.error.message);
  }
}

export async function syncMemberCreditsAndTx(
  member: Member,
  tx?: Transaction,
): Promise<void> {
  if (!supabase) return;
  const { error: mErr } = await supabase
    .from('skillswap_members')
    .update({ credits: member.credits })
    .eq('id', member.id);
  if (mErr) throw new Error(mErr.message);

  if (tx) {
    const { error: tErr } = await supabase
      .from('skillswap_transactions')
      .insert(toDbTx(tx));
    if (tErr) throw new Error(tErr.message);
  }
}

export async function syncBookingMutation(params: {
  booking: Booking;
  slotStatus?: 'open' | 'booked';
  member?: Member;
  tx?: Transaction;
}): Promise<void> {
  if (!supabase) return;

  const { error: bErr } = await supabase
    .from('skillswap_bookings')
    .upsert(toDbBooking(params.booking));
  if (bErr) throw new Error(bErr.message);

  if (params.slotStatus) {
    const { error: sErr } = await supabase
      .from('skillswap_slots')
      .update({ status: params.slotStatus })
      .eq('id', params.booking.slotId);
    if (sErr) throw new Error(sErr.message);
  }

  if (params.member) {
    await syncMemberCreditsAndTx(params.member, params.tx);
  }
}

export async function syncNewOffer(offer: SkillOffer): Promise<void> {
  if (!supabase) return;
  const { error: oErr } = await supabase
    .from('skillswap_offers')
    .insert(toDbOffer(offer));
  if (oErr) throw new Error(oErr.message);

  if (offer.slots.length > 0) {
    const { error: sErr } = await supabase
      .from('skillswap_slots')
      .insert(offer.slots.map(toDbSlot));
    if (sErr) throw new Error(sErr.message);
  }
}

export async function syncNewSlot(slot: OfferSlot): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('skillswap_slots').insert(toDbSlot(slot));
  if (error) throw new Error(error.message);
}
