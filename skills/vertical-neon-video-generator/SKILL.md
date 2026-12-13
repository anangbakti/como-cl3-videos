---
name: vertical-neon-video-generator
description: >
  Build a 9:16 (1080x1920, 60 FPS) procedural 2D motion-graphics video generator
  in React using HTML5 Canvas 2D, GSAP Timeline master-clock synchronization,
  dynamic safe-zone subtitles (.SRT support), Web Audio API (VO master clock,
  procedural BGM/SFX, 3-channel mixer), and 60 FPS WebM video+audio export via
  MediaRecorder. Use when creating automated vertical short-form sports,
  editorial, or data-storytelling video generators for Reels, TikTok, or Shorts.
---

# 9:16 Procedural Motion-Graphics Video Generator

This skill defines the architecture and implementation patterns for building a
frame-accurate, 60 FPS vertical (`1080x1920`, 9:16) motion-graphics video
generator that runs entirely in the browser with zero external video/image
assets and exports synchronized `.webm` video + audio.

--------------------------------------------------------------------------------

## 1. Core Architecture & Frame-Sync Principle

Never let GSAP run on an independent `requestAnimationFrame` timer when audio
synchronization or scrubbing is required. Instead, treat **GSAP as a deterministic
state evaluator** driven by a single Master Clock:

```
┌───────────────────────────┐
│  Master Clock (seconds)   │
│  - VO AudioContext clock  │  (if VO uploaded: 100% locked to AudioBuffer)
│  - Or internal AudioCtx   │  (fallback clock during preview/export)
└─────────────┬─────────────┘
              │ tl.seek(currentTime, false)
              ▼
┌───────────────────────────┐
│  Paused GSAP Timeline     │  Mutates plain numeric MotionState object
│  (back.out(1.7),          │  (alphas, positions, scales, curve progress,
│   power3.out, etc.)       │   flashAlpha, impact bursts)
└─────────────┬─────────────┘
              │ renderVideoFrame(ctx, state, currentTime, subtitles)
              ▼
┌───────────────────────────┐
│  HTML5 <canvas> 2D        │  Internal resolution: 1080 x 1920
│  (60 FPS render loop)     │  CSS-scaled to fit desktop viewport without scroll
└─────────────┬─────────────┘
              │ canvas.captureStream(60) + AudioMediaStreamDestination
              ▼
┌───────────────────────────┐
│  MediaRecorder            │  Exports video/webm;codecs=vp9,opus
│  (Auto-record 0 -> T_end) │  Downloads final .webm automatically
└───────────────────────────┘
```

### Mandatory Rules
1. **Paused Timeline**: Create the timeline with `gsap.timeline({ paused: true })`
   and reserve exact total duration via `tl.set(state, {}, TOTAL_DURATION)`.
2. **No React State at 60 Hz**: Store `currentTimeRef`, `isPlayingRef`, and
   `subtitlesRef` in `useRef`. Throttle React UI timecode/progress updates to
   ~20 Hz (every ~45ms) so the 60 FPS canvas loop never drops frames.
3. **Deterministic Randomness**: Never call `Math.random()` inside the canvas
   render loop—use a deterministic hash (`seededRandom(seed)`) so scrubbing
   backward/forward produces identical particle/spark frames.

--------------------------------------------------------------------------------

## 2. Procedural Canvas 2D Visual Language (1080×1920)

All visuals are drawn procedurally at `1080x1920` so every element scales
cleanly and animates smoothly at 60 FPS:

- **Deep Sport/Neon Backdrop**:
  - Radial navy background (`#09224E` -> `#05122C` -> `#040B1A`).
  - Dual moving 2D perspective grids (ceiling horizon ~25.5% Y, floor horizon
    ~74.5% Y) with quadratic row spacing scrolling toward the viewer.
  - Floating ambient bokeh particles (`globalCompositeOperation = 'lighter'`).
- **Impact Juice**:
  - **Camera Shake**: Deterministic damped sinusoidal offset `(dx, dy)` active
    for `0.14s–0.18s` on major slam/impact timestamps, wrapped around scene
    layers (excluding subtitles so text stays razor-sharp).
  - **Additive Flash & Sparks**: Radial impact flash (`flashAlpha`) + outward
    spark streaks (`drawSparkBurst`) + orbiting elliptical energy arcs
    (`drawEnergyArc`) using `lighter` composite blending and `ctx.shadowBlur`.
- **Athletic Typography & Metallic Gold**:
  - Use a condensed athletic display face (e.g., `Barlow Condensed` italic
    800–900) with thick dark outlines (`lineJoin = 'round'`) and brushed-gold
    vertical linear gradients (`#FFF6C2` -> `#FFD84D` -> `#F5A614` -> `#C47705`).
- **Procedural Cards & Crests**:
  - Skewed dark-glass cards (`ctx.transform(1, 0, -0.065, 1, 0, 0)`), diagonal
    specular glass sheen, neon cyan/gold borders, and un-skewed interior text.
  - Draw club/brand emblems using Canvas 2D vector paths (`arc`, `quadraticCurveTo`,
    `clip`) rather than raster images.

--------------------------------------------------------------------------------

## 3. Dynamic Safe-Zone Subtitles & `.SRT` Support

- **Safe Zone Placement**: Position subtitles at **~77% canvas height**
  (`CANVAS_HEIGHT * 0.77`) so captions stay clear of TikTok/Reels/Shorts bottom
  UI overlays.
- **Styling**: Extra-bold italic uppercase (`italic 900`), crisp white text with
  electric yellow keyword highlights (`#FFE81A`), thick black outline (`#020612`),
  and drop shadow.
- **Animation**: Per-cue `back.out` pop-scale entrance (`0.78 -> 1.0` over
  `0.14s`) and fast fade-out (`0.08s`) at cue end.
- **Line Wrapping & Highlighting**:
  - Split long phrases into at most 2 balanced lines near the midpoint or right
    before the trailing highlight phrase.
  - Auto-scale horizontally (`fitScale`) if a custom `.SRT` cue exceeds safe width.
- **Custom `.SRT` Override**: Include a pure `parseSrtContent(text)` utility
  supporting `,` and `.` millisecond separators (`HH:MM:SS,mmm --> HH:MM:SS,mmm`)
  and allow resetting back to the built-in subtitle cues.

--------------------------------------------------------------------------------

## 4. Web Audio API Engine & VO Master Clock

Implement a dedicated `StudioAudioEngine` class using a single `AudioContext`:

1. **Routing Graph**:
   ```
   VO BufferSource   ──► voGain   ──┐
   BGM Synth / File  ──► bgmGain  ──┼──► masterGain ──► ctx.destination
   SFX Synth         ──► sfxGain  ──┘               └──► MediaStreamDestination
   ```
2. **VO Master Clock**:
   - Decode uploaded `.mp3`/`.wav` via `ctx.decodeAudioData(buffer.slice(0))`.
   - Anchor playback to `startAt = ctx.currentTime + 0.03` and compute the
     current timeline position via `playStartOffset + (ctx.currentTime - playStartCtxTime)`.
   - Both the VO `AudioBufferSourceNode` and the procedural scheduler share the
     exact same `startAt` anchor, guaranteeing zero drift between voice and visuals.
3. **Procedural BGM & SFX (Lookahead Scheduler)**:
   - Run `tickScheduler()` inside the `requestAnimationFrame` loop with a `140ms`
     lookahead window.
   - **Procedural BGM**: 128 BPM step sequencer synthesizing kick, filtered
     sawtooth bassline, noise hi-hats, and intensity-ramped synth arpeggios,
     with an automatic fade-out near the end of the timeline.
   - **Procedural SFX**: Synthesize impact sub-booms, bandpass-swept noise
     whooshes for scene transitions, and punch/pop hits on card entrances.
4. **3-Channel Mixer**:
   - Independent sliders + mute toggles for **VO** (default `100%`), **BGM**
     (default `25%`), and **SFX** (default `60%`) using `gain.setTargetAtTime`.

--------------------------------------------------------------------------------

## 5. 60 FPS WebM Export Pipeline

When the user triggers **Export Video (.webm)**:
1. Stop any active preview playback and reset timeline to `0.0s`.
2. Combine video and audio tracks into one `MediaStream`:
   - Video: `canvas.captureStream(60)`
   - Audio: `audioEngine.getExportStream()` (`createMediaStreamDestination()`)
3. Initialize `MediaRecorder` preferring `video/webm;codecs=vp9,opus` (with
   fallback to `vp8,opus` / `video/webm`) at `10 Mbps` video / `192 kbps` audio.
4. Run the playback loop from `0.0s` to `TOTAL_DURATION`, updating a live
   progress bar (`0% -> 100%`). Provide a **Cancel Export** button.
5. On completion (`masterTime >= TOTAL_DURATION`), stop the recorder, assemble
   the `Blob`, trigger automatic download, and revoke the object URL.

--------------------------------------------------------------------------------

## 6. Studio UI Layout & Checklist

- **Viewport Fit**: Split layout with the scaled 9:16 preview stage on the left
  (fitting `100vh` on desktop without page scroll) and a fixed-width (`~440px`)
  dark studio control sidebar on the right.
- **Controls**:
  - Play / Pause, Restart (`0.0s`), range scrubber (`step=0.01`), and clickable
    scene jump markers.
  - Upload VO (`.mp3`/`.wav`), optional Custom BGM, optional Custom `.SRT`, and
    clear/reset buttons for each.
  - 3-channel Volume Mixer + Export Video (`.webm`) button with progress state.
- **Verification**:
  - Unit-test pure timeline math, camera shake, Bezier math, and `.SRT` parser
    with `node:test` + `tsx --test`.
  - Verify all scenes, playback progression, and zero console errors in a real
    headless browser.
