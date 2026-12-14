export type SkillCategory =
  | 'Coding & CS'
  | 'Design & Media'
  | 'Math & Science'
  | 'Languages'
  | 'Career & Prep'
  | 'Music & Arts';

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type SlotStatus = 'open' | 'booked';

export type BookingStatus = 'confirmed' | 'cancelled' | 'completed';

export type TransactionType =
  | 'wallet_grant'
  | 'booking_hold'
  | 'cancellation_refund'
  | 'mentor_payout';

export interface Member {
  id: string;
  name: string;
  handle: string;
  major: string;
  year: string;
  bio: string;
  avatarColor: string;
  credits: number;
  createdAt: string;
}

export interface OfferSlot {
  id: string;
  offerId: string;
  startIso: string;
  endIso: string;
  status: SlotStatus;
}

export interface SkillOffer {
  id: string;
  mentorId: string;
  title: string;
  description: string;
  category: SkillCategory;
  level: SkillLevel;
  durationMinutes: number;
  credits: number;
  tags: string[];
  slots: OfferSlot[];
  createdAt: string;
}

export interface Booking {
  id: string;
  offerId: string;
  slotId: string;
  studentId: string;
  mentorId: string;
  offerTitle: string;
  category: SkillCategory;
  slotStartIso: string;
  slotEndIso: string;
  creditsPaid: number;
  status: BookingStatus;
  refundAmount?: number | null;
  rating?: number | null;
  reviewComment?: string | null;
  createdAt: string;
  cancelledAt?: string | null;
  completedAt?: string | null;
  ratedAt?: string | null;
}

export interface Transaction {
  id: string;
  memberId: string;
  bookingId?: string | null;
  type: TransactionType;
  amount: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

export interface SkillSwapState {
  members: Member[];
  offers: SkillOffer[];
  bookings: Booking[];
  transactions: Transaction[];
  activeMemberId: string;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
  state: SkillSwapState;
  fieldErrors?: Record<string, string>;
}

export interface CreateOfferInput {
  title: string;
  description: string;
  category: SkillCategory;
  level: SkillLevel;
  durationMinutes: number;
  credits: number;
  tags: string[];
  slotStartIsos: string[];
}

export type MarketplaceSort =
  | 'soonest'
  | 'credits_asc'
  | 'credits_desc'
  | 'rating_desc'
  | 'duration_asc'
  | 'newest';
