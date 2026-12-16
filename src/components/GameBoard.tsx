import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { ITEM_COLORS, TUBE_CAPACITY } from '../config';
import { isTubeComplete } from '../engine/solver';
import type { GameModeId } from '../types';
import {
  drawBallItem,
  drawLiquidLayer,
  drawSkinBackground,
  drawTubeContainer,
  type TubeGeometry,
} from '../canvas/skinRenderer';

export interface GameBoardHandle {
  animateBallMove: (
    fromTube: number,
    fromSlot: number,
    toTube: number,
    toSlot: number,
    colorIdx: number
  ) => void;
  animateWaterPour: (
    fromTube: number,
    fromStartLen: number,
    toTube: number,
    toStartLen: number,
    count: number,
    colorIdx: number
  ) => void;
  animateInvalidShake: (tubeIndex: number) => void;
  animateRevealFlip: (tubeIndex: number, slotIndex: number) => void;
  animateTubeComplete: (tubeIndex: number) => void;
}

interface GameBoardProps {
  mode: GameModeId;
  skinId: string;
  tubes: number[][];
  revealedMask: boolean[][];
  selectedTube: number | null;
  hintMove: [number, number] | null;
  colorBlind: boolean;
  paused: boolean;
  onTubeTap: (tubeIndex: number) => void;
}

interface FlyingBall {
  fromTube: number;
  fromSlot: number;
  toTube: number;
  toSlot: number;
  colorIdx: number;
  startTime: number;
  duration: number;
}

interface WaterPourAnim {
  fromTube: number;
  fromStartLen: number;
  toTube: number;
  toStartLen: number;
  count: number;
  colorIdx: number;
  startTime: number;
  duration: number;
}

interface ShakeAnim {
  tubeIndex: number;
  startTime: number;
  duration: number;
}

interface FlipAnim {
  tubeIndex: number;
  slotIndex: number;
  startTime: number;
  duration: number;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function computeLayout(width: number, height: number, tubeCount: number): TubeGeometry[] {
  const twoRows = tubeCount > 6;
  const topCount = twoRows ? Math.ceil(tubeCount / 2) : tubeCount;
  const bottomCount = twoRows ? tubeCount - topCount : 0;
  const maxCols = Math.max(topCount, bottomCount);

  const horizPad = 16;
  const topLiftSpace = twoRows ? 40 : 48;
  const bottomPad = 18;
  const rowGap = twoRows ? 36 : 0;

  const availW = Math.max(240, width - horizPad * 2);
  const availH = Math.max(180, height - topLiftSpace - bottomPad - rowGap);

  const maxWByCols = availW / (maxCols * 1.28);
  const maxHByRows = twoRows ? availH / 2 : availH;
  const maxWByHeight = maxHByRows / 3.25;

  const tubeW = Math.max(36, Math.min(68, maxWByCols, maxWByHeight));
  const tubeH = tubeW * 3.15;
  const gapX = Math.min(26, Math.max(8, (availW - maxCols * tubeW) / Math.max(1, maxCols)));

  const slotH = (tubeH - 14) / TUBE_CAPACITY;
  const ballR = Math.min(tubeW * 0.4, slotH * 0.46);

  const geoms: TubeGeometry[] = [];
  const rows = twoRows ? [topCount, bottomCount] : [topCount];
  const totalBlockH = rows.length * tubeH + (rows.length - 1) * rowGap;
  const startY = topLiftSpace + Math.max(0, (height - topLiftSpace - bottomPad - totalBlockH) * 0.5);

  let idx = 0;
  for (let r = 0; r < rows.length; r++) {
    const count = rows[r];
    const rowW = count * tubeW + (count - 1) * gapX;
    const startX = (width - rowW) * 0.5;
    const y = startY + r * (tubeH + rowGap);

    for (let c = 0; c < count; c++) {
      const x = startX + c * (tubeW + gapX);
      geoms.push({
        x,
        y,
        w: tubeW,
        h: tubeH,
        cx: x + tubeW * 0.5,
        rimH: 8,
        slotH,
        ballR,
      });
      idx++;
      if (idx >= tubeCount) break;
    }
  }
  return geoms;
}

export const GameBoard = forwardRef<GameBoardHandle, GameBoardProps>(function GameBoard(
  { mode, skinId, tubes, revealedMask, selectedTube, hintMove, colorBlind, paused, onTubeTap },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const geomsRef = useRef<TubeGeometry[]>([]);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 360, h: 480 });

  const stateRef = useRef({
    mode,
    skinId,
    tubes,
    revealedMask,
    selectedTube,
    hintMove,
    colorBlind,
    paused,
  });
  stateRef.current = {
    mode,
    skinId,
    tubes,
    revealedMask,
    selectedTube,
    hintMove,
    colorBlind,
    paused,
  };

  const selectAnimRef = useRef<{ tube: number | null; startTime: number }>({
    tube: null,
    startTime: 0,
  });
  const flyingBallsRef = useRef<FlyingBall[]>([]);
  const waterPourRef = useRef<WaterPourAnim | null>(null);
  const shakesRef = useRef<ShakeAnim[]>([]);
  const flipsRef = useRef<FlipAnim[]>([]);
  const particlesRef = useRef<SparkleParticle[]>([]);

  useEffect(() => {
    if (selectAnimRef.current.tube !== selectedTube) {
      selectAnimRef.current = { tube: selectedTube, startTime: performance.now() };
    }
  }, [selectedTube]);

  useImperativeHandle(ref, () => ({
    animateBallMove(fromTube, fromSlot, toTube, toSlot, colorIdx) {
      flyingBallsRef.current.push({
        fromTube,
        fromSlot,
        toTube,
        toSlot,
        colorIdx,
        startTime: performance.now(),
        duration: 240,
      });
    },
    animateWaterPour(fromTube, fromStartLen, toTube, toStartLen, count, colorIdx) {
      waterPourRef.current = {
        fromTube,
        fromStartLen,
        toTube,
        toStartLen,
        count,
        colorIdx,
        startTime: performance.now(),
        duration: 460,
      };
    },
    animateInvalidShake(tubeIndex) {
      shakesRef.current.push({
        tubeIndex,
        startTime: performance.now(),
        duration: 280,
      });
    },
    animateRevealFlip(tubeIndex, slotIndex) {
      flipsRef.current.push({
        tubeIndex,
        slotIndex,
        startTime: performance.now(),
        duration: 260,
      });
    },
    animateTubeComplete(tubeIndex) {
      const geom = geomsRef.current[tubeIndex];
      if (!geom) return;
      const palette = ['#FFE066', '#2EE59D', '#22D3EE', '#F472B6', '#FFFFFF'];
      for (let i = 0; i < 22; i++) {
        const angle = (Math.PI * 2 * i) / 22 + Math.random() * 0.3;
        const speed = 1.4 + Math.random() * 3.4;
        particlesRef.current.push({
          x: geom.cx + (Math.random() - 0.5) * geom.w * 0.6,
          y: geom.y + 4,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.8,
          color: palette[i % palette.length],
          size: 2.5 + Math.random() * 3,
          life: 0,
          maxLife: 34 + Math.random() * 16,
        });
      }
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const updateSize = () => {
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      sizeRef.current = { w, h };
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(parent);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsedSec = 0;

    const slotCenterY = (g: TubeGeometry, slotIdx: number): number => {
      const baseBottom = g.y + g.h - 10;
      return baseBottom - g.slotH * (slotIdx + 0.5);
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (!stateRef.current.paused) {
        elapsedSec += dt;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        const { w, h } = sizeRef.current;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const st = stateRef.current;
        const geoms = computeLayout(w, h, st.tubes.length);
        geomsRef.current = geoms;

        drawSkinBackground(ctx, w, h, st.mode, st.skinId, elapsedSec);

        // Clean expired animations
        flyingBallsRef.current = flyingBallsRef.current.filter(
          (b) => now - b.startTime < b.duration
        );
        shakesRef.current = shakesRef.current.filter((s) => now - s.startTime < s.duration);
        flipsRef.current = flipsRef.current.filter((f) => now - f.startTime < f.duration);
        if (waterPourRef.current && now - waterPourRef.current.startTime >= waterPourRef.current.duration) {
          waterPourRef.current = null;
        }

        const pour = waterPourRef.current;
        const pourProg = pour ? Math.min(1, (now - pour.startTime) / pour.duration) : 0;

        // Track hidden slots currently in flight so we don't double-draw them
        const hiddenInFlight = new Set<string>();
        for (const fb of flyingBallsRef.current) {
          hiddenInFlight.add(`${fb.toTube}:${fb.toSlot}`);
        }

        // Draw all stationary tubes (and skip pouring source tube to draw it elevated later)
        for (let i = 0; i < st.tubes.length; i++) {
          if (pour && pour.fromTube === i) continue;

          const baseGeom = geoms[i];
          if (!baseGeom) continue;

          // Shake offset
          let shakeX = 0;
          for (const sh of shakesRef.current) {
            if (sh.tubeIndex === i) {
              const p = (now - sh.startTime) / sh.duration;
              shakeX += Math.sin(p * Math.PI * 6) * 7 * (1 - p);
            }
          }

          // Water sort bottle slight lift when selected
          let liftY = 0;
          if (st.mode === 'water' && st.selectedTube === i) {
            const p = Math.min(1, (now - selectAnimRef.current.startTime) / 160);
            liftY = -14 * easeOutBack(p);
          }

          const g: TubeGeometry = {
            ...baseGeom,
            x: baseGeom.x + shakeX,
            y: baseGeom.y + liftY,
            cx: baseGeom.cx + shakeX,
          };

          const tubeItems = st.tubes[i];
          const complete = isTubeComplete(tubeItems);
          const isSelected = st.selectedTube === i;
          const isHintSrc = st.hintMove?.[0] === i;
          const isHintDst = st.hintMove?.[1] === i;

          drawTubeContainer(ctx, g, st.skinId, isSelected, complete, isHintSrc, isHintDst, elapsedSec, () => {
            if (st.mode === 'water') {
              // Liquid mode rendering
              const innerX = g.x + 3;
              const innerW = g.w - 6;
              const baseBottom = g.y + g.h - 4;
              const layerH = (g.h - 18) / TUBE_CAPACITY;

              // Determine visible liquid height if this tube is pour target
              let visibleLen = tubeItems.length;
              let extraWobble = 0;
              if (pour && pour.toTube === i) {
                if (pourProg < 0.25) {
                  visibleLen = pour.toStartLen;
                } else if (pourProg < 0.72) {
                  const fillT = (pourProg - 0.25) / 0.47;
                  visibleLen = pour.toStartLen + pour.count * fillT;
                  extraWobble = 2.8;
                } else {
                  visibleLen = tubeItems.length;
                  extraWobble = 2.5 * (1 - (pourProg - 0.72) / 0.28);
                }
              }

              const fullCount = Math.floor(visibleLen);
              const frac = visibleLen - fullCount;
              const drawCount = frac > 0.01 ? fullCount + 1 : fullCount;

              for (let s = 0; s < drawCount && s < tubeItems.length; s++) {
                const isPartialTop = s === fullCount && frac > 0.01;
                const hLayer = isPartialTop ? layerH * frac : layerH;
                const yTop = baseBottom - (s * layerH + hLayer);
                const isTopSurface = s === drawCount - 1;
                drawLiquidLayer(
                  ctx,
                  tubeItems[s],
                  innerX,
                  yTop,
                  innerW,
                  hLayer,
                  isTopSurface,
                  st.skinId,
                  st.colorBlind,
                  elapsedSec,
                  extraWobble
                );
              }
            } else {
              // Ball / Gem / Orb / Coin mode rendering
              for (let s = 0; s < tubeItems.length; s++) {
                if (hiddenInFlight.has(`${i}:${s}`)) continue;

                // Selected top ball lifts out of tube (drawn outside clip below)
                if (isSelected && s === tubeItems.length - 1) continue;

                const cy = slotCenterY(g, s);
                const isRevealed = st.mode !== 'mystery' || (st.revealedMask[i]?.[s] ?? true);

                let flipScale = 1;
                for (const fl of flipsRef.current) {
                  if (fl.tubeIndex === i && fl.slotIndex === s) {
                    const p = (now - fl.startTime) / fl.duration;
                    flipScale = Math.abs(Math.cos(p * Math.PI));
                  }
                }

                drawBallItem(
                  ctx,
                  tubeItems[s],
                  g.cx,
                  cy,
                  g.ballR,
                  st.skinId,
                  st.colorBlind,
                  !isRevealed,
                  flipScale,
                  elapsedSec
                );
              }
            }
          });

          // Draw lifted selected ball above tube for non-water modes
          if (st.mode !== 'water' && isSelected && tubeItems.length > 0) {
            const topIdx = tubeItems.length - 1;
            if (!hiddenInFlight.has(`${i}:${topIdx}`)) {
              const p = Math.min(1, (now - selectAnimRef.current.startTime) / 180);
              const liftOffset = easeOutBack(p) * (g.ballR * 1.45 + 14);
              const bob = Math.sin(elapsedSec * 5.2) * 2.5;
              const ballY = g.y - liftOffset + bob;
              const isRevealed = st.mode !== 'mystery' || (st.revealedMask[i]?.[topIdx] ?? true);
              drawBallItem(
                ctx,
                tubeItems[topIdx],
                g.cx,
                ballY,
                g.ballR,
                st.skinId,
                st.colorBlind,
                !isRevealed,
                1,
                elapsedSec
              );
            }
          }
        }

        // Draw Water Sort pouring source bottle + stream
        if (pour && geoms[pour.fromTube] && geoms[pour.toTube]) {
          const srcG = geoms[pour.fromTube];
          const dstG = geoms[pour.toTube];
          const dir = srcG.cx <= dstG.cx ? 1 : -1;
          const targetPivotX = dstG.cx - dir * (dstG.w * 0.65 + srcG.h * 0.25);
          const targetPivotY = dstG.y - srcG.w * 0.85;

          let moveT = 0;
          let tiltAngle = 0;
          if (pourProg < 0.25) {
            moveT = easeInOutCubic(pourProg / 0.25);
            tiltAngle = dir * 0.82 * moveT;
          } else if (pourProg < 0.72) {
            moveT = 1;
            tiltAngle = dir * 0.82;
          } else {
            moveT = 1 - easeInOutCubic((pourProg - 0.72) / 0.28);
            tiltAngle = dir * 0.82 * moveT;
          }

          const curCx = srcG.cx + (targetPivotX - srcG.cx) * moveT;
          const curY = srcG.y + (targetPivotY - srcG.y) * moveT;

          // Pour stream during 0.25..0.72
          if (pourProg >= 0.24 && pourProg <= 0.74) {
            const spec = ITEM_COLORS[pour.colorIdx % ITEM_COLORS.length];
            const streamStartX = curCx + Math.sin(tiltAngle) * (srcG.h * 0.45);
            const streamStartY = curY - 4;
            const dstLiquidY =
              dstG.y +
              dstG.h -
              4 -
              ((dstG.h - 18) / TUBE_CAPACITY) *
                (pour.toStartLen + pour.count * Math.min(1, Math.max(0, (pourProg - 0.25) / 0.47)));

            ctx.save();
            ctx.strokeStyle = spec.hex;
            ctx.lineWidth = Math.max(5, srcG.w * 0.14);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(streamStartX, streamStartY);
            ctx.quadraticCurveTo(
              (streamStartX + dstG.cx) * 0.5,
              streamStartY + 24,
              dstG.cx,
              dstLiquidY
            );
            ctx.stroke();

            ctx.strokeStyle = spec.lightHex;
            ctx.lineWidth = Math.max(2, srcG.w * 0.05);
            ctx.stroke();
            ctx.restore();
          }

          // Draw tilted bottle
          ctx.save();
          ctx.translate(curCx, curY + srcG.h * 0.5);
          ctx.rotate(tiltAngle);
          const localGeom: TubeGeometry = {
            ...srcG,
            x: -srcG.w * 0.5,
            y: -srcG.h * 0.5,
            cx: 0,
          };
          const srcItems = st.tubes[pour.fromTube];
          let srcVisibleLen = srcItems.length;
          if (pourProg < 0.25) {
            srcVisibleLen = pour.fromStartLen;
          } else if (pourProg < 0.72) {
            const drainT = (pourProg - 0.25) / 0.47;
            srcVisibleLen = pour.fromStartLen - pour.count * drainT;
          }

          drawTubeContainer(ctx, localGeom, st.skinId, false, false, false, false, elapsedSec, () => {
            const innerX = localGeom.x + 3;
            const innerW = localGeom.w - 6;
            const baseBottom = localGeom.y + localGeom.h - 4;
            const layerH = (localGeom.h - 18) / TUBE_CAPACITY;

            const fullCount = Math.floor(srcVisibleLen);
            const frac = srcVisibleLen - fullCount;
            const drawCount = frac > 0.01 ? fullCount + 1 : fullCount;

            for (let s = 0; s < drawCount; s++) {
              const colorAtSlot =
                s < srcItems.length ? srcItems[s] : pour.colorIdx;
              const isPartialTop = s === fullCount && frac > 0.01;
              const hLayer = isPartialTop ? layerH * frac : layerH;
              const yTop = baseBottom - (s * layerH + hLayer);
              drawLiquidLayer(
                ctx,
                colorAtSlot,
                innerX,
                yTop,
                innerW,
                hLayer,
                s === drawCount - 1,
                st.skinId,
                st.colorBlind,
                elapsedSec,
                1.5
              );
            }
          });
          ctx.restore();
        }

        // Draw Flying Balls (parabolic arc)
        for (const fb of flyingBallsRef.current) {
          const srcG = geoms[fb.fromTube];
          const dstG = geoms[fb.toTube];
          if (!srcG || !dstG) continue;
          const p = Math.min(1, (now - fb.startTime) / fb.duration);
          const t = easeInOutCubic(p);

          const startX = srcG.cx;
          const startY = srcG.y - srcG.ballR * 1.45 - 12;
          const endX = dstG.cx;
          const endY = slotCenterY(dstG, fb.toSlot);

          const arcPeakY = Math.min(srcG.y, dstG.y) - srcG.ballR * 2.5 - 26;
          const inv = 1 - t;
          const midX = (startX + endX) * 0.5;
          const bx = inv * inv * startX + 2 * inv * t * midX + t * t * endX;
          const by = inv * inv * startY + 2 * inv * t * arcPeakY + t * t * endY;

          drawBallItem(
            ctx,
            fb.colorIdx,
            bx,
            by,
            srcG.ballR,
            st.skinId,
            st.colorBlind,
            false,
            1,
            elapsedSec
          );
        }

        // Draw Hint Arrow
        if (st.hintMove && geoms[st.hintMove[0]] && geoms[st.hintMove[1]]) {
          const gFrom = geoms[st.hintMove[0]];
          const gTo = geoms[st.hintMove[1]];
          const pulse = 0.65 + 0.35 * Math.sin(elapsedSec * 6.5);

          ctx.save();
          ctx.strokeStyle = `rgba(255, 214, 10, ${pulse.toFixed(2)})`;
          ctx.fillStyle = `rgba(255, 214, 10, ${pulse.toFixed(2)})`;
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -elapsedSec * 36;

          const x1 = gFrom.cx;
          const y1 = gFrom.y - 16;
          const x2 = gTo.cx;
          const y2 = gTo.y - 16;
          const ctrlX = (x1 + x2) * 0.5;
          const ctrlY = Math.min(y1, y2) - 42;

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
          ctx.stroke();

          // Arrowhead pointing to target
          ctx.setLineDash([]);
          const angle = Math.atan2(y2 - ctrlY, x2 - ctrlX);
          const headLen = 12;
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - headLen * Math.cos(angle - 0.5), y2 - headLen * Math.sin(angle - 0.5));
          ctx.lineTo(x2 - headLen * Math.cos(angle + 0.5), y2 - headLen * Math.sin(angle + 0.5));
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Draw Sparkle Particles
        const nextParticles: SparkleParticle[] = [];
        for (const pt of particlesRef.current) {
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.vy += 0.14;
          pt.life += 1;
          if (pt.life < pt.maxLife) {
            const alpha = 1 - pt.life / pt.maxLife;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            nextParticles.push(pt);
          }
        }
        particlesRef.current = nextParticles;
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const geoms = geomsRef.current;
    let bestIdx = -1;
    let bestDist = Infinity;

    for (let i = 0; i < geoms.length; i++) {
      const g = geoms[i];
      const hitPadX = Math.max(10, (48 - g.w) * 0.5);
      const hitLeft = g.x - hitPadX;
      const hitRight = g.x + g.w + hitPadX;
      const hitTop = g.y - 38;
      const hitBottom = g.y + g.h + 18;

      if (px >= hitLeft && px <= hitRight && py >= hitTop && py <= hitBottom) {
        const d = Math.hypot(px - g.cx, py - (g.y + g.h * 0.5));
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
    }

    if (bestIdx !== -1) {
      onTubeTap(bestIdx);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      className="board-canvas"
      onPointerDown={handlePointerDown}
    />
  );
});
