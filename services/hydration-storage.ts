import AsyncStorage from '@react-native-async-storage/async-storage';
import { getBahiaDate } from '../utils/work-time';
import { DEFAULT_HYDRATION_SETTINGS, pruneHydrationEntries, type HydrationState } from '../utils/hydration';

const key = (userId: string) => `olhaponto:${userId}:hidratacao`;

export function emptyHydrationState(): HydrationState {
  return { entries: [], settings: { ...DEFAULT_HYDRATION_SETTINGS, workDays: [...DEFAULT_HYDRATION_SETTINGS.workDays] }, medals: [], bestStreak: 0 };
}

export async function loadHydrationState(userId: string, today = getBahiaDate(new Date())): Promise<HydrationState> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    if (!raw) return emptyHydrationState();
    const parsed = JSON.parse(raw) as Partial<HydrationState>;
    return {
      ...emptyHydrationState(),
      ...parsed,
      entries: pruneHydrationEntries(Array.isArray(parsed.entries) ? parsed.entries : [], today),
      settings: { ...DEFAULT_HYDRATION_SETTINGS, ...(parsed.settings ?? {}), workDays: [...(parsed.settings?.workDays ?? DEFAULT_HYDRATION_SETTINGS.workDays)] },
      medals: Array.isArray(parsed.medals) ? parsed.medals : [],
      bestStreak: Number.isInteger(parsed.bestStreak) ? Number(parsed.bestStreak) : 0,
    };
  } catch { return emptyHydrationState(); }
}

export async function saveHydrationState(userId: string, state: HydrationState, today = getBahiaDate(new Date())): Promise<HydrationState> {
  const next = { ...state, entries: pruneHydrationEntries(state.entries, today) };
  await AsyncStorage.setItem(key(userId), JSON.stringify(next));
  return next;
}
