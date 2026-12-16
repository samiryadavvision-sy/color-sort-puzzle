import React, { useEffect, useRef, useState } from 'react';
import {
  APP_VERSION,
  COIN_PRICES,
  ITEM_COLORS,
  PRIVACY_URL,
  TIME_RUSH_AD_BONUS_SECONDS,
} from '../config';
import {
  resolveMockInterstitial,
  resolveMockRewarded,
  subscribeMockAds,
  type MockAdOverlayState,
} from '../bridge';
import type { GameSettings } from '../types';
import {
  IconClose,
  IconCoin,
  IconGift,
  IconPlay,
  IconRestart,
  IconSkip,
  IconStar,
  IconTubePlus,
  IconUndo,
  IconWatchAd,
} from './Icons';

export const MockAdsOverlay: React.FC = () => {
  const [state, setState] = useState<MockAdOverlayState>({
    bannerVisible: false,
    interstitialOpen: false,
    rewardedOpen: false,
  });
  const [interSec, setInterSec] = useState(2);
  const [rewardSec, setRewardSec] = useState(3);

  useEffect(() => subscribeMockAds(setState), []);

  useEffect(() => {
    if (!state.interstitialOpen) return;
    setInterSec(2);
    const id = window.setInterval(() => {
      setInterSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.interstitialOpen]);

  useEffect(() => {
    if (!state.rewardedOpen) return;
    setRewardSec(3);
    const id = window.setInterval(() => {
      setRewardSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.rewardedOpen]);

  return (
    <>
      {state.bannerVisible && (
        <div className="mock-banner" role="region" aria-label="Test Banner Ad">
          Test Banner Ad
        </div>
      )}

      {state.interstitialOpen && (
        <div className="mock-ad-fullscreen" role="dialog" aria-modal="true">
          <div style={{ fontSize: 13, opacity: 0.65, letterSpacing: '0.08em', fontWeight: 800 }}>
            PREVIEW BRIDGE
          </div>
          <h2 style={{ margin: 0, fontSize: 28, fontWeight: 900 }}>Test Interstitial Ad</h2>
          <p style={{ margin: 0, opacity: 0.75, maxWidth: 280 }}>
            Simulates a full-screen AdMob interstitial between levels.
          </p>
          <button
            className="btn-primary"
            disabled={interSec > 0}
            onClick={() => resolveMockInterstitial()}
          >
            {interSec > 0 ? `Close in ${interSec}s` : 'Close Ad'}
          </button>
        </div>
      )}

      {state.rewardedOpen && (
        <div className="mock-ad-fullscreen" role="dialog" aria-modal="true">
          <div style={{ fontSize: 13, opacity: 0.65, letterSpacing: '0.08em', fontWeight: 800 }}>
            PREVIEW BRIDGE
          </div>
          <h2 style={{ margin: 0, fontSize: 28, fontWeight: 900 }}>Test Rewarded Ad</h2>
          <p style={{ margin: 0, opacity: 0.75, maxWidth: 290 }}>
            {rewardSec > 0
              ? `Watch for ${rewardSec}s to earn your reward.`
              : 'Reward ready! Claim it below.'}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 260 }}>
            <button
              className="btn-primary"
              disabled={rewardSec > 0}
              onClick={() => resolveMockRewarded(true)}
            >
              {rewardSec > 0 ? `Reward in ${rewardSec}s` : 'Claim Reward'}
            </button>
            {rewardSec > 0 && (
              <button className="btn-secondary" onClick={() => resolveMockRewarded(false)}>
                Close Early (No Reward)
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
};

interface WinModalProps {
  level: number;
  stars: number;
  coinsEarned: number;
  adsEnabled: boolean;
  doubled: boolean;
  onNext: () => void;
  onDoubleCoins: () => void;
  onReplay: () => void;
}

export const WinModal: React.FC<WinModalProps> = ({
  level,
  stars,
  coinsEarned,
  adsEnabled,
  doubled,
  onNext,
  onDoubleCoins,
  onReplay,
}) => {
  const confettiRef = useRef<HTMLCanvasElement | null>(null);
  const [litStars, setLitStars] = useState(0);
  const [displayCoins, setDisplayCoins] = useState(0);

  useEffect(() => {
    setLitStars(0);
    const timers: number[] = [];
    for (let s = 1; s <= stars; s++) {
      timers.push(window.setTimeout(() => setLitStars(s), 180 * s));
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [stars]);

  useEffect(() => {
    let frame = 0;
    const target = coinsEarned;
    const duration = 520;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setDisplayCoins(Math.round(target * p));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [coinsEarned]);

  useEffect(() => {
    const canvas = confettiRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const pieces = Array.from({ length: 75 }, (_, i) => ({
      x: w * 0.5 + (Math.random() - 0.5) * 90,
      y: h * 0.36,
      vx: (Math.random() - 0.5) * 11,
      vy: -Math.random() * 11 - 3,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      w: 7 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      color: ITEM_COLORS[i % ITEM_COLORS.length].hex,
    }));

    let raf = 0;
    const loop = () => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        let alive = false;
        for (const p of pieces) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.26;
          p.vx *= 0.99;
          p.rot += p.vrot;
          if (p.y < h + 30) {
            alive = true;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
            ctx.restore();
          }
        }
        if (alive) raf = requestAnimationFrame(loop);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      <canvas ref={confettiRef} className="win-confetti-canvas" />
      <div className="modal-backdrop" role="dialog" aria-modal="true">
        <div className="modal-card">
          <div style={{ fontSize: 13, fontWeight: 800, color: '#2EE59D', letterSpacing: '0.06em' }}>
            LEVEL {level}
          </div>
          <h2 className="modal-title" style={{ fontSize: 28, color: '#FFE066' }}>
            LEVEL COMPLETE!
          </h2>

          <div className="win-stars">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className={`win-star-slot ${idx <= litStars ? 'lit' : ''}`}>
                <IconStar size={idx === 2 ? 54 : 44} filled={idx <= stars} />
              </div>
            ))}
          </div>

          <div className="win-coins-box tabular-nums">
            <IconCoin size={28} />
            <span>+{displayCoins}</span>
          </div>

          <div className="modal-actions">
            <button className="btn-primary" style={{ width: '100%' }} onClick={onNext}>
              <span>NEXT</span>
              <IconPlay size={20} />
            </button>

            {adsEnabled && !doubled && (
              <button className="btn-accent" style={{ width: '100%' }} onClick={onDoubleCoins}>
                <IconWatchAd size={20} />
                <span>x2 Coins</span>
              </button>
            )}

            <button className="btn-secondary" style={{ width: '100%' }} onClick={onReplay}>
              <IconRestart size={18} />
              <span>Replay</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

interface NoMovesModalProps {
  undosLeft: number;
  extraTubeUsed: boolean;
  adsEnabled: boolean;
  onUndo: () => void;
  onGetUndos: () => void;
  onExtraTube: () => void;
  onSkip: () => void;
  onRestart: () => void;
}

export const NoMovesModal: React.FC<NoMovesModalProps> = ({
  undosLeft,
  extraTubeUsed,
  adsEnabled,
  onUndo,
  onGetUndos,
  onExtraTube,
  onSkip,
  onRestart,
}) => (
  <div className="modal-backdrop" role="dialog" aria-modal="true">
    <div className="modal-card">
      <h2 className="modal-title">No Moves Left!</h2>
      <p className="modal-body-text">
        You ran out of valid moves. Undo a step, add an extra tube, or restart.
      </p>
      <div className="modal-actions">
        {undosLeft > 0 ? (
          <button className="btn-primary" style={{ width: '100%' }} onClick={onUndo}>
            <IconUndo size={20} />
            <span>Undo ({undosLeft} left)</span>
          </button>
        ) : (
          <button className="btn-accent" style={{ width: '100%' }} onClick={onGetUndos}>
            {adsEnabled ? <IconWatchAd size={18} /> : <IconCoin size={18} />}
            <span>{adsEnabled ? 'Watch Ad: +5 Undos' : `+5 Undos (${COIN_PRICES.UNDO_REFILL})`}</span>
          </button>
        )}

        {!extraTubeUsed && (
          <button className="btn-primary" style={{ width: '100%' }} onClick={onExtraTube}>
            {adsEnabled ? <IconWatchAd size={18} /> : <IconTubePlus size={18} />}
            <span>{adsEnabled ? 'Watch Ad: +1 Tube' : `+1 Tube (${COIN_PRICES.EXTRA_TUBE})`}</span>
          </button>
        )}

        <button className="btn-secondary" style={{ width: '100%' }} onClick={onSkip}>
          {adsEnabled ? <IconWatchAd size={18} /> : <IconSkip size={18} />}
          <span>{adsEnabled ? 'Watch Ad: Skip Level' : `Skip Level (${COIN_PRICES.SKIP_LEVEL})`}</span>
        </button>

        <button className="btn-secondary" style={{ width: '100%' }} onClick={onRestart}>
          <IconRestart size={18} />
          <span>Restart</span>
        </button>
      </div>
    </div>
  </div>
);

interface TimeUpModalProps {
  adsEnabled: boolean;
  onAddTime: () => void;
  onRetry: () => void;
}

export const TimeUpModal: React.FC<TimeUpModalProps> = ({ adsEnabled, onAddTime, onRetry }) => (
  <div className="modal-backdrop" role="dialog" aria-modal="true">
    <div className="modal-card">
      <h2 className="modal-title" style={{ color: '#FF3B5C' }}>
        Time&apos;s Up!
      </h2>
      <p className="modal-body-text">
        Add +{TIME_RUSH_AD_BONUS_SECONDS} seconds to finish the board or retry from the start.
      </p>
      <div className="modal-actions">
        <button className="btn-primary" style={{ width: '100%' }} onClick={onAddTime}>
          {adsEnabled ? <IconWatchAd size={20} /> : <IconCoin size={20} />}
          <span>
            {adsEnabled
              ? `Watch Ad: +${TIME_RUSH_AD_BONUS_SECONDS}s`
              : `+${TIME_RUSH_AD_BONUS_SECONDS}s (${COIN_PRICES.TIME_RUSH_EXTRA_SEC})`}
          </span>
        </button>
        <button className="btn-secondary" style={{ width: '100%' }} onClick={onRetry}>
          <IconRestart size={18} />
          <span>Retry</span>
        </button>
      </div>
    </div>
  </div>
);

interface PauseModalProps {
  adsEnabled: boolean;
  onResume: () => void;
  onSkip: () => void;
  onRestart: () => void;
  onSkins: () => void;
  onQuit: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  adsEnabled,
  onResume,
  onSkip,
  onRestart,
  onSkins,
  onQuit,
}) => (
  <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onResume}>
    <div className="modal-card" onClick={(e) => e.stopPropagation()}>
      <h2 className="modal-title">Game Paused</h2>
      <div className="modal-actions">
        <button className="btn-primary" style={{ width: '100%' }} onClick={onResume}>
          <IconPlay size={20} />
          <span>Resume</span>
        </button>
        <button className="btn-accent" style={{ width: '100%' }} onClick={onSkip}>
          {adsEnabled ? <IconWatchAd size={18} /> : <IconSkip size={18} />}
          <span>{adsEnabled ? 'Watch Ad: Skip Level' : `Skip Level (${COIN_PRICES.SKIP_LEVEL})`}</span>
        </button>
        <button className="btn-secondary" style={{ width: '100%' }} onClick={onSkins}>
          <span>Change Skin</span>
        </button>
        <button className="btn-secondary" style={{ width: '100%' }} onClick={onRestart}>
          <IconRestart size={18} />
          <span>Restart Level</span>
        </button>
        <button className="btn-secondary" style={{ width: '100%' }} onClick={onQuit}>
          <span>Back to Levels</span>
        </button>
      </div>
    </div>
  </div>
);

interface DailyRewardModalProps {
  available: boolean;
  adsEnabled: boolean;
  onClaimBase: () => void;
  onClaimTriple: () => void;
  onClose: () => void;
}

export const DailyRewardModal: React.FC<DailyRewardModalProps> = ({
  available,
  adsEnabled,
  onClaimBase,
  onClaimTriple,
  onClose,
}) => (
  <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
    <div className="modal-card" onClick={(e) => e.stopPropagation()}>
      <div
        style={{
          width: 68,
          height: 68,
          borderRadius: 22,
          background: 'rgba(255, 200, 61, 0.16)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <IconGift size={38} />
      </div>
      <h2 className="modal-title">Daily Reward</h2>
      {available ? (
        <>
          <p className="modal-body-text">
            Claim your daily bonus of {COIN_PRICES.DAILY_REWARD_COINS} coins!
          </p>
          <div className="win-coins-box tabular-nums">
            <IconCoin size={26} />
            <span>+{COIN_PRICES.DAILY_REWARD_COINS}</span>
          </div>
          <div className="modal-actions">
            <button className="btn-primary" style={{ width: '100%' }} onClick={onClaimBase}>
              <span>Claim +{COIN_PRICES.DAILY_REWARD_COINS}</span>
            </button>
            {adsEnabled && (
              <button className="btn-accent" style={{ width: '100%' }} onClick={onClaimTriple}>
                <IconWatchAd size={18} />
                <span>x3 (+{COIN_PRICES.DAILY_REWARD_COINS * 3} Coins)</span>
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="modal-body-text">
            Today&apos;s reward has already been claimed. Come back tomorrow!
          </p>
          <div className="modal-actions">
            <button className="btn-secondary" style={{ width: '100%' }} onClick={onClose}>
              <span>Close</span>
            </button>
          </div>
        </>
      )}
    </div>
  </div>
);

interface SettingsModalProps {
  settings: GameSettings;
  onToggle: (key: keyof GameSettings) => void;
  onRequestReset: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onToggle,
  onRequestReset,
  onClose,
}) => {
  const rows: Array<{ key: keyof GameSettings; label: string }> = [
    { key: 'sound', label: 'Sound Effects' },
    { key: 'music', label: 'Background Music' },
    { key: 'vibration', label: 'Vibration' },
    { key: 'colorBlind', label: 'Color-Blind Symbols' },
  ];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h2 className="modal-title" style={{ fontSize: 22 }}>
            Settings
          </h2>
          <button className="icon-btn" aria-label="Close Settings" onClick={onClose}>
            <IconClose size={20} />
          </button>
        </div>

        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rows.map((r) => {
            const on = settings[r.key];
            return (
              <div key={r.key} className="setting-row">
                <span className="setting-label">{r.label}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={r.label}
                  className={`toggle-switch ${on ? 'on' : ''}`}
                  onClick={() => onToggle(r.key)}
                >
                  <div className="toggle-knob" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="modal-actions">
          <button className="btn-danger" style={{ width: '100%' }} onClick={onRequestReset}>
            Reset Progress
          </button>
          <a
            href={PRIVACY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
            style={{ width: '100%', textDecoration: 'none' }}
          >
            Privacy Policy
          </a>
        </div>

        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', fontWeight: 700 }}>
          Version {APP_VERSION}
        </div>
      </div>
    </div>
  );
};

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  confirmLabel,
  danger = false,
  onConfirm,
  onCancel,
}) => (
  <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onCancel}>
    <div className="modal-card" onClick={(e) => e.stopPropagation()}>
      <h2 className="modal-title">{title}</h2>
      <p className="modal-body-text">{message}</p>
      <div className="modal-actions">
        <button
          className={danger ? 'btn-danger' : 'btn-primary'}
          style={{ width: '100%' }}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
        <button className="btn-secondary" style={{ width: '100%' }} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  </div>
);
