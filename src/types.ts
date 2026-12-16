export type GameModeId = 'classic' | 'water' | 'mystery' | 'timerush';

export interface SkinDefinition {
  id: string;
  name: string;
  description: string;
  bgTop: string;
  bgBottom: string;
  accent: string;
  isLight: boolean;
}

export interface ModeDefinition {
  id: GameModeId;
  index: number;
  name: string;
  shortDesc: string;
  accent: string;
  skins: [SkinDefinition, SkinDefinition];
}

export interface GameSettings {
  sound: boolean;
  music: boolean;
  vibration: boolean;
  colorBlind: boolean;
}

export interface SaveData {
  coins: number;
  currentLevel: Record<GameModeId, number>;
  stars: Record<GameModeId, Record<number, number>>;
  unlockedSkins: Record<GameModeId, string[]>;
  selectedSkin: Record<GameModeId, string>;
  settings: GameSettings;
  lastDailyRewardDate: string | null;
  lastMode: GameModeId;
}

export interface GeneratedLevel {
  mode: GameModeId;
  level: number;
  tubes: number[][];
  numColors: number;
  emptyTubes: number;
  parMoves: number;
  solution: Array<[number, number]>;
}

export interface GameBridgeConfig {
  adsEnabled: boolean;
  interstitialEvery: number;
  interstitialMinGapSec: number;
  firstInterstitialLevel: number;
}

export interface GameBridge {
  isNative: boolean;
  showBanner(): void;
  hideBanner(): void;
  showInterstitial(): Promise<void>;
  showRewarded(): Promise<boolean>;
  exitApp(): void;
  config: GameBridgeConfig;
}

declare global {
  interface Window {
    GameBridge?: GameBridge;
  }
}

export type ScreenName = 'home' | 'levels' | 'skins' | 'game';
