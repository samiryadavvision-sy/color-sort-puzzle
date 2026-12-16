import { ITEM_COLORS, TUBE_CAPACITY, getSkinDef } from '../config';
import type { GameModeId } from '../types';

export interface TubeGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  rimH: number;
  slotH: number;
  ballR: number;
}

export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rTop: number,
  rBottom: number
): void {
  const rt = Math.min(rTop, w / 2, h / 2);
  const rb = Math.min(rBottom, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rt, y);
  ctx.lineTo(x + w - rt, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rt);
  ctx.lineTo(x + w, y + h - rb);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rb, y + h);
  ctx.lineTo(x + rb, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rb);
  ctx.lineTo(x, y + rt);
  ctx.quadraticCurveTo(x, y, x + rt, y);
  ctx.closePath();
}

export function drawColorBlindSymbol(
  ctx: CanvasRenderingContext2D,
  colorIdx: number,
  cx: number,
  cy: number,
  r: number
): void {
  const spec = ITEM_COLORS[colorIdx % ITEM_COLORS.length];
  const s = r * 0.44;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = Math.max(1.4, r * 0.11);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (spec.symbol) {
    case 'circle': {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'triangle': {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.92, s * 0.75);
      ctx.lineTo(-s * 0.92, s * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'square': {
      const side = s * 0.78;
      ctx.beginPath();
      ctx.rect(-side, -side, side * 2, side * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'diamond': {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.85, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? s : s * 0.44;
        const ang = (Math.PI * i) / 5 - Math.PI / 2;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'plus': {
      const t = s * 0.34;
      ctx.beginPath();
      ctx.moveTo(-t, -s);
      ctx.lineTo(t, -s);
      ctx.lineTo(t, -t);
      ctx.lineTo(s, -t);
      ctx.lineTo(s, t);
      ctx.lineTo(t, t);
      ctx.lineTo(t, s);
      ctx.lineTo(-t, s);
      ctx.lineTo(-t, t);
      ctx.lineTo(-s, t);
      ctx.lineTo(-s, -t);
      ctx.lineTo(-t, -t);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'ring': {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.88, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(2.4, r * 0.22);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.stroke();
      ctx.lineWidth = Math.max(1.1, r * 0.08);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.stroke();
      break;
    }
    case 'hexagon': {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * i) / 3 - Math.PI / 6;
        const px = Math.cos(ang) * s * 0.92;
        const py = Math.sin(ang) * s * 0.92;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'chevron': {
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, s * 0.35);
      ctx.lineTo(0, -s * 0.65);
      ctx.lineTo(s * 0.85, s * 0.35);
      ctx.lineWidth = Math.max(2.6, r * 0.24);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.stroke();
      break;
    }
    case 'crescent': {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.85, 0.4, Math.PI * 2 - 0.4);
      ctx.arc(s * 0.35, 0, s * 0.62, Math.PI * 2 - 0.55, 0.55, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.82);
      ctx.bezierCurveTo(-s * 1.15, s * 0.1, -s * 0.95, -s * 0.85, 0, -s * 0.28);
      ctx.bezierCurveTo(s * 0.95, -s * 0.85, s * 1.15, s * 0.1, 0, s * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'stripes': {
      ctx.lineWidth = Math.max(2.2, r * 0.18);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, -s * 0.42);
      ctx.lineTo(s * 0.7, -s * 0.42);
      ctx.moveTo(-s * 0.7, 0);
      ctx.lineTo(s * 0.7, 0);
      ctx.moveTo(-s * 0.7, s * 0.42);
      ctx.lineTo(s * 0.7, s * 0.42);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export function drawSkinBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: GameModeId,
  skinId: string,
  timeSec: number
): void {
  const skin = getSkinDef(mode, skinId);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, skin.bgTop);
  bg.addColorStop(1, skin.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  if (skinId === 'glossy_marbles') {
    for (let i = 0; i < 6; i++) {
      const px = w * ((i * 0.23 + 0.1) % 1) + Math.sin(timeSec * 0.4 + i) * 18;
      const py = h * ((i * 0.19 + 0.15) % 1) + Math.cos(timeSec * 0.35 + i) * 18;
      const rad = Math.min(w, h) * (0.14 + (i % 3) * 0.05);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, 'rgba(59, 130, 246, 0.14)');
      g.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'candy_pop') {
    for (let i = 0; i < 14; i++) {
      const px = ((i * 97 + timeSec * 12) % (w + 40)) - 20;
      const py = ((i * 131 + Math.sin(timeSec * 0.8 + i) * 20) % h);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.45)' : 'rgba(244, 114, 182, 0.18)';
      ctx.beginPath();
      ctx.arc(px, py, 3 + (i % 4) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'neon_lab') {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.06)';
    ctx.lineWidth = 1;
    const step = 36;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (skinId === 'fresh_juice') {
    for (let i = 0; i < 8; i++) {
      const px = w * ((i * 0.17 + 0.08) % 1);
      const py = h * ((i * 0.21 + 0.12) % 1) + Math.sin(timeSec + i) * 10;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 138, 0, 0.08)' : 'rgba(34, 197, 94, 0.08)';
      ctx.beginPath();
      ctx.arc(px, py, 24 + (i % 3) * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'royal_gems') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.35, Math.max(w, h) * 0.65);
    g.addColorStop(0, 'rgba(192, 132, 252, 0.18)');
    g.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (skinId === 'galaxy_orbs') {
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 73 + 19) % 100) * 0.01 * w;
      const sy = ((i * 41 + 7) % 100) * 0.01 * h;
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 1.8 + i * 1.3));
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3 === 0 ? 2 : 1.1), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'arcade_neon') {
    // Sunset glow + synthwave perspective grid
    const horizon = h * 0.72;
    const sun = ctx.createRadialGradient(w * 0.5, horizon, 10, w * 0.5, horizon, w * 0.55);
    sun.addColorStop(0, 'rgba(255, 59, 92, 0.25)');
    sun.addColorStop(0.5, 'rgba(255, 138, 0, 0.12)');
    sun.addColorStop(1, 'rgba(255, 59, 92, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(244, 114, 182, 0.16)';
    ctx.lineWidth = 1;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * 24, horizon);
      ctx.lineTo(w * 0.5 + i * 110, h);
      ctx.stroke();
    }
    for (let row = 0; row < 6; row++) {
      const t = ((row / 6) + (timeSec * 0.15) % (1 / 6));
      const gy = horizon + (h - horizon) * (t * t);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
  } else if (skinId === 'gold_rush') {
    for (let i = 0; i < 18; i++) {
      const px = ((i * 89) % 100) * 0.01 * w;
      const py = ((((i * 53) % 100) * 0.01 * h) - timeSec * 14) % h;
      const yPos = py < 0 ? py + h : py;
      ctx.fillStyle = `rgba(255, 200, 61, ${(0.16 + (i % 3) * 0.1).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, yPos, 1.5 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawBallItem(
  ctx: CanvasRenderingContext2D,
  colorIdx: number,
  cx: number,
  cy: number,
  r: number,
  skinId: string,
  colorBlind: boolean,
  isMysteryHidden = false,
  flipScaleX = 1,
  timeSec = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(Math.max(0.05, flipScaleX), 1);

  if (isMysteryHidden) {
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#4B5580');
    grad.addColorStop(0.65, '#1F2647');
    grad.addColorStop(1, '#0F1328');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 214, 10, 0.45)';
    ctx.lineWidth = Math.max(1.4, r * 0.09);
    ctx.stroke();

    ctx.fillStyle = '#FFE066';
    ctx.font = `900 ${Math.round(r * 1.05)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
    return;
  }

  const spec = ITEM_COLORS[colorIdx % ITEM_COLORS.length];

  if (skinId === 'royal_gems') {
    const sides = 6 + (colorIdx % 3) * 2; // 6, 8, or 10 facets
    const rot = (colorIdx % 2) * (Math.PI / sides);
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (Math.PI * 2 * i) / sides;
      const px = Math.cos(a) * r * 0.96;
      const py = Math.sin(a) * r * 0.96;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, spec.lightHex);
    g.addColorStop(0.5, spec.hex);
    g.addColorStop(1, spec.darkHex);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1.2, r * 0.08);
    ctx.stroke();

    // Inner facet table
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (Math.PI * 2 * i) / sides;
      const px = Math.cos(a) * r * 0.52;
      const py = Math.sin(a) * r * 0.52;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (skinId === 'galaxy_orbs') {
    // Planet glow
    const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.18);
    halo.addColorStop(0, spec.hex);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // Planet sphere
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r * 0.92);
    g.addColorStop(0, spec.lightHex);
    g.addColorStop(0.6, spec.hex);
    g.addColorStop(1, spec.darkHex);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Planetary ring
    ctx.save();
    ctx.rotate(-0.38 + (colorIdx % 3) * 0.18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.12, r * 0.3, 0, -0.15, Math.PI + 0.15);
    ctx.stroke();
    ctx.restore();
  } else if (skinId === 'gold_rush') {
    // Gold coin rim
    const gold = ctx.createLinearGradient(-r, -r, r, r);
    gold.addColorStop(0, '#FFF099');
    gold.addColorStop(0.5, '#FFC83D');
    gold.addColorStop(1, '#B87400');
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7C4B00';
    ctx.lineWidth = Math.max(1.2, r * 0.08);
    ctx.stroke();

    // Colored enamel center
    const innerR = r * 0.72;
    const cg = ctx.createRadialGradient(-innerR * 0.3, -innerR * 0.3, innerR * 0.1, 0, 0, innerR);
    cg.addColorStop(0, spec.lightHex);
    cg.addColorStop(0.65, spec.hex);
    cg.addColorStop(1, spec.darkHex);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 240, 153, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (skinId === 'arcade_neon') {
    const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.15);
    glow.addColorStop(0, spec.hex);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    const cg = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 0.94);
    cg.addColorStop(0, '#FFFFFF');
    cg.addColorStop(0.28, spec.lightHex);
    cg.addColorStop(0.75, spec.hex);
    cg.addColorStop(1, spec.darkHex);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = Math.max(1.2, r * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
  } else if (skinId === 'candy_pop') {
    const cg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    cg.addColorStop(0, spec.lightHex);
    cg.addColorStop(0.65, spec.hex);
    cg.addColorStop(1, spec.darkHex);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Swirl stripes clipped inside candy ball
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = Math.max(2.2, r * 0.22);
    ctx.beginPath();
    ctx.arc(-r * 0.45, -r * 0.1, r * 0.85, -0.7, 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.45, r * 0.1, r * 0.85, Math.PI - 0.7, Math.PI + 0.9);
    ctx.stroke();
    ctx.restore();

    // Specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.35, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Glossy Marbles (default)
    const cg = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r);
    cg.addColorStop(0, '#FFFFFF');
    cg.addColorStop(0.18, spec.lightHex);
    cg.addColorStop(0.62, spec.hex);
    cg.addColorStop(1, spec.darkHex);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Bottom rim reflection
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = Math.max(1.2, r * 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0.4, Math.PI - 0.4);
    ctx.stroke();
  }

  if (colorBlind) {
    drawColorBlindSymbol(ctx, colorIdx, 0, 0, r * (skinId === 'gold_rush' ? 0.82 : 0.95));
  }

  // Keep timeSec parameter referenced cleanly for subtle shimmer
  if (timeSec > 0 && skinId === 'royal_gems') {
    const twinkle = Math.max(0, Math.sin(timeSec * 2.4 + colorIdx));
    if (twinkle > 0.85) {
      ctx.fillStyle = `rgba(255,255,255,${((twinkle - 0.85) * 4).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(-r * 0.35, -r * 0.35, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawLiquidLayer(
  ctx: CanvasRenderingContext2D,
  colorIdx: number,
  x: number,
  y: number,
  w: number,
  h: number,
  isTopLayer: boolean,
  skinId: string,
  colorBlind: boolean,
  timeSec: number,
  wobbleAmp: number
): void {
  const spec = ITEM_COLORS[colorIdx % ITEM_COLORS.length];
  ctx.save();

  ctx.beginPath();
  if (isTopLayer) {
    const waveA = Math.max(1.6, wobbleAmp);
    ctx.moveTo(x, y);
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const px = x + (w * i) / steps;
      const phase = timeSec * 5.2 + i * 0.65;
      const py = y + Math.sin(phase) * waveA;
      ctx.lineTo(px, py);
    }
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
  }
  ctx.lineTo(x + w, y + h + 1);
  ctx.lineTo(x, y + h + 1);
  ctx.closePath();

  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, spec.darkHex);
  grad.addColorStop(0.32, spec.hex);
  grad.addColorStop(0.68, spec.lightHex);
  grad.addColorStop(1, spec.hex);
  ctx.fillStyle = grad;
  ctx.fill();

  if (skinId === 'neon_lab') {
    // Rising neon micro-bubbles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    for (let b = 0; b < 3; b++) {
      const bx = x + w * (0.25 + b * 0.25) + Math.sin(timeSec * 2 + b) * 2;
      const prog = ((timeSec * 0.55 + b * 0.33 + colorIdx * 0.17) % 1);
      const by = y + h - prog * h * 0.85;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(1.5, w * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Fresh Juice pulp flecks
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    for (let p = 0; p < 3; p++) {
      const px = x + w * (0.22 + p * 0.28);
      const py = y + h * (0.35 + ((p + colorIdx) % 2) * 0.3) + Math.sin(timeSec * 2 + p) * 1.5;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.4, w * 0.04), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (isTopLayer) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + 1.5, w * 0.42, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (colorBlind) {
    drawColorBlindSymbol(ctx, colorIdx, x + w * 0.5, y + h * 0.5, Math.min(w, h) * 0.42);
  }

  ctx.restore();
}

export function drawTubeContainer(
  ctx: CanvasRenderingContext2D,
  geom: TubeGeometry,
  skinId: string,
  isSelected: boolean,
  isComplete: boolean,
  isHintSource: boolean,
  isHintTarget: boolean,
  timeSec: number,
  drawContents: () => void
): void {
  const { x, y, w, h } = geom;
  const rBottom = skinId === 'fresh_juice' ? w * 0.22 : w * 0.48;
  const rTop = skinId === 'candy_pop' ? w * 0.26 : 8;

  ctx.save();

  // Drop shadow under tube
  ctx.fillStyle = skinId === 'fresh_juice' || skinId === 'candy_pop' ? 'rgba(15, 23, 42, 0.14)' : 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5, y + h + 8, w * 0.44, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hint or Selection outer glow
  if (isSelected || isHintSource || isHintTarget) {
    ctx.save();
    drawRoundedRectPath(ctx, x - 3, y - 3, w + 6, h + 6, rTop + 3, rBottom + 3);
    if (isHintSource || isHintTarget) {
      const pulse = 0.55 + 0.45 * Math.sin(timeSec * 6);
      ctx.strokeStyle = isHintSource
        ? `rgba(255, 200, 61, ${pulse.toFixed(2)})`
        : `rgba(46, 229, 157, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 4;
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 3;
    }
    ctx.stroke();
    ctx.restore();
  }

  // Glass interior fill
  drawRoundedRectPath(ctx, x, y, w, h, rTop, rBottom);
  const bgFill =
    skinId === 'fresh_juice' || skinId === 'candy_pop'
      ? 'rgba(255, 255, 255, 0.42)'
      : 'rgba(255, 255, 255, 0.08)';
  ctx.fillStyle = bgFill;
  ctx.fill();

  // Clip contents inside tube
  ctx.save();
  drawRoundedRectPath(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(4, rTop - 2), Math.max(6, rBottom - 2));
  ctx.clip();
  drawContents();

  // Animated subtle shine sweep across glass
  const sweepPeriod = 5.5;
  const sweepPhase = ((timeSec + (x * 0.01)) % sweepPeriod) / sweepPeriod;
  if (sweepPhase < 0.25) {
    const sx = x - w + (w * 3 * (sweepPhase / 0.25));
    const shineGrad = ctx.createLinearGradient(sx, y, sx + w * 0.5, y + h);
    shineGrad.addColorStop(0, 'rgba(255,255,255,0)');
    shineGrad.addColorStop(0.5, 'rgba(255,255,255,0.14)');
    shineGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shineGrad;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  // Vertical glass reflection highlight
  ctx.fillStyle = skinId === 'fresh_juice' || skinId === 'candy_pop'
    ? 'rgba(255, 255, 255, 0.5)'
    : 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.roundRect(x + w * 0.13, y + 12, Math.max(3, w * 0.1), h - rBottom * 0.7 - 16, 4);
  ctx.fill();

  // Lab measurement ticks for Neon Lab
  if (skinId === 'neon_lab') {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.38)';
    ctx.lineWidth = 1.4;
    for (let t = 1; t < TUBE_CAPACITY; t++) {
      const ty = y + h - (h * 0.85 * t) / TUBE_CAPACITY;
      ctx.beginPath();
      ctx.moveTo(x + w - 10, ty);
      ctx.lineTo(x + w - 3, ty);
      ctx.stroke();
    }
  }

  // Tube outline border per skin
  drawRoundedRectPath(ctx, x, y, w, h, rTop, rBottom);
  if (skinId === 'arcade_neon') {
    ctx.strokeStyle = isComplete ? '#2EE59D' : '#F472B6';
    ctx.lineWidth = 2.6;
  } else if (skinId === 'gold_rush') {
    ctx.strokeStyle = '#FFC83D';
    ctx.lineWidth = 2.8;
  } else if (skinId === 'neon_lab') {
    ctx.strokeStyle = isComplete ? '#2EE59D' : 'rgba(34, 211, 238, 0.72)';
    ctx.lineWidth = 2.4;
  } else if (skinId === 'royal_gems') {
    ctx.strokeStyle = 'rgba(255, 214, 10, 0.65)';
    ctx.lineWidth = 2.4;
  } else if (skinId === 'galaxy_orbs') {
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.65)';
    ctx.lineWidth = 2.4;
  } else if (skinId === 'candy_pop' || skinId === 'fresh_juice') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.6;
  } else {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2.2;
  }
  ctx.stroke();

  // Top Rim Lip
  if (skinId !== 'fresh_juice') {
    const rimW = w + 10;
    const rimH = 8;
    const rimX = x - 5;
    const rimY = y - 3;
    ctx.beginPath();
    ctx.roundRect(rimX, rimY, rimW, rimH, 5);
    if (skinId === 'gold_rush' || skinId === 'royal_gems') {
      ctx.fillStyle = '#FFC83D';
    } else if (skinId === 'arcade_neon') {
      ctx.fillStyle = '#22D3EE';
    } else if (skinId === 'candy_pop') {
      ctx.fillStyle = '#FFFFFF';
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    }
    ctx.fill();
  }

  // Completion Cap!
  if (isComplete) {
    const capW = w + 6;
    const capH = 12;
    const capX = x - 3;
    const capY = y - 11;
    const capGrad = ctx.createLinearGradient(capX, capY, capX, capY + capH);
    capGrad.addColorStop(0, '#6EE7B7');
    capGrad.addColorStop(1, '#10B981');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.roundRect(capX, capY, capW, capH, 6);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.restore();
}
