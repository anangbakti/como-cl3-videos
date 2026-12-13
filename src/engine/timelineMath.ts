import { SCENES, TOTAL_DURATION, type SceneDefinition } from '../data/subtitles';

export interface Vec2 {
  x: number;
  y: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clampTime(time: number): number {
  if (!Number.isFinite(time)) {
    return 0;
  }
  return clamp(time, 0, TOTAL_DURATION);
}

export function getSceneAtTime(time: number): SceneDefinition {
  const t = clampTime(time);
  for (let i = SCENES.length - 1; i >= 0; i -= 1) {
    if (t >= SCENES[i].start) {
      return SCENES[i];
    }
  }
  return SCENES[0];
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe - Math.floor(safe)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export interface ShakeEvent {
  start: number;
  duration: number;
  intensity: number;
}

export const CAMERA_SHAKE_EVENTS: ShakeEvent[] = [
  { start: 1.7, duration: 0.16, intensity: 22 },
  { start: 9.2, duration: 0.15, intensity: 14 },
  { start: 11.3, duration: 0.15, intensity: 18 },
  { start: 12.9, duration: 0.15, intensity: 20 },
  { start: 15.0, duration: 0.15, intensity: 18 },
  { start: 21.0, duration: 0.18, intensity: 24 },
  { start: 33.4, duration: 0.14, intensity: 12 },
  { start: 34.3, duration: 0.15, intensity: 16 },
];

/**
 * Computes deterministic damped camera shake (dx, dy) for a given timeline time.
 */
export function computeCameraShake(
  time: number,
  events: ShakeEvent[] = CAMERA_SHAKE_EVENTS
): Vec2 {
  let dx = 0;
  let dy = 0;

  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i];
    const dt = time - ev.start;
    if (dt >= 0 && dt <= ev.duration) {
      const progress = dt / ev.duration;
      const decay = Math.pow(1 - progress, 2);
      const amp = ev.intensity * decay;
      dx += Math.sin(dt * 190 + i * 3.1) * amp;
      dy += Math.cos(dt * 235 + i * 1.7) * amp * 0.85;
    }
  }

  return { x: dx, y: dy };
}

/**
 * Evaluates a cubic Bezier curve at parameter t in [0, 1].
 */
export function evalCubicBezier(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

/**
 * Evaluates the tangent vector of a cubic Bezier curve at parameter t in [0, 1].
 */
export function evalCubicBezierTangent(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  return {
    x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
    y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y),
  };
}

/**
 * Deterministic hash returning a float in [0, 1) for reproducible procedural sparks/particles
 * across scrubbing and 60 FPS export.
 */
export function seededRandom(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}
