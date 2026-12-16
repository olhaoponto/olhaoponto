import { create } from 'zustand';
import { getBahiaDate } from '../utils/work-time';
import { addHydrationEntry, currentStreak, earnedHydrationMedals, normalizeHydrationSettings, removeHydrationEntry, type HydrationEntry, type HydrationSettings, type HydrationState } from '../utils/hydration';
import { emptyHydrationState, loadHydrationState, saveHydrationState } from '../services/hydration-storage';

interface HydrationStore extends HydrationState {
  loadedUserId: string | null;
  loading: boolean;
  load: (userId: string) => Promise<void>;
  record: (userId: string, amountMl: number, recordedAt?: Date) => Promise<HydrationEntry | null>;
  remove: (userId: string, entryId: string) => Promise<void>;
  updateSettings: (userId: string, settings: Partial<HydrationSettings>) => Promise<void>;
  dismissMascot: (userId: string, date: string) => Promise<void>;
}

async function persist(userId: string, state: HydrationState) {
  const saved = await saveHydrationState(userId, state);
  useHydrationStore.setState(saved);
}

export const useHydrationStore = create<HydrationStore>((set, get) => ({
  ...emptyHydrationState(), loadedUserId: null, loading: false,
  load: async (userId) => {
    if (!userId || get().loadedUserId === userId) return;
    set({ loading: true });
    const state = await loadHydrationState(userId);
    set({ ...state, loadedUserId: userId, loading: false });
  },
  record: async (userId, amountMl, recordedAt = new Date()) => {
    const date = getBahiaDate(recordedAt);
    const entry = { id: `${userId}-${recordedAt.toISOString()}-${amountMl}`, date, recordedAt: recordedAt.toISOString(), amountMl: Math.round(amountMl) };
    const entries = addHydrationEntry(get().entries, date, amountMl, entry.recordedAt, entry.id);
    if (entries.length === get().entries.length) return null;
    const settings = get().settings;
    const medals = [...new Set([...get().medals, ...earnedHydrationMedals(entries, settings.goalMl, date)])];
    const next = { ...get(), entries, medals, bestStreak: Math.max(get().bestStreak, currentStreak(entries, settings.goalMl, date)), dismissedMascotDate: undefined };
    set(next);
    await persist(userId, next);
    return entries.find((item) => item.id === entry.id) ?? null;
  },
  remove: async (userId, entryId) => {
    const next = { ...get(), entries: removeHydrationEntry(get().entries, entryId) };
    set(next); await persist(userId, next);
  },
  updateSettings: async (userId, settings) => {
    const next = { ...get(), settings: normalizeHydrationSettings({ ...get().settings, ...settings }) };
    set(next); await persist(userId, next);
  },
  dismissMascot: async (userId, date) => {
    const next = { ...get(), dismissedMascotDate: date };
    set(next); await persist(userId, next);
  },
}));
