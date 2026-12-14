import {
  BookOpen,
  Briefcase,
  Cloud,
  CloudOff,
  Coins,
  RefreshCw,
  RotateCcw,
  Sparkles,
  UserCheck,
  Wallet,
} from 'lucide-react';
import type { Member } from '../engine/types';
import { MAX_ACTIVE_BOOKINGS, ROLL_NUMBER } from '../engine/skillswap';

export type ActiveTab = 'marketplace' | 'sessions' | 'mentor' | 'wallet';

interface NavbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  members: Member[];
  activeMember: Member;
  activeBookingsCount: number;
  mentorReadyCount: number;
  onSelectMember: (memberId: string) => void;
  onResetDemo: () => void;
  syncStatus: 'synced' | 'syncing' | 'offline';
}

export function Navbar({
  activeTab,
  onTabChange,
  members,
  activeMember,
  activeBookingsCount,
  mentorReadyCount,
  onSelectMember,
  onResetDemo,
  syncStatus,
}: NavbarProps) {
  const tabs: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof Sparkles;
    badge?: number | string;
  }> = [
    { id: 'marketplace', label: 'Marketplace', icon: Sparkles },
    {
      id: 'sessions',
      label: 'My Sessions',
      icon: BookOpen,
      badge: activeBookingsCount > 0 ? activeBookingsCount : undefined,
    },
    {
      id: 'mentor',
      label: 'Mentor Desk',
      icon: Briefcase,
      badge: mentorReadyCount > 0 ? mentorReadyCount : undefined,
    },
    { id: 'wallet', label: 'Wallet & Ledger', icon: Wallet },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#f8f7f4]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand + Nav */}
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onTabChange('marketplace')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <Coins className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-extrabold tracking-tight text-stone-900">
                    SkillSwap
                  </span>
                  <span className="hidden rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-800 sm:inline-block">
                    Campus
                  </span>
                </div>
                <p className="text-[11px] font-medium text-stone-500">
                  Time-Credit Exchange
                </p>
              </div>
            </button>

            <nav className="hidden items-center gap-1 rounded-xl border border-stone-200 bg-white p-1 shadow-2xs md:flex">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-stone-900 text-white shadow-xs'
                        : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          active
                            ? 'bg-emerald-400 text-stone-950'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Member Switcher + Credits + Controls */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Sync Status */}
            <div
              title={
                syncStatus === 'synced'
                  ? 'Connected & synced with Supabase Postgres + localStorage'
                  : syncStatus === 'syncing'
                    ? 'Syncing with Supabase...'
                    : 'Using localStorage persistence (offline/fallback)'
              }
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium lg:flex ${
                syncStatus === 'synced'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : syncStatus === 'syncing'
                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : 'border-stone-200 bg-stone-100 text-stone-600'
              }`}
            >
              {syncStatus === 'synced' ? (
                <Cloud className="h-3.5 w-3.5" />
              ) : syncStatus === 'syncing' ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CloudOff className="h-3.5 w-3.5" />
              )}
              <span>
                {syncStatus === 'synced'
                  ? 'Supabase Synced'
                  : syncStatus === 'syncing'
                    ? 'Syncing...'
                    : 'Local Mode'}
              </span>
            </div>

            {/* Active Member Switcher */}
            <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 shadow-2xs">
              <div
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                style={{ backgroundColor: activeMember.avatarColor }}
              >
                {activeMember.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div className="flex items-center gap-1.5">
                <UserCheck className="hidden h-3.5 w-3.5 text-stone-400 sm:block" />
                <select
                  aria-label="Switch active student member"
                  value={activeMember.id}
                  onChange={(e) => onSelectMember(e.target.value)}
                  className="max-w-[140px] cursor-pointer bg-transparent text-xs font-semibold text-stone-900 focus:outline-none sm:max-w-none"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.credits} cr)
                    </option>
                  ))}
                </select>
              </div>
              <span className="h-4 w-px bg-stone-200" />
              <button
                type="button"
                onClick={() => onTabChange('wallet')}
                className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                title="View Wallet & Transaction Ledger"
              >
                <Coins className="h-3.5 w-3.5" />
                <span>{activeMember.credits} cr</span>
              </button>
              <span
                className="hidden rounded-md bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-stone-600 sm:inline-block"
                title="Active confirmed bookings out of 3 max"
              >
                {activeBookingsCount}/{MAX_ACTIVE_BOOKINGS}
              </span>
            </div>

            {/* Reset Demo Button */}
            <button
              type="button"
              onClick={onResetDemo}
              className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-semibold text-stone-700 shadow-2xs transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              title="Reset all demo wallets, offers, bookings & ledger"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>

            {/* Compact corner Roll No pill visible in top-right header */}
            <div className="font-mono-code hidden items-center rounded-lg border border-stone-300 bg-stone-900 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 xl:flex">
              Roll: {ROLL_NUMBER}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 px-2 py-1.5 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{tab.label.split(' ')[0]}</span>
                {tab.badge !== undefined && (
                  <span className="absolute top-1 right-2.5 rounded-full bg-emerald-500 px-1 text-[9px] font-bold text-white">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
