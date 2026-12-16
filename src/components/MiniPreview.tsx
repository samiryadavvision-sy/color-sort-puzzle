import React, { useEffect, useRef } from 'react';
import { TUBE_CAPACITY } from '../config';
import type { GameModeId } from '../types';
import {
  drawBallItem,
  drawLiquidLayer,
  drawSkinBackground,
  drawTubeContainer,
  type TubeGeometry,
} from '../canvas/skinRenderer';

interface MiniPreviewProps {
  mode: GameModeId;
  skinId: string;
  showBackground?: boolean;
  animated?: boolean;
  height?: number;
}

const SAMPLE_TUBES: number[][] = [
  [0, 2, 1, 0],
  [2, 0, 2, 1],
  [1, 1, 2, 0],
];

export const MiniPreview: React.FC<MiniPreviewProps> = ({
  mode,
  skinId,
  showBackground = false,
  animated = true,
  height = 68,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(80, Math.floor(rect.width));
      const h = Math.max(48, Math.floor(rect.height || height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);

    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      const timeSec = (now - start) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const ctx = canvas.getContext('2d');
      if (ctx && w > 0 && h > 0) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        if (showBackground) {
          drawSkinBackground(ctx, w, h, mode, skinId, timeSec);
        }

        const count = 3;
        const tubeH = Math.min(h * 0.72, 108);
        const tubeW = Math.min(tubeH / 3.0, w / 4.4);
        const gap = tubeW * 0.45;
        const totalW = count * tubeW + (count - 1) * gap;
        const startX = (w - totalW) * 0.5;
        const baseY = (h - tubeH) * 0.56;

        for (let i = 0; i < count; i++) {
          const bounce = animated ? Math.sin(timeSec * 2.2 + i * 1.1) * 2.5 : 0;
          const x = startX + i * (tubeW + gap);
          const y = baseY + bounce;
          const slotH = (tubeH - 10) / TUBE_CAPACITY;
          const ballR = Math.min(tubeW * 0.39, slotH * 0.45);
          const g: TubeGeometry = {
            x,
            y,
            w: tubeW,
            h: tubeH,
            cx: x + tubeW * 0.5,
            rimH: 6,
            slotH,
            ballR,
          };

          const items = SAMPLE_TUBES[i];
          drawTubeContainer(ctx, g, skinId, false, false, false, false, timeSec, () => {
            if (mode === 'water') {
              const innerX = g.x + 2;
              const innerW = g.w - 4;
              const baseBottom = g.y + g.h - 3;
              const layerH = (g.h - 14) / TUBE_CAPACITY;
              for (let s = 0; s < items.length; s++) {
                const yTop = baseBottom - (s + 1) * layerH;
                drawLiquidLayer(
                  ctx,
                  items[s],
                  innerX,
                  yTop,
                  innerW,
                  layerH,
                  s === items.length - 1,
                  skinId,
                  false,
                  timeSec,
                  1.2
                );
              }
            } else {
              for (let s = 0; s < items.length; s++) {
                const cy = g.y + g.h - 7 - slotH * (s + 0.5);
                const hidden = mode === 'mystery' && s < items.length - 1;
                drawBallItem(
                  ctx,
                  items[s],
                  g.cx,
                  cy,
                  ballR,
                  skinId,
                  false,
                  hidden,
                  1,
                  timeSec
                );
              }
            }
          });
        }
      }

      if (animated) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [mode, skinId, showBackground, animated, height]);

  return <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />;
};

export const SplashTubeArt: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 140;
    const h = 170;
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        const tubeW = 54;
        const tubeH = 132;
        const x = (w - tubeW) * 0.5;
        const y = 26;
        const slotH = (tubeH - 12) / 4;
        const ballR = tubeW * 0.4;
        const g: TubeGeometry = {
          x,
          y,
          w: tubeW,
          h: tubeH,
          cx: w * 0.5,
          rimH: 8,
          slotH,
          ballR,
        };

        const dropColors = [0, 2, 6, 9];
        drawTubeContainer(ctx, g, 'glossy_marbles', false, false, false, false, t, () => {
          for (let i = 0; i < dropColors.length; i++) {
            const delay = i * 0.16;
            const localT = Math.max(0, Math.min(1, (t - delay) / 0.45));
            const eased = 1 - Math.pow(1 - localT, 3);
            const targetY = g.y + g.h - 10 - slotH * (i + 0.5);
            const startY = -20;
            const cy = startY + (targetY - startY) * eased;
            if (t >= delay) {
              drawBallItem(ctx, dropColors[i], g.cx, cy, ballR, 'glossy_marbles', false, false, 1, t);
            }
          }
        });
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} style={{ width: 140, height: 170, display: 'block' }} />;
};
