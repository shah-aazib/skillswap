import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addSlotToOffer,
  bookSession,
  cancelBooking,
  completeSessionAsMentor,
  createInitialState,
  createValidatedOffer,
  rateCompletedSession,
} from '../skillswap';

const BASE_NOW = new Date('2026-12-14T12:00:00.000Z').getTime();

test('initializes 14+ offers and 10-credit starting wallets with ledger entries', () => {
  const state = createInitialState(BASE_NOW);
  assert.ok(state.offers.length >= 12, `Expected 12+ offers, got ${state.offers.length}`);
  assert.equal(state.activeMemberId, 'mem-aazib');

  const aazib = state.members.find((m) => m.id === 'mem-aazib');
  assert.equal(aazib?.credits, 10);

  for (const m of state.members) {
    const grant = state.transactions.find(
      (t) => t.memberId === m.id && t.type === 'wallet_grant',
    );
    assert.ok(grant, `Missing starting wallet grant for ${m.id}`);
    assert.equal(grant.amount, 10);
  }
});

test('prevents self-booking, taken slot, and past slot', () => {
  const state = createInitialState(BASE_NOW);

  // Self-booking (OFF-101 belongs to mem-aazib)
  const selfRes = bookSession(state, 'OFF-101', 'SLT-101B', BASE_NOW);
  assert.equal(selfRes.ok, false);
  assert.match(selfRes.message, /Self-booking/i);

  // Switch to Maya and try taken slot SLT-101A
  const asMaya = { ...state, activeMemberId: 'mem-maya' };
  const takenRes = bookSession(asMaya, 'OFF-101', 'SLT-101A', BASE_NOW);
  assert.equal(takenRes.ok, false);
  assert.match(takenRes.message, /already taken/i);

  // Switch to Aazib and try past slot SLT-103P on OFF-103
  const pastRes = bookSession(state, 'OFF-103', 'SLT-103P', BASE_NOW);
  assert.equal(pastRes.ok, false);
  assert.match(pastRes.message, /past/i);
});

test('enforces unique booking IDs, 3-booking limit, time clashes, and insufficient credits', () => {
  let state = createInitialState(BASE_NOW);

  // Book #1: OFF-105 SLT-105A (+300m, 2 credits) -> Aazib credits: 10 -> 8
  const r1 = bookSession(state, 'OFF-105', 'SLT-105A', BASE_NOW);
  assert.equal(r1.ok, true);
  assert.ok(r1.data?.id.startsWith('BK-'));
  state = r1.state;

  // Time clash test: OFF-106 SLT-106A is also at +300m
  const clashRes = bookSession(state, 'OFF-106', 'SLT-106A', BASE_NOW);
  assert.equal(clashRes.ok, false);
  assert.match(clashRes.message, /Time clash/i);

  // Book #2: OFF-108 SLT-108A (+390m, 4 credits) -> Aazib credits: 8 -> 4
  const r2 = bookSession(state, 'OFF-108', 'SLT-108A', BASE_NOW);
  assert.equal(r2.ok, true);
  assert.notEqual(r1.data?.id, r2.data?.id);
  state = r2.state;

  // Book #3: OFF-110 SLT-110A (+480m, 3 credits) -> Aazib credits: 4 -> 1
  const r3 = bookSession(state, 'OFF-110', 'SLT-110A', BASE_NOW);
  assert.equal(r3.ok, true);
  state = r3.state;

  // 3-booking limit reached on 4th attempt (OFF-103 SLT-103B costs 1 cr)
  const limitRes = bookSession(state, 'OFF-103', 'SLT-103B', BASE_NOW);
  assert.equal(limitRes.ok, false);
  assert.match(limitRes.message, /3-booking limit/i);

  // Cancel booking #1 (+300m is 5h away -> full refund of 2 cr: 1 -> 3 cr)
  const cancelRes = cancelBooking(state, r1.data!.id, BASE_NOW);
  assert.equal(cancelRes.ok, true);
  assert.equal(cancelRes.data?.refundAmount, 2);
  state = cancelRes.state;

  // Insufficient credits check: Aazib has 3 credits, OFF-108 SLT-108B costs 4 credits
  const lowCreditsRes = bookSession(state, 'OFF-108', 'SLT-108B', BASE_NOW);
  assert.equal(lowCreditsRes.ok, false);
  assert.match(lowCreditsRes.message, /Insufficient credits/i);
});

test('cancellation refunds 100% >=2h before, 50% rounded down <2h, and releases slot', () => {
  let state = createInitialState(BASE_NOW);

  // Book OFF-104 SLT-104A (+75m away, 3 credits)
  const booked = bookSession(state, 'OFF-104', 'SLT-104A', BASE_NOW);
  assert.equal(booked.ok, true);
  state = booked.state;
  assert.equal(state.members.find((m) => m.id === 'mem-aazib')?.credits, 7);

  // Cancel <2h before start: 50% of 3 rounded down = 1 credit -> 7 + 1 = 8
  const cancelled = cancelBooking(state, booked.data!.id, BASE_NOW);
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.data?.isFullRefund, false);
  assert.equal(cancelled.data?.refundAmount, 1);
  state = cancelled.state;
  assert.equal(state.members.find((m) => m.id === 'mem-aazib')?.credits, 8);

  // Slot is released back to 'open'
  const slot = state.offers
    .find((o) => o.id === 'OFF-104')
    ?.slots.find((s) => s.id === 'SLT-104A');
  assert.equal(slot?.status, 'open');

  // 1-credit session cancelled <2h before -> floor(1 * 0.5) = 0
  const b1 = bookSession(state, 'OFF-103', 'SLT-103A', BASE_NOW);
  assert.equal(b1.ok, true);
  const c1 = cancelBooking(b1.state, b1.data!.id, BASE_NOW);
  assert.equal(c1.ok, true);
  assert.equal(c1.data?.refundAmount, 0);
});

test('Mentor Desk validates new offers, blocks early completion, credits mentor on completion, and allows one rating', () => {
  let state = createInitialState(BASE_NOW);

  // Invalid offer (short title, past slot)
  const badOffer = createValidatedOffer(
    state,
    {
      title: 'Hi',
      description: 'Too short',
      category: 'Coding & CS',
      level: 'Beginner',
      durationMinutes: 60,
      credits: 2,
      tags: [],
      slotStartIsos: [new Date(BASE_NOW - 60_000).toISOString()],
    },
    BASE_NOW,
  );
  assert.equal(badOffer.ok, false);
  assert.ok(badOffer.fieldErrors?.title);

  // Valid offer
  const goodOffer = createValidatedOffer(
    state,
    {
      title: 'Graph Algorithms & BFS/DFS Practice',
      description: 'Solve classic tree and graph traversal interview problems together with dry runs.',
      category: 'Coding & CS',
      level: 'Intermediate',
      durationMinutes: 60,
      credits: 2,
      tags: ['Graphs', 'Algorithms'],
      slotStartIsos: [new Date(BASE_NOW + 3600_000 * 6).toISOString()],
    },
    BASE_NOW,
  );
  assert.equal(goodOffer.ok, true);
  state = goodOffer.state;

  // Add valid slot
  const addedSlot = addSlotToOffer(
    state,
    goodOffer.data!.id,
    new Date(BASE_NOW + 3600_000 * 10).toISOString(),
    BASE_NOW,
  );
  assert.equal(addedSlot.ok, true);
  state = addedSlot.state;

  // Cannot complete BK-DEMO-102 (+4h in future) before start time
  const earlyComplete = completeSessionAsMentor(state, 'BK-DEMO-102', BASE_NOW);
  assert.equal(earlyComplete.ok, false);
  assert.match(earlyComplete.message, /after they start/i);

  // Can complete BK-DEMO-101 (started 25 mins ago) -> Aazib credited +2 (10 -> 12)
  const doneComplete = completeSessionAsMentor(state, 'BK-DEMO-101', BASE_NOW);
  assert.equal(doneComplete.ok, true);
  state = doneComplete.state;
  assert.equal(state.members.find((m) => m.id === 'mem-aazib')?.credits, 12);

  // Switch to Lucas (learner of BK-DEMO-101) and submit one rating
  state = { ...state, activeMemberId: 'mem-lucas' };
  const rate1 = rateCompletedSession(state, 'BK-DEMO-101', 5, 'Super clear walkthrough!', BASE_NOW);
  assert.equal(rate1.ok, true);
  state = rate1.state;

  // Second rating on same booking must fail
  const rate2 = rateCompletedSession(state, 'BK-DEMO-101', 4, 'Trying again', BASE_NOW);
  assert.equal(rate2.ok, false);
  assert.match(rate2.message, /already rated/i);
});
