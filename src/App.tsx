import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio';
import {
  ensureBannerShown,
  getAdConfig,
  initGameBridge,
  maybeShowInterstitialOnNext,
  requestRewardedAd,
  setBannerHeightCss,
} from './bridge';
import { GameBoard, type GameBoardHandle } from './components/GameBoard';
import {
  IconBack,
  IconCheck,
  IconCoin,
  IconEye,
  IconGear,
  IconGift,
  IconHint,
  IconLock,
  IconPalette,
  IconPause,
  IconPlay,
  IconRestart,
  IconStar,
  IconTubePlus,
  IconUndo,
  IconWatchAd,
} from './components/Icons';
import { MiniPreview, SplashTubeArt } from './components/MiniPreview';
import {
  ConfirmModal,
  DailyRewardModal,
  MockAdsOverlay,
  NoMovesModal,
  PauseModal,
  SettingsModal,
  TimeUpModal,
  WinModal,
} from './components/Overlays';
import {
  COIN_PRICES,
  FREE_UNDOS_PER_LEVEL,
  GAME_MODES,
  GAME_NAME,
  MAX_LEVEL,
  TIME_RUSH_AD_BONUS_SECONDS,
  TIME_RUSH_BASE_SECONDS,
  TIME_RUSH_PER_COLOR_SECONDS,
  TIME_RUSH_TUBE_BONUS_SECONDS,
  TUBE_CAPACITY,
  getModeDef,
  getSkinDef,
} from './config';
import { findHintMove, generateLevel } from './engine/generator';
import {
  canMove,
  getTopRunCount,
  hasUsefulMove,
  isBoardSolved,
  isTubeComplete,
} from './engine/solver';
import {
  getDefaultSaveData,
  getTodayKey,
  isDailyRewardAvailable,
  loadSaveData,
  writeSaveData,
} from './storage';
import type { GameModeId, GameSettings, GeneratedLevel, SaveData, ScreenName } from './types';

interface HistoryEntry {
  tubes: number[][];
  revealedMask: boolean[][];
  moves: number;
}

interface WinState {
  level: number;
  stars: number;
  coinsEarned: number;
  doubled: boolean;
  watchedRewarded: boolean;
}

const LEVELS_PER_PAGE = 50;

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);

  const [screen, setScreen] = useState<ScreenName>('home');
  const [activeMode, setActiveMode] = useState<GameModeId>(() => loadSaveData().lastMode);
  const [skinReturnScreen, setSkinReturnScreen] = useState<'levels' | 'game'>('levels');
  const [levelPageStart, setLevelPageStart] = useState(1);

  // Gameplay state
  const [activeLevelNum, setActiveLevelNum] = useState(1);
  const [levelData, setLevelData] = useState<GeneratedLevel | null>(null);
  const [tubes, setTubes] = useState<number[][]>([]);
  const [revealedMask, setRevealedMask] = useState<boolean[][]>([]);
  const [selectedTube, setSelectedTube] = useState<number | null>(null);
  const [movesCount, setMovesCount] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [undosLeft, setUndosLeft] = useState(FREE_UNDOS_PER_LEVEL);
  const [extraTubeUsed, setExtraTubeUsed] = useState(false);
  const [hintMove, setHintMove] = useState<[number, number] | null>(null);

  // Time Rush state
  const [timeLeft, setTimeLeft] = useState(60);
  const [totalTime, setTotalTime] = useState(60);
  const [comboCount, setComboCount] = useState(0);
  const [comboBadgeKey, setComboBadgeKey] = useState(0);
  const lastCompleteTsRef = useRef(0);

  // Modals & system states
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dailyOpen, setDailyOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [noMovesOpen, setNoMovesOpen] = useState(false);
  const [timeUpOpen, setTimeUpOpen] = useState(false);
  const [winState, setWinState] = useState<WinState | null>(null);
  const [appPaused, setAppPaused] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const boardRef = useRef<GameBoardHandle | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pendingWinTimerRef = useRef<number | null>(null);
  const pendingDeadlockTimerRef = useRef<number | null>(null);

  const adsEnabled = getAdConfig().adsEnabled;

  // Persist save state
  useEffect(() => {
    writeSaveData(save);
    soundEngine.setSettings(save.settings.sound, save.settings.music, save.settings.vibration);
  }, [save]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  // Initialize GameBridge & Splash timer
  useEffect(() => {
    initGameBridge();
    const fadeTimer = window.setTimeout(() => setSplashFading(true), 1050);
    const hideTimer = window.setTimeout(() => {
      setShowSplash(false);
      ensureBannerShown();
    }, 1350);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const onFirstTap = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', onFirstTap, { once: true, passive: true });
    return () => window.removeEventListener('pointerdown', onFirstTap);
  }, []);

  // Bridge banner, pause/resume, and visibilitychange listeners
  useEffect(() => {
    const onBanner = (ev: Event) => {
      const detail = (ev as CustomEvent<{ height?: number }>).detail;
      if (detail && typeof detail.height === 'number') {
        setBannerHeightCss(detail.height);
      }
    };
    const onPause = () => {
      setAppPaused(true);
      soundEngine.setPaused(true);
    };
    const onResume = () => {
      setAppPaused(false);
      soundEngine.setPaused(false);
    };
    const onVisibility = () => {
      const hidden = document.visibilityState === 'hidden';
      setAppPaused(hidden);
      soundEngine.setPaused(hidden);
    };

    window.addEventListener('gamebridge:banner', onBanner);
    window.addEventListener('gamebridge:pause', onPause);
    window.addEventListener('gamebridge:resume', onResume);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('gamebridge:banner', onBanner);
      window.removeEventListener('gamebridge:pause', onPause);
      window.removeEventListener('gamebridge:resume', onResume);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const clearLevelTimers = useCallback(() => {
    if (pendingWinTimerRef.current !== null) {
      window.clearTimeout(pendingWinTimerRef.current);
      pendingWinTimerRef.current = null;
    }
    if (pendingDeadlockTimerRef.current !== null) {
      window.clearTimeout(pendingDeadlockTimerRef.current);
      pendingDeadlockTimerRef.current = null;
    }
  }, []);

  const startLevel = useCallback(
    (mode: GameModeId, levelNum: number) => {
      clearLevelTimers();
      const clampedLevel = Math.max(1, Math.min(MAX_LEVEL, levelNum));
      const gen = generateLevel(mode, clampedLevel);

      setActiveMode(mode);
      setActiveLevelNum(clampedLevel);
      setLevelData(gen);
      setTubes(gen.tubes.map((t) => t.slice()));
      setRevealedMask(
        gen.tubes.map((t) =>
          t.map((_, idx) => (mode === 'mystery' ? idx === t.length - 1 : true))
        )
      );
      setSelectedTube(null);
      setMovesCount(0);
      setHistory([]);
      setUndosLeft(FREE_UNDOS_PER_LEVEL);
      setExtraTubeUsed(false);
      setHintMove(null);
      setNoMovesOpen(false);
      setTimeUpOpen(false);
      setWinState(null);
      setPauseOpen(false);

      if (mode === 'timerush') {
        const startSec = TIME_RUSH_BASE_SECONDS + gen.numColors * TIME_RUSH_PER_COLOR_SECONDS;
        setTotalTime(startSec);
        setTimeLeft(startSec);
        setComboCount(0);
        lastCompleteTsRef.current = 0;
      }

      setSave((prev) => (prev.lastMode === mode ? prev : { ...prev, lastMode: mode }));
      setScreen('game');
    },
    [clearLevelTimers]
  );

  // Android Back Button handler
  useEffect(() => {
    const onBack = () => {
      if (resetConfirmOpen) {
        setResetConfirmOpen(false);
        return;
      }
      if (settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (dailyOpen) {
        setDailyOpen(false);
        return;
      }
      if (exitOpen) {
        setExitOpen(false);
        return;
      }
      if (pauseOpen) {
        setPauseOpen(false);
        return;
      }
      if (winState || noMovesOpen || timeUpOpen) {
        clearLevelTimers();
        setWinState(null);
        setNoMovesOpen(false);
        setTimeUpOpen(false);
        setScreen('levels');
        return;
      }
      if (screen === 'game') {
        clearLevelTimers();
        setScreen('levels');
        return;
      }
      if (screen === 'skins') {
        setScreen(skinReturnScreen);
        return;
      }
      if (screen === 'levels') {
        setScreen('home');
        return;
      }
      if (screen === 'home') {
        setExitOpen(true);
      }
    };

    window.addEventListener('gamebridge:back', onBack);
    return () => window.removeEventListener('gamebridge:back', onBack);
  }, [
    clearLevelTimers,
    dailyOpen,
    exitOpen,
    noMovesOpen,
    pauseOpen,
    resetConfirmOpen,
    screen,
    settingsOpen,
    skinReturnScreen,
    timeUpOpen,
    winState,
  ]);

  const hasBlockingModal =
    settingsOpen ||
    dailyOpen ||
    resetConfirmOpen ||
    exitOpen ||
    pauseOpen ||
    noMovesOpen ||
    timeUpOpen ||
    winState !== null;

  // Time Rush countdown tick
  useEffect(() => {
    if (
      screen !== 'game' ||
      activeMode !== 'timerush' ||
      appPaused ||
      hasBlockingModal
    ) {
      return;
    }

    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          window.clearInterval(id);
          setTimeUpOpen(true);
          soundEngine.playInvalid();
          return 0;
        }
        return Math.max(0, +(prev - 0.1).toFixed(1));
      });
    }, 100);

    return () => window.clearInterval(id);
  }, [activeMode, appPaused, hasBlockingModal, screen]);

  const openLevelsForMode = (mode: GameModeId) => {
    soundEngine.playTap();
    setActiveMode(mode);
    const cur = save.currentLevel[mode] || 1;
    const pageStart = Math.floor((cur - 1) / LEVELS_PER_PAGE) * LEVELS_PER_PAGE + 1;
    setLevelPageStart(pageStart);
    setSave((prev) => ({ ...prev, lastMode: mode }));
    setScreen('levels');
  };

  const handleTubeTap = useCallback(
    (tubeIdx: number) => {
      if (hasBlockingModal) return;
      soundEngine.unlock();

      if (selectedTube === null) {
        const t = tubes[tubeIdx];
        if (!t || t.length === 0 || isTubeComplete(t)) {
          if (t && t.length > 0 && isTubeComplete(t)) {
            boardRef.current?.animateInvalidShake(tubeIdx);
            soundEngine.playInvalid();
          }
          return;
        }
        setSelectedTube(tubeIdx);
        soundEngine.playPick();
        return;
      }

      if (selectedTube === tubeIdx) {
        setSelectedTube(null);
        soundEngine.playTap();
        return;
      }

      const src = tubes[selectedTube];
      const dst = tubes[tubeIdx];
      if (!canMove(src, dst)) {
        boardRef.current?.animateInvalidShake(tubeIdx);
        soundEngine.playInvalid();
        setSelectedTube(null);
        return;
      }

      // Commit valid move
      const fromIdx = selectedTube;
      const toIdx = tubeIdx;
      setSelectedTube(null);
      setHintMove(null);

      const snapshot: HistoryEntry = {
        tubes: tubes.map((t) => t.slice()),
        revealedMask: revealedMask.map((m) => m.slice()),
        moves: movesCount,
      };
      setHistory((prev) => [...prev, snapshot]);

      const nextTubes = tubes.map((t) => t.slice());
      const nextMask = revealedMask.map((m) => m.slice());

      if (activeMode === 'water') {
        const srcStartLen = nextTubes[fromIdx].length;
        const dstStartLen = nextTubes[toIdx].length;
        const topColor = nextTubes[fromIdx][srcStartLen - 1];
        const count = Math.min(getTopRunCount(nextTubes[fromIdx]), TUBE_CAPACITY - dstStartLen);

        for (let k = 0; k < count; k++) {
          nextTubes[toIdx].push(nextTubes[fromIdx].pop()!);
          nextMask[toIdx].push(true);
          nextMask[fromIdx].pop();
        }

        boardRef.current?.animateWaterPour(fromIdx, srcStartLen, toIdx, dstStartLen, count, topColor);
        soundEngine.playPour();
      } else {
        const fromSlot = nextTubes[fromIdx].length - 1;
        const toSlot = nextTubes[toIdx].length;
        const color = nextTubes[fromIdx].pop()!;
        nextTubes[toIdx].push(color);
        nextMask[fromIdx].pop();
        nextMask[toIdx].push(true);

        boardRef.current?.animateBallMove(fromIdx, fromSlot, toIdx, toSlot, color);
        soundEngine.playDrop();

        if (activeMode === 'mystery' && nextTubes[fromIdx].length > 0) {
          const exposedIdx = nextTubes[fromIdx].length - 1;
          if (!nextMask[fromIdx][exposedIdx]) {
            nextMask[fromIdx][exposedIdx] = true;
            window.setTimeout(() => {
              soundEngine.playReveal();
              boardRef.current?.animateRevealFlip(fromIdx, exposedIdx);
            }, 130);
          }
        }
      }

      const nextMoves = movesCount + 1;
      setTubes(nextTubes);
      setRevealedMask(nextMask);
      setMovesCount(nextMoves);

      // Check tube completion
      if (isTubeComplete(nextTubes[toIdx])) {
        window.setTimeout(() => {
          soundEngine.playTubeComplete();
          boardRef.current?.animateTubeComplete(toIdx);
        }, activeMode === 'water' ? 320 : 210);

        if (activeMode === 'timerush') {
          const now = Date.now();
          const inCombo = lastCompleteTsRef.current > 0 && now - lastCompleteTsRef.current < 11000;
          const nextCombo = inCombo ? comboCount + 1 : 1;
          lastCompleteTsRef.current = now;
          setComboCount(nextCombo);
          setComboBadgeKey((k) => k + 1);
          setTimeLeft((t) => Math.min(totalTime + 15, +(t + TIME_RUSH_TUBE_BONUS_SECONDS).toFixed(1)));
        }
      }

      // Check Win
      if (isBoardSolved(nextTubes)) {
        let stars = 1;
        if (activeMode === 'timerush') {
          if (timeLeft >= totalTime * 0.4) stars = 3;
          else if (timeLeft >= totalTime * 0.18) stars = 2;
        } else {
          const par = levelData?.parMoves ?? 12;
          if (nextMoves <= Math.ceil(par * 1.3)) stars = 3;
          else if (nextMoves <= Math.ceil(par * 1.8)) stars = 2;
        }
        const earned = COIN_PRICES.BASE_WIN_COINS + stars * COIN_PRICES.STAR_BONUS_COINS;

        setSave((prev) => {
          const prevStars = prev.stars[activeMode][activeLevelNum] ?? 0;
          const bestStars = Math.max(prevStars, stars);
          const curUnlocked = prev.currentLevel[activeMode];
          const nextUnlocked =
            activeLevelNum >= curUnlocked && curUnlocked < MAX_LEVEL
              ? curUnlocked + 1
              : curUnlocked;
          return {
            ...prev,
            coins: prev.coins + earned,
            currentLevel: {
              ...prev.currentLevel,
              [activeMode]: nextUnlocked,
            },
            stars: {
              ...prev.stars,
              [activeMode]: {
                ...prev.stars[activeMode],
                [activeLevelNum]: bestStars,
              },
            },
          };
        });

        pendingWinTimerRef.current = window.setTimeout(() => {
          soundEngine.playLevelWin();
          setWinState({
            level: activeLevelNum,
            stars,
            coinsEarned: earned,
            doubled: false,
            watchedRewarded: false,
          });
        }, activeMode === 'water' ? 480 : 280);
        return;
      }

      // Check No Moves Left
      if (!hasUsefulMove(nextTubes)) {
        pendingDeadlockTimerRef.current = window.setTimeout(() => {
          soundEngine.playInvalid();
          setNoMovesOpen(true);
        }, activeMode === 'water' ? 480 : 280);
      }
    },
    [
      activeLevelNum,
      activeMode,
      comboCount,
      hasBlockingModal,
      levelData,
      movesCount,
      revealedMask,
      selectedTube,
      timeLeft,
      totalTime,
      tubes,
    ]
  );

  // Rewarded / Coin Powerups
  const triggerAdOrCoins = async (
    coinCost: number,
    onSuccess: () => void
  ): Promise<boolean> => {
    if (adsEnabled) {
      const earned = await requestRewardedAd();
      if (!earned) {
        showToast('Ad not ready, try again');
        return false;
      }
      onSuccess();
      return true;
    }

    if (save.coins < coinCost) {
      showToast(`Need ${coinCost} coins`);
      return false;
    }
    setSave((prev) => ({ ...prev, coins: prev.coins - coinCost }));
    onSuccess();
    return true;
  };

  const handleUndo = () => {
    if (history.length === 0) {
      showToast('Nothing to undo');
      return;
    }
    if (undosLeft > 0) {
      const last = history[history.length - 1];
      setHistory((h) => h.slice(0, -1));
      setTubes(last.tubes);
      setRevealedMask(last.revealedMask);
      setMovesCount(last.moves);
      setSelectedTube(null);
      setHintMove(null);
      setNoMovesOpen(false);
      setUndosLeft((u) => u - 1);
      soundEngine.playTap();
      return;
    }

    void triggerAdOrCoins(COIN_PRICES.UNDO_REFILL, () => {
      setUndosLeft(5);
      setNoMovesOpen(false);
      showToast('+5 Undos added!');
      soundEngine.playCoin();
    });
  };

  const handleGetMoreUndos = () => {
    void triggerAdOrCoins(COIN_PRICES.UNDO_REFILL, () => {
      setUndosLeft((u) => u + 5);
      showToast('+5 Undos added!');
      soundEngine.playCoin();
    });
  };

  const handleExtraTube = () => {
    if (extraTubeUsed) return;
    void triggerAdOrCoins(COIN_PRICES.EXTRA_TUBE, () => {
      setTubes((prev) => [...prev, []]);
      setRevealedMask((prev) => [...prev, []]);
      setExtraTubeUsed(true);
      setNoMovesOpen(false);
      showToast('Extra tube added!');
      soundEngine.playCoin();
    });
  };

  const handleHint = () => {
    const move = findHintMove(tubes, activeMode);
    if (!move) {
      showToast('No hint available — try Undo or +Tube');
      return;
    }
    void triggerAdOrCoins(COIN_PRICES.HINT, () => {
      setHintMove(move);
      setSelectedTube(move[0]);
      soundEngine.playReveal();
    });
  };

  const handleRevealAllMystery = () => {
    const hasHidden = revealedMask.some((m) => m.some((v) => !v));
    if (!hasHidden) {
      showToast('All items already revealed');
      return;
    }
    void triggerAdOrCoins(COIN_PRICES.REVEAL_ALL, () => {
      setRevealedMask((prev) => prev.map((m) => m.map(() => true)));
      soundEngine.playReveal();
      showToast('All mystery items revealed!');
    });
  };

  const handleSkipLevel = () => {
    void triggerAdOrCoins(COIN_PRICES.SKIP_LEVEL, () => {
      const nextLvl = Math.min(MAX_LEVEL, activeLevelNum + 1);
      setSave((prev) => ({
        ...prev,
        currentLevel: {
          ...prev.currentLevel,
          [activeMode]: Math.max(prev.currentLevel[activeMode], nextLvl),
        },
      }));
      soundEngine.playCoin();
      startLevel(activeMode, nextLvl);
    });
  };

  const handleTimeUpAddTime = () => {
    void triggerAdOrCoins(COIN_PRICES.TIME_RUSH_EXTRA_SEC, () => {
      setTimeLeft((t) => t + TIME_RUSH_AD_BONUS_SECONDS);
      setTimeUpOpen(false);
      soundEngine.playCoin();
      showToast(`+${TIME_RUSH_AD_BONUS_SECONDS}s added!`);
    });
  };

  const handleWinDoubleCoins = async () => {
    if (!winState || winState.doubled) return;
    const earned = await requestRewardedAd();
    if (!earned) {
      showToast('Ad not ready, try again');
      return;
    }
    const bonus = winState.coinsEarned;
    setSave((prev) => ({ ...prev, coins: prev.coins + bonus }));
    setWinState((prev) =>
      prev
        ? {
            ...prev,
            coinsEarned: prev.coinsEarned + bonus,
            doubled: true,
            watchedRewarded: true,
          }
        : null
    );
    soundEngine.playCoin();
  };

  const handleWinNext = async () => {
    if (!winState) return;
    const completed = winState.level;
    const watchedRewarded = winState.watchedRewarded;
    setWinState(null);
    await maybeShowInterstitialOnNext(completed, watchedRewarded);
    const nextLvl = Math.min(MAX_LEVEL, completed + 1);
    startLevel(activeMode, nextLvl);
  };

  const handleClaimDaily = (triple: boolean) => {
    if (!isDailyRewardAvailable(save)) return;
    if (!triple) {
      setSave((prev) => ({
        ...prev,
        coins: prev.coins + COIN_PRICES.DAILY_REWARD_COINS,
        lastDailyRewardDate: getTodayKey(),
      }));
      soundEngine.playCoin();
      setDailyOpen(false);
      showToast(`+${COIN_PRICES.DAILY_REWARD_COINS} coins claimed!`);
      return;
    }
    void requestRewardedAd().then((ok) => {
      if (!ok) {
        showToast('Ad not ready, try again');
        return;
      }
      const amt = COIN_PRICES.DAILY_REWARD_COINS * 3;
      setSave((prev) => ({
        ...prev,
        coins: prev.coins + amt,
        lastDailyRewardDate: getTodayKey(),
      }));
      soundEngine.playCoin();
      setDailyOpen(false);
      showToast(`+${amt} coins claimed!`);
    });
  };

  const handleToggleSetting = (key: keyof GameSettings) => {
    soundEngine.playTap();
    setSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        [key]: !prev.settings[key],
      },
    }));
  };

  const handleUnlockSkinCoins = (mode: GameModeId, skinId: string) => {
    if (save.coins < COIN_PRICES.SKIN_UNLOCK) {
      showToast(`Need ${COIN_PRICES.SKIN_UNLOCK} coins`);
      return;
    }
    setSave((prev) => ({
      ...prev,
      coins: prev.coins - COIN_PRICES.SKIN_UNLOCK,
      unlockedSkins: {
        ...prev.unlockedSkins,
        [mode]: Array.from(new Set([...prev.unlockedSkins[mode], skinId])),
      },
      selectedSkin: {
        ...prev.selectedSkin,
        [mode]: skinId,
      },
    }));
    soundEngine.playCoin();
    showToast('Skin unlocked!');
  };

  const handleUnlockSkinAd = async (mode: GameModeId, skinId: string) => {
    const ok = await requestRewardedAd();
    if (!ok) {
      showToast('Ad not ready, try again');
      return;
    }
    setSave((prev) => ({
      ...prev,
      unlockedSkins: {
        ...prev.unlockedSkins,
        [mode]: Array.from(new Set([...prev.unlockedSkins[mode], skinId])),
      },
      selectedSkin: {
        ...prev.selectedSkin,
        [mode]: skinId,
      },
    }));
    soundEngine.playCoin();
    showToast('Skin unlocked!');
  };

  const handleSelectSkin = (mode: GameModeId, skinId: string) => {
    soundEngine.playTap();
    setSave((prev) => ({
      ...prev,
      selectedSkin: {
        ...prev.selectedSkin,
        [mode]: skinId,
      },
    }));
  };

  const activeModeDef = getModeDef(activeMode);
  const activeSkinId = save.selectedSkin[activeMode] ?? activeModeDef.skins[0].id;
  const activeSkinDef = getSkinDef(activeMode, activeSkinId);
  const dailyAvailable = isDailyRewardAvailable(save);

  const pageRanges = useMemo(() => {
    const arr: number[] = [];
    for (let s = 1; s <= MAX_LEVEL; s += LEVELS_PER_PAGE) {
      arr.push(s);
    }
    return arr;
  }, []);

  const lastModeDef = getModeDef(save.lastMode);
  const lastModeLvl = save.currentLevel[save.lastMode] || 1;
  const isGameLight = screen === 'game' && activeSkinDef.isLight;
  const hasHiddenMystery = activeMode === 'mystery' && revealedMask.some((m) => m.some((v) => !v));

  return (
    <div className="app-shell">
      <div className="bg-blobs" aria-hidden="true">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />
      </div>

      {/* SPLASH SCREEN */}
      {showSplash && (
        <div className={`splash-screen ${splashFading ? 'fading' : ''}`}>
          <SplashTubeArt />
          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                fontSize: 38,
                fontWeight: 900,
                lineHeight: 1.02,
                letterSpacing: '-0.02em',
                color: '#FFFFFF',
              }}
            >
              COLOR SORT
            </div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 900,
                letterSpacing: '0.1em',
                color: '#FFC83D',
                marginTop: 4,
              }}
            >
              PUZZLE
            </div>
          </div>
        </div>
      )}

      {/* HOME SCREEN */}
      {screen === 'home' && (
        <main className="screen">
          <div className="screen-inner">
            <header className="top-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  className="icon-btn"
                  aria-label="Settings"
                  onClick={() => {
                    soundEngine.playTap();
                    setSettingsOpen(true);
                  }}
                >
                  <IconGear size={22} />
                </button>
                <button
                  className="icon-btn"
                  aria-label="Daily Reward"
                  onClick={() => {
                    soundEngine.playTap();
                    setDailyOpen(true);
                  }}
                >
                  <IconGift size={22} />
                  {dailyAvailable && <span className="gift-notify" aria-hidden="true" />}
                </button>
              </div>

              <div className="coins-display tabular-nums">
                <IconCoin size={22} />
                <span>{save.coins}</span>
              </div>
            </header>

            <div className="home-scroll">
              <div className="home-hero">
                <h1 className="game-logo">
                  COLOR SORT
                  <span className="game-logo-accent">PUZZLE</span>
                </h1>
              </div>

              <div className="home-play-wrap">
                <button
                  className="btn-primary btn-play-huge"
                  onClick={() => {
                    soundEngine.playTap();
                    startLevel(save.lastMode, lastModeLvl);
                  }}
                >
                  <IconPlay size={24} />
                  <span>PLAY</span>
                </button>
                <div className="play-subtitle">
                  {lastModeDef.name} · Level {lastModeLvl}
                </div>
              </div>

              <section className="modes-grid" aria-label="Game Modes">
                {GAME_MODES.map((m) => {
                  const curLvl = save.currentLevel[m.id] || 1;
                  const skinId = save.selectedSkin[m.id] ?? m.skins[0].id;
                  const pct = Math.min(100, Math.max(4, Math.round((curLvl / 50) * 100)));
                  const isLast = m.id === save.lastMode;
                  return (
                    <button
                      key={m.id}
                      className={`mode-card ${isLast ? 'is-last' : ''}`}
                      onClick={() => openLevelsForMode(m.id)}
                    >
                      <div className="mode-preview-box">
                        <MiniPreview mode={m.id} skinId={skinId} height={68} />
                      </div>
                      <div className="mode-title">{m.name}</div>
                      <div className="mode-meta tabular-nums">Level {curLvl}</div>
                      <div className="mode-progress-track">
                        <div
                          className="mode-progress-fill"
                          style={{ width: `${pct}%`, background: m.accent }}
                        />
                      </div>
                    </button>
                  );
                })}
              </section>
            </div>
          </div>
        </main>
      )}

      {/* LEVEL MAP SCREEN */}
      {screen === 'levels' && (
        <main className="screen">
          <div className="screen-inner">
            <header className="top-bar">
              <button
                className="icon-btn"
                aria-label="Back to Home"
                onClick={() => {
                  soundEngine.playTap();
                  setScreen('home');
                }}
              >
                <IconBack size={22} />
              </button>

              <div style={{ textAlign: 'center', minWidth: 0 }}>
                <div style={{ fontSize: 18, fontWeight: 900, whiteSpace: 'nowrap' }}>
                  {activeModeDef.name}
                </div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.68)', fontWeight: 700 }}>
                  Current: Level {save.currentLevel[activeMode] || 1}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  className="icon-btn"
                  aria-label="Skins"
                  onClick={() => {
                    soundEngine.playTap();
                    setSkinReturnScreen('levels');
                    setScreen('skins');
                  }}
                >
                  <IconPalette size={21} />
                </button>
                <div className="coins-display tabular-nums">
                  <IconCoin size={20} />
                  <span>{save.coins}</span>
                </div>
              </div>
            </header>

            <div className="level-range-bar">
              {pageRanges.map((start) => {
                const end = Math.min(MAX_LEVEL, start + LEVELS_PER_PAGE - 1);
                const active = levelPageStart === start;
                return (
                  <button
                    key={start}
                    className={`range-tab tabular-nums ${active ? 'active' : ''}`}
                    onClick={() => {
                      soundEngine.playTap();
                      setLevelPageStart(start);
                    }}
                  >
                    {start}–{end}
                  </button>
                );
              })}
            </div>

            <div className="levels-scroll">
              <div className="levels-grid">
                {Array.from({ length: LEVELS_PER_PAGE }, (_, i) => levelPageStart + i)
                  .filter((lvl) => lvl <= MAX_LEVEL)
                  .map((lvl) => {
                    const unlockedMax = save.currentLevel[activeMode] || 1;
                    const isUnlocked = lvl <= unlockedMax;
                    const isCurrent = lvl === unlockedMax;
                    const earnedStars = save.stars[activeMode][lvl] ?? 0;
                    const cls = [
                      'level-node',
                      earnedStars > 0 ? 'completed' : '',
                      isCurrent ? 'current' : '',
                      !isUnlocked ? 'locked' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <button
                        key={lvl}
                        className={cls}
                        disabled={!isUnlocked}
                        onClick={() => {
                          soundEngine.playTap();
                          startLevel(activeMode, lvl);
                        }}
                      >
                        <span className="level-num tabular-nums">{lvl}</span>
                        <div className="level-stars-row">
                          {isUnlocked ? (
                            [1, 2, 3].map((s) => (
                              <IconStar key={s} size={12} filled={s <= earnedStars} />
                            ))
                          ) : (
                            <IconLock size={13} color="rgba(255,255,255,0.6)" />
                          )}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* SKIN PICKER SCREEN */}
      {screen === 'skins' && (
        <main className="screen">
          <div className="screen-inner">
            <header className="top-bar">
              <button
                className="icon-btn"
                aria-label="Back"
                onClick={() => {
                  soundEngine.playTap();
                  setScreen(skinReturnScreen);
                }}
              >
                <IconBack size={22} />
              </button>

              <div style={{ fontSize: 18, fontWeight: 900, whiteSpace: 'nowrap' }}>
                {activeModeDef.name} Skins
              </div>

              <div className="coins-display tabular-nums">
                <IconCoin size={20} />
                <span>{save.coins}</span>
              </div>
            </header>

            <div className="skins-scroll">
              {activeModeDef.skins.map((skin) => {
                const unlocked = save.unlockedSkins[activeMode].includes(skin.id);
                const selected = save.selectedSkin[activeMode] === skin.id;
                return (
                  <div key={skin.id} className={`skin-card ${selected ? 'selected' : ''}`}>
                    <div className="skin-preview-stage">
                      <MiniPreview
                        mode={activeMode}
                        skinId={skin.id}
                        showBackground={true}
                        height={156}
                      />
                    </div>

                    <div>
                      <div style={{ fontSize: 18, fontWeight: 900 }}>{skin.name}</div>
                      <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 2 }}>
                        {skin.description}
                      </div>
                    </div>

                    <div className="skin-actions">
                      {selected ? (
                        <button className="btn-secondary" disabled style={{ width: '100%' }}>
                          <IconCheck size={18} color="#2EE59D" />
                          <span>Selected</span>
                        </button>
                      ) : unlocked ? (
                        <button
                          className="btn-primary"
                          style={{ width: '100%' }}
                          onClick={() => handleSelectSkin(activeMode, skin.id)}
                        >
                          <span>Select</span>
                        </button>
                      ) : (
                        <>
                          <button
                            className="btn-primary"
                            style={{ width: '100%' }}
                            onClick={() => handleUnlockSkinCoins(activeMode, skin.id)}
                          >
                            <IconCoin size={20} />
                            <span>Unlock · {COIN_PRICES.SKIN_UNLOCK}</span>
                          </button>
                          {adsEnabled && (
                            <button
                              className="btn-accent"
                              style={{ width: '100%' }}
                              onClick={() => void handleUnlockSkinAd(activeMode, skin.id)}
                            >
                              <IconWatchAd size={18} />
                              <span>Watch Ad: Unlock</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}

      {/* GAME SCREEN */}
      {screen === 'game' && (
        <main
          className="screen"
          style={{
            background: `linear-gradient(180deg, ${activeSkinDef.bgTop} 0%, ${activeSkinDef.bgBottom} 100%)`,
            color: isGameLight ? '#0F172A' : '#FFFFFF',
          }}
        >
          <div className="screen-inner" style={{ maxWidth: 780 }}>
            <header className="game-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  className={`icon-btn ${isGameLight ? 'light-surface' : ''}`}
                  aria-label="Back to Levels"
                  onClick={() => {
                    soundEngine.playTap();
                    clearLevelTimers();
                    setScreen('levels');
                  }}
                >
                  <IconBack size={22} />
                </button>
                <button
                  className={`icon-btn ${isGameLight ? 'light-surface' : ''}`}
                  aria-label="Pause Menu"
                  onClick={() => {
                    soundEngine.playTap();
                    setPauseOpen(true);
                  }}
                >
                  <IconPause size={20} />
                </button>
              </div>

              <div className="game-title-block">
                <div className="game-level-label tabular-nums">Level {activeLevelNum}</div>
                <div className="game-mode-sub">{activeModeDef.name}</div>
              </div>

              <div className={`coins-display tabular-nums ${isGameLight ? 'light-surface' : ''}`}>
                <IconCoin size={20} />
                <span>{save.coins}</span>
              </div>
            </header>

            {activeMode === 'timerush' && (
              <div className="timer-bar-wrap">
                <div className="timer-row tabular-nums">
                  <span>{Math.ceil(timeLeft)}s</span>
                  {comboCount >= 2 && (
                    <span key={comboBadgeKey} className="combo-pop">
                      Combo x{comboCount}!
                    </span>
                  )}
                  <span style={{ opacity: 0.72, fontSize: 12 }}>Moves: {movesCount}</span>
                </div>
                <div className="timer-track">
                  <div
                    className="timer-fill"
                    style={{
                      width: `${Math.min(100, Math.max(0, (timeLeft / Math.max(1, totalTime)) * 100))}%`,
                      background:
                        timeLeft <= 10
                          ? '#FF3B5C'
                          : timeLeft <= 20
                          ? '#FFC83D'
                          : '#2EE59D',
                    }}
                  />
                </div>
              </div>
            )}

            <div className="board-stage">
              <GameBoard
                ref={boardRef}
                mode={activeMode}
                skinId={activeSkinId}
                tubes={tubes}
                revealedMask={revealedMask}
                selectedTube={selectedTube}
                hintMove={hintMove}
                colorBlind={save.settings.colorBlind}
                paused={appPaused || hasBlockingModal}
                onTubeTap={handleTubeTap}
              />
            </div>

            <footer className="action-bar">
              <button
                className={`action-btn ${isGameLight ? 'light-surface' : ''}`}
                disabled={history.length === 0}
                onClick={handleUndo}
              >
                <IconUndo size={20} />
                <span>Undo</span>
                <span className={`action-badge tabular-nums ${undosLeft === 0 && adsEnabled ? 'ad-badge' : ''}`}>
                  {undosLeft > 0 ? undosLeft : adsEnabled ? <IconWatchAd size={12} /> : COIN_PRICES.UNDO_REFILL}
                </span>
              </button>

              <button
                className={`action-btn ${isGameLight ? 'light-surface' : ''}`}
                onClick={() => {
                  soundEngine.playTap();
                  startLevel(activeMode, activeLevelNum);
                }}
              >
                <IconRestart size={20} />
                <span>Restart</span>
              </button>

              <button
                className={`action-btn ${isGameLight ? 'light-surface' : ''}`}
                onClick={handleHint}
              >
                <IconHint size={20} />
                <span>Hint</span>
                <span className={`action-badge tabular-nums ${adsEnabled ? 'ad-badge' : ''}`}>
                  {adsEnabled ? <IconWatchAd size={12} /> : COIN_PRICES.HINT}
                </span>
              </button>

              <button
                className={`action-btn ${isGameLight ? 'light-surface' : ''}`}
                disabled={extraTubeUsed}
                onClick={handleExtraTube}
              >
                <IconTubePlus size={20} />
                <span>+Tube</span>
                {!extraTubeUsed && (
                  <span className={`action-badge tabular-nums ${adsEnabled ? 'ad-badge' : ''}`}>
                    {adsEnabled ? <IconWatchAd size={12} /> : COIN_PRICES.EXTRA_TUBE}
                  </span>
                )}
              </button>

              {activeMode === 'mystery' && (
                <button
                  className={`action-btn ${isGameLight ? 'light-surface' : ''}`}
                  disabled={!hasHiddenMystery}
                  onClick={handleRevealAllMystery}
                >
                  <IconEye size={20} />
                  <span>Reveal</span>
                  {hasHiddenMystery && (
                    <span className={`action-badge tabular-nums ${adsEnabled ? 'ad-badge' : ''}`}>
                      {adsEnabled ? <IconWatchAd size={12} /> : COIN_PRICES.REVEAL_ALL}
                    </span>
                  )}
                </button>
              )}
            </footer>
          </div>
        </main>
      )}

      {/* MODALS & DIALOGS */}
      {winState && (
        <WinModal
          level={winState.level}
          stars={winState.stars}
          coinsEarned={winState.coinsEarned}
          adsEnabled={adsEnabled}
          doubled={winState.doubled}
          onNext={() => void handleWinNext()}
          onDoubleCoins={() => void handleWinDoubleCoins()}
          onReplay={() => {
            soundEngine.playTap();
            startLevel(activeMode, activeLevelNum);
          }}
        />
      )}

      {noMovesOpen && (
        <NoMovesModal
          undosLeft={undosLeft}
          extraTubeUsed={extraTubeUsed}
          adsEnabled={adsEnabled}
          onUndo={handleUndo}
          onGetUndos={handleGetMoreUndos}
          onExtraTube={handleExtraTube}
          onSkip={handleSkipLevel}
          onRestart={() => {
            soundEngine.playTap();
            startLevel(activeMode, activeLevelNum);
          }}
        />
      )}

      {timeUpOpen && (
        <TimeUpModal
          adsEnabled={adsEnabled}
          onAddTime={handleTimeUpAddTime}
          onRetry={() => {
            soundEngine.playTap();
            startLevel(activeMode, activeLevelNum);
          }}
        />
      )}

      {pauseOpen && (
        <PauseModal
          adsEnabled={adsEnabled}
          onResume={() => setPauseOpen(false)}
          onSkip={() => {
            setPauseOpen(false);
            handleSkipLevel();
          }}
          onRestart={() => {
            setPauseOpen(false);
            startLevel(activeMode, activeLevelNum);
          }}
          onSkins={() => {
            setPauseOpen(false);
            setSkinReturnScreen('game');
            setScreen('skins');
          }}
          onQuit={() => {
            setPauseOpen(false);
            clearLevelTimers();
            setScreen('levels');
          }}
        />
      )}

      {dailyOpen && (
        <DailyRewardModal
          available={dailyAvailable}
          adsEnabled={adsEnabled}
          onClaimBase={() => handleClaimDaily(false)}
          onClaimTriple={() => handleClaimDaily(true)}
          onClose={() => setDailyOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={save.settings}
          onToggle={handleToggleSetting}
          onRequestReset={() => setResetConfirmOpen(true)}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {resetConfirmOpen && (
        <ConfirmModal
          title="Reset Progress?"
          message="This will clear all levels, stars, coins, and unlocked skins back to the beginning."
          confirmLabel="Reset Everything"
          danger={true}
          onConfirm={() => {
            const fresh = getDefaultSaveData();
            setSave(fresh);
            setResetConfirmOpen(false);
            setSettingsOpen(false);
            setActiveMode(fresh.lastMode);
            showToast('Progress reset');
          }}
          onCancel={() => setResetConfirmOpen(false)}
        />
      )}

      {exitOpen && (
        <ConfirmModal
          title="Exit game?"
          message={`Do you want to exit ${GAME_NAME}?`}
          confirmLabel="Yes, Exit"
          onConfirm={() => {
            setExitOpen(false);
            window.GameBridge?.exitApp();
          }}
          onCancel={() => setExitOpen(false)}
        />
      )}

      {toastMsg && (
        <div className="toast-wrap" role="status" aria-live="polite">
          <div className="toast-box">{toastMsg}</div>
        </div>
      )}

      <MockAdsOverlay />
    </div>
  );
}
