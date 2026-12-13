import { CANVAS_HEIGHT, CANVAS_WIDTH, type SubtitleCue } from '../data/subtitles';
import { buildSubtitleLines, getActiveSubtitle } from '../utils/srtParser';
import { clamp, seededRandom } from './timelineMath';

export const DISPLAY_FONT = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';

export type ClubId =
  | 'como'
  | 'lens'
  | 'manutd'
  | 'aek'
  | 'realmadrid'
  | 'psg'
  | 'barca'
  | 'liverpool'
  | 'arsenal'
  | 'mancity';

/**
 * Draws the shared deep navy atmospheric background + dual moving 2D perspective neon grids
 * + floating ambient bokeh particles.
 */
export function drawNeonBackground(ctx: CanvasRenderingContext2D, time: number): void {
  const w = CANVAS_WIDTH;
  const h = CANVAS_HEIGHT;

  // Deep rich navy radial backdrop
  const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 80, w * 0.5, h * 0.48, h * 0.65);
  bgGrad.addColorStop(0, '#09224E');
  bgGrad.addColorStop(0.45, '#05122C');
  bgGrad.addColorStop(1, '#040B1A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Dual perspective grids (ceiling + floor)
  drawPerspectivePlane(ctx, time, 'top');
  drawPerspectivePlane(ctx, time, 'bottom');

  // Ambient floating cyan/blue bokeh light particles
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const particleCount = 46;
  for (let i = 0; i < particleCount; i += 1) {
    const baseX = seededRandom(i * 11 + 1) * w;
    const baseY = seededRandom(i * 17 + 2) * h;
    const speedY = 14 + seededRandom(i * 23 + 3) * 28;
    const driftX = Math.sin(time * (0.45 + seededRandom(i * 29) * 0.6) + i) * 24;
    const y = ((baseY - time * speedY) % h + h) % h;
    const x = baseX + driftX;
    const radius = 2 + seededRandom(i * 31 + 4) * 5.2;
    const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.4 + i * 1.9));
    const isGold = i % 7 === 0;

    const pGrad = ctx.createRadialGradient(x, y, 0, x, y, radius * 3.2);
    if (isGold) {
      pGrad.addColorStop(0, `rgba(255, 220, 110, ${twinkle * 0.85})`);
      pGrad.addColorStop(0.45, `rgba(255, 175, 40, ${twinkle * 0.3})`);
      pGrad.addColorStop(1, 'rgba(255, 175, 40, 0)');
    } else {
      pGrad.addColorStop(0, `rgba(115, 225, 255, ${twinkle * 0.9})`);
      pGrad.addColorStop(0.45, `rgba(0, 168, 255, ${twinkle * 0.3})`);
      pGrad.addColorStop(1, 'rgba(0, 168, 255, 0)');
    }
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(x, y, radius * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPerspectivePlane(
  ctx: CanvasRenderingContext2D,
  time: number,
  side: 'top' | 'bottom'
): void {
  const w = CANVAS_WIDTH;
  const h = CANVAS_HEIGHT;
  const horizonY = side === 'top' ? h * 0.255 : h * 0.745;
  const edgeY = side === 'top' ? 0 : h;
  const depthHeight = Math.abs(edgeY - horizonY);
  const cx = w * 0.5;

  ctx.save();
  ctx.beginPath();
  if (side === 'top') {
    ctx.rect(0, 0, w, horizonY + 8);
  } else {
    ctx.rect(0, horizonY - 8, w, h - horizonY + 8);
  }
  ctx.clip();

  // Subtle glow at horizon seam
  const hGlow = ctx.createLinearGradient(0, horizonY, 0, edgeY);
  hGlow.addColorStop(0, 'rgba(0, 168, 255, 0.16)');
  hGlow.addColorStop(0.35, 'rgba(0, 168, 255, 0.04)');
  hGlow.addColorStop(1, 'rgba(0, 168, 255, 0.0)');
  ctx.fillStyle = hGlow;
  ctx.fillRect(0, Math.min(horizonY, edgeY), w, depthHeight);

  // Horizontal perspective lines scrolling smoothly toward viewer
  const rows = 9;
  const scroll = (time * 0.55) % 1;
  ctx.lineWidth = 2;

  for (let i = 0; i <= rows; i += 1) {
    const rawT = (i + scroll) / rows;
    // Perspective quadratic distribution (tight near horizon, wider near edge)
    const p = rawT * rawT;
    const y = side === 'top' ? horizonY - p * depthHeight : horizonY + p * depthHeight;
    const alpha = clamp(0.08 + p * 0.42, 0, 0.52);

    ctx.strokeStyle = `rgba(0, 168, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Vertical radiating perspective lines
  const cols = 12;
  const farSpread = w * 0.78;
  const nearSpread = w * 2.15;
  for (let i = -cols / 2; i <= cols / 2; i += 1) {
    const norm = i / (cols / 2);
    const farX = cx + norm * farSpread * 0.5;
    const nearX = cx + norm * nearSpread * 0.5;

    const lineGrad = ctx.createLinearGradient(farX, horizonY, nearX, edgeY);
    lineGrad.addColorStop(0, 'rgba(0, 168, 255, 0.09)');
    lineGrad.addColorStop(0.55, 'rgba(0, 168, 255, 0.34)');
    lineGrad.addColorStop(1, 'rgba(0, 195, 255, 0.52)');

    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(farX, horizonY);
    ctx.lineTo(nearX, edgeY);
    ctx.stroke();
  }

  // Horizon hairline
  ctx.strokeStyle = 'rgba(0, 185, 255, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(w, horizonY);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a rounded rectangle path (optionally slightly skewed for athletic motion graphics).
 */
export function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Draws additive radial spark streaks emanating from (cx, cy).
 */
export function drawSparkBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  count: number,
  maxRadius: number,
  seedOffset: number,
  colorMode: 'gold' | 'cyan' | 'mixed' = 'mixed'
): void {
  if (progress <= 0 || progress >= 1) {
    return;
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fade = Math.pow(1 - progress, 1.35);

  for (let i = 0; i < count; i += 1) {
    const seed = seedOffset + i * 37.3;
    const angle = seededRandom(seed) * Math.PI * 2;
    const speed = 0.45 + seededRandom(seed + 1) * 0.85;
    const dist = maxRadius * speed * Math.pow(progress, 0.65);
    const len = (14 + seededRandom(seed + 2) * 34) * (1 - progress * 0.55);

    const x1 = cx + Math.cos(angle) * dist;
    const y1 = cy + Math.sin(angle) * dist;
    const x2 = cx + Math.cos(angle) * Math.max(0, dist - len);
    const y2 = cy + Math.sin(angle) * Math.max(0, dist - len);

    const useGold =
      colorMode === 'gold' || (colorMode === 'mixed' && seededRandom(seed + 3) > 0.35);

    ctx.strokeStyle = useGold
      ? `rgba(255, 214, 92, ${(fade * 0.95).toFixed(3)})`
      : `rgba(80, 225, 255, ${(fade * 0.95).toFixed(3)})`;
    ctx.lineWidth = 2.5 + seededRandom(seed + 4) * 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws an additive glowing elliptical energy swirl ring around a focal point.
 */
export function drawEnergyArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotation: number,
  startAngle: number,
  endAngle: number,
  color: string,
  lineWidth: number,
  alpha = 0.85
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 24;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, startAngle, endAngle);
  ctx.stroke();

  // Inner hot white core
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.shadowBlur = 8;
  ctx.lineWidth = Math.max(1.5, lineWidth * 0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, startAngle + 0.15, endAngle - 0.15);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a crisp metallic brushed-gold linear gradient for hero numbers & headlines.
 */
export function createGoldGradient(
  ctx: CanvasRenderingContext2D,
  yTop: number,
  yBottom: number
): CanvasGradient {
  const g = ctx.createLinearGradient(0, yTop, 0, yBottom);
  g.addColorStop(0, '#FFF6C2');
  g.addColorStop(0.28, '#FFD84D');
  g.addColorStop(0.55, '#F5A614');
  g.addColorStop(0.82, '#FFE066');
  g.addColorStop(1, '#C47705');
  return g;
}

/**
 * Draws crisp vector club crests procedurally on Canvas 2D (zero external assets).
 */
export function drawClubCrest(
  ctx: CanvasRenderingContext2D,
  club: ClubId,
  cx: number,
  cy: number,
  size: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const r = size * 0.5;

  if (club === 'como') {
    // Classic Como 1907 royal blue & white shield
    ctx.shadowColor = 'rgba(0, 200, 255, 0.75)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.85, -r * 0.75);
    ctx.lineTo(r * 0.82, r * 0.18);
    ctx.quadraticCurveTo(r * 0.65, r * 0.8, 0, r);
    ctx.quadraticCurveTo(-r * 0.65, r * 0.8, -r * 0.82, r * 0.18);
    ctx.lineTo(-r * 0.85, -r * 0.75);
    ctx.closePath();

    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#0D4FA8');
    g.addColorStop(1, '#062657');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(2.5, size * 0.065);
    ctx.strokeStyle = '#E0F7FF';
    ctx.stroke();

    // Inner white bar + COMO typography + lake wave
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-r * 0.72, -r * 0.32, r * 1.44, r * 0.52);

    ctx.fillStyle = '#062657';
    ctx.font = `900 ${Math.round(size * 0.27)}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('COMO', 0, -r * 0.05);

    ctx.fillStyle = '#7CE7FF';
    ctx.font = `700 ${Math.round(size * 0.17)}px ${DISPLAY_FONT}`;
    ctx.fillText('1907', 0, r * 0.44);

    // Subtle lake wave arc
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.8, size * 0.04);
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, r * 0.66);
    ctx.quadraticCurveTo(-r * 0.18, r * 0.56, 0, r * 0.66);
    ctx.quadraticCurveTo(r * 0.18, r * 0.76, r * 0.4, r * 0.66);
    ctx.stroke();
  } else if (club === 'lens') {
    // RC Lens red & gold shield
    ctx.beginPath();
    ctx.moveTo(-r * 0.82, -r * 0.85);
    ctx.lineTo(r * 0.82, -r * 0.85);
    ctx.lineTo(r * 0.78, r * 0.25);
    ctx.quadraticCurveTo(0, r * 1.05, 0, r * 1.0);
    ctx.quadraticCurveTo(-r * 0.65, r * 0.8, -r * 0.78, r * 0.25);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-r, -r, r, r * 2.1);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-r, -r * 0.9, r * 2, r * 0.36);
    ctx.restore();
    ctx.lineWidth = Math.max(2, size * 0.055);
    ctx.strokeStyle = '#FDE047';
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.font = `900 ${Math.round(size * 0.22)}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RCL', 0, -r * 0.71);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(size * 0.34)}px ${DISPLAY_FONT}`;
    ctx.fillText('L', 0, r * 0.2);
  } else if (club === 'manutd') {
    // Manchester United red & gold circular badge
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = '#C81E1E';
    ctx.fill();
    ctx.lineWidth = Math.max(2.5, size * 0.07);
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();

    ctx.fillStyle = '#991B1B';
    ctx.font = `900 ${Math.round(size * 0.34)}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MU', 0, r * 0.03);
  } else if (club === 'aek') {
    // AEK Athens yellow & black shield
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, -r * 0.85);
    ctx.lineTo(r * 0.8, -r * 0.85);
    ctx.lineTo(r * 0.75, r * 0.28);
    ctx.quadraticCurveTo(0, r * 1.05, -r * 0.75, r * 0.28);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.lineWidth = Math.max(2.5, size * 0.06);
    ctx.strokeStyle = '#111827';
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.fillRect(-r * 0.75, -r * 0.82, r * 1.5, r * 0.36);
    ctx.fillStyle = '#FACC15';
    ctx.font = `900 ${Math.round(size * 0.23)}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AEK', 0, -r * 0.62);

    // Stylized geometric eagle wings
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.28);
    ctx.lineTo(r * 0.52, -r * 0.05);
    ctx.lineTo(r * 0.32, r * 0.5);
    ctx.lineTo(0, r * 0.28);
    ctx.lineTo(-r * 0.32, r * 0.5);
    ctx.lineTo(-r * 0.52, -r * 0.05);
    ctx.closePath();
    ctx.fill();
  } else if (club === 'realmadrid') {
    // Royal white & gold crest with crown
    ctx.beginPath();
    ctx.arc(0, r * 0.12, r * 0.78, 0, Math.PI * 2);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = Math.max(2.5, size * 0.07);
    ctx.strokeStyle = '#EAB308';
    ctx.stroke();

    // Diagonal royal blue sash
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, r * 0.12, r * 0.74, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = size * 0.18;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.5);
    ctx.lineTo(r * 0.7, r * 0.8);
    ctx.stroke();
    ctx.restore();

    // Golden crown on top
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.6);
    ctx.lineTo(-r * 0.52, -r * 0.96);
    ctx.lineTo(-r * 0.18, -r * 0.78);
    ctx.lineTo(0, -r * 1.02);
    ctx.lineTo(r * 0.18, -r * 0.78);
    ctx.lineTo(r * 0.52, -r * 0.96);
    ctx.lineTo(r * 0.45, -r * 0.6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#CA8A04';
    ctx.font = `900 ${Math.round(size * 0.28)}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RM', 0, r * 0.14);
  } else if (club === 'psg') {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = '#1D3B8B';
    ctx.fill();
    ctx.lineWidth = Math.max(2.5, size * 0.065);
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();

    // Stylized red Eiffel tower A-frame
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = Math.max(2.8, size * 0.08);
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, r * 0.52);
    ctx.lineTo(0, -r * 0.52);
    ctx.lineTo(r * 0.42, r * 0.52);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, r * 0.18);
    ctx.lineTo(r * 0.28, r * 0.18);
    ctx.stroke();
  } else if (club === 'barca') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, -r * 0.78);
    ctx.lineTo(r * 0.85, -r * 0.78);
    ctx.lineTo(r * 0.78, r * 0.26);
    ctx.quadraticCurveTo(0, r * 1.0, -r * 0.78, r * 0.26);
    ctx.closePath();
    ctx.fillStyle = '#1D4ED8';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(-r, -r, r, r * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-r, -r * 0.18, r * 2, r * 0.34);
    ctx.restore();
    ctx.lineWidth = Math.max(2, size * 0.06);
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.font = `900 ${Math.round(size * 0.24)}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FCB', 0, -r * 0.01);
  } else if (club === 'liverpool') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.85);
    ctx.lineTo(r * 0.78, -r * 0.85);
    ctx.lineTo(r * 0.72, r * 0.3);
    ctx.quadraticCurveTo(0, r * 1.0, -r * 0.72, r * 0.3);
    ctx.closePath();
    ctx.fillStyle = '#B91C1C';
    ctx.fill();
    ctx.lineWidth = Math.max(2, size * 0.06);
    ctx.strokeStyle = '#34D399';
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `900 ${Math.round(size * 0.31)}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LFC', 0, r * 0.05);
  } else if (club === 'arsenal') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.82);
    ctx.lineTo(r * 0.78, -r * 0.82);
    ctx.lineTo(r * 0.72, r * 0.28);
    ctx.quadraticCurveTo(0, r * 1.0, -r * 0.72, r * 0.28);
    ctx.closePath();
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.lineWidth = Math.max(2, size * 0.065);
    ctx.strokeStyle = '#FDE047';
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(size * 0.3)}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ARS', 0, r * 0.05);
  } else if (club === 'mancity') {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.fillStyle = '#7DD3FC';
    ctx.fill();
    ctx.lineWidth = Math.max(2.5, size * 0.07);
    ctx.strokeStyle = '#E0F2FE';
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = `900 ${Math.round(size * 0.3)}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MCI', 0, r * 0.03);
  }

  ctx.restore();
}

/**
 * Draws the dynamic safe-zone subtitle overlay (Y ≈ 77.5% of canvas height)
 * with extra-bold italic uppercase typography, thick black outline, drop shadow,
 * yellow highlights, and crisp pop-scale entrance per cue.
 */
export function drawDynamicSubtitle(
  ctx: CanvasRenderingContext2D,
  cues: SubtitleCue[],
  time: number
): void {
  const cue = getActiveSubtitle(cues, time);
  if (!cue) {
    return;
  }

  const elapsed = time - cue.start;
  const remaining = cue.end - time;

  // Snappy pop-scale entrance (0.8 -> 1.07 -> 1.0) + soft micro exit
  let scale = 1;
  if (elapsed < 0.14) {
    const p = elapsed / 0.14;
    // Overshoot back-out curve
    const c1 = 2.1;
    const c3 = c1 + 1;
    scale = 0.78 + 0.22 * (1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2));
  }
  let alpha = 1;
  if (elapsed < 0.06) {
    alpha = elapsed / 0.06;
  } else if (remaining < 0.08) {
    alpha = clamp(remaining / 0.08, 0, 1);
  }

  const lines = buildSubtitleLines(cue, 16);
  if (lines.length === 0) {
    return;
  }

  const baseY = CANVAS_HEIGHT * 0.77; // Safe zone above TikTok/Reels bottom UI
  const fontSize = lines.length === 1 && cue.text.length <= 10 ? 116 : 88;
  const lineHeight = fontSize * 1.12;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(CANVAS_WIDTH * 0.5, baseY);
  ctx.scale(scale, scale);

  ctx.font = `italic 900 ${fontSize}px ${DISPLAY_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const totalHeight = lines.length * lineHeight;
  const startY = -totalHeight / 2 + lineHeight / 2;

  for (let rowIdx = 0; rowIdx < lines.length; rowIdx += 1) {
    const segments = lines[rowIdx];
    const y = startY + rowIdx * lineHeight;

    // Measure full line width to center horizontally
    let lineWidth = 0;
    const widths: number[] = [];
    for (const seg of segments) {
      const w = ctx.measureText(seg.text).width;
      widths.push(w);
      lineWidth += w;
    }

    // Auto-fit horizontal scaling if an exceptionally long custom SRT line appears
    const maxLineWidth = CANVAS_WIDTH - 110;
    const fitScale = lineWidth > maxLineWidth ? maxLineWidth / lineWidth : 1;

    ctx.save();
    if (fitScale < 1) {
      ctx.scale(fitScale, fitScale);
    }

    let cursorX = -lineWidth / 2;
    for (let s = 0; s < segments.length; s += 1) {
      const seg = segments[s];

      // Drop shadow + thick black outline pass
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.strokeStyle = '#020612';
      ctx.lineWidth = Math.round(fontSize * 0.22);
      ctx.strokeText(seg.text, cursorX, y);
      ctx.restore();

      // Fill pass (electric yellow for highlighted keywords, crisp white otherwise)
      ctx.fillStyle = seg.highlighted ? '#FFE81A' : '#FFFFFF';
      if (seg.highlighted) {
        ctx.save();
        ctx.shadowColor = 'rgba(255, 224, 26, 0.45)';
        ctx.shadowBlur = 16;
        ctx.fillText(seg.text, cursorX, y);
        ctx.restore();
      } else {
        ctx.fillText(seg.text, cursorX, y);
      }

      cursorX += widths[s];
    }

    ctx.restore();
  }

  ctx.restore();
}
