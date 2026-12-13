import { CANVAS_HEIGHT, CANVAS_WIDTH, type SubtitleCue } from '../data/subtitles';
import {
  DISPLAY_FONT,
  createGoldGradient,
  drawClubCrest,
  drawDynamicSubtitle,
  drawEnergyArc,
  drawNeonBackground,
  drawSparkBurst,
  traceRoundedRect,
  type ClubId,
} from './canvasUtils';
import type { MotionState } from './gsapTimeline';
import {
  clamp,
  computeCameraShake,
  evalCubicBezier,
  evalCubicBezierTangent,
  seededRandom,
  type Vec2,
} from './timelineMath';

/**
 * Renders a complete 1080x1920 frame at a given timeline timestamp using GSAP's MotionState.
 */
export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  state: MotionState,
  time: number,
  subtitles: SubtitleCue[]
): void {
  ctx.save();
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Apply deterministic camera shake on heavy impact beats
  const shake = computeCameraShake(time);
  ctx.save();
  ctx.translate(shake.x, shake.y);

  // 1. Shared persistent moving perspective neon grid + floating particles
  drawNeonBackground(ctx, time);

  // 2. Render active scenes (only those with opacity > 0.002)
  if (state.s1Alpha > 0.002) {
    renderScene1(ctx, state, time);
  }
  if (state.s2Alpha > 0.002) {
    renderScene2(ctx, state, time);
  }
  if (state.s3Alpha > 0.002) {
    renderScene3(ctx, state, time);
  }
  if (state.s4Alpha > 0.002) {
    renderScene4(ctx, state, time);
  }
  if (state.s5Alpha > 0.002) {
    renderScene5(ctx, state, time);
  }

  // 3. Dynamic whoosh sweep transition overlay
  if (state.whooshProgress > 0.005 && state.whooshProgress < 0.995) {
    drawWhooshTransition(ctx, state.whooshProgress);
  }

  // 4. Additive impact flash overlay
  if (state.flashAlpha > 0.005) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fGrad = ctx.createRadialGradient(
      CANVAS_WIDTH * 0.5,
      CANVAS_HEIGHT * 0.44,
      60,
      CANVAS_WIDTH * 0.5,
      CANVAS_HEIGHT * 0.44,
      CANVAS_WIDTH * 0.95
    );
    fGrad.addColorStop(0, `rgba(210, 245, 255, ${(state.flashAlpha * 0.9).toFixed(3)})`);
    fGrad.addColorStop(0.5, `rgba(0, 180, 255, ${(state.flashAlpha * 0.45).toFixed(3)})`);
    fGrad.addColorStop(1, 'rgba(0, 140, 255, 0)');
    ctx.fillStyle = fGrad;
    ctx.fillRect(-40, -40, CANVAS_WIDTH + 80, CANVAS_HEIGHT + 80);
    ctx.restore();
  }

  ctx.restore(); // End camera shake

  // 5. Dynamic safe-zone subtitle overlay (stable, unaffected by camera shake)
  drawDynamicSubtitle(ctx, subtitles, time);

  // 6. Final cinematic fade-out at 37.0s – 37.5s
  if (state.globalFadeOut < 0.999) {
    ctx.save();
    ctx.fillStyle = `rgba(4, 11, 26, ${(1 - clamp(state.globalFadeOut, 0, 1)).toFixed(3)})`;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.restore();
  }

  ctx.restore();
}

function drawWhooshTransition(ctx: CanvasRenderingContext2D, progress: number): void {
  const w = CANVAS_WIDTH;
  const h = CANVAS_HEIGHT;
  const sweepX = -w * 0.45 + progress * (w * 1.9);
  const intensity = Math.sin(progress * Math.PI);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Diagonal luminous neon light sheet
  const grad = ctx.createLinearGradient(sweepX - 240, 0, sweepX + 240, 0);
  grad.addColorStop(0, 'rgba(0, 168, 255, 0)');
  grad.addColorStop(0.35, `rgba(0, 196, 255, ${(0.35 * intensity).toFixed(3)})`);
  grad.addColorStop(0.5, `rgba(210, 248, 255, ${(0.72 * intensity).toFixed(3)})`);
  grad.addColorStop(0.65, `rgba(0, 196, 255, ${(0.35 * intensity).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(0, 168, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(sweepX - 180, 0);
  ctx.lineTo(sweepX + 260, 0);
  ctx.lineTo(sweepX + 80, h);
  ctx.lineTo(sweepX - 360, h);
  ctx.closePath();
  ctx.fill();

  // Horizontal speed streaks
  for (let i = 0; i < 14; i += 1) {
    const sy = seededRandom(i * 19 + 7) * h;
    const sw = 240 + seededRandom(i * 23) * 420;
    const sx = sweepX - sw * 0.5 + (seededRandom(i * 13) - 0.5) * 260;
    ctx.strokeStyle = `rgba(125, 232, 255, ${(0.55 * intensity).toFixed(3)})`;
    ctx.lineWidth = 2 + seededRandom(i * 31) * 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + sw, sy);
    ctx.stroke();
  }

  ctx.restore();
}

// ============================================================================
// SCENE 1 (0.0s – 3.5s): HOOK KONTRAS
// ============================================================================
function renderScene1(ctx: CanvasRenderingContext2D, state: MotionState, time: number): void {
  ctx.save();
  ctx.globalAlpha = state.s1Alpha;

  // 1. Cracked grey "SERIE D" tag at lower center (below safe-zone subtitle)
  if (state.s1TagOpacity > 0.01) {
    drawCrackedSerieDTag(
      ctx,
      CANVAS_WIDTH * 0.5,
      1680 + state.s1TagY,
      state.s1TagScale,
      state.s1TagOpacity,
      state.s1TagGlitch,
      time
    );
  }

  // 2. Electric neon blue energy arrow rocketing upward from tag to emblem
  if (state.s1ArrowProgress > 0.01) {
    drawEnergyUpArrow(ctx, state.s1ArrowProgress, state.s1ArrowGlow, time);
  }

  // 3. Large glowing gold-and-blue "#3 LIGA CHAMPIONS" emblem with rotating energy rings
  if (state.s1BadgeOpacity > 0.01 && state.s1BadgeScale > 0.01) {
    const bx = CANVAS_WIDTH * 0.5;
    const by = 565 + state.s1BadgeY;

    // Spark explosion behind emblem
    drawSparkBurst(ctx, bx, by, state.s1SparkBurst, 42, 420, 101, 'mixed');

    // Orbiting neon blue & gold energy rings
    const spin = time * 1.8;
    drawEnergyArc(ctx, bx, by, 365, 235, -0.32 + Math.sin(time * 1.4) * 0.06, spin, spin + 2.3, '#00D9FF', 14, 0.85 * state.s1BadgeOpacity);
    drawEnergyArc(ctx, bx, by, 395, 260, 0.25, -spin * 0.85, -spin * 0.85 + 2.0, '#FFD447', 7, 0.72 * state.s1BadgeOpacity);
    drawEnergyArc(ctx, bx, by, 325, 290, 0.1, spin * 1.2 + 2.5, spin * 1.2 + 4.4, '#38BDF8', 9, 0.65 * state.s1BadgeOpacity);

    drawChampionsShieldBadge(ctx, bx, by, state.s1BadgeScale, state.s1BadgeOpacity, time);
  }

  ctx.restore();
}

function drawCrackedSerieDTag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  opacity: number,
  glitch: number,
  time: number
): void {
  ctx.save();
  ctx.globalAlpha *= opacity;

  // Subtle horizontal glitch offset
  const gx = glitch > 0.02 ? Math.sin(time * 160) * 14 * glitch : 0;
  ctx.translate(cx + gx, cy);
  ctx.rotate(-0.045);
  ctx.scale(scale, scale);

  const w = 520;
  const h = 210;
  const x = -w / 2;
  const y = -h / 2;

  const traceTagShape = () => {
    ctx.beginPath();
    ctx.moveTo(x + 74, y);
    ctx.lineTo(x + w - 18, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + 18);
    ctx.lineTo(x + w, y + h - 18);
    ctx.quadraticCurveTo(x + w, y + h, x + w - 18, y + h);
    ctx.lineTo(x + 74, y + h);
    ctx.lineTo(x, y + h * 0.68);
    ctx.lineTo(x, y + h * 0.32);
    ctx.closePath();
  };

  // RGB glitch ghost echoes when glitching
  if (glitch > 0.08) {
    ctx.save();
    ctx.globalAlpha = 0.45 * glitch;
    ctx.translate(-12 * glitch, -3);
    traceTagShape();
    ctx.fillStyle = '#00E5FF';
    ctx.fill();
    ctx.translate(24 * glitch, 6);
    traceTagShape();
    ctx.fillStyle = '#FF3366';
    ctx.fill();
    ctx.restore();
  }

  // Drop shadow & matte weathered stone-grey gradient
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  traceTagShape();
  const tagGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  tagGrad.addColorStop(0, '#B9C2CC');
  tagGrad.addColorStop(0.5, '#9EA7B3');
  tagGrad.addColorStop(1, '#7D8794');
  ctx.fillStyle = tagGrad;
  ctx.fill();
  ctx.restore();

  // Subtle rim edge
  traceTagShape();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Punched tag hole on left
  ctx.beginPath();
  ctx.arc(x + 48, 0, 19, 0, Math.PI * 2);
  ctx.fillStyle = '#061530';
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.8)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Bold weathered condensed text "SERIE D"
  ctx.fillStyle = '#4B5563';
  ctx.font = `900 132px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SERIE D', 26, 6);

  // Procedural jagged dark fracture cracks
  ctx.save();
  traceTagShape();
  ctx.clip();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const cracks: Vec2[][] = [
    [
      { x: -165, y: -105 },
      { x: -135, y: -62 },
      { x: -102, y: -74 },
      { x: -75, y: -28 },
    ],
    [
      { x: 90, y: -105 },
      { x: 65, y: -56 },
      { x: 40, y: -42 },
      { x: 25, y: -4 },
    ],
    [
      { x: 260, y: -60 },
      { x: 215, y: -44 },
      { x: 182, y: -14 },
    ],
    [
      { x: 20, y: 105 },
      { x: 48, y: 54 },
      { x: 96, y: 38 },
      { x: 145, y: 74 },
      { x: 195, y: 105 },
    ],
    [
      { x: -105, y: 105 },
      { x: -84, y: 65 },
      { x: -45, y: 52 },
    ],
  ];

  for (const path of cracks) {
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i += 1) {
      ctx.lineTo(path[i].x, path[i].y);
    }
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function drawEnergyUpArrow(
  ctx: CanvasRenderingContext2D,
  progress: number,
  glow: number,
  time: number
): void {
  const cx = CANVAS_WIDTH * 0.5;
  const startY = 1580;
  const endY = 855;
  const tipY = startY - (startY - endY) * progress;
  const headH = 195;
  const headW = 148;
  const shaftTopW = 46;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Electric bloom aura
  const pulse = 0.85 + 0.15 * Math.sin(time * 16);
  ctx.shadowColor = '#00E5FF';
  ctx.shadowBlur = 42 * glow * pulse;

  const arrowGrad = ctx.createLinearGradient(cx, startY, cx, tipY);
  arrowGrad.addColorStop(0, 'rgba(0, 140, 255, 0.05)');
  arrowGrad.addColorStop(0.35, 'rgba(0, 200, 255, 0.85)');
  arrowGrad.addColorStop(0.8, '#5CEEFF');
  arrowGrad.addColorStop(1, '#E8FFFF');

  ctx.fillStyle = arrowGrad;
  ctx.beginPath();
  ctx.moveTo(cx, tipY);
  ctx.lineTo(cx + headW, tipY + headH);
  ctx.lineTo(cx + shaftTopW, tipY + headH - 22);
  ctx.lineTo(cx + 8, startY);
  ctx.lineTo(cx - 8, startY);
  ctx.lineTo(cx - shaftTopW, tipY + headH - 22);
  ctx.lineTo(cx - headW, tipY + headH);
  ctx.closePath();
  ctx.fill();

  // Inner bright white plasma core
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(235, 253, 255, 0.72)';
  ctx.beginPath();
  ctx.moveTo(cx, tipY + 28);
  ctx.lineTo(cx + headW * 0.45, tipY + headH - 28);
  ctx.lineTo(cx + 16, tipY + headH - 36);
  ctx.lineTo(cx + 3, startY - 90);
  ctx.lineTo(cx - 3, startY - 90);
  ctx.lineTo(cx - 16, tipY + headH - 36);
  ctx.lineTo(cx - headW * 0.45, tipY + headH - 28);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawChampionsShieldBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  opacity: number,
  time: number
): void {
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.translate(cx, cy);
  const floatY = Math.sin(time * 3.2) * 6;
  ctx.translate(0, floatY);
  ctx.scale(scale, scale);

  // Back radial halo
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, 40, 0, 0, 390);
  halo.addColorStop(0, 'rgba(0, 210, 255, 0.36)');
  halo.addColorStop(0.55, 'rgba(255, 198, 46, 0.16)');
  halo.addColorStop(1, 'rgba(0, 140, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 390, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const traceShield = (s: number) => {
    ctx.beginPath();
    ctx.moveTo(0, -275 * s);
    ctx.lineTo(135 * s, -275 * s);
    ctx.lineTo(252 * s, -210 * s);
    ctx.lineTo(242 * s, 58 * s);
    ctx.quadraticCurveTo(212 * s, 218 * s, 0, 286 * s);
    ctx.quadraticCurveTo(-212 * s, 218 * s, -242 * s, 58 * s);
    ctx.lineTo(-252 * s, -210 * s);
    ctx.lineTo(-135 * s, -275 * s);
    ctx.closePath();
  };

  // Outer glowing neon cyan shield shell
  ctx.save();
  ctx.shadowColor = '#00D8FF';
  ctx.shadowBlur = 34;
  traceShield(1.04);
  const innerBg = ctx.createLinearGradient(0, -280, 0, 290);
  innerBg.addColorStop(0, '#092452');
  innerBg.addColorStop(0.5, '#061533');
  innerBg.addColorStop(1, '#040C1E');
  ctx.fillStyle = innerBg;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#38E8FF';
  ctx.stroke();
  ctx.restore();

  // Inner metallic gold chevron frame
  ctx.save();
  traceShield(0.88);
  ctx.strokeStyle = createGoldGradient(ctx, -250, 250);
  ctx.lineWidth = 14;
  ctx.shadowColor = 'rgba(255, 200, 50, 0.55)';
  ctx.shadowBlur = 18;
  ctx.stroke();
  ctx.restore();

  // "#3" big gold italic
  ctx.save();
  ctx.font = `italic 900 175px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#040B1A';
  ctx.lineWidth = 22;
  ctx.strokeText('#3', 0, -142);
  ctx.fillStyle = createGoldGradient(ctx, -230, -55);
  ctx.shadowColor = 'rgba(255, 210, 60, 0.55)';
  ctx.shadowBlur = 16;
  ctx.fillText('#3', 0, -142);
  ctx.restore();

  // "LIGA" huge gold
  ctx.save();
  ctx.font = `italic 900 198px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#040B1A';
  ctx.lineWidth = 24;
  ctx.strokeText('LIGA', 0, 12);
  ctx.fillStyle = createGoldGradient(ctx, -85, 108);
  ctx.shadowColor = 'rgba(255, 198, 42, 0.5)';
  ctx.shadowBlur = 20;
  ctx.fillText('LIGA', 0, 12);
  ctx.restore();

  // "CHAMPIONS" dark neon banner cutting across lower shield
  ctx.save();
  const bw = 640;
  const bh = 122;
  const bx = -bw / 2;
  const by = 84;
  ctx.shadowColor = '#00D8FF';
  ctx.shadowBlur = 24;
  traceRoundedRect(ctx, bx, by, bw, bh, 46);
  const banGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
  banGrad.addColorStop(0, '#0B234A');
  banGrad.addColorStop(1, '#040D22');
  ctx.fillStyle = banGrad;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#42EAFF';
  ctx.stroke();

  ctx.shadowColor = 'rgba(255, 200, 48, 0.45)';
  ctx.shadowBlur = 12;
  ctx.font = `italic 900 104px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#040B1A';
  ctx.lineWidth = 14;
  ctx.strokeText('CHAMPIONS', 0, by + bh / 2 + 4);
  ctx.fillStyle = createGoldGradient(ctx, by + 16, by + bh - 14);
  ctx.fillText('CHAMPIONS', 0, by + bh / 2 + 4);
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// SCENE 2 (3.5s – 11.0s): GRAFIK KENAIKAN COMO
// ============================================================================
const CURVE_P0: Vec2 = { x: 96, y: 1320 };
const CURVE_P1: Vec2 = { x: 350, y: 1110 };
const CURVE_P2: Vec2 = { x: 640, y: 950 };
const CURVE_P3: Vec2 = { x: 890, y: 635 };

function renderScene2(ctx: CanvasRenderingContext2D, state: MotionState, time: number): void {
  ctx.save();
  ctx.globalAlpha = state.s2Alpha;
  ctx.translate(state.s2SlideX, 0);

  // 1. Header neon badge "COMO 1907" at top
  if (state.s2HeaderOpacity > 0.01) {
    drawComoHeaderBadge(ctx, CANVAS_WIDTH * 0.5, 300, state.s2HeaderScale, state.s2HeaderOpacity, time);
  }

  // 2. Rising glowing 2D curve with additive glow + tip sparks
  const prog = clamp(state.s2CurveProgress, 0, 1);
  if (prog > 0.005) {
    drawRisingEnergyCurve(ctx, prog, time);
  }

  // 3. 5 Sequential milestone nodes along the curve
  const milestones: { t: number; label: string; scale: number; highlightLabel?: boolean }[] = [
    { t: 0.11, label: 'SERIE D', scale: state.s2Node0Scale },
    { t: 0.31, label: 'SERIE C', scale: state.s2Node1Scale },
    { t: 0.52, label: 'SERIE B', scale: state.s2Node2Scale, highlightLabel: true },
    { t: 0.74, label: 'SERIE A', scale: state.s2Node3Scale },
  ];

  for (let i = 0; i < milestones.length; i += 1) {
    const m = milestones[i];
    if (m.scale <= 0.01) continue;
    const pt = evalCubicBezier(CURVE_P0, CURVE_P1, CURVE_P2, CURVE_P3, m.t);
    drawMilestoneNode(ctx, pt.x, pt.y, m.label, m.scale, Boolean(m.highlightLabel), time, i);
  }

  // 4. Peak Golden Star "UCL #3"
  if (state.s2StarScale > 0.01) {
    const starX = 895;
    const starY = 605;
    drawSparkBurst(ctx, starX, starY, state.s2StarBurst, 38, 280, 202, 'gold');
    drawGoldenPeakStar(ctx, starX, starY, state.s2StarScale, time);
  }

  ctx.restore();
}

function drawComoHeaderBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  opacity: number,
  time: number
): void {
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Swirling additive cyan & gold energy rings around badge
  const rot = time * 1.4;
  drawEnergyArc(ctx, 0, 10, 275, 130, -0.22, rot, rot + 2.5, '#00D9FF', 13, 0.85);
  drawEnergyArc(ctx, 0, 10, 295, 145, 0.18, -rot * 0.9, -rot * 0.9 + 1.9, '#FFD54F', 6, 0.7);

  // Radial glow backing
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(0, 0, 30, 0, 0, 310);
  glow.addColorStop(0, 'rgba(0, 195, 255, 0.35)');
  glow.addColorStop(1, 'rgba(0, 168, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 310, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // "COMO" outer cyan glow stroke + dark bevel + electric blue gradient fill
  ctx.save();
  ctx.font = `italic 900 184px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  // Neon cyan outer silhouette
  ctx.shadowColor = '#00E1FF';
  ctx.shadowBlur = 32;
  ctx.strokeStyle = '#48EEFF';
  ctx.lineWidth = 26;
  ctx.strokeText('COMO', 0, -34);

  // Deep navy separator stroke
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#04122B';
  ctx.lineWidth = 14;
  ctx.strokeText('COMO', 0, -34);

  // Bright cyan-to-white athletic fill
  const cGrad = ctx.createLinearGradient(0, -120, 0, 48);
  cGrad.addColorStop(0, '#E8FBFF');
  cGrad.addColorStop(0.45, '#5AD8FF');
  cGrad.addColorStop(1, '#0284C7');
  ctx.fillStyle = cGrad;
  ctx.fillText('COMO', 0, -34);
  ctx.restore();

  // "1907" bold italic metallic white/gold below
  ctx.save();
  ctx.font = `italic 900 132px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  ctx.shadowColor = '#00D4FF';
  ctx.shadowBlur = 22;
  ctx.strokeStyle = '#2FE5FF';
  ctx.lineWidth = 20;
  ctx.strokeText('1907', 0, 82);

  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#051430';
  ctx.lineWidth = 11;
  ctx.strokeText('1907', 0, 82);

  const yGrad = ctx.createLinearGradient(0, 20, 0, 140);
  yGrad.addColorStop(0, '#FFFFFF');
  yGrad.addColorStop(0.55, '#E2F3FF');
  yGrad.addColorStop(1, '#FDE68A');
  ctx.fillStyle = yGrad;
  ctx.fillText('1907', 0, 82);
  ctx.restore();

  ctx.restore();
}

function drawRisingEnergyCurve(ctx: CanvasRenderingContext2D, progress: number, time: number): void {
  const steps = 64;
  const maxStep = Math.max(2, Math.floor(steps * progress));

  const points: Vec2[] = [];
  for (let i = 0; i <= maxStep; i += 1) {
    const t = (i / steps);
    if (t <= progress) {
      points.push(evalCubicBezier(CURVE_P0, CURVE_P1, CURVE_P2, CURVE_P3, t));
    }
  }
  const tip = evalCubicBezier(CURVE_P0, CURVE_P1, CURVE_P2, CURVE_P3, progress);
  points.push(tip);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const traceMainPath = () => {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x, points[i].y);
    }
  };

  // Pass 1: Wide outer electric blue bloom
  traceMainPath();
  ctx.strokeStyle = 'rgba(0, 148, 255, 0.45)';
  ctx.shadowColor = '#00B8FF';
  ctx.shadowBlur = 34;
  ctx.lineWidth = 34;
  ctx.stroke();

  // Pass 2: Bright cyan beam
  traceMainPath();
  ctx.strokeStyle = '#2CE6FF';
  ctx.shadowColor = '#4FF2FF';
  ctx.shadowBlur = 18;
  ctx.lineWidth = 16;
  ctx.stroke();

  // Pass 3: White-hot plasma core
  traceMainPath();
  ctx.strokeStyle = '#F0FDFF';
  ctx.shadowBlur = 8;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Secondary swirling helix energy ribbon weaving along the curve
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 1) {
    const t = i / steps;
    const p = points[i];
    const wave = Math.sin(t * 14 - time * 6) * (14 + t * 22);
    const ox = p.x + wave * 0.65;
    const oy = p.y + wave * 0.85;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
  }
  ctx.strokeStyle = 'rgba(85, 232, 255, 0.62)';
  ctx.shadowColor = '#00D4FF';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Glowing arrowhead at curve tip
  const tan = evalCubicBezierTangent(CURVE_P0, CURVE_P1, CURVE_P2, CURVE_P3, progress);
  const angle = Math.atan2(tan.y, tan.x);
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(angle);
  ctx.fillStyle = '#8CF6FF';
  ctx.shadowColor = '#00E5FF';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-28, -28);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-28, 28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Continuous golden & cyan sparks trailing from the moving tip
  if (progress > 0.03 && progress < 0.995) {
    for (let s = 0; s < 16; s += 1) {
      const phase = ((time * 3.8 + s * 0.21) % 1);
      const spread = (seededRandom(s * 17 + 5) - 0.5) * 1.9;
      const dist = phase * (65 + seededRandom(s * 29) * 85);
      const sx = tip.x - Math.cos(angle + spread) * dist;
      const sy = tip.y - Math.sin(angle + spread) * dist;
      const alpha = (1 - phase) * 0.9;
      ctx.fillStyle = s % 2 === 0 ? `rgba(255, 214, 86, ${alpha.toFixed(3)})` : `rgba(110, 240, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5 + (1 - phase) * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawMilestoneNode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  scale: number,
  goldLabel: boolean,
  time: number,
  index: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const pulse = 1 + 0.06 * Math.sin(time * 5 + index);

  // Outer glowing energy ring
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = '#00E5FF';
  ctx.shadowBlur = 28;
  ctx.beginPath();
  ctx.arc(0, 0, 38 * pulse, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 185, 255, 0.26)';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#62F2FF';
  ctx.stroke();

  // Golden core sphere
  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
  core.addColorStop(0, '#FFFFFF');
  core.addColorStop(0.55, '#FFF2B2');
  core.addColorStop(1, '#38D9FF');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp milestone label above node
  ctx.save();
  ctx.font = `italic 900 58px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#030A18';
  ctx.lineWidth = 13;
  ctx.strokeText(label, -10, -52);
  ctx.fillStyle = goldLabel ? '#FFE548' : '#FFFFFF';
  ctx.shadowColor = goldLabel ? 'rgba(255, 215, 45, 0.5)' : 'rgba(0, 210, 255, 0.45)';
  ctx.shadowBlur = 12;
  ctx.fillText(label, -10, -52);
  ctx.restore();

  ctx.restore();
}

function drawGoldenPeakStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 1 + 0.045 * Math.sin(time * 5.2);
  ctx.scale(scale * pulse, scale * pulse);

  // Additive golden aura behind star
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const aura = ctx.createRadialGradient(0, 0, 18, 0, 0, 165);
  aura.addColorStop(0, 'rgba(255, 235, 130, 0.78)');
  aura.addColorStop(0.45, 'rgba(255, 185, 30, 0.35)');
  aura.addColorStop(1, 'rgba(255, 160, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 165, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Faceted 5-point golden star
  const outerR = 92;
  const innerR = 40;
  const pts: Vec2[] = [];
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
  }

  ctx.save();
  ctx.shadowColor = '#FFCA28';
  ctx.shadowBlur = 32;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = createGoldGradient(ctx, -outerR, outerR);
  ctx.fill();
  ctx.strokeStyle = '#FFF9D2';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Inner facet highlights for 3D sheen
  for (let i = 0; i < 5; i += 1) {
    const pOuter = pts[i * 2];
    const pNext = pts[i * 2 + 1];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(pOuter.x, pOuter.y);
    ctx.lineTo(pNext.x, pNext.y);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.25)' : 'rgba(160, 82, 0, 0.22)';
    ctx.fill();
  }
  ctx.restore();

  // "UCL #3" glowing gold title above star
  ctx.save();
  ctx.font = `italic 900 72px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#040B1A';
  ctx.lineWidth = 16;
  ctx.strokeText('UCL #3', 0, -104);
  ctx.fillStyle = '#FFE838';
  ctx.shadowColor = 'rgba(255, 210, 40, 0.65)';
  ctx.shadowBlur = 18;
  ctx.fillText('UCL #3', 0, -104);
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// SCENE 3 (11.0s – 18.0s): 3 KARTU SKOR PEMBANTAIAN
// ============================================================================
interface ScoreCardSpec {
  opponent: string;
  opponentClub: ClubId;
  scoreLeft: string;
  scoreRight: string;
  y: number;
  offsetX: number;
  scale: number;
  opacity: number;
  impact: number;
  seed: number;
}

function renderScene3(ctx: CanvasRenderingContext2D, state: MotionState, time: number): void {
  ctx.save();
  ctx.globalAlpha = state.s3Alpha;

  const cards: ScoreCardSpec[] = [
    {
      opponent: 'LENS',
      opponentClub: 'lens',
      scoreLeft: '9',
      scoreRight: '1',
      y: 505,
      offsetX: state.s3Card1X,
      scale: state.s3Card1Scale,
      opacity: state.s3Card1Opacity,
      impact: state.s3Card1Impact,
      seed: 301,
    },
    {
      opponent: 'MAN UNITED',
      opponentClub: 'manutd',
      scoreLeft: '4',
      scoreRight: '1',
      y: 790,
      offsetX: state.s3Card2X,
      scale: state.s3Card2Scale,
      opacity: state.s3Card2Opacity,
      impact: state.s3Card2Impact,
      seed: 302,
    },
    {
      opponent: 'AEK ATHENS',
      opponentClub: 'aek',
      scoreLeft: '1',
      scoreRight: '0',
      y: 1075,
      offsetX: state.s3Card3X,
      scale: state.s3Card3Scale,
      opacity: state.s3Card3Opacity,
      impact: state.s3Card3Impact,
      seed: 303,
    },
  ];

  for (const card of cards) {
    if (card.opacity <= 0.01) continue;
    drawScoreboardCard(ctx, card, time);
  }

  ctx.restore();
}

function drawScoreboardCard(
  ctx: CanvasRenderingContext2D,
  card: ScoreCardSpec,
  time: number
): void {
  const cx = CANVAS_WIDTH * 0.5 + card.offsetX;
  const cy = card.y;
  const w = 886;
  const h = 212;

  ctx.save();
  ctx.globalAlpha *= card.opacity;

  // Dynamic horizontal speed lines while entering/impacting
  if (card.impact > 0.01 && card.impact < 0.85) {
    const speedFade = 1 - card.impact / 0.85;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i += 1) {
      const ly = cy - h * 0.7 + seededRandom(card.seed + i * 7) * h * 1.4;
      const lx = (seededRandom(card.seed + i * 11) - 0.1) * CANVAS_WIDTH;
      const lw = 180 + seededRandom(card.seed + i * 13) * 320;
      ctx.strokeStyle = `rgba(92, 232, 255, ${(0.55 * speedFade).toFixed(3)})`;
      ctx.lineWidth = 2 + seededRandom(card.seed + i * 17) * 3.5;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + lw, ly);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Impact sparks shooting off card corners
  drawSparkBurst(ctx, cx - w * 0.45, cy, card.impact, 16, 220, card.seed + 10, 'gold');
  drawSparkBurst(ctx, cx + w * 0.45, cy, card.impact, 16, 220, card.seed + 50, 'mixed');

  // Swirling cyan neon ribbon behind card
  const phase = time * 1.6 + card.seed;
  drawEnergyArc(ctx, cx, cy, w * 0.54, h * 0.62, -0.05, phase, phase + 2.2, '#00D8FF', 11, 0.72);
  drawEnergyArc(ctx, cx, cy, w * 0.52, h * 0.56, 0.04, phase + Math.PI, phase + Math.PI + 1.8, '#38BDF8', 7, 0.52);

  // Skewed athletic dark-glass card frame
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(card.scale, card.scale);
  ctx.transform(1, 0, -0.065, 1, 0, 0);

  const x = -w / 2;
  const y = -h / 2;

  // Card dark glass fill + outer neon cyan glow
  ctx.save();
  ctx.shadowColor = '#00C8FF';
  ctx.shadowBlur = 32;
  traceRoundedRect(ctx, x, y, w, h, 26);
  const glass = ctx.createLinearGradient(x, y, x, y + h);
  glass.addColorStop(0, 'rgba(13, 38, 82, 0.92)');
  glass.addColorStop(0.5, 'rgba(6, 20, 48, 0.94)');
  glass.addColorStop(1, 'rgba(10, 32, 72, 0.92)');
  ctx.fillStyle = glass;
  ctx.fill();

  // Neon cyan border
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#3BE8FF';
  ctx.stroke();
  ctx.restore();

  // Inner glossy diagonal glass highlight
  ctx.save();
  traceRoundedRect(ctx, x + 4, y + 4, w - 8, h - 8, 22);
  ctx.clip();
  const sheen = ctx.createLinearGradient(x, y, x + w * 0.55, y + h);
  sheen.addColorStop(0, 'rgba(180, 240, 255, 0.14)');
  sheen.addColorStop(0.45, 'rgba(180, 240, 255, 0.04)');
  sheen.addColorStop(0.46, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  // Subtle corner lens flares on frame
  ctx.globalCompositeOperation = 'lighter';
  const flare = ctx.createRadialGradient(x + 28, y + 10, 2, x + 28, y + 10, 95);
  flare.addColorStop(0, 'rgba(220, 252, 255, 0.9)');
  flare.addColorStop(0.35, 'rgba(0, 210, 255, 0.35)');
  flare.addColorStop(1, 'rgba(0, 210, 255, 0)');
  ctx.fillStyle = flare;
  ctx.fillRect(x - 60, y - 60, 200, 160);
  ctx.restore();

  // Un-skew content slightly for crisp legibility while preserving dynamic energy
  ctx.transform(1, 0, 0.065, 1, 0, 0);

  // Left: Como crest + "COMO"
  drawClubCrest(ctx, 'como', -372, 0, 84);

  ctx.save();
  ctx.font = `italic 900 54px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#020814';
  ctx.lineWidth = 10;
  ctx.strokeText('COMO', -312, 4);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('COMO', -312, 4);
  ctx.restore();

  // Center: Giant brushed gold score (positioned cleanly with generous spacing)
  ctx.save();
  const scoreText = `${card.scoreLeft} - ${card.scoreRight}`;
  ctx.font = `italic 900 118px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#030916';
  ctx.lineWidth = 17;
  ctx.strokeText(scoreText, -32, 6);
  ctx.shadowColor = 'rgba(255, 198, 42, 0.6)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = createGoldGradient(ctx, -60, 64);
  ctx.fillText(scoreText, -32, 6);
  ctx.restore();

  // Right: Opponent name (constrained cleanly between score and right crest) + Opponent crest
  const oppFontSize = card.opponent.length > 8 ? 48 : 54;
  ctx.save();
  ctx.font = `italic 900 ${oppFontSize}px ${DISPLAY_FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#020814';
  ctx.lineWidth = 10;
  ctx.strokeText(card.opponent, 310, 4, 218);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(card.opponent, 310, 4, 218);
  ctx.restore();

  drawClubCrest(ctx, card.opponentClub, 372, 0, 84);

  ctx.restore();
  ctx.restore();
}

// ============================================================================
// SCENE 4 (18.0s – 29.8s): PAPAN KLASEMEN UCL
// ============================================================================
interface StandingRowSpec {
  rank: string;
  club: ClubId;
  name: string;
  pts?: string;
  y: number;
  baseAlpha: number;
  extraDim: number;
  blink: number;
  orderIndex: number;
}

function renderScene4(ctx: CanvasRenderingContext2D, state: MotionState, time: number): void {
  ctx.save();
  ctx.globalAlpha = state.s4Alpha;

  // 1. Header "UCL STANDINGS"
  if (state.s4HeaderOpacity > 0.01) {
    ctx.save();
    ctx.globalAlpha *= state.s4HeaderOpacity;
    ctx.translate(CANVAS_WIDTH * 0.5, 290 + state.s4HeaderY);
    ctx.font = `italic 900 116px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#00BFFF';
    ctx.shadowBlur = 28;
    ctx.strokeStyle = '#030C1E';
    ctx.lineWidth = 14;
    ctx.strokeText('UCL STANDINGS', 0, 0);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText('UCL STANDINGS', 0, 0);
    ctx.restore();
  }

  // 2. The 6 standard club rows (#1, #2 bright; #4-#7 dimmer)
  const rows: StandingRowSpec[] = [
    { rank: '#1', club: 'realmadrid', name: 'REAL MADRID', pts: '15 PTS', y: 440, baseAlpha: 1, extraDim: 0, blink: 0, orderIndex: 0 },
    { rank: '#2', club: 'psg', name: 'PSG', pts: '13 PTS', y: 552, baseAlpha: 1, extraDim: 0, blink: 0, orderIndex: 1 },
    {
      rank: '#4',
      club: 'barca',
      name: 'BARCELONA',
      y: 862,
      baseAlpha: 0.62,
      extraDim: state.s4BarcaDim,
      blink: state.s4BarcaBlink,
      orderIndex: 2,
    },
    {
      rank: '#5',
      club: 'liverpool',
      name: 'LIVERPOOL',
      y: 974,
      baseAlpha: 0.62,
      extraDim: state.s4LiverpoolDim,
      blink: state.s4LiverpoolBlink,
      orderIndex: 3,
    },
    {
      rank: '#6',
      club: 'arsenal',
      name: 'ARSENAL',
      y: 1086,
      baseAlpha: 0.52,
      extraDim: 0,
      blink: 0,
      orderIndex: 4,
    },
    {
      rank: '#7',
      club: 'mancity',
      name: 'MAN CITY',
      y: 1198,
      baseAlpha: 0.62,
      extraDim: state.s4ManCityDim,
      blink: state.s4ManCityBlink,
      orderIndex: 5,
    },
  ];

  for (const row of rows) {
    const enterStart = row.orderIndex * 0.1;
    const localEnter = clamp((state.s4TableProgress - enterStart) / 0.35, 0, 1);
    if (localEnter <= 0.01) continue;

    // Ease out slide
    const eased = 1 - Math.pow(1 - localEnter, 3);
    const slideX = (1 - eased) * -90;

    // Blink flicker drops alpha briefly & adds red/slate pulse, then fades extra dim
    const blinkDip = row.blink > 0.05 ? 0.32 * Math.sin(time * 90) : 0;
    const rowAlpha = clamp(
      eased * (row.baseAlpha * (1 - row.extraDim * 0.58) + blinkDip),
      0.16,
      1
    );

    drawStandardStandingRow(ctx, row, CANVAS_WIDTH * 0.5 + slideX, row.y, rowAlpha, row.blink);
  }

  // 3. Hero Row #3 COMO 1907 (rockets up from below at 21.0s & slams into y = 706)
  if (state.s4ComoOpacity > 0.01) {
    const cy = 706 + state.s4ComoY;
    const cx = CANVAS_WIDTH * 0.5;
    drawHeroComoRow(ctx, cx, cy, state.s4ComoScale, state.s4ComoOpacity, state.s4ComoImpact, time);
  }

  ctx.restore();
}

function drawStandardStandingRow(
  ctx: CanvasRenderingContext2D,
  row: StandingRowSpec,
  cx: number,
  cy: number,
  alpha: number,
  blink: number
): void {
  const w = 780;
  const h = 92;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.transform(1, 0, -0.075, 1, 0, 0);

  const x = -w / 2;
  const y = -h / 2;

  traceRoundedRect(ctx, x, y, w, h, 18);
  const bg = ctx.createLinearGradient(x, y, x + w, y);
  bg.addColorStop(0, 'rgba(13, 39, 78, 0.85)');
  bg.addColorStop(1, 'rgba(7, 22, 49, 0.78)');
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.lineWidth = 3.5;
  ctx.strokeStyle = blink > 0.1 ? 'rgba(248, 113, 113, 0.85)' : row.pts ? 'rgba(56, 189, 248, 0.7)' : 'rgba(56, 130, 195, 0.38)';
  ctx.stroke();

  // Un-skew interior
  ctx.transform(1, 0, 0.075, 1, 0, 0);

  // Rank
  ctx.font = `italic 900 50px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = row.pts ? '#FFFFFF' : '#94A3B8';
  ctx.fillText(row.rank, -342, 3);

  // Club crest
  drawClubCrest(ctx, row.club, -222, 0, 62);

  // Club name
  ctx.font = `italic 900 52px ${DISPLAY_FONT}`;
  ctx.fillStyle = row.pts ? '#F8FAFC' : '#CBD5E1';
  ctx.fillText(row.name, -158, 3);

  // Points (for #1 & #2)
  if (row.pts) {
    ctx.font = `italic 800 46px ${DISPLAY_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#E0F2FE';
    ctx.fillText(row.pts, 352, 3);
  }

  ctx.restore();
}

function drawHeroComoRow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  opacity: number,
  impact: number,
  time: number
): void {
  const w = 856;
  const h = 158;

  ctx.save();
  ctx.globalAlpha *= opacity;

  // Impact spark shower
  drawSparkBurst(ctx, cx - w * 0.48, cy, impact, 24, 240, 401, 'gold');
  drawSparkBurst(ctx, cx + w * 0.48, cy, impact, 24, 240, 402, 'mixed');

  // Swirling luminous cyan + gold energy ribbons orbiting the hero row
  const spin = time * 2.1;
  drawEnergyArc(ctx, cx, cy, w * 0.54, h * 0.72, -0.05, spin, spin + 2.5, '#00E1FF', 13, 0.88);
  drawEnergyArc(ctx, cx, cy, w * 0.56, h * 0.78, 0.05, -spin * 0.8, -spin * 0.8 + 1.9, '#FFD54F', 6, 0.75);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.transform(1, 0, -0.075, 1, 0, 0);

  const x = -w / 2;
  const y = -h / 2;

  // Radiant electric blue interior + thick glowing brushed-gold border
  ctx.save();
  ctx.shadowColor = '#00C8FF';
  ctx.shadowBlur = 42;
  traceRoundedRect(ctx, x, y, w, h, 24);
  const heroBg = ctx.createLinearGradient(x, y, x + w, y + h);
  heroBg.addColorStop(0, '#0C3B78');
  heroBg.addColorStop(0.45, '#0077E6');
  heroBg.addColorStop(0.75, '#072A63');
  heroBg.addColorStop(1, '#0A2558');
  ctx.fillStyle = heroBg;
  ctx.fill();
  ctx.restore();

  // Thick metallic gold border
  ctx.save();
  ctx.shadowColor = '#FFCA28';
  ctx.shadowBlur = 24;
  traceRoundedRect(ctx, x, y, w, h, 24);
  ctx.lineWidth = 10;
  ctx.strokeStyle = createGoldGradient(ctx, y, y + h);
  ctx.stroke();
  ctx.restore();

  // Top luminous specular gleam
  ctx.save();
  traceRoundedRect(ctx, x + 5, y + 5, w - 10, h - 10, 19);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const topGleam = ctx.createRadialGradient(0, y, 10, 0, y, 360);
  topGleam.addColorStop(0, 'rgba(180, 248, 255, 0.55)');
  topGleam.addColorStop(1, 'rgba(0, 200, 255, 0)');
  ctx.fillStyle = topGleam;
  ctx.fillRect(x, y, w, h * 0.65);
  ctx.restore();

  // Un-skew interior typography & crest
  ctx.transform(1, 0, 0.075, 1, 0, 0);

  // "#3" gold bold
  ctx.save();
  ctx.font = `italic 900 72px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#030A18';
  ctx.lineWidth = 12;
  ctx.strokeText('#3', -382, 4);
  ctx.fillStyle = createGoldGradient(ctx, -34, 38);
  ctx.fillText('#3', -382, 4);
  ctx.restore();

  // Como crest (large & crisp)
  drawClubCrest(ctx, 'como', -246, 0, 96);

  // "COMO 1907" bold white
  ctx.save();
  ctx.font = `italic 900 76px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#030A18';
  ctx.lineWidth = 14;
  ctx.strokeText('COMO 1907', -168, 4);
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 225, 255, 0.65)';
  ctx.shadowBlur = 14;
  ctx.fillText('COMO 1907', -168, 4);
  ctx.restore();

  // "12 PTS (+14)" glowing gold right aligned
  ctx.save();
  ctx.font = `italic 900 54px ${DISPLAY_FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#030A18';
  ctx.lineWidth = 12;
  ctx.strokeText('12 PTS (+14)', 392, 4);
  ctx.fillStyle = createGoldGradient(ctx, -28, 30);
  ctx.shadowColor = 'rgba(255, 200, 40, 0.55)';
  ctx.shadowBlur = 12;
  ctx.fillText('12 PTS (+14)', 392, 4);
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

// ============================================================================
// SCENE 5 (29.8s – 37.5s): PENUTUP & CTA
// ============================================================================
function renderScene5(ctx: CanvasRenderingContext2D, state: MotionState, time: number): void {
  ctx.save();
  ctx.globalAlpha = state.s5Alpha;

  // Zoom-out entrance container centered on scene focal zone
  ctx.translate(CANVAS_WIDTH * 0.5, 760);
  ctx.scale(state.s5ZoomScale, state.s5ZoomScale);
  ctx.translate(-CANVAS_WIDTH * 0.5, -760);

  // 1. Split neon title "CESC FÀBREGAS EFFECT"
  if (state.s5TitleOpacity > 0.01) {
    drawFabregasTitle(ctx, CANVAS_WIDTH * 0.5, 345 + state.s5TitleY, state.s5TitleOpacity);
  }

  // 2. Left Neon Blue Card: "LOLOS MULUS"
  if (state.s5LeftCardOpacity > 0.01) {
    drawChoiceCard(ctx, {
      cx: 282 + state.s5LeftCardX,
      cy: 760,
      scale: state.s5LeftCardScale,
      opacity: state.s5LeftCardOpacity,
      theme: 'blue',
      lines: ['LOLOS', 'MULUS'],
      time,
    });
  }

  // 3. Right Neon Gold Card: "JUARA?" + Golden Sparks
  if (state.s5RightCardOpacity > 0.01) {
    drawSparkBurst(ctx, 972, 760, state.s5RightSpark, 34, 240, 505, 'gold');
    drawChoiceCard(ctx, {
      cx: 798 + state.s5RightCardX,
      cy: 760,
      scale: state.s5RightCardScale,
      opacity: state.s5RightCardOpacity,
      theme: 'gold',
      lines: ['JUARA?'],
      time,
    });
  }

  // 4. Center Circular "VS" Badge
  if (state.s5VsOpacity > 0.01 && state.s5VsScale > 0.01) {
    drawVsBadge(ctx, CANVAS_WIDTH * 0.5, 760, state.s5VsScale, state.s5VsOpacity);
  }

  // 5. Three fast-pulsing downward neon cyan chevron arrows (35.8s – 37.5s)
  if (state.s5ArrowsOpacity > 0.01) {
    drawPulsingChevrons(ctx, CANVAS_WIDTH * 0.5, 1085, state.s5ArrowsOpacity, time);
  }

  ctx.restore();
}

function drawFabregasTitle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  opacity: number
): void {
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.font = `italic 900 102px ${DISPLAY_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  const leftText = 'CESC FÀBREGAS ';
  const rightText = 'EFFECT';
  const leftW = ctx.measureText(leftText).width;
  const rightW = ctx.measureText(rightText).width;
  const totalW = leftW + rightW;
  const startX = cx - totalW / 2;

  ctx.textAlign = 'left';

  // Left: Electric neon blue "CESC FÀBREGAS"
  ctx.save();
  ctx.strokeStyle = '#031229';
  ctx.lineWidth = 14;
  ctx.strokeText(leftText, startX, cy);
  ctx.shadowColor = '#00D8FF';
  ctx.shadowBlur = 28;
  const blueGrad = ctx.createLinearGradient(0, cy - 55, 0, cy + 55);
  blueGrad.addColorStop(0, '#D8F8FF');
  blueGrad.addColorStop(0.5, '#38D6FF');
  blueGrad.addColorStop(1, '#0284C7');
  ctx.fillStyle = blueGrad;
  ctx.fillText(leftText, startX, cy);
  ctx.restore();

  // Right: Metallic gold "EFFECT"
  ctx.save();
  ctx.strokeStyle = '#031229';
  ctx.lineWidth = 14;
  ctx.strokeText(rightText, startX + leftW, cy);
  ctx.shadowColor = '#FFCA28';
  ctx.shadowBlur = 28;
  ctx.fillStyle = createGoldGradient(ctx, cy - 55, cy + 55);
  ctx.fillText(rightText, startX + leftW, cy);
  ctx.restore();

  ctx.restore();
}

function drawChoiceCard(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number;
    cy: number;
    scale: number;
    opacity: number;
    theme: 'blue' | 'gold';
    lines: string[];
    time: number;
  }
): void {
  const w = 395;
  const h = 400;
  const isBlue = opts.theme === 'blue';
  const accent = isBlue ? '#2FE6FF' : '#FFD447';
  const glowColor = isBlue ? '#00C8FF' : '#FFB700';

  ctx.save();
  ctx.globalAlpha *= opts.opacity;
  ctx.translate(opts.cx, opts.cy);
  const hoverBob = Math.sin(opts.time * 3.4 + (isBlue ? 0 : Math.PI)) * 5;
  ctx.translate(0, hoverBob);
  ctx.scale(opts.scale, opts.scale);

  const x = -w / 2;
  const y = -h / 2;

  // Dark glass fill + vivid neon border
  ctx.save();
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 34;
  traceRoundedRect(ctx, x, y, w, h, 34);
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, isBlue ? 'rgba(12, 42, 92, 0.85)' : 'rgba(56, 40, 16, 0.72)');
  bg.addColorStop(0.55, 'rgba(6, 18, 44, 0.9)');
  bg.addColorStop(1, isBlue ? 'rgba(8, 30, 72, 0.86)' : 'rgba(42, 32, 14, 0.78)');
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.lineWidth = 9;
  ctx.strokeStyle = isBlue ? accent : createGoldGradient(ctx, y, y + h);
  ctx.stroke();
  ctx.restore();

  // Glass diagonal reflection highlight
  ctx.save();
  traceRoundedRect(ctx, x + 5, y + 5, w - 10, h - 10, 29);
  ctx.clip();
  const sheen = ctx.createLinearGradient(x, y, x + w * 0.75, y + h * 0.75);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.03)');
  sheen.addColorStop(0.46, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  // Hot glowing edge flare
  ctx.globalCompositeOperation = 'lighter';
  const edgeFlare = ctx.createRadialGradient(
    isBlue ? x : x + w,
    0,
    4,
    isBlue ? x : x + w,
    0,
    130
  );
  edgeFlare.addColorStop(0, isBlue ? 'rgba(200, 252, 255, 0.85)' : 'rgba(255, 245, 195, 0.9)');
  edgeFlare.addColorStop(0.4, isBlue ? 'rgba(0, 200, 255, 0.35)' : 'rgba(255, 190, 40, 0.4)');
  edgeFlare.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = edgeFlare;
  ctx.fillRect(x - 40, y - 40, w + 80, h + 80);
  ctx.restore();

  // Bold card typography (nudged cleanly away from the center VS badge)
  ctx.save();
  const fontSize = opts.lines.length > 1 ? 98 : 104;
  const textNudgeX = isBlue ? -12 : 16;
  ctx.font = `italic 900 ${fontSize}px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const lineH = fontSize * 1.04;
  const startY = -((opts.lines.length - 1) * lineH) / 2;

  for (let i = 0; i < opts.lines.length; i += 1) {
    const ty = startY + i * lineH + 4;
    ctx.strokeStyle = '#030A18';
    ctx.lineWidth = 17;
    ctx.strokeText(opts.lines[i], textNudgeX, ty);
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 22;
    ctx.fillStyle = isBlue ? '#FFFFFF' : createGoldGradient(ctx, ty - 50, ty + 50);
    ctx.fillText(opts.lines[i], textNudgeX, ty);
  }
  ctx.restore();

  ctx.restore();
}

function drawVsBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  opacity: number
): void {
  const r = 74;

  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Dark circular badge fill
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#07142D';
  ctx.fill();

  // Split glowing ring: left cyan, right gold
  ctx.save();
  ctx.lineWidth = 10;
  ctx.shadowColor = '#00D8FF';
  ctx.shadowBlur = 20;
  ctx.strokeStyle = '#38E8FF';
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();

  ctx.shadowColor = '#FFCA28';
  ctx.shadowBlur = 20;
  ctx.strokeStyle = '#FFD447';
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
  ctx.restore();

  // "V" in cyan, "S" in gold
  ctx.font = `italic 900 84px ${DISPLAY_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#030A18';
  ctx.lineWidth = 10;

  ctx.textAlign = 'right';
  ctx.strokeText('V', 2, 5);
  ctx.fillStyle = '#5AE8FF';
  ctx.fillText('V', 2, 5);

  ctx.textAlign = 'left';
  ctx.strokeText('S', 2, 5);
  ctx.fillStyle = '#FFD84D';
  ctx.fillText('S', 2, 5);

  ctx.restore();
}

function drawPulsingChevrons(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  opacity: number,
  time: number
): void {
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.globalCompositeOperation = 'lighter';

  const spacing = 68;
  const armW = 78;
  const armH = 56;
  const thickness = 24;

  for (let i = 0; i < 3; i += 1) {
    // Cascading fast downward wave pulse
    const wave = 0.5 + 0.5 * Math.sin(time * 13 - i * 1.25);
    const bounceY = wave * 12;
    const cy = topY + i * spacing + bounceY;
    const alpha = 0.38 + wave * 0.62;

    ctx.save();
    ctx.globalAlpha = alpha * opacity;
    ctx.shadowColor = '#00E5FF';
    ctx.shadowBlur = 28;

    const grad = ctx.createLinearGradient(cx - armW, cy, cx + armW, cy + armH);
    grad.addColorStop(0, '#2AF5FF');
    grad.addColorStop(0.5, '#A6FFFF');
    grad.addColorStop(1, '#00B8FF');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(cx - armW, cy);
    ctx.lineTo(cx, cy + armH);
    ctx.lineTo(cx + armW, cy);
    ctx.lineTo(cx + armW - thickness, cy);
    ctx.lineTo(cx, cy + armH - thickness * 0.9);
    ctx.lineTo(cx - armW + thickness, cy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}
