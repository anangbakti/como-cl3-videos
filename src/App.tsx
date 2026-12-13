import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { VideoPreview } from './components/VideoPreview';
import {
  DEFAULT_SUBTITLES,
  TARGET_FPS,
  TOTAL_DURATION,
  type SceneDefinition,
  type SubtitleCue,
} from './data/subtitles';
import { StudioAudioEngine, type MixerVolumes } from './engine/audioEngine';
import { buildMasterTimeline, type MasterTimelineBundle } from './engine/gsapTimeline';
import { renderVideoFrame } from './engine/scenes';
import { clampTime, getSceneAtTime } from './engine/timelineMath';
import { parseSrtContent } from './utils/srtParser';

interface LoadedAssetInfo {
  name: string;
  detail: string;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timelineBundleRef = useRef<MasterTimelineBundle | null>(null);
  const audioEngineRef = useRef<StudioAudioEngine | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const exportChunksRef = useRef<Blob[]>([]);
  const exportCancelledRef = useRef<boolean>(false);

  // Playback refs for 60 FPS loop without React re-render overhead
  const currentTimeRef = useRef<number>(2.35);
  const isPlayingRef = useRef<boolean>(false);
  const isExportingRef = useRef<boolean>(false);
  const subtitlesRef = useRef<SubtitleCue[]>(DEFAULT_SUBTITLES);
  const lastUiSyncRef = useRef<number>(0);

  // React UI state
  const [currentTime, setCurrentTime] = useState<number>(2.35);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [voAsset, setVoAsset] = useState<LoadedAssetInfo | null>(null);
  const [bgmAsset, setBgmAsset] = useState<LoadedAssetInfo | null>(null);
  const [srtAsset, setSrtAsset] = useState<LoadedAssetInfo | null>(null);
  const [volumes, setVolumes] = useState<MixerVolumes>({
    vo: 1.0,
    bgm: 0.25,
    sfx: 0.6,
  });

  const activeScene = useMemo(() => getSceneAtTime(currentTime), [currentTime]);

  const drawAtTime = useCallback((t: number) => {
    const canvas = canvasRef.current;
    const bundle = timelineBundleRef.current;
    if (!canvas || !bundle) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const clamped = clampTime(t);
    bundle.timeline.seek(clamped, false);
    renderVideoFrame(ctx, bundle.state, clamped, subtitlesRef.current);
  }, []);

  // Initialize GSAP master timeline & Web Audio engine once
  useEffect(() => {
    const bundle = buildMasterTimeline();
    const audio = new StudioAudioEngine();
    timelineBundleRef.current = bundle;
    audioEngineRef.current = audio;

    // Initial render + re-render once web fonts finish loading so Barlow Condensed renders sharply
    drawAtTime(currentTimeRef.current);
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        drawAtTime(currentTimeRef.current);
      });
    }

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      bundle.timeline.kill();
      audio.dispose();
    };
  }, [drawAtTime]);

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    isPlayingRef.current = false;
    setIsPlaying(false);
    audioEngineRef.current?.stop();
  }, []);

  const finishExportRecording = useCallback((cancelled: boolean) => {
    exportCancelledRef.current = cancelled;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    mediaRecorderRef.current = null;
    isExportingRef.current = false;
    setIsExporting(false);
    stopLoop();
  }, [stopLoop]);

  const startLoop = useCallback(
    async (startTime: number, exportingMode: boolean) => {
      const audio = audioEngineRef.current;
      if (!audio) return;

      const safeStart = startTime >= TOTAL_DURATION - 0.02 ? 0 : clampTime(startTime);
      currentTimeRef.current = safeStart;
      setCurrentTime(safeStart);
      drawAtTime(safeStart);

      isPlayingRef.current = true;
      setIsPlaying(true);

      try {
        await audio.playFrom(safeStart);
      } catch {
        setErrorMessage('Audio gagal diaktifkan oleh browser. Klik Play lagi untuk memulai.');
        isPlayingRef.current = false;
        setIsPlaying(false);
        return;
      }

      const tick = (nowMs: number) => {
        if (!isPlayingRef.current) return;

        audio.tickScheduler();
        const masterTime = audio.getMasterClockTime();
        currentTimeRef.current = masterTime;
        drawAtTime(masterTime);

        // Throttle React UI timecode updates to ~20 Hz so the 60 FPS canvas loop stays silky
        if (nowMs - lastUiSyncRef.current >= 45 || masterTime >= TOTAL_DURATION) {
          lastUiSyncRef.current = nowMs;
          setCurrentTime(masterTime);
          if (exportingMode) {
            setExportProgress(masterTime / TOTAL_DURATION);
          }
        }

        if (masterTime >= TOTAL_DURATION) {
          currentTimeRef.current = TOTAL_DURATION;
          setCurrentTime(TOTAL_DURATION);
          drawAtTime(TOTAL_DURATION);

          if (exportingMode) {
            setExportProgress(1);
            finishExportRecording(false);
          } else {
            stopLoop();
          }
          return;
        }

        rafIdRef.current = requestAnimationFrame(tick);
      };

      rafIdRef.current = requestAnimationFrame(tick);
    },
    [drawAtTime, finishExportRecording, stopLoop]
  );

  const handleTogglePlay = useCallback(() => {
    if (isExportingRef.current) return;
    setErrorMessage(null);
    if (isPlayingRef.current) {
      stopLoop();
      setCurrentTime(currentTimeRef.current);
    } else {
      // If user clicks Play from initial preview hero frame without scrubbing, start cleanly from 0.0s or resume current position
      void startLoop(currentTimeRef.current, false);
    }
  }, [startLoop, stopLoop]);

  const handleRestart = useCallback(() => {
    if (isExportingRef.current) return;
    setErrorMessage(null);
    const wasPlaying = isPlayingRef.current;
    stopLoop();
    currentTimeRef.current = 0;
    audioEngineRef.current?.setPausedTime(0);
    setCurrentTime(0);
    drawAtTime(0);
    if (wasPlaying) {
      void startLoop(0, false);
    }
  }, [drawAtTime, startLoop, stopLoop]);

  const handleSeek = useCallback(
    (targetTime: number) => {
      if (isExportingRef.current) return;
      const clamped = clampTime(targetTime);
      const wasPlaying = isPlayingRef.current;
      stopLoop();
      currentTimeRef.current = clamped;
      audioEngineRef.current?.setPausedTime(clamped);
      setCurrentTime(clamped);
      drawAtTime(clamped);
      if (wasPlaying) {
        void startLoop(clamped, false);
      }
    },
    [drawAtTime, startLoop, stopLoop]
  );

  const handleSelectScene = useCallback(
    (scene: SceneDefinition) => {
      if (isExportingRef.current) return;
      // If paused, jump to the scene's showcase peak frame; if playing, jump to scene start
      const target = isPlayingRef.current ? scene.start : scene.previewTime;
      handleSeek(target);
    },
    [handleSeek]
  );

  const handleUploadVo = useCallback(async (file: File) => {
    const audio = audioEngineRef.current;
    if (!audio) return;
    setErrorMessage(null);
    try {
      const decoded = await audio.decodeFile(file);
      audio.setVoBuffer(decoded);
      setVoAsset({
        name: file.name,
        detail: `${decoded.duration.toFixed(1)}s · Master Clock Aktif`,
      });
    } catch {
      setErrorMessage('File VO tidak dapat didecode. Pastikan format .mp3 atau .wav valid.');
    }
  }, []);

  const handleClearVo = useCallback(() => {
    audioEngineRef.current?.setVoBuffer(null);
    setVoAsset(null);
  }, []);

  const handleUploadBgm = useCallback(async (file: File) => {
    const audio = audioEngineRef.current;
    if (!audio) return;
    setErrorMessage(null);
    try {
      const decoded = await audio.decodeFile(file);
      audio.setCustomBgmBuffer(decoded);
      setBgmAsset({
        name: file.name,
        detail: `${decoded.duration.toFixed(1)}s · Custom BGM`,
      });
    } catch {
      setErrorMessage('File BGM tidak dapat didecode. Pastikan format audio valid.');
    }
  }, []);

  const handleClearBgm = useCallback(() => {
    audioEngineRef.current?.setCustomBgmBuffer(null);
    setBgmAsset(null);
  }, []);

  const handleUploadSrt = useCallback(
    async (file: File) => {
      setErrorMessage(null);
      try {
        const text = await file.text();
        const parsed = parseSrtContent(text);
        if (parsed.length === 0) {
          setErrorMessage('File .SRT kosong atau format timestamp tidak valid.');
          return;
        }
        subtitlesRef.current = parsed;
        setSrtAsset({
          name: file.name,
          detail: `${parsed.length} frasa custom`,
        });
        drawAtTime(currentTimeRef.current);
      } catch {
        setErrorMessage('Gagal membaca file .SRT.');
      }
    },
    [drawAtTime]
  );

  const handleClearSrt = useCallback(() => {
    subtitlesRef.current = DEFAULT_SUBTITLES;
    setSrtAsset(null);
    drawAtTime(currentTimeRef.current);
  }, [drawAtTime]);

  const handleChangeVolume = useCallback((channel: keyof MixerVolumes, value: number) => {
    setVolumes((prev) => {
      const next = { ...prev, [channel]: value };
      audioEngineRef.current?.setVolumes(next);
      return next;
    });
  }, []);

  const handleStartExport = useCallback(async () => {
    const canvas = canvasRef.current;
    const audio = audioEngineRef.current;
    if (!canvas || !audio || isExportingRef.current) return;

    setErrorMessage(null);
    setExportStatus(null);
    stopLoop();

    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      setErrorMessage('Browser ini tidak mendukung MediaRecorder untuk export WebM.');
      return;
    }

    try {
      exportCancelledRef.current = false;
      exportChunksRef.current = [];
      isExportingRef.current = true;
      setIsExporting(true);
      setExportProgress(0);

      // Reset to 0.0s before capturing stream
      currentTimeRef.current = 0;
      setCurrentTime(0);
      drawAtTime(0);

      const videoStream = canvas.captureStream(TARGET_FPS);
      const audioStream = audio.getExportStream();
      const combinedStream = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...audioStream.getAudioTracks(),
      ]);

      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType =
        mimeCandidates.find((candidate) => MediaRecorder.isTypeSupported(candidate)) || '';

      const recorder = new MediaRecorder(
        combinedStream,
        mimeType
          ? { mimeType, videoBitsPerSecond: 10_000_000, audioBitsPerSecond: 192_000 }
          : { videoBitsPerSecond: 10_000_000 }
      );

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          exportChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        videoStream.getTracks().forEach((track) => track.stop());
        if (!exportCancelledRef.current && exportChunksRef.current.length > 0) {
          const blob = new Blob(exportChunksRef.current, { type: mimeType || 'video/webm' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = 'como-ucl-top3.webm';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          setExportStatus('Video como-ucl-top3.webm berhasil direkam dan diunduh.');
        } else if (exportCancelledRef.current) {
          setExportStatus('Export video dibatalkan.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);

      await startLoop(0, true);
    } catch {
      isExportingRef.current = false;
      setIsExporting(false);
      setErrorMessage('Gagal memulai perekaman video WebM.');
    }
  }, [drawAtTime, startLoop, stopLoop]);

  const handleCancelExport = useCallback(() => {
    finishExportRecording(true);
  }, [finishExportRecording]);

  return (
    <main className="flex min-h-screen w-full flex-col bg-[#060913] text-slate-100 lg:h-screen lg:flex-row lg:overflow-hidden">
      <VideoPreview
        canvasRef={canvasRef}
        currentTime={currentTime}
        activeScene={activeScene}
        isPlaying={isPlaying}
        isExporting={isExporting}
        exportProgress={exportProgress}
        hasVo={voAsset !== null}
      />

      <ControlPanel
        currentTime={currentTime}
        activeScene={activeScene}
        isPlaying={isPlaying}
        isExporting={isExporting}
        exportProgress={exportProgress}
        exportStatus={exportStatus}
        errorMessage={errorMessage}
        voAsset={voAsset}
        bgmAsset={bgmAsset}
        srtAsset={srtAsset}
        volumes={volumes}
        onTogglePlay={handleTogglePlay}
        onRestart={handleRestart}
        onSeek={handleSeek}
        onSelectScene={handleSelectScene}
        onUploadVo={handleUploadVo}
        onClearVo={handleClearVo}
        onUploadBgm={handleUploadBgm}
        onClearBgm={handleClearBgm}
        onUploadSrt={handleUploadSrt}
        onClearSrt={handleClearSrt}
        onChangeVolume={handleChangeVolume}
        onStartExport={handleStartExport}
        onCancelExport={handleCancelExport}
      />
    </main>
  );
}
