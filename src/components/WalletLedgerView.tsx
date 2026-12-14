import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  ReceiptText,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { STARTING_CREDITS } from '../engine/skillswap';
import type { Member, SkillSwapState, TransactionType } from '../engine/types';

interface WalletLedgerViewProps {
  state: SkillSwapState;
  activeMember: Member;
}

const TX_LABELS: Record<TransactionType, { label: string; badge: string }> = {
  wallet_grant: {
    label: 'Starting Grant',
    badge: 'bg-stone-100 text-stone-700',
  },
  booking_hold: {
    label: 'Booking Hold',
    badge: 'bg-rose-50 text-rose-700',
  },
  cancellation_refund: {
    label: 'Cancel Refund',
    badge: 'bg-amber-50 text-amber-800',
  },
  mentor_payout: {
    label: 'Mentor Payout',
    badge: 'bg-emerald-50 text-emerald-700',
  },
};

export function WalletLedgerView({ state, activeMember }: WalletLedgerViewProps) {
  const [scope, setScope] = useState<'mine' | 'all'>('mine');

  const membersById = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of state.members) map.set(m.id, m);
    return map;
  }, [state.members]);

  const myTransactions = useMemo(
    () => state.transactions.filter((t) => t.memberId === activeMember.id),
    [state.transactions, activeMember.id],
  );

  const visibleTransactions = scope === 'mine' ? myTransactions : state.transactions;

  const earnedMentoring = myTransactions
    .filter((t) => t.type === 'mentor_payout')
    .reduce((acc, t) => acc + t.amount, 0);

  const totalRefunded = myTransactions
    .filter((t) => t.type === 'cancellation_refund')
    .reduce((acc, t) => acc + t.amount, 0);

  const totalSpent = myTransactions
    .filter((t) => t.type === 'booking_hold')
    .reduce((acc, t) => acc + Math.abs(t.amount), 0);

  return (
    <div className="space-y-6">
      {/* Wallet Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-600 to-emerald-800 p-5 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-100">
              Current Balance
            </span>
            <Wallet className="h-5 w-5 text-emerald-200" />
          </div>
          <p className="mt-2 text-3xl font-extrabold">{activeMember.credits} cr</p>
          <p className="mt-1 text-xs text-emerald-100">{activeMember.name}</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-xs font-semibold">Starting Wallet</span>
            <Sparkles className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900">
            {STARTING_CREDITS} cr
          </p>
          <p className="mt-1 text-xs text-stone-500">Issued to every student</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-xs font-semibold">Earned Mentoring</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            +{earnedMentoring} cr
          </p>
          <p className="mt-1 text-xs text-stone-500">Credited upon completion</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500">
            <span className="text-xs font-semibold">Spent / Refunded</span>
            <ArrowUpRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900">
            -{totalSpent} / +{totalRefunded} cr
          </p>
          <p className="mt-1 text-xs text-stone-500">Booking holds &amp; refunds</p>
        </div>
      </div>

      {/* Transaction Ledger */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <ReceiptText className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Transaction Ledger
              </h2>
              <p className="text-xs text-stone-500">
                Immutable audit trail of wallet grants, booking holds, refunds, and mentor payouts.
              </p>
            </div>
          </div>

          <div className="flex rounded-xl bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                scope === 'mine'
                  ? 'bg-white text-stone-900 shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {activeMember.name.split(' ')[0]}&apos;s Ledger ({myTransactions.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                scope === 'all'
                  ? 'bg-white text-stone-900 shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              All Campus ({state.transactions.length})
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                <th className="py-2.5 pr-3">Tx ID</th>
                {scope === 'all' && <th className="py-2.5 pr-3">Member</th>}
                <th className="py-2.5 pr-3">Type</th>
                <th className="py-2.5 pr-3">Description</th>
                <th className="py-2.5 pr-3 text-right">Amount</th>
                <th className="py-2.5 pr-3 text-right">Balance</th>
                <th className="py-2.5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {visibleTransactions.map((tx) => {
                const meta = TX_LABELS[tx.type];
                const member = membersById.get(tx.memberId);
                return (
                  <tr key={tx.id} className="hover:bg-stone-50/80">
                    <td className="font-mono-code py-3 pr-3 font-semibold text-stone-600">
                      {tx.id}
                    </td>
                    {scope === 'all' && (
                      <td className="py-3 pr-3 font-semibold text-stone-800">
                        {member?.name ?? tx.memberId}
                      </td>
                    )}
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-stone-700">{tx.description}</td>
                    <td
                      className={`font-mono-code py-3 pr-3 text-right font-bold ${
                        tx.amount > 0
                          ? 'text-emerald-700'
                          : tx.amount < 0
                            ? 'text-rose-600'
                            : 'text-stone-500'
                      }`}
                    >
                      {tx.amount > 0 ? `+${tx.amount}` : tx.amount} cr
                    </td>
                    <td className="font-mono-code py-3 pr-3 text-right font-semibold text-stone-800">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Coins className="h-3 w-3 text-stone-400" />
                        {tx.balanceAfter}
                      </span>
                    </td>
                    <td className="py-3 text-right text-stone-400">
                      {new Date(tx.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
