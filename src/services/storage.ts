import { createInitialState } from '../engine/skillswap';
import type { SkillSwapState } from '../engine/types';

export const STORAGE_KEY = 'skillswap_campus_state_v1';

export function loadStateFromLocalStorage(): SkillSwapState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SkillSwapState>;
    if (
      !parsed ||
      !Array.isArray(parsed.members) ||
      !Array.isArray(parsed.offers) ||
      !Array.isArray(parsed.bookings) ||
      !Array.isArray(parsed.transactions) ||
      typeof parsed.activeMemberId !== 'string' ||
      parsed.members.length === 0
    ) {
      return null;
    }
    return parsed as SkillSwapState;
  } catch {
    return null;
  }
}

export function saveStateToLocalStorage(state: SkillSwapState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetLocalStorageState(nowMs: number = Date.now()): SkillSwapState {
  const fresh = createInitialState(nowMs);
  saveStateToLocalStorage(fresh);
  return fresh;
}
