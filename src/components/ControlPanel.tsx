import { useRef, type ChangeEvent } from 'react';
import {
  Download,
  FileText,
  Mic,
  Music,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SCENES, TOTAL_DURATION, type SceneDefinition } from '../data/subtitles';
import type { MixerVolumes } from '../engine/audioEngine';
import { formatTimecode } from '../engine/timelineMath';

interface LoadedAssetInfo {
  name: string;
  detail: string;
}

interface ControlPanelProps {
  currentTime: number;
  activeScene: SceneDefinition;
  isPlaying: boolean;
  isExporting: boolean;
  exportProgress: number;
  exportStatus: string | null;
  errorMessage: string | null;
  voAsset: LoadedAssetInfo | null;
  bgmAsset: LoadedAssetInfo | null;
  srtAsset: LoadedAssetInfo | null;
  volumes: MixerVolumes;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeek: (time: number) => void;
  onSelectScene: (scene: SceneDefinition) => void;
  onUploadVo: (file: File) => void;
  onClearVo: () => void;
  onUploadBgm: (file: File) => void;
  onClearBgm: () => void;
  onUploadSrt: (file: File) => void;
  onClearSrt: () => void;
  onChangeVolume: (channel: keyof MixerVolumes, value: number) => void;
  onStartExport: () => void;
  onCancelExport: () => void;
}

export function ControlPanel({
  currentTime,
  activeScene,
  isPlaying,
  isExporting,
  exportProgress,
  exportStatus,
  errorMessage,
  voAsset,
  bgmAsset,
  srtAsset,
  volumes,
  onTogglePlay,
  onRestart,
  onSeek,
  onSelectScene,
  onUploadVo,
  onClearVo,
  onUploadBgm,
  onClearBgm,
  onUploadSrt,
  onClearSrt,
  onChangeVolume,
  onStartExport,
  onCancelExport,
}: ControlPanelProps) {
  const voInputRef = useRef<HTMLInputElement | null>(null);
  const bgmInputRef = useRef<HTMLInputElement | null>(null);
  const srtInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (
    e: ChangeEvent<HTMLInputElement>,
    callback: (file: File) => void
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      callback(file);
    }
    e.target.value = '';
  };

  return (
    <aside
      aria-label="Panel Kontrol Studio"
      className="flex w-full shrink-0 flex-col justify-between border-t border-slate-800/80 bg-[#0A101E] px-5 py-4 lg:h-screen lg:w-[440px] lg:overflow-y-auto lg:border-l lg:border-t-0"
    >
      <div className="space-y-4">
        {/* Header */}
        <header className="border-b border-slate-800/80 pb-3">
          <h1 className="text-lg font-semibold tracking-tight text-white">
            Como 1907 Tembus #3 Liga Champions
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
            <span>1080×1920 (9:16)</span>
            <span aria-hidden="true">·</span>
            <span>60 FPS</span>
            <span aria-hidden="true">·</span>
            <span>37.5 Detik</span>
            <span aria-hidden="true">·</span>
            <span>{voAsset ? 'Clock: Audio VO' : 'Clock: Internal'}</span>
          </div>
        </header>

        {/* Playback & Timeline Scrubber */}
        <section aria-label="Kontrol Pemutaran dan Timeline" className="space-y-3 border-b border-slate-800/80 pb-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onTogglePlay}
                disabled={isExporting}
                aria-label={isPlaying ? 'Jeda Preview' : 'Putar Preview'}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={onRestart}
                disabled={isExporting}
                aria-label="Ulang dari 0 detik"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restart</span>
              </button>
            </div>

            <div className="text-right">
              <div className="font-mono-tabular text-sm font-semibold text-sky-300">
                {formatTimecode(currentTime)}
              </div>
              <div className="font-mono-tabular text-[11px] text-slate-500">
                / {formatTimecode(TOTAL_DURATION)}
              </div>
            </div>
          </div>

          {/* Scrubber slider */}
          <div className="space-y-2">
            <label htmlFor="timeline-scrubber" className="sr-only">
              Timeline Scrubber (0.0 sampai 37.5 detik)
            </label>
            <input
              id="timeline-scrubber"
              type="range"
              min={0}
              max={TOTAL_DURATION}
              step={0.01}
              value={currentTime}
              disabled={isExporting}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="studio-slider w-full disabled:cursor-not-allowed disabled:opacity-50"
            />

            {/* Proportional 5-Scene Jump Bar */}
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Penanda 5 Scene">
              {SCENES.map((scene) => {
                const isActive = activeScene.id === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    disabled={isExporting}
                    onClick={() => onSelectScene(scene)}
                    title={`${scene.title} (${scene.start.toFixed(1)}s – ${scene.end.toFixed(1)}s)`}
                    className={`rounded-md border px-1.5 py-1.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-50 ${
                      isActive
                        ? 'border-sky-400/80 bg-sky-500/20 text-sky-200'
                        : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-[11px] font-semibold leading-tight whitespace-nowrap truncate">
                      {scene.shortLabel}
                    </div>
                    <div className="font-mono-tabular mt-0.5 text-[10px] opacity-75">
                      {scene.start.toFixed(1)}s
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Media Assets: VO (primary), Custom BGM, Custom SRT */}
        <section aria-label="Audio dan Subtitle" className="space-y-2.5 border-b border-slate-800/80 pb-4">
          <h2 className="text-xs font-semibold text-slate-300">Audio &amp; Subtitle</h2>

          {/* Hidden File Inputs */}
          <input
            ref={voInputRef}
            type="file"
            accept=".mp3,.wav,.m4a,.ogg,audio/*"
            className="hidden"
            onChange={(e) => handleFileChange(e, onUploadVo)}
          />
          <input
            ref={bgmInputRef}
            type="file"
            accept=".mp3,.wav,.m4a,.ogg,audio/*"
            className="hidden"
            onChange={(e) => handleFileChange(e, onUploadBgm)}
          />
          <input
            ref={srtInputRef}
            type="file"
            accept=".srt,text/plain"
            className="hidden"
            onChange={(e) => handleFileChange(e, onUploadSrt)}
          />

          {/* Primary VO Upload Row */}
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-slate-100 truncate">
                {voAsset ? voAsset.name : 'Voice Over (VO)'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {voAsset ? voAsset.detail : 'Sinkronkan animasi dengan como_vo.mp3'}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {voAsset && (
                <button
                  type="button"
                  onClick={onClearVo}
                  disabled={isExporting}
                  aria-label="Hapus file VO"
                  className="rounded-md border border-slate-700 p-1.5 text-slate-400 transition-colors hover:border-slate-600 hover:text-white disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => voInputRef.current?.click()}
                disabled={isExporting}
                className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/50 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 transition-colors hover:bg-sky-500/25 focus-visible:outline-2 focus-visible:outline-sky-400 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Mic className="h-3.5 w-3.5" />
                <span>Upload VO</span>
              </button>
            </div>
          </div>

          {/* Optional Custom BGM & Custom SRT Compact Row */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-900/40 p-2.5">
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-200 truncate">
                  {bgmAsset ? bgmAsset.name : 'BGM Prosedural'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {bgmAsset ? bgmAsset.detail : '128 BPM Epic Synth'}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => bgmInputRef.current?.click()}
                  disabled={isExporting}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                >
                  <Music className="h-3 w-3 shrink-0" />
                  <span>Custom BGM</span>
                </button>
                {bgmAsset && (
                  <button
                    type="button"
                    onClick={onClearBgm}
                    disabled={isExporting}
                    aria-label="Kembali ke BGM Prosedural"
                    className="rounded-md border border-slate-700 p-1.5 text-slate-400 hover:text-white disabled:opacity-50"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-900/40 p-2.5">
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-200 truncate">
                  {srtAsset ? srtAsset.name : 'Subtitle Bawaan'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {srtAsset ? srtAsset.detail : '22 frasa + highlight'}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => srtInputRef.current?.click()}
                  disabled={isExporting}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                >
                  <FileText className="h-3 w-3 shrink-0" />
                  <span>Custom .SRT</span>
                </button>
                {srtAsset && (
                  <button
                    type="button"
                    onClick={onClearSrt}
                    disabled={isExporting}
                    aria-label="Reset ke subtitle bawaan"
                    className="rounded-md border border-slate-700 p-1.5 text-slate-400 hover:text-white disabled:opacity-50"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 3-Channel Audio Mixer */}
        <section aria-label="Mixer Volume Audio" className="space-y-2.5 border-b border-slate-800/80 pb-4">
          <h2 className="text-xs font-semibold text-slate-300">Mixer Volume</h2>
          <div className="space-y-2.5">
            {(
              [
                { key: 'vo', label: 'Volume VO' },
                { key: 'bgm', label: 'Volume BGM' },
                { key: 'sfx', label: 'Volume SFX' },
              ] as const
            ).map(({ key, label }) => {
              const pct = Math.round(volumes[key] * 100);
              const muted = pct === 0;
              return (
                <div key={key} className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeVolume(key, muted ? (key === 'bgm' ? 0.25 : key === 'sfx' ? 0.6 : 1) : 0)
                    }
                    aria-label={muted ? `Aktifkan ${label}` : `Bisukan ${label}`}
                    className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
                  >
                    {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  </button>
                  <label htmlFor={`mixer-${key}`} className="w-24 text-xs text-slate-300 shrink-0">
                    {label}
                  </label>
                  <input
                    id={`mixer-${key}`}
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={pct}
                    onChange={(e) => onChangeVolume(key, Number(e.target.value) / 100)}
                    className="studio-slider flex-1"
                  />
                  <span className="font-mono-tabular w-10 text-right text-xs text-slate-300 shrink-0">
                    {pct}%
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Primary Action: Export Video (.webm) */}
      <div className="mt-4 space-y-2.5">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200"
          >
            {errorMessage}
          </div>
        )}

        {exportStatus && !errorMessage && (
          <div
            role="status"
            className="rounded-lg border border-sky-500/30 bg-sky-950/30 px-3 py-2 text-xs text-sky-200"
          >
            {exportStatus}
          </div>
        )}

        {isExporting ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Merekam como-ucl-top3.webm...</span>
              <span className="font-mono-tabular font-semibold text-sky-300">
                {Math.round(exportProgress * 100)}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-sky-400 transition-[width] duration-75"
                style={{ width: `${Math.round(exportProgress * 100)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={onCancelExport}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
            >
              Batalkan Export
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onStartExport}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Export Video (.webm)</span>
          </button>
        )}
      </div>
    </aside>
  );
}
