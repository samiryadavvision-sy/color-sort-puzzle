import { DEFAULT_AD_CONFIG } from './config';
import type { GameBridge, GameBridgeConfig } from './types';

export interface MockAdOverlayState {
  bannerVisible: boolean;
  interstitialOpen: boolean;
  rewardedOpen: boolean;
}

type MockOverlayListener = (state: MockAdOverlayState) => void;

const mockState: MockAdOverlayState = {
  bannerVisible: false,
  interstitialOpen: false,
  rewardedOpen: false,
};

const listeners = new Set<MockOverlayListener>();
let interstitialResolver: (() => void) | null = null;
let rewardedResolver: ((earned: boolean) => void) | null = null;

function notifyMockListeners(): void {
  const snapshot = { ...mockState };
  listeners.forEach((fn) => fn(snapshot));
}

export function subscribeMockAds(fn: MockOverlayListener): () => void {
  listeners.add(fn);
  fn({ ...mockState });
  return () => {
    listeners.delete(fn);
  };
}

export function resolveMockInterstitial(): void {
  if (!mockState.interstitialOpen) return;
  mockState.interstitialOpen = false;
  notifyMockListeners();
  const res = interstitialResolver;
  interstitialResolver = null;
  res?.();
}

export function resolveMockRewarded(earned: boolean): void {
  if (!mockState.rewardedOpen) return;
  mockState.rewardedOpen = false;
  notifyMockListeners();
  const res = rewardedResolver;
  rewardedResolver = null;
  res?.(earned);
}

export function setBannerHeightCss(heightPx: number): void {
  const safe = Number.isFinite(heightPx) && heightPx >= 0 ? Math.round(heightPx) : 0;
  document.documentElement.style.setProperty('--ad-h', `${safe}px`);
}

function createMockBridge(): GameBridge {
  return {
    isNative: false,
    config: { ...DEFAULT_AD_CONFIG },
    showBanner() {
      mockState.bannerVisible = true;
      setBannerHeightCss(60);
      notifyMockListeners();
    },
    hideBanner() {
      mockState.bannerVisible = false;
      setBannerHeightCss(0);
      notifyMockListeners();
    },
    showInterstitial() {
      if (mockState.interstitialOpen) return Promise.resolve();
      mockState.interstitialOpen = true;
      notifyMockListeners();
      return new Promise<void>((resolve) => {
        interstitialResolver = resolve;
      });
    },
    showRewarded() {
      if (mockState.rewardedOpen) return Promise.resolve(false);
      mockState.rewardedOpen = true;
      notifyMockListeners();
      return new Promise<boolean>((resolve) => {
        rewardedResolver = resolve;
      });
    },
    exitApp() {
      // No-op in browser preview
    },
  };
}

export function initGameBridge(): GameBridge {
  if (!window.GameBridge) {
    window.GameBridge = createMockBridge();
  }
  return window.GameBridge;
}

export function getAdConfig(): GameBridgeConfig {
  const bridge = initGameBridge();
  return bridge.config ?? DEFAULT_AD_CONFIG;
}

let winsCounter = 0;
let lastInterstitialTimestamp = 0;
let bannerShownOnce = false;

export function ensureBannerShown(): void {
  const cfg = getAdConfig();
  if (!cfg.adsEnabled) return;
  if (!bannerShownOnce) {
    bannerShownOnce = true;
    initGameBridge().showBanner();
  }
}

export async function maybeShowInterstitialOnNext(
  completedLevel: number,
  watchedRewardedThisWin: boolean
): Promise<void> {
  const bridge = initGameBridge();
  const cfg = getAdConfig();
  if (!cfg.adsEnabled) return;

  winsCounter += 1;

  if (watchedRewardedThisWin) return;
  if (completedLevel < cfg.firstInterstitialLevel) return;
  if (winsCounter % Math.max(1, cfg.interstitialEvery) !== 0) return;

  const now = Date.now();
  const gapMs = Math.max(0, cfg.interstitialMinGapSec) * 1000;
  if (lastInterstitialTimestamp > 0 && now - lastInterstitialTimestamp < gapMs) {
    return;
  }

  lastInterstitialTimestamp = now;
  try {
    await bridge.showInterstitial();
  } catch {
    // Proceed smoothly if interstitial fails
  }
}

export async function requestRewardedAd(): Promise<boolean> {
  const bridge = initGameBridge();
  const cfg = getAdConfig();
  if (!cfg.adsEnabled) return false;
  try {
    const earned = await bridge.showRewarded();
    return Boolean(earned);
  } catch {
    return false;
  }
}
