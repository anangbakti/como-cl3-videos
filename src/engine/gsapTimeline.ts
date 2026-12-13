import gsap from 'gsap';
import { TOTAL_DURATION } from '../data/subtitles';

export interface MotionState {
  // Global transition & finish
  whooshProgress: number; // 0 -> 1 sweep across screen
  flashAlpha: number; // additive white/cyan impact flash
  globalFadeOut: number; // 1 -> 0 at 37.0 - 37.5s

  // Scene 1 (0.0 - 3.5s): Hook Kontras
  s1Alpha: number;
  s1TagOpacity: number;
  s1TagScale: number;
  s1TagY: number;
  s1TagGlitch: number;
  s1ArrowProgress: number;
  s1ArrowGlow: number;
  s1BadgeScale: number;
  s1BadgeOpacity: number;
  s1BadgeY: number;
  s1SparkBurst: number;

  // Scene 2 (3.5 - 11.0s): Grafik Kenaikan Como
  s2Alpha: number;
  s2SlideX: number;
  s2HeaderScale: number;
  s2HeaderOpacity: number;
  s2CurveProgress: number;
  s2Node0Scale: number; // Serie D (4.5s)
  s2Node1Scale: number; // Serie C (5.5s)
  s2Node2Scale: number; // Serie B (6.5s)
  s2Node3Scale: number; // Serie A (7.8s)
  s2StarScale: number; // UCL #3 (9.2s)
  s2StarBurst: number;

  // Scene 3 (11.0 - 18.0s): 3 Kartu Skor
  s3Alpha: number;
  s3Card1X: number;
  s3Card1Scale: number;
  s3Card1Opacity: number;
  s3Card1Impact: number;
  s3Card2X: number;
  s3Card2Scale: number;
  s3Card2Opacity: number;
  s3Card2Impact: number;
  s3Card3X: number;
  s3Card3Scale: number;
  s3Card3Opacity: number;
  s3Card3Impact: number;

  // Scene 4 (18.0 - 29.8s): Papan Klasemen UCL
  s4Alpha: number;
  s4HeaderY: number;
  s4HeaderOpacity: number;
  s4TableProgress: number;
  s4ComoY: number; // Offset from final #3 slot (positive = below)
  s4ComoScale: number;
  s4ComoOpacity: number;
  s4ComoImpact: number;
  s4BarcaDim: number; // 0 = base dim, 1 = extra faded
  s4BarcaBlink: number;
  s4LiverpoolDim: number;
  s4LiverpoolBlink: number;
  s4ManCityDim: number;
  s4ManCityBlink: number;

  // Scene 5 (29.8 - 37.5s): Penutup & CTA
  s5Alpha: number;
  s5ZoomScale: number;
  s5TitleOpacity: number;
  s5TitleY: number;
  s5LeftCardScale: number;
  s5LeftCardX: number;
  s5LeftCardOpacity: number;
  s5VsScale: number;
  s5VsOpacity: number;
  s5RightCardScale: number;
  s5RightCardX: number;
  s5RightCardOpacity: number;
  s5RightSpark: number;
  s5ArrowsOpacity: number;
}

export function createInitialMotionState(): MotionState {
  return {
    whooshProgress: 0,
    flashAlpha: 0,
    globalFadeOut: 1,

    s1Alpha: 1,
    s1TagOpacity: 0,
    s1TagScale: 0.65,
    s1TagY: 90,
    s1TagGlitch: 0,
    s1ArrowProgress: 0,
    s1ArrowGlow: 0,
    s1BadgeScale: 0,
    s1BadgeOpacity: 0,
    s1BadgeY: -80,
    s1SparkBurst: 0,

    s2Alpha: 0,
    s2SlideX: 0,
    s2HeaderScale: 0.5,
    s2HeaderOpacity: 0,
    s2CurveProgress: 0,
    s2Node0Scale: 0,
    s2Node1Scale: 0,
    s2Node2Scale: 0,
    s2Node3Scale: 0,
    s2StarScale: 0,
    s2StarBurst: 0,

    s3Alpha: 0,
    s3Card1X: -950,
    s3Card1Scale: 0.85,
    s3Card1Opacity: 0,
    s3Card1Impact: 0,
    s3Card2X: 950,
    s3Card2Scale: 0.85,
    s3Card2Opacity: 0,
    s3Card2Impact: 0,
    s3Card3X: -950,
    s3Card3Scale: 0.85,
    s3Card3Opacity: 0,
    s3Card3Impact: 0,

    s4Alpha: 0,
    s4HeaderY: -60,
    s4HeaderOpacity: 0,
    s4TableProgress: 0,
    s4ComoY: 720,
    s4ComoScale: 0.82,
    s4ComoOpacity: 0,
    s4ComoImpact: 0,
    s4BarcaDim: 0,
    s4BarcaBlink: 0,
    s4LiverpoolDim: 0,
    s4LiverpoolBlink: 0,
    s4ManCityDim: 0,
    s4ManCityBlink: 0,

    s5Alpha: 0,
    s5ZoomScale: 1.45,
    s5TitleOpacity: 0,
    s5TitleY: -50,
    s5LeftCardScale: 0.3,
    s5LeftCardX: -260,
    s5LeftCardOpacity: 0,
    s5VsScale: 0,
    s5VsOpacity: 0,
    s5RightCardScale: 0.3,
    s5RightCardX: 260,
    s5RightCardOpacity: 0,
    s5RightSpark: 0,
    s5ArrowsOpacity: 0,
  };
}

export interface MasterTimelineBundle {
  timeline: gsap.core.Timeline;
  state: MotionState;
}

/**
 * Builds the exact 37.5-second paused GSAP master timeline synchronized via tl.seek(t).
 */
export function buildMasterTimeline(): MasterTimelineBundle {
  const state = createInitialMotionState();
  const tl = gsap.timeline({ paused: true });

  // Reserve exact 37.5s timeline length
  tl.set(state, {}, TOTAL_DURATION);

  // =========================================================================
  // SCENE 1 (0.0s – 3.5s): HOOK KONTRAS
  // =========================================================================
  tl.set(state, { s1Alpha: 1, s2Alpha: 0, s3Alpha: 0, s4Alpha: 0, s5Alpha: 0 }, 0);

  // 0.1s: Grey cracked tag "SERIE D" enters with glitch
  tl.to(
    state,
    { s1TagOpacity: 1, s1TagScale: 1, s1TagY: 0, duration: 0.45, ease: 'back.out(1.7)' },
    0.1
  );
  tl.to(state, { s1TagGlitch: 1, duration: 0.12, ease: 'power3.out' }, 0.12);
  tl.to(state, { s1TagGlitch: 0.25, duration: 0.18, ease: 'power2.out' }, 0.24);
  tl.to(state, { s1TagGlitch: 0.8, duration: 0.08 }, 0.72);
  tl.to(state, { s1TagGlitch: 0, duration: 0.12 }, 0.8);

  // 1.7s: Neon blue energy arrow rockets up + flash + "#3 LIGA CHAMPIONS" shield emblem
  tl.to(state, { s1ArrowProgress: 1, s1ArrowGlow: 1, duration: 0.42, ease: 'power3.out' }, 1.65);
  tl.to(state, { flashAlpha: 0.72, duration: 0.06, ease: 'power2.out' }, 1.7);
  tl.to(state, { flashAlpha: 0, duration: 0.32, ease: 'power3.out' }, 1.76);
  tl.to(
    state,
    { s1BadgeOpacity: 1, s1BadgeScale: 1, s1BadgeY: 0, duration: 0.58, ease: 'back.out(1.7)' },
    1.72
  );
  tl.to(state, { s1SparkBurst: 1, duration: 0.85, ease: 'power3.out' }, 1.72);

  // Scene 1 -> Scene 2 Whoosh transition at 3.5s
  tl.to(state, { s1Alpha: 0, duration: 0.22, ease: 'power3.in' }, 3.32);
  tl.fromTo(
    state,
    { whooshProgress: 0 },
    { whooshProgress: 1, duration: 0.36, ease: 'power3.inOut' },
    3.38
  );
  tl.set(state, { whooshProgress: 0 }, 3.76);

  // =========================================================================
  // SCENE 2 (3.5s – 11.0s): GRAFIK KENAIKAN COMO
  // =========================================================================
  tl.set(state, { s2Alpha: 1, s2SlideX: 280 }, 3.5);
  tl.to(state, { s2SlideX: 0, duration: 0.42, ease: 'power3.out' }, 3.5);
  tl.to(
    state,
    { s2HeaderOpacity: 1, s2HeaderScale: 1, duration: 0.55, ease: 'back.out(1.7)' },
    3.58
  );

  // 4.3s – 10.5s: Rising glowing 2D curve passing through 5 sequential milestone nodes
  // Curve progress maps cleanly to node timestamps:
  // 0.06 @ 4.5s (Serie D), 0.28 @ 5.5s (Serie C), 0.50 @ 6.5s (Serie B), 0.73 @ 7.8s (Serie A), 0.96 @ 9.2s (UCL #3)
  tl.to(state, { s2CurveProgress: 0.08, duration: 0.22, ease: 'power2.out' }, 4.3);
  tl.to(state, { s2CurveProgress: 0.29, duration: 1.0, ease: 'power2.inOut' }, 4.52);
  tl.to(state, { s2CurveProgress: 0.51, duration: 1.0, ease: 'power2.inOut' }, 5.52);
  tl.to(state, { s2CurveProgress: 0.74, duration: 1.28, ease: 'power2.inOut' }, 6.52);
  tl.to(state, { s2CurveProgress: 0.96, duration: 1.4, ease: 'power3.out' }, 7.8);
  tl.to(state, { s2CurveProgress: 1.0, duration: 1.25, ease: 'power2.out' }, 9.2);

  tl.to(state, { s2Node0Scale: 1, duration: 0.36, ease: 'back.out(1.7)' }, 4.5);
  tl.to(state, { s2Node1Scale: 1, duration: 0.36, ease: 'back.out(1.7)' }, 5.5);
  tl.to(state, { s2Node2Scale: 1, duration: 0.36, ease: 'back.out(1.7)' }, 6.5);
  tl.to(state, { s2Node3Scale: 1, duration: 0.38, ease: 'back.out(1.7)' }, 7.8);
  tl.to(state, { s2StarScale: 1, duration: 0.52, ease: 'back.out(1.7)' }, 9.2);
  tl.to(state, { s2StarBurst: 1, duration: 0.9, ease: 'power3.out' }, 9.2);
  tl.to(state, { flashAlpha: 0.38, duration: 0.06 }, 9.2);
  tl.to(state, { flashAlpha: 0, duration: 0.28, ease: 'power3.out' }, 9.26);

  // Scene 2 -> Scene 3 Whoosh transition at 11.0s
  tl.to(state, { s2Alpha: 0, duration: 0.22, ease: 'power3.in' }, 10.8);
  tl.fromTo(
    state,
    { whooshProgress: 0 },
    { whooshProgress: 1, duration: 0.34, ease: 'power3.inOut' },
    10.88
  );
  tl.set(state, { whooshProgress: 0 }, 11.24);

  // =========================================================================
  // SCENE 3 (11.0s – 18.0s): 3 KARTU SKOR PEMBANTAIAN
  // =========================================================================
  tl.set(state, { s3Alpha: 1 }, 11.0);

  // Card 1 (11.3s): COMO 9 - 1 LENS
  tl.to(
    state,
    { s3Card1X: 0, s3Card1Scale: 1, s3Card1Opacity: 1, duration: 0.48, ease: 'back.out(1.7)' },
    11.3
  );
  tl.to(state, { s3Card1Impact: 1, duration: 0.7, ease: 'power3.out' }, 11.3);
  tl.to(state, { flashAlpha: 0.28, duration: 0.05 }, 11.3);
  tl.to(state, { flashAlpha: 0, duration: 0.2, ease: 'power3.out' }, 11.35);

  // Card 2 (12.9s): COMO 4 - 1 MAN UNITED
  tl.to(
    state,
    { s3Card2X: 0, s3Card2Scale: 1, s3Card2Opacity: 1, duration: 0.48, ease: 'back.out(1.7)' },
    12.9
  );
  tl.to(state, { s3Card2Impact: 1, duration: 0.7, ease: 'power3.out' }, 12.9);
  tl.to(state, { flashAlpha: 0.32, duration: 0.05 }, 12.9);
  tl.to(state, { flashAlpha: 0, duration: 0.22, ease: 'power3.out' }, 12.95);

  // Card 3 (15.0s): COMO 1 - 0 AEK ATHENS
  tl.to(
    state,
    { s3Card3X: 0, s3Card3Scale: 1, s3Card3Opacity: 1, duration: 0.48, ease: 'back.out(1.7)' },
    15.0
  );
  tl.to(state, { s3Card3Impact: 1, duration: 0.7, ease: 'power3.out' }, 15.0);
  tl.to(state, { flashAlpha: 0.28, duration: 0.05 }, 15.0);
  tl.to(state, { flashAlpha: 0, duration: 0.2, ease: 'power3.out' }, 15.05);

  // Scene 3 -> Scene 4 transition at 18.0s
  tl.to(state, { s3Alpha: 0, duration: 0.22, ease: 'power3.in' }, 17.78);
  tl.fromTo(
    state,
    { whooshProgress: 0 },
    { whooshProgress: 1, duration: 0.34, ease: 'power3.inOut' },
    17.85
  );
  tl.set(state, { whooshProgress: 0 }, 18.2);

  // =========================================================================
  // SCENE 4 (18.0s – 29.8s): PAPAN KLASEMEN UCL
  // =========================================================================
  tl.set(state, { s4Alpha: 1 }, 18.0);
  tl.to(
    state,
    { s4HeaderOpacity: 1, s4HeaderY: 0, duration: 0.45, ease: 'power3.out' },
    18.02
  );
  tl.to(state, { s4TableProgress: 1, duration: 0.95, ease: 'power3.out' }, 18.12);

  // 21.0s: Hero row #3 COMO 1907 rockets up from below and locks into #3
  tl.to(
    state,
    { s4ComoOpacity: 1, s4ComoY: 0, s4ComoScale: 1, duration: 0.56, ease: 'back.out(1.7)' },
    21.0
  );
  tl.to(state, { s4ComoImpact: 1, duration: 1.0, ease: 'power3.out' }, 21.04);
  tl.to(state, { flashAlpha: 0.55, duration: 0.06 }, 21.02);
  tl.to(state, { flashAlpha: 0, duration: 0.32, ease: 'power3.out' }, 21.08);

  // 24.9s Barcelona blink & fade
  tl.to(state, { s4BarcaBlink: 1, duration: 0.12 }, 24.9);
  tl.to(state, { s4BarcaBlink: 0, s4BarcaDim: 1, duration: 0.42, ease: 'power3.out' }, 25.02);

  // 25.9s Liverpool blink & fade
  tl.to(state, { s4LiverpoolBlink: 1, duration: 0.12 }, 25.9);
  tl.to(state, { s4LiverpoolBlink: 0, s4LiverpoolDim: 1, duration: 0.42, ease: 'power3.out' }, 26.02);

  // 27.1s Man City blink & fade
  tl.to(state, { s4ManCityBlink: 1, duration: 0.12 }, 27.1);
  tl.to(state, { s4ManCityBlink: 0, s4ManCityDim: 1, duration: 0.42, ease: 'power3.out' }, 27.22);

  // Scene 4 -> Scene 5 transition at 29.8s
  tl.to(state, { s4Alpha: 0, duration: 0.24, ease: 'power3.in' }, 29.58);
  tl.fromTo(
    state,
    { whooshProgress: 0 },
    { whooshProgress: 1, duration: 0.32, ease: 'power3.inOut' },
    29.66
  );
  tl.set(state, { whooshProgress: 0 }, 30.0);

  // =========================================================================
  // SCENE 5 (29.8s – 37.5s): PENUTUP & CTA
  // =========================================================================
  tl.set(state, { s5Alpha: 1 }, 29.8);
  // Fast zoom-out reveal
  tl.to(state, { s5ZoomScale: 1, duration: 0.55, ease: 'power3.out' }, 29.8);
  tl.to(
    state,
    { s5TitleOpacity: 1, s5TitleY: 0, duration: 0.55, ease: 'back.out(1.7)' },
    29.85
  );

  // 33.4s: Left neon blue card "LOLOS MULUS" + "VS" circle badge
  tl.to(
    state,
    {
      s5LeftCardOpacity: 1,
      s5LeftCardScale: 1,
      s5LeftCardX: 0,
      duration: 0.52,
      ease: 'back.out(1.7)',
    },
    33.4
  );
  tl.to(
    state,
    { s5VsOpacity: 1, s5VsScale: 1, duration: 0.45, ease: 'back.out(1.7)' },
    33.52
  );

  // 34.3s: Right neon gold card "JUARA?" with sparks
  tl.to(
    state,
    {
      s5RightCardOpacity: 1,
      s5RightCardScale: 1,
      s5RightCardX: 0,
      duration: 0.52,
      ease: 'back.out(1.7)',
    },
    34.3
  );
  tl.to(state, { s5RightSpark: 1, duration: 0.9, ease: 'power3.out' }, 34.3);
  tl.to(state, { flashAlpha: 0.34, duration: 0.05 }, 34.3);
  tl.to(state, { flashAlpha: 0, duration: 0.24, ease: 'power3.out' }, 34.35);

  // 35.8s – 37.5s: 3 pulsing neon chevron arrows
  tl.to(state, { s5ArrowsOpacity: 1, duration: 0.3, ease: 'power3.out' }, 35.8);

  // 37.0s – 37.5s: Smooth fade out
  tl.to(state, { globalFadeOut: 0, duration: 0.5, ease: 'power2.inOut' }, 37.0);

  // Ensure initial frame 0 state is applied
  tl.seek(0);

  return { timeline: tl, state };
}
