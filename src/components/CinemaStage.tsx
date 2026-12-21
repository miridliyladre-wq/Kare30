import React from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Eye,
  Pause,
  Play,
  Plus,
  Save,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  getTotalDuration,
  MAX_VIDEO_DURATION,
  VideoProject,
} from "../types/studio";

interface CinemaStageProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  mobileActions?: React.ReactNode;
  project: VideoProject;
  isPlaying: boolean;
  currentTime: number;
  muted: boolean;
  showSafeZones: boolean;
  selectedSceneId: string;
  justSaved: boolean;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onToggleMute: () => void;
  onToggleSafeZones: () => void;
  onSaveProject: () => void;
  onSelectScene: (sceneId: string) => void;
  onAddScene: () => void;
  onDuplicateScene: (sceneId: string) => void;
  onDeleteScene: (sceneId: string) => void;
  onMoveScene: (sceneId: string, dir: -1 | 1) => void;
}

function formatTime(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${secs < 10 ? "0" : ""}${secs.toFixed(1)}`;
}

export const CinemaStage: React.FC<CinemaStageProps> = ({
  canvasRef,
  mobileActions,
  project,
  isPlaying,
  currentTime,
  muted,
  showSafeZones,
  selectedSceneId,
  justSaved,
  onTogglePlay,
  onSeek,
  onToggleMute,
  onToggleSafeZones,
  onSaveProject,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onMoveScene,
}) => {
  const totalDuration = getTotalDuration(project.scenes);
  const remainingSec = Math.max(
    0,
    Number((MAX_VIDEO_DURATION - totalDuration).toFixed(1))
  );
  const canAddMore = remainingSec >= 2;

  return (
    <section
      aria-label="Canlı sinema önizleme ve zaman çizelgesi"
      className="min-h-0 lg:h-full flex flex-col gap-3"
    >
      {/* Live Canvas Stage — dynamically fits remaining vertical space */}
      <div className="lg:flex-1 min-h-0 rounded-2xl border border-zinc-800 bg-[#111114] p-3 sm:p-4 flex flex-col">
        {/* Compact Top Strip */}
        <div className="shrink-0 flex items-center justify-between gap-3 mb-2.5">
          <div className="min-w-0 flex flex-col items-start lg:flex-row lg:items-baseline lg:gap-2">
            <h1 className="max-w-full text-sm font-semibold text-zinc-100 truncate">
              {project.title}
            </h1>
            <span className="text-xs text-zinc-400 tabular-nums whitespace-nowrap shrink-0">
              {project.aspectRatio} · {totalDuration.toFixed(1)}s / 30s
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleSafeZones}
              aria-label="Rehber"
              title="Reels / TikTok güvenli alan rehberi"
              className={`h-7 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                showSafeZones
                  ? "border-zinc-500 bg-zinc-800 text-white"
                  : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Rehber</span>
            </button>
            <button
              type="button"
              onClick={onSaveProject}
              className="h-7 px-2.5 rounded-lg border border-zinc-800 bg-zinc-900/60 text-xs font-medium text-zinc-200 hover:bg-zinc-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {justSaved ? "Kaydedildi" : "Kaydet"}
            </button>
          </div>
        </div>

        {/* Auto-fit Viewport Container */}
        <div className="h-[clamp(9rem,35dvh,20rem)] lg:h-auto lg:flex-1 min-h-0 w-full flex items-center justify-center bg-[#060608] rounded-xl border border-zinc-800/80 p-2.5 overflow-hidden">
          <canvas
            ref={canvasRef}
            onClick={onTogglePlay}
            className="max-h-full max-w-full w-auto h-auto object-contain rounded-lg shadow-2xl cursor-pointer block"
          />
        </div>

        {/* Compact Playback Transport */}
        <div className="shrink-0 mt-2.5 flex items-center gap-3">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Duraklat" : "Oynat"}
            className="w-9 h-9 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 flex items-center justify-center shrink-0 transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <div className="flex-1 flex flex-col gap-1">
            <input
              type="range"
              aria-label="Video zaman çubuğu"
              min={0}
              max={Math.max(0.1, totalDuration)}
              step={0.05}
              value={Math.min(currentTime, totalDuration)}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="w-full accent-[#E11D48] cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
            />
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-400">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(totalDuration)} / 00:30.0</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? "Sesi aç" : "Sesi kapat"}
            className="w-9 h-9 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 flex items-center justify-center shrink-0 transition-colors"
          >
            {muted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {mobileActions}

      {/* Compact 30-Second Timeline Strip */}
      <div className="shrink-0 rounded-2xl border border-zinc-800 bg-[#111114] px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-2 text-xs text-zinc-400 tabular-nums">
            <span className="font-semibold text-zinc-100">Sahneler</span>
            <span aria-hidden="true">·</span>
            <span>
              {totalDuration.toFixed(1)} / {MAX_VIDEO_DURATION} sn
            </span>
            {remainingSec === 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">Limit dolu</span>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={!canAddMore}
            onClick={onAddScene}
            className={`h-7 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
              canAddMore
                ? "bg-zinc-100 text-zinc-950 hover:bg-white"
                : "bg-zinc-900 text-zinc-500 border border-zinc-800 cursor-not-allowed"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Sahne Ekle
          </button>
        </div>

        {/* Thin 30s capacity bar */}
        <div className="h-1 w-full rounded-full bg-zinc-900 overflow-hidden mb-2">
          <div
            className={`h-full transition-all duration-200 ${
              totalDuration >= MAX_VIDEO_DURATION
                ? "bg-amber-500"
                : "bg-[#E11D48]"
            }`}
            style={{
              width: `${Math.min(100, (totalDuration / MAX_VIDEO_DURATION) * 100)}%`,
            }}
          />
        </div>

        {/* Compact Horizontal Scene Chips */}
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {project.scenes.map((scene, idx) => {
            const isSelected = scene.id === selectedSceneId;
            return (
              <div
                key={scene.id}
                onClick={() => onSelectScene(scene.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectScene(scene.id);
                  }
                }}
                className={`flex-shrink-0 w-40 rounded-xl border p-1.5 flex items-center gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? "border-[#E11D48] bg-[#1A1418]"
                    : "border-zinc-800 bg-[#16161A] hover:border-zinc-700"
                }`}
              >
                <div className="relative w-10 h-12 rounded-md overflow-hidden bg-zinc-900 shrink-0">
                  {scene.mediaType === "image" ? (
                    <img
                      src={scene.src}
                      alt={scene.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <video
                      src={scene.src}
                      muted
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[11px] font-semibold text-zinc-100 truncate">
                      {idx + 1}. {scene.label}
                    </p>
                  </div>
                  <p className="text-[10px] font-mono tabular-nums text-zinc-400">
                    {scene.duration.toFixed(1)} sn
                  </p>
                  <div className="mt-1 flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveScene(scene.id, -1);
                      }}
                      aria-label="Sola taşı"
                      className="p-0.5 rounded text-zinc-400 hover:text-white disabled:opacity-25"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === project.scenes.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveScene(scene.id, 1);
                      }}
                      aria-label="Sağa taşı"
                      className="p-0.5 rounded text-zinc-400 hover:text-white disabled:opacity-25"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={!canAddMore}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateScene(scene.id);
                      }}
                      aria-label="Çoğalt"
                      className="p-0.5 rounded text-zinc-400 hover:text-white disabled:opacity-25"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={project.scenes.length <= 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteScene(scene.id);
                      }}
                      aria-label="Sil"
                      className="p-0.5 rounded text-zinc-400 hover:text-rose-400 disabled:opacity-25"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
