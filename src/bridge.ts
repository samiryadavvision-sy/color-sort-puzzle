import type { GameBridge } from './types';

export function initGameBridge(): GameBridge {
  if (!window.GameBridge) {
    window.GameBridge = {
      isNative: false,
      exitApp() {
        // No-op in browser preview
      },
    };
  }
  return window.GameBridge;
}
