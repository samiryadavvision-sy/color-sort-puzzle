import type { GameModeId, GameBridgeConfig, ModeDefinition } from './types';

export const GAME_NAME = 'Color Sort Puzzle';
export const APP_VERSION = '1.0.0';
export const PRIVACY_URL = 'https://example.github.io/privacy.html';
export const SAVE_KEY = 'csm_save_v1';

export const TUBE_CAPACITY = 4;
export const MAX_LEVEL = 1000;
export const FREE_UNDOS_PER_LEVEL = 5;

export interface ItemColorSpec {
  id: number;
  name: string;
  hex: string;
  lightHex: string;
  darkHex: string;
  symbol:
    | 'circle'
    | 'triangle'
    | 'square'
    | 'diamond'
    | 'star'
    | 'plus'
    | 'ring'
    | 'crescent'
    | 'heart'
    | 'hexagon'
    | 'stripes'
    | 'chevron';
}

export const ITEM_COLORS: ItemColorSpec[] = [
  { id: 0, name: 'Red', hex: '#FF3B5C', lightHex: '#FF859A', darkHex: '#B81434', symbol: 'circle' },
  { id: 1, name: 'Orange', hex: '#FF8A00', lightHex: '#FFC266', darkHex: '#B35300', symbol: 'triangle' },
  { id: 2, name: 'Yellow', hex: '#FFD60A', lightHex: '#FFF08A', darkHex: '#B88F00', symbol: 'star' },
  { id: 3, name: 'Lime', hex: '#9BE564', lightHex: '#C9F5A6', darkHex: '#5A9E24', symbol: 'diamond' },
  { id: 4, name: 'Green', hex: '#22C55E', lightHex: '#74E89D', darkHex: '#127D39', symbol: 'square' },
  { id: 5, name: 'Teal', hex: '#14B8A6', lightHex: '#6CE5D7', darkHex: '#0A7368', symbol: 'plus' },
  { id: 6, name: 'Cyan', hex: '#22D3EE', lightHex: '#8AEBFF', darkHex: '#0B889E', symbol: 'ring' },
  { id: 7, name: 'Blue', hex: '#3B82F6', lightHex: '#8CB8FF', darkHex: '#1B4FB3', symbol: 'hexagon' },
  { id: 8, name: 'Indigo', hex: '#6366F1', lightHex: '#A5A7FF', darkHex: '#393BB0', symbol: 'chevron' },
  { id: 9, name: 'Purple', hex: '#A855F7', lightHex: '#D19EFF', darkHex: '#6E22B8', symbol: 'crescent' },
  { id: 10, name: 'Pink', hex: '#F472B6', lightHex: '#FAB3D8', darkHex: '#B53379', symbol: 'heart' },
  { id: 11, name: 'Brown', hex: '#A0522D', lightHex: '#D18D6B', darkHex: '#612D14', symbol: 'stripes' },
];

export interface DifficultyBand {
  maxLevel: number;
  colors: number;
  emptyTubes: number;
}

export const DIFFICULTY_TABLE: DifficultyBand[] = [
  { maxLevel: 1, colors: 3, emptyTubes: 2 },
  { maxLevel: 2, colors: 4, emptyTubes: 2 },
  { maxLevel: 4, colors: 5, emptyTubes: 2 },
  { maxLevel: 8, colors: 6, emptyTubes: 2 },
  { maxLevel: 14, colors: 7, emptyTubes: 2 },
  { maxLevel: 22, colors: 8, emptyTubes: 2 },
  { maxLevel: 34, colors: 9, emptyTubes: 2 },
  { maxLevel: 50, colors: 10, emptyTubes: 2 },
  { maxLevel: 80, colors: 11, emptyTubes: 2 },
  { maxLevel: MAX_LEVEL, colors: 12, emptyTubes: 2 },
];

export function getDifficultyForLevel(level: number): { colors: number; emptyTubes: number } {
  const clamped = Math.max(1, Math.min(MAX_LEVEL, level));
  for (const band of DIFFICULTY_TABLE) {
    if (clamped <= band.maxLevel) {
      return { colors: band.colors, emptyTubes: band.emptyTubes };
    }
  }
  return { colors: 12, emptyTubes: 2 };
}

export const COIN_PRICES = {
  STARTING_COINS: 100,
  BASE_WIN_COINS: 10,
  STAR_BONUS_COINS: 5,
  DAILY_REWARD_COINS: 50,
  SKIN_UNLOCK: 300,
  EXTRA_TUBE: 100,
  UNDO_REFILL: 50,
  HINT: 50,
  SKIP_LEVEL: 150,
  REVEAL_ALL: 100,
  TIME_RUSH_EXTRA_SEC: 75,
};

export const TIME_RUSH_BASE_SECONDS = 45;
export const TIME_RUSH_PER_COLOR_SECONDS = 5;
export const TIME_RUSH_TUBE_BONUS_SECONDS = 3;
export const TIME_RUSH_AD_BONUS_SECONDS = 15;

export const DEFAULT_AD_CONFIG: GameBridgeConfig = {
  adsEnabled: true,
  interstitialEvery: 3,
  interstitialMinGapSec: 90,
  firstInterstitialLevel: 3,
};

export const GAME_MODES: ModeDefinition[] = [
  {
    id: 'classic',
    index: 0,
    name: 'Classic Sort',
    shortDesc: 'Sort glossy balls into matching tubes',
    accent: '#3B82F6',
    skins: [
      {
        id: 'glossy_marbles',
        name: 'Glossy Marbles',
        description: 'Clear glass tubes with shiny 3D marbles',
        bgTop: '#0B173D',
        bgBottom: '#152A64',
        accent: '#3B82F6',
        isLight: false,
      },
      {
        id: 'candy_pop',
        name: 'Candy Pop',
        description: 'Rounded candy jars with sweet swirl balls',
        bgTop: '#FFD6EA',
        bgBottom: '#CCFBF1',
        accent: '#EC4899',
        isLight: true,
      },
    ],
  },
  {
    id: 'water',
    index: 1,
    name: 'Water Sort',
    shortDesc: 'Pour liquid layers smoothly',
    accent: '#22D3EE',
    skins: [
      {
        id: 'neon_lab',
        name: 'Neon Lab',
        description: 'Glowing neon test tubes with rising bubbles',
        bgTop: '#07111F',
        bgBottom: '#10243E',
        accent: '#22D3EE',
        isLight: false,
      },
      {
        id: 'fresh_juice',
        name: 'Fresh Juice',
        description: 'Fruity juice glasses with wavy surfaces',
        bgTop: '#FFF7DF',
        bgBottom: '#E6F9E8',
        accent: '#FF8A00',
        isLight: true,
      },
    ],
  },
  {
    id: 'mystery',
    index: 2,
    name: 'Mystery Sort',
    shortDesc: 'Uncover hidden items below the top',
    accent: '#A855F7',
    skins: [
      {
        id: 'royal_gems',
        name: 'Royal Gems',
        description: 'Faceted gemstones on rich purple velvet',
        bgTop: '#1D0B38',
        bgBottom: '#351463',
        accent: '#C084FC',
        isLight: false,
      },
      {
        id: 'galaxy_orbs',
        name: 'Galaxy Orbs',
        description: 'Ringed cosmic orbs in a starry void',
        bgTop: '#050817',
        bgBottom: '#141B41',
        accent: '#6366F1',
        isLight: false,
      },
    ],
  },
  {
    id: 'timerush',
    index: 3,
    name: 'Time Rush',
    shortDesc: 'Beat the clock with fast combos',
    accent: '#FF8A00',
    skins: [
      {
        id: 'arcade_neon',
        name: 'Arcade Neon',
        description: 'Synthwave grid with glowing neon tubes',
        bgTop: '#1A0B2E',
        bgBottom: '#3B0F4C',
        accent: '#FF3B5C',
        isLight: false,
      },
      {
        id: 'gold_rush',
        name: 'Gold Rush',
        description: 'Gold-rimmed tubes with minted coin balls',
        bgTop: '#1B1408',
        bgBottom: '#36270D',
        accent: '#FFC83D',
        isLight: false,
      },
    ],
  },
];

export function getModeDef(modeId: GameModeId): ModeDefinition {
  return GAME_MODES.find((m) => m.id === modeId) ?? GAME_MODES[0];
}

export function getSkinDef(modeId: GameModeId, skinId: string) {
  const mode = getModeDef(modeId);
  return mode.skins.find((s) => s.id === skinId) ?? mode.skins[0];
}
