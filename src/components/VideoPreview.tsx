import type { RefObject } from 'react';
import { CANVAS_HEIGHT, CANVAS_WIDTH, type SceneDefinition } from '../data/subtitles';
import { formatTimecode } from '../engine/timelineMath';

interface VideoPreviewProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  currentTime: number;
  activeScene: SceneDefinition;
  isPlaying: boolean;
  isExporting: boolean;
  exportProgress: number;
  hasVo: boolean;
}

export function VideoPreview({
  canvasRef,
  currentTime,
  activeScene,
  isPlaying,
  isExporting,
  exportProgress,
  hasVo,
}: VideoPreviewProps) {
  return (
    <section
      aria-label="Preview Video 9:16"
      className="relative flex flex-1 min-h-0 flex-col items-center justify-center bg-[#04070F] px-4 py-4 lg:py-5"
    >
      {/* Subtle top viewport context strip */}
      <div className="mb-3 flex w-full max-w-[460px] items-center justify-between text-xs text-slate-400">
        <span className="font-medium text-slate-200 truncate">
          Scene {activeScene.id}: {activeScene.title}
        </span>
        <span className="font-mono-tabular text-slate-400 shrink-0 ml-3">
          {formatTimecode(currentTime)} / 00:37.50
        </span>
      </div>

      {/* 9:16 Canvas Stage scaled cleanly to fit desktop viewport height without scroll */}
      <div
        className="relative flex items-center justify-center overflow-hidden rounded-xl border border-slate-800/90 bg-[#040B1A] shadow-2xl shadow-sky-950/30"
        style={{
          aspectRatio: '9 / 16',
          height: 'min(calc(100vh - 6.5rem), 820px)',
          maxWidth: '100%',
        }}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          data-testid="video-canvas"
          data-time={currentTime.toFixed(2)}
          data-scene={activeScene.id}
          data-playing={isPlaying ? 'true' : 'false'}
          data-vo-synced={hasVo ? 'true' : 'false'}
          className="h-full w-full block"
        />

        {/* Recording banner overlay during WebM export */}
        {isExporting && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-x-3 top-3 rounded-lg border border-sky-400/40 bg-[#040B1A]/90 px-3 py-2 backdrop-blur-sm"
          >
            <div className="flex items-center justify-between text-xs font-medium text-sky-200">
              <span>Merekam 1080×1920 @ 60 FPS</span>
              <span className="font-mono-tabular">{Math.round(exportProgress * 100)}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-sky-400 transition-[width] duration-75"
                style={{ width: `${Math.round(exportProgress * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
