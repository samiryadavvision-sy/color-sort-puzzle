import { COIN_PRICES, GAME_MODES, MAX_LEVEL, SAVE_KEY } from './config';
import type { GameModeId, GameSettings, SaveData } from './types';

const VALID_MODES: GameModeId[] = ['classic', 'water', 'mystery', 'timerush'];

export function getDefaultSaveData(): SaveData {
  return {
    coins: COIN_PRICES.STARTING_COINS,
    currentLevel: {
      classic: 1,
      water: 1,
      mystery: 1,
      timerush: 1,
    },
    stars: {
      classic: {},
      water: {},
      mystery: {},
      timerush: {},
    },
    unlockedSkins: {
      classic: [GAME_MODES[0].skins[0].id],
      water: [GAME_MODES[1].skins[0].id],
      mystery: [GAME_MODES[2].skins[0].id],
      timerush: [GAME_MODES[3].skins[0].id],
    },
    selectedSkin: {
      classic: GAME_MODES[0].skins[0].id,
      water: GAME_MODES[1].skins[0].id,
      mystery: GAME_MODES[2].skins[0].id,
      timerush: GAME_MODES[3].skins[0].id,
    },
    settings: {
      sound: true,
      music: false,
      vibration: true,
      colorBlind: false,
    },
    lastDailyRewardDate: null,
    lastMode: 'classic',
  };
}

function sanitizeStarsMap(raw: unknown): Record<number, number> {
  const result: Record<number, number> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const lvl = Number(k);
    const st = Number(v);
    if (Number.isInteger(lvl) && lvl >= 1 && lvl <= MAX_LEVEL && Number.isFinite(st) && st >= 1 && st <= 3) {
      result[lvl] = Math.round(st);
    }
  }
  return result;
}

export function loadSaveData(): SaveData {
  const defaults = getDefaultSaveData();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData> | null;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const coins =
      typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) && parsed.coins >= 0
        ? Math.floor(parsed.coins)
        : defaults.coins;

    const currentLevel = { ...defaults.currentLevel };
    const stars = { ...defaults.stars };
    const unlockedSkins = { ...defaults.unlockedSkins };
    const selectedSkin = { ...defaults.selectedSkin };

    for (const modeDef of GAME_MODES) {
      const m = modeDef.id;
      const lvl = parsed.currentLevel?.[m];
      if (typeof lvl === 'number' && Number.isFinite(lvl) && lvl >= 1) {
        currentLevel[m] = Math.min(MAX_LEVEL, Math.floor(lvl));
      }
      stars[m] = sanitizeStarsMap(parsed.stars?.[m]);

      const defaultSkin = modeDef.skins[0].id;
      const validSkinIds = new Set(modeDef.skins.map((s) => s.id));
      const rawUnlocked = parsed.unlockedSkins?.[m];
      const cleanedUnlocked = Array.isArray(rawUnlocked)
        ? rawUnlocked.filter((id): id is string => typeof id === 'string' && validSkinIds.has(id))
        : [];
      if (!cleanedUnlocked.includes(defaultSkin)) {
        cleanedUnlocked.unshift(defaultSkin);
      }
      unlockedSkins[m] = Array.from(new Set(cleanedUnlocked));

      const rawSelected = parsed.selectedSkin?.[m];
      selectedSkin[m] =
        typeof rawSelected === 'string' && unlockedSkins[m].includes(rawSelected)
          ? rawSelected
          : defaultSkin;
    }

    const rawSettings = parsed.settings as Partial<GameSettings> | undefined;
    const settings: GameSettings = {
      sound: typeof rawSettings?.sound === 'boolean' ? rawSettings.sound : defaults.settings.sound,
      music: typeof rawSettings?.music === 'boolean' ? rawSettings.music : defaults.settings.music,
      vibration:
        typeof rawSettings?.vibration === 'boolean' ? rawSettings.vibration : defaults.settings.vibration,
      colorBlind:
        typeof rawSettings?.colorBlind === 'boolean' ? rawSettings.colorBlind : defaults.settings.colorBlind,
    };

    const lastDailyRewardDate =
      typeof parsed.lastDailyRewardDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.lastDailyRewardDate)
        ? parsed.lastDailyRewardDate
        : null;

    const lastMode = VALID_MODES.includes(parsed.lastMode as GameModeId)
      ? (parsed.lastMode as GameModeId)
      : defaults.lastMode;

    return {
      coins,
      currentLevel,
      stars,
      unlockedSkins,
      selectedSkin,
      settings,
      lastDailyRewardDate,
      lastMode,
    };
  } catch {
    return defaults;
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isDailyRewardAvailable(data: SaveData): boolean {
  return data.lastDailyRewardDate !== getTodayKey();
}
