-- SkillSwap Initial Schema (applied to Supabase project ceqmpqutrrzdimljobnq)
create table if not exists public.skillswap_members (
  id text primary key,
  name text not null,
  handle text not null,
  major text not null,
  year text not null,
  bio text not null,
  avatar_color text not null,
  credits integer not null check (credits >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.skillswap_offers (
  id text primary key,
  mentor_id text not null references public.skillswap_members(id) on delete cascade,
  title text not null,
  description text not null,
  category text not null,
  level text not null check (level in ('Beginner', 'Intermediate', 'Advanced')),
  duration_minutes integer not null check (duration_minutes >= 15 and duration_minutes <= 180),
  credits integer not null check (credits >= 1 and credits <= 10),
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists skillswap_offers_mentor_id_idx on public.skillswap_offers (mentor_id);

create table if not exists public.skillswap_slots (
  id text primary key,
  offer_id text not null references public.skillswap_offers(id) on delete cascade,
  start_iso timestamptz not null,
  end_iso timestamptz not null,
  status text not null check (status in ('open', 'booked')),
  created_at timestamptz not null default now()
);

create index if not exists skillswap_slots_offer_id_idx on public.skillswap_slots (offer_id);

create table if not exists public.skillswap_bookings (
  id text primary key,
  offer_id text not null references public.skillswap_offers(id) on delete cascade,
  slot_id text not null references public.skillswap_slots(id) on delete cascade,
  student_id text not null references public.skillswap_members(id) on delete cascade,
  mentor_id text not null references public.skillswap_members(id) on delete cascade,
  offer_title text not null,
  category text not null,
  slot_start_iso timestamptz not null,
  slot_end_iso timestamptz not null,
  credits_paid integer not null check (credits_paid >= 1),
  status text not null check (status in ('confirmed', 'cancelled', 'completed')),
  refund_amount integer,
  rating integer check (rating is null or (rating >= 1 and rating <= 5)),
  review_comment text,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  completed_at timestamptz,
  rated_at timestamptz
);

create index if not exists skillswap_bookings_offer_id_idx on public.skillswap_bookings (offer_id);
create index if not exists skillswap_bookings_slot_id_idx on public.skillswap_bookings (slot_id);
create index if not exists skillswap_bookings_student_id_idx on public.skillswap_bookings (student_id);
create index if not exists skillswap_bookings_mentor_id_idx on public.skillswap_bookings (mentor_id);

create table if not exists public.skillswap_transactions (
  id text primary key,
  member_id text not null references public.skillswap_members(id) on delete cascade,
  booking_id text,
  type text not null check (type in ('wallet_grant', 'booking_hold', 'cancellation_refund', 'mentor_payout')),
  amount integer not null,
  balance_after integer not null,
  description text not null,
  created_at timestamptz not null default now()
);

create index if not exists skillswap_transactions_member_id_idx on public.skillswap_transactions (member_id);

alter table public.skillswap_members enable row level security;
alter table public.skillswap_offers enable row level security;
alter table public.skillswap_slots enable row level security;
alter table public.skillswap_bookings enable row level security;
alter table public.skillswap_transactions enable row level security;

create policy "Public read members" on public.skillswap_members for select to anon, authenticated using (true);
create policy "Public read offers" on public.skillswap_offers for select to anon, authenticated using (true);
create policy "Public read slots" on public.skillswap_slots for select to anon, authenticated using (true);
create policy "Public read bookings" on public.skillswap_bookings for select to anon, authenticated using (true);
create policy "Public read transactions" on public.skillswap_transactions for select to anon, authenticated using (true);

create policy "Demo insert members" on public.skillswap_members for insert to anon, authenticated with check (length(id) > 0 and credits >= 0);
create policy "Demo update members" on public.skillswap_members for update to anon, authenticated using (length(id) > 0) with check (credits >= 0);
create policy "Demo delete members" on public.skillswap_members for delete to anon, authenticated using (length(id) > 0);

create policy "Demo insert offers" on public.skillswap_offers for insert to anon, authenticated with check (length(title) >= 5 and credits between 1 and 10);
create policy "Demo update offers" on public.skillswap_offers for update to anon, authenticated using (length(id) > 0) with check (length(title) >= 5 and credits between 1 and 10);
create policy "Demo delete offers" on public.skillswap_offers for delete to anon, authenticated using (length(id) > 0);

create policy "Demo insert slots" on public.skillswap_slots for insert to anon, authenticated with check (end_iso > start_iso);
create policy "Demo update slots" on public.skillswap_slots for update to anon, authenticated using (length(id) > 0) with check (end_iso > start_iso);
create policy "Demo delete slots" on public.skillswap_slots for delete to anon, authenticated using (length(id) > 0);

create policy "Demo insert bookings" on public.skillswap_bookings for insert to anon, authenticated with check (student_id <> mentor_id and credits_paid >= 1);
create policy "Demo update bookings" on public.skillswap_bookings for update to anon, authenticated using (length(id) > 0) with check (student_id <> mentor_id and credits_paid >= 1);
create policy "Demo delete bookings" on public.skillswap_bookings for delete to anon, authenticated using (length(id) > 0);

create policy "Demo insert transactions" on public.skillswap_transactions for insert to anon, authenticated with check (length(id) > 0 and length(description) > 0);
create policy "Demo delete transactions" on public.skillswap_transactions for delete to anon, authenticated using (length(id) > 0);
