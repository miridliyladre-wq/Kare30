import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  ChevronDown,
  Download,
  Film,
  ImagePlus,
  Layers,
  Loader2,
  Music,
  Sliders,
  Upload,
  Wand2,
} from "lucide-react";
import { CinemaStage } from "./components/CinemaStage";
import { ExportAdModal } from "./components/ExportAdModal";
import {
  ProjectsView,
  SponsorsView,
  TemplatesView,
} from "./components/SecondaryViews";
import { SponsorCard } from "./components/SponsorCard";
import { OfflineIndicator, PWAInstallButton } from "./components/PWAInstallBanner";
import { ActiveTab, TopBar } from "./components/TopBar";
import { initializeMobileAds } from "./services/adService";
import {
  CAPTION_STYLE_OPTIONS,
  createInitialProject,
  getAssetByKey,
  LUT_OPTIONS,
  MOTION_OPTIONS,
  MUSIC_OPTIONS,
  STOCK_ASSETS,
  STUDIO_TEMPLATES,
  TRANSITION_OPTIONS,
  VOICE_OPTIONS,
} from "./data/presets";
import { StudioAudioEngine } from "./engine/audioEngine";
import {
  getCanvasDimensions,
  LoadedMedia,
  renderCinemaFrame,
} from "./engine/cinemaCanvas";
import {
  AspectRatio,
  CameraMotion,
  CaptionStyle,
  getTotalDuration,
  LutPreset,
  MAX_SCENE_DURATION,
  MAX_VIDEO_DURATION,
  MIN_SCENE_DURATION,
  MusicMood,
  TransitionType,
  VideoProject,
  VideoScene,
  VoiceOption,
} from "./types/studio";

import {
  deleteProject, LEGACY_PROJECTS_KEY, listProjects, migrateLegacyProjects,
  restoreProject, saveProject,
} from "./services/projectStore";

type StudioSubTab = "idea" | "scene" | "look" | "audio";

const STORAGE_CREDITS_KEY = "kare30_hd_credits_v1";

function loadSavedProjects(): VideoProject[] {
  try {
    const raw = localStorage.getItem(LEGACY_PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedCredits(): number {
  try {
    const raw = localStorage.getItem(STORAGE_CREDITS_KEY);
    if (raw === null) return 1;
    const num = Number(raw);
    return Number.isFinite(num) && num >= 0 ? num : 1;
  } catch {
    return 1;
  }
}

const STUDIO_SUBTABS: {
  id: StudioSubTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: "idea", label: "Fikir", icon: Wand2 },
  { id: "scene", label: "Sahne", icon: Layers },
  { id: "look", label: "Görünüm", icon: Sliders },
  { id: "audio", label: "Ses", icon: AudioLines },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("studio");
  const [studioSubTab, setStudioSubTab] = useState<StudioSubTab>("idea");
  const [mobileEditOpen, setMobileEditOpen] = useState(false);
  const [mobileAdvancedOpen, setMobileAdvancedOpen] = useState(false);
  const mobileFileInput = useRef<HTMLInputElement | null>(null);
  const mobileMusicInput = useRef<HTMLInputElement | null>(null);

  const [project, setProject] = useState<VideoProject>(() =>
    createInitialProject()
  );
  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    () => createInitialProject().scenes[0].id
  );
  const [savedProjects, setSavedProjects] = useState<VideoProject[]>(() =>
    loadSavedProjects()
  );
  const [hdCredits, setHdCredits] = useState<number>(() => loadSavedCredits());

  // Playback & preview state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [muted, setMuted] = useState(false);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [projectNotice, setProjectNotice] = useState("");
  const projectStoreReady = useRef<Promise<void> | null>(null);
  const projectOperation = useRef(false);
  const saveBadgeTimer = useRef<number | undefined>(undefined);
  const ownedMedia = useRef(new Set<string>());
  const ownedMediaRef = ownedMedia.current;

  // AI Director state
  const [directorIdea, setDirectorIdea] = useState("");
  const [directorDuration, setDirectorDuration] = useState<10 | 15 | 20 | 30>(15);
  const [directorLoading, setDirectorLoading] = useState(false);
  const [directorError, setDirectorError] = useState<string | null>(null);

  // AI Voiceover state
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // AI Caption polish state
  const [captionLoading, setCaptionLoading] = useState(false);
  const [captionSuggestions, setCaptionSuggestions] = useState<string[]>([]);

  // Export & Rewarded Ad modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"export" | "reward_only">("export");

  // Media & Engine refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaMapRef = useRef<Map<string, LoadedMedia>>(new Map());
  const audioEngineRef = useRef<StudioAudioEngine | null>(null);
  const [mediaRevision, setMediaRevision] = useState(0);

  if (!audioEngineRef.current) {
    audioEngineRef.current = new StudioAudioEngine();
  }

  const selectedScene =
    project.scenes.find((s) => s.id === selectedSceneId) || project.scenes[0];

  useEffect(() => {
    if (selectedScene && selectedScene.id !== selectedSceneId) {
      setSelectedSceneId(selectedScene.id);
    }
  }, [selectedScene, selectedSceneId]);

  useEffect(() => {
    initializeMobileAds().catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CREDITS_KEY, String(hdCredits));
    } catch {
      // ignore quota errors
    }
  }, [hdCredits]);

  useEffect(() => {
    let active = true;
    projectStoreReady.current ??= migrateLegacyProjects(loadSavedProjects());
    projectStoreReady.current.then(listProjects).then((rows) => {
      if (active) setSavedProjects(rows);
    }).catch(() => {
      if (active) setProjectNotice("Cihazdaki proje arşivi açılamadı. Tarayıcı depolama ayarlarını kontrol edin.");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const activeSources = new Set([
      ...project.scenes.map((scene) => scene.src),
      project.customMusicUrl,
      project.voiceoverAudioUrl,
    ]);
    for (const url of ownedMediaRef) {
      if (activeSources.has(url)) continue;
      URL.revokeObjectURL(url);
      mediaMapRef.current.delete(url);
      ownedMediaRef.delete(url);
    }
  }, [project.scenes, project.customMusicUrl, project.voiceoverAudioUrl, ownedMediaRef]);

  useEffect(() => () => {
    window.clearTimeout(saveBadgeTimer.current);
    for (const url of ownedMediaRef) URL.revokeObjectURL(url);
    ownedMediaRef.clear();
  }, [ownedMediaRef]);

  // Preload all images & uploaded video clips referenced by current project
  useEffect(() => {
    let active = true;
    const uniqueMedia = new Map<string, "image" | "video">();
    for (const sc of project.scenes) {
      uniqueMedia.set(sc.src, sc.mediaType);
    }

    for (const [src, mediaType] of uniqueMedia.entries()) {
      if (mediaMapRef.current.has(src)) continue;

      if (mediaType === "image") {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          if (!active) return;
          mediaMapRef.current.set(src, {
            type: "image",
            element: img,
            width: img.naturalWidth,
            height: img.naturalHeight,
          });
          setMediaRevision((r) => r + 1);
        };
        img.src = src;
      } else {
        const video = document.createElement("video");
        video.crossOrigin = "anonymous";
        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";
        video.onloadeddata = () => {
          if (!active) return;
          mediaMapRef.current.set(src, {
            type: "video",
            element: video,
            width: video.videoWidth || 1080,
            height: video.videoHeight || 1920,
          });
          setMediaRevision((r) => r + 1);
        };
        video.src = src;
      }
    }

    return () => {
      active = false;
    };
  }, [project.scenes]);

  // Sync audio engine config
  useEffect(() => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    engine.setConfig(
      project.musicMood,
      project.musicVolume,
      project.voiceoverVolume
    );
    engine.setMuted(muted);
  }, [project.musicMood, project.musicVolume, project.voiceoverVolume, muted]);

  useEffect(() => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    engine.loadVoiceoverFromUrl(project.voiceoverAudioUrl).catch(() => {});
  }, [project.voiceoverAudioUrl]);

  useEffect(() => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    engine.loadCustomMusicFromUrl(project.customMusicUrl).catch(() => {});
  }, [project.customMusicUrl]);

  const drawFrameAt = useCallback(
    (timeSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dims = getCanvasDimensions(project.aspectRatio, "preview");
      if (canvas.width !== dims.width || canvas.height !== dims.height) {
        canvas.width = dims.width;
        canvas.height = dims.height;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      renderCinemaFrame(ctx, project, mediaMapRef.current, timeSec, {
        showSafeZones,
        watermark: false,
      });
    },
    [project, showSafeZones]
  );

  useEffect(() => {
    if (!isPlaying) {
      drawFrameAt(currentTime);
    }
  }, [currentTime, drawFrameAt, isPlaying, mediaRevision, activeTab]);

  // 60fps real-time playback loop
  useEffect(() => {
    if (!isPlaying) {
      audioEngineRef.current?.stop();
      return;
    }

    const total = getTotalDuration(project.scenes);
    if (total <= 0) {
      setIsPlaying(false);
      return;
    }

    const startOffset = currentTime >= total - 0.05 ? 0 : currentTime;
    const startPerf = performance.now() - startOffset * 1000;
    audioEngineRef.current?.start(startOffset);

    let rafId = 0;
    const tick = () => {
      const elapsed = (performance.now() - startPerf) / 1000;
      if (elapsed >= total) {
        setCurrentTime(total);
        drawFrameAt(total);
        setIsPlaying(false);
        audioEngineRef.current?.stop();
        return;
      }
      setCurrentTime(elapsed);
      drawFrameAt(elapsed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      audioEngineRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, project, showSafeZones]);

  const handleTogglePlay = () => {
    const total = getTotalDuration(project.scenes);
    if (!isPlaying && currentTime >= total - 0.05) {
      setCurrentTime(0);
    }
    setIsPlaying((p) => !p);
  };

  const handleSeek = (sec: number) => {
    setIsPlaying(false);
    setCurrentTime(sec);
  };

  const updateProject = (patch: Partial<VideoProject>) => {
    setProject((prev) => ({
      ...prev,
      ...patch,
      updatedAt: Date.now(),
    }));
  };

  const updateSelectedScene = (patch: Partial<VideoScene>) => {
    if (!selectedScene) return;
    setProject((prev) => {
      const otherDuration = prev.scenes
        .filter((s) => s.id !== selectedScene.id)
        .reduce((sum, s) => sum + s.duration, 0);

      let nextDuration =
        patch.duration !== undefined ? patch.duration : selectedScene.duration;
      const maxAllowedForThisScene = Math.min(
        MAX_SCENE_DURATION,
        Math.max(
          MIN_SCENE_DURATION,
          Number((MAX_VIDEO_DURATION - otherDuration).toFixed(1))
        )
      );
      nextDuration = Math.max(
        MIN_SCENE_DURATION,
        Math.min(maxAllowedForThisScene, Number(nextDuration.toFixed(1)))
      );

      return {
        ...prev,
        updatedAt: Date.now(),
        scenes: prev.scenes.map((sc) =>
          sc.id === selectedScene.id
            ? { ...sc, ...patch, duration: nextDuration }
            : sc
        ),
      };
    });
  };

  const handleAddScene = () => {
    const total = getTotalDuration(project.scenes);
    const remaining = Number((MAX_VIDEO_DURATION - total).toFixed(1));
    if (remaining < MIN_SCENE_DURATION) return;

    const nextAsset = STOCK_ASSETS[project.scenes.length % STOCK_ASSETS.length];
    const newScene: VideoScene = {
      id: `sc_${Date.now()}`,
      mediaType: "image",
      assetKey: nextAsset.key,
      src: nextAsset.src,
      label: nextAsset.label,
      caption: "Yeni sinematik sahne",
      duration: Math.min(5, remaining),
      motion: "dolly_in",
      transition: "crossfade",
    };

    setProject((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
      updatedAt: Date.now(),
    }));
    setSelectedSceneId(newScene.id);
    setStudioSubTab("scene");
  };

  const handleDuplicateScene = (sceneId: string) => {
    const total = getTotalDuration(project.scenes);
    const remaining = Number((MAX_VIDEO_DURATION - total).toFixed(1));
    if (remaining < MIN_SCENE_DURATION) return;

    const target = project.scenes.find((s) => s.id === sceneId);
    if (!target) return;

    const clone: VideoScene = {
      ...target,
      id: `sc_${Date.now()}`,
      duration: Math.min(target.duration, remaining),
    };
    const idx = project.scenes.findIndex((s) => s.id === sceneId);
    const nextScenes = [...project.scenes];
    nextScenes.splice(idx + 1, 0, clone);

    updateProject({ scenes: nextScenes });
    setSelectedSceneId(clone.id);
  };

  const handleDeleteScene = (sceneId: string) => {
    if (project.scenes.length <= 1) return;
    const nextScenes = project.scenes.filter((s) => s.id !== sceneId);
    updateProject({ scenes: nextScenes });
    if (selectedSceneId === sceneId) {
      setSelectedSceneId(nextScenes[0].id);
    }
    const nextTotal = getTotalDuration(nextScenes);
    if (currentTime > nextTotal) setCurrentTime(0);
  };

  const handleMoveScene = (sceneId: string, dir: -1 | 1) => {
    const idx = project.scenes.findIndex((s) => s.id === sceneId);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= project.scenes.length) return;
    const nextScenes = [...project.scenes];
    const [moved] = nextScenes.splice(idx, 1);
    nextScenes.splice(targetIdx, 0, moved);
    updateProject({ scenes: nextScenes });
  };

  const handleUploadSceneMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedScene) return;
    const isVideo = file.type.startsWith("video/");
    const objectUrl = URL.createObjectURL(file);
    ownedMedia.current.add(objectUrl);
    updateSelectedScene({
      mediaType: isVideo ? "video" : "image",
      src: objectUrl,
      assetKey: undefined,
      label: file.name.replace(/\.[^.]+$/, "").slice(0, 26),
    });
    e.target.value = "";
  };

  const handleUploadCustomMusic = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    ownedMedia.current.add(objectUrl);
    updateProject({
      customMusicUrl: objectUrl,
      customMusicName: file.name,
    });
    e.target.value = "";
  };

  const handleRunAiDirector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (directorIdea.trim().length < 3 || directorLoading) return;

    setDirectorLoading(true);
    setDirectorError(null);
    setIsPlaying(false);

    try {
      const res = await fetch("/api/director/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: directorIdea.trim(),
          targetDuration: directorDuration,
          aspectRatio: project.aspectRatio,
          tone: "gerçekçi sinematik",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Yönetmen planı oluşturulamadı.");
      }

      const mappedScenes: VideoScene[] = (data.scenes || []).map(
        (
          s: {
            sceneAssetKey: string;
            caption: string;
            duration: number;
            motion: CameraMotion;
            transition: TransitionType;
          },
          idx: number
        ) => {
          const asset = getAssetByKey(s.sceneAssetKey);
          return {
            id: `ai_sc_${Date.now()}_${idx}`,
            mediaType: "image",
            assetKey: asset.key,
            src: asset.src,
            label: asset.label,
            caption: s.caption || "",
            duration: Number(s.duration) || 4,
            motion: s.motion || "dolly_in",
            transition: s.transition || "crossfade",
          };
        }
      );

      if (mappedScenes.length === 0) {
        throw new Error("Sahne oluşturulamadı, lütfen tekrar deneyin.");
      }

      setProject((prev) => ({
        ...prev,
        title: data.projectTitle || prev.title,
        lut: (data.lut as LutPreset) || prev.lut,
        musicMood: (data.musicMood as MusicMood) || prev.musicMood,
        captionStyle: (data.captionStyle as CaptionStyle) || prev.captionStyle,
        voiceoverScript: data.voiceoverScript || prev.voiceoverScript,
        voiceoverAudioUrl: undefined,
        socialCaption: data.socialCaption || prev.socialCaption,
        scenes: mappedScenes,
        updatedAt: Date.now(),
      }));
      setSelectedSceneId(mappedScenes[0].id);
      setCurrentTime(0);
      setStudioSubTab("scene");
    } catch (err) {
      setDirectorError(err instanceof Error ? err.message : "Bir hata oluştu.");
    } finally {
      setDirectorLoading(false);
    }
  };

  const handleGenerateVoiceover = async () => {
    if (!project.voiceoverScript.trim() || voiceLoading) return;
    setVoiceLoading(true);
    setVoiceError(null);
    setIsPlaying(false);

    try {
      const res = await fetch("/api/voiceover/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: project.voiceoverScript.trim(),
          voice: project.voiceoverVoice,
          style: project.voiceoverStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Seslendirme üretilemedi.");
      }

      const audioUrl = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
      updateProject({ voiceoverAudioUrl: audioUrl });
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : "Seslendirme oluşturulamadı."
      );
    } finally {
      setVoiceLoading(false);
    }
  };

  const handlePolishCaption = async () => {
    if (!selectedScene || !selectedScene.caption.trim() || captionLoading) return;
    setCaptionLoading(true);
    setCaptionSuggestions([]);
    try {
      const res = await fetch("/api/captions/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caption: selectedScene.caption,
          context: project.title,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.suggestions)) {
        setCaptionSuggestions(data.suggestions);
      }
    } catch {
      // ignore non-critical error
    } finally {
      setCaptionLoading(false);
    }
  };

  const handleSaveProject = async () => {
    if (projectOperation.current) return;
    projectOperation.current = true;
    setJustSaved(false);
    setProjectNotice("");
    try {
      await projectStoreReady.current;
      const snapshot = await saveProject(project);
      setSavedProjects((rows) => [snapshot, ...rows.filter((row) => row.id !== snapshot.id)]);
      setJustSaved(true);
      window.clearTimeout(saveBadgeTimer.current);
      saveBadgeTimer.current = window.setTimeout(() => setJustSaved(false), 1800);
    } catch (error) {
      setProjectNotice(error instanceof DOMException && error.name === "QuotaExceededError"
        ? "Cihazda yeterli alan yok. Projenin önceki kaydı korunuyor."
        : "Proje kaydedilemedi. Medya dosyalarını ve cihaz depolamasını kontrol edin.");
    } finally {
      projectOperation.current = false;
    }
  };

  const handleSelectTemplate = (templateId: string) => {
    const tpl = STUDIO_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setIsPlaying(false);
    setCurrentTime(0);
    const nextProj: VideoProject = {
      ...tpl.project,
      id: `proj_${Date.now()}`,
      scenes: tpl.project.scenes.map((s) => ({
        ...s,
        id: `${s.id}_${Date.now()}`,
      })),
      updatedAt: Date.now(),
    };
    setProject(nextProj);
    setSelectedSceneId(nextProj.scenes[0].id);
    setActiveTab("studio");
  };

  const handleLoadSavedProject = async (proj: VideoProject) => {
    if (projectOperation.current) return;
    projectOperation.current = true;
    setProjectNotice("");
    try {
      await projectStoreReady.current;
      const restored = await restoreProject(proj.id);
      for (const url of [restored.customMusicUrl, restored.voiceoverAudioUrl, ...restored.scenes.map((sc) => sc.src)]) {
        if (url?.startsWith("blob:")) ownedMedia.current.add(url);
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setProject(restored);
      setSelectedSceneId(restored.scenes[0]?.id || "");
      setActiveTab("studio");
    } catch {
      setProjectNotice("Proje açılamadı veya medya dosyalarından biri eksik.");
    } finally {
      projectOperation.current = false;
    }
  };

  const handleDeleteSavedProject = async (id: string) => {
    if (projectOperation.current) return;
    projectOperation.current = true;
    setProjectNotice("");
    try {
      await projectStoreReady.current;
      await deleteProject(id);
      setSavedProjects((rows) => rows.filter((row) => row.id !== id));
    } catch {
      setProjectNotice("Proje silinemedi. Lütfen tekrar deneyin.");
    } finally {
      projectOperation.current = false;
    }
  };

  const openExportModal = () => {
    setIsPlaying(false);
    setModalMode("export");
    setModalOpen(true);
  };

  const openRewardAdModal = () => {
    setIsPlaying(false);
    setModalMode("reward_only");
    setModalOpen(true);
  };

  const maxSliderForSelected = selectedScene
    ? Math.min(
        MAX_SCENE_DURATION,
        Math.max(
          MIN_SCENE_DURATION,
          Number(
            (
              MAX_VIDEO_DURATION -
              project.scenes
                .filter((s) => s.id !== selectedScene.id)
                .reduce((sum, s) => sum + s.duration, 0)
            ).toFixed(1)
          )
        )
      )
    : MAX_SCENE_DURATION;

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#09090B] text-[#F4F4F5] flex flex-col">
      <TopBar
        activeTab={activeTab}
        onTabChange={(t) => {
          setIsPlaying(false);
          setActiveTab(t);
        }}
        onOpenExport={openExportModal}
      />

      {projectNotice && (
        <p role="alert" className="px-4 py-2 text-xs text-rose-200 bg-rose-950/60">
          {projectNotice}
          <button className="ml-3 underline" onClick={() => setProjectNotice("")}>Kapat</button>
        </p>
      )}
      <main className="flex-1 min-h-0 overflow-hidden">
        {activeTab === "studio" && (
          <div className="mx-auto h-full max-w-[1440px] min-h-0 overflow-y-auto lg:overflow-hidden px-4 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:py-3 flex flex-col lg:grid lg:grid-cols-12 gap-3 lg:gap-4">
            <div className="lg:col-span-7 lg:h-full min-h-0 shrink-0 flex flex-col">
              <CinemaStage
                canvasRef={canvasRef}
                mobileActions={
                  <section aria-label="Telefonda hızlı düzenleme" className="lg:hidden shrink-0 rounded-2xl border border-zinc-800 bg-[#111114] p-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => mobileFileInput.current?.click()}
                        className="min-h-11 rounded-lg border border-zinc-700 bg-zinc-900 px-1.5 text-xs font-semibold flex flex-col justify-center items-center gap-1"
                      >
                        <ImagePlus aria-hidden="true" className="size-4" />
                        {selectedScene?.assetKey ? "Klip ekle" : "Klibi değiştir"}
                      </button>
                      <button
                        type="button"
                        aria-controls="mobile-quick-edit"
                        aria-expanded={mobileEditOpen}
                        onClick={() => setMobileEditOpen((open) => !open)}
                        className={`min-h-11 rounded-lg border px-1.5 text-xs font-semibold flex flex-col justify-center items-center gap-1 ${mobileEditOpen ? "border-rose-500/70 bg-rose-950/30" : "border-zinc-700 bg-zinc-900"}`}
                      >
                        <AudioLines aria-hidden="true" className="size-4" />
                        Yazı ve ses
                      </button>
                      <button
                        type="button"
                        onClick={openExportModal}
                        className="min-h-11 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] px-1.5 text-xs font-semibold text-white flex flex-col justify-center items-center gap-1"
                      >
                        <Download aria-hidden="true" className="size-4" />
                        İndir
                      </button>
                    </div>
                    <input ref={mobileFileInput} type="file" accept="image/*,video/*" onChange={handleUploadSceneMedia} hidden />
                    <input ref={mobileMusicInput} type="file" accept="audio/*" onChange={handleUploadCustomMusic} hidden />
                    <div id="mobile-quick-edit" hidden={!mobileEditOpen}>
                      <div className="mt-3 min-w-0 space-y-2.5 border-t border-zinc-800 pt-3">
                        <label htmlFor="mobile-caption" className="block text-xs font-medium text-zinc-200">
                          Seçili sahnenin yazısı
                        </label>
                        <textarea id="mobile-caption" rows={2} maxLength={90}
                          value={selectedScene?.caption || ""}
                          onChange={(e) => updateSelectedScene({ caption: e.target.value })}
                          className="block w-full resize-none rounded-lg border border-zinc-700 bg-[#0D0D10] p-2 text-base text-white focus:border-rose-400"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <button type="button" className="min-h-10 rounded-lg border border-zinc-700 px-2 text-xs font-medium"
                            onClick={() => mobileMusicInput.current?.click()}>
                            {project.customMusicUrl ? "Müziği değiştir" : "Müzik ekle"}
                          </button>
                          <button type="button" className="min-h-10 rounded-lg border border-zinc-700 px-2 text-xs font-medium"
                            onClick={() => {
                              setStudioSubTab("audio");
                              setMobileAdvancedOpen(true);
                              requestAnimationFrame(() => document.getElementById("advanced-studio-tools")?.scrollIntoView({ block: "start" }));
                            }}
                            aria-expanded={mobileAdvancedOpen && studioSubTab === "audio"} aria-controls="advanced-studio-tools">
                            Seslendirme
                          </button>
                        </div>
                        {project.customMusicName && <p className="truncate text-xs text-zinc-400">{project.customMusicName}</p>}
                      </div>
                    </div>
                  </section>
                }
                project={project}
                isPlaying={isPlaying}
                currentTime={currentTime}
                muted={muted}
                showSafeZones={showSafeZones}
                selectedSceneId={selectedScene?.id || ""}
                justSaved={justSaved}
                onTogglePlay={handleTogglePlay}
                onSeek={handleSeek}
                onToggleMute={() => setMuted((m) => !m)}
                onToggleSafeZones={() => setShowSafeZones((s) => !s)}
                onSaveProject={handleSaveProject}
                onSelectScene={(id) => {
                  setSelectedSceneId(id);
                  setCaptionSuggestions([]);
                  setStudioSubTab("scene");
                  let startSec = 0;
                  for (const sc of project.scenes) {
                    if (sc.id === id) break;
                    startSec += sc.duration;
                  }
                  setIsPlaying(false);
                  setCurrentTime(startSec + 0.1);
                }}
                onAddScene={handleAddScene}
                onDuplicateScene={handleDuplicateScene}
                onDeleteScene={handleDeleteScene}
                onMoveScene={handleMoveScene}
              />
            </div>

            <button type="button"
              className="lg:hidden shrink-0 min-h-11 rounded-xl border border-zinc-800 bg-[#111114] px-3 flex items-center justify-between text-sm text-zinc-200"
              aria-controls="advanced-studio-tools" aria-expanded={mobileAdvancedOpen}
              onClick={() => setMobileAdvancedOpen((open) => !open)}>
              Gelişmiş düzenleme
              <ChevronDown aria-hidden="true" className={`size-4 transition-transform ${mobileAdvancedOpen ? "rotate-180" : ""}`} />
            </button>
            <div id="advanced-studio-tools"
              className={`lg:flex lg:col-span-5 lg:flex-1 lg:h-full min-h-0 flex-col gap-3 ${mobileAdvancedOpen ? "flex shrink-0" : "hidden"}`}>
              <div className="flex-1 min-h-0 rounded-2xl border border-zinc-800 bg-[#111114] flex flex-col overflow-hidden">
                {/* Clean 4-Sub-Tab Header */}
                <div
                  role="tablist"
                  aria-label="Stüdyo araç sekmeleri"
                  className="shrink-0 grid grid-cols-4 gap-1 p-2 border-b border-zinc-800 bg-[#0D0D10]"
                >
                  {STUDIO_SUBTABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = studioSubTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => setStudioSubTab(tab.id)}
                        className={`h-9 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? "bg-zinc-100 text-zinc-950"
                            : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Active Sub-Tab Body */}
                <div className="flex-1 min-h-0 overflow-visible lg:overflow-y-auto p-4 sm:p-5">
                  {/* SUB-TAB 1: Hızlı Fikir (AI Yönetmen) */}
                  {studioSubTab === "idea" && (
                    <form
                      onSubmit={handleRunAiDirector}
                      className="h-full flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-4">
                        <div>
                          <h2 className="text-sm font-semibold text-white">
                            Tek Cümleyle Videonu Hazırla
                          </h2>
                          <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                            Ne anlatmak istediğini yaz; sahneler, kamera hareketleri, renk ve Türkçe seslendirme metni otomatik kurulsun.
                          </p>
                        </div>

                        <textarea
                          rows={4}
                          value={directorIdea}
                          onChange={(e) => setDirectorIdea(e.target.value)}
                          placeholder="Örn: İstanbul'da gün doğumu, sıcak bir kahve ve şehir motivasyonu anlatan gerçekçi bir Reels..."
                          className="w-full rounded-xl border border-zinc-800 bg-[#09090B] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none resize-none"
                        />

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs text-zinc-400 mb-1.5">
                              Hedef Süre (Maks 30 sn)
                            </label>
                            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#09090B] border border-zinc-800">
                              {([10, 15, 20, 30] as const).map((sec) => (
                                <button
                                  key={sec}
                                  type="button"
                                  onClick={() => setDirectorDuration(sec)}
                                  className={`h-8 rounded text-xs font-mono tabular-nums transition-colors ${
                                    directorDuration === sec
                                      ? "bg-zinc-100 text-zinc-950 font-semibold"
                                      : "text-zinc-400 hover:text-zinc-200"
                                  }`}
                                >
                                  {sec}s
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs text-zinc-400 mb-1.5">
                              Video Formatı
                            </label>
                            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#09090B] border border-zinc-800">
                              {(["9:16", "16:9", "1:1"] as AspectRatio[]).map(
                                (ratio) => (
                                  <button
                                    key={ratio}
                                    type="button"
                                    onClick={() =>
                                      updateProject({ aspectRatio: ratio })
                                    }
                                    className={`h-8 rounded text-xs font-mono transition-colors ${
                                      project.aspectRatio === ratio
                                        ? "bg-zinc-100 text-zinc-950 font-semibold"
                                        : "text-zinc-400 hover:text-zinc-200"
                                    }`}
                                  >
                                    {ratio}
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Quick One-Click Starter Prompts */}
                        <div>
                          <p className="text-xs text-zinc-400 mb-2">
                            Hızlı Başlangıç Örnekleri
                          </p>
                          <div className="flex flex-col gap-1.5">
                            {[
                              "Boğazda sabah kahvesi ve huzurlu İstanbul başlangıcı",
                              "Yeni nesil kablosuz kulaklık için lüks 15 saniyelik reklam",
                              "Şafak vakti koşu ve disiplin üzerine tempolu motivasyon",
                            ].map((promptText) => (
                              <button
                                key={promptText}
                                type="button"
                                onClick={() => setDirectorIdea(promptText)}
                                className="text-left px-3 py-2 rounded-lg border border-zinc-800/80 bg-[#0D0D10] hover:border-zinc-700 text-xs text-zinc-300 hover:text-white transition-colors truncate"
                              >
                                {promptText}
                              </button>
                            ))}
                          </div>
                        </div>

                        {directorError && (
                          <p className="text-xs text-rose-400">
                            {directorError}
                          </p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={
                          directorLoading || directorIdea.trim().length < 3
                        }
                        className="w-full h-10 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0"
                      >
                        {directorLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Sahneler Kuruluyor...
                          </>
                        ) : (
                          <>
                            <Wand2 className="w-4 h-4" />
                            Otomatik Yönetmenle Hazırla
                          </>
                        )}
                      </button>
                    </form>
                  )}

                  {/* SUB-TAB 2: Seçili Sahne Düzenle */}
                  {studioSubTab === "scene" && selectedScene && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-semibold text-white">
                            {selectedScene.label}
                          </h2>
                          <p className="text-xs text-zinc-400">
                            Görsel değiştir, altyazı yaz ve kamera hareketi seç.
                          </p>
                        </div>
                        <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-100 cursor-pointer transition-colors whitespace-nowrap shrink-0">
                          <ImagePlus className="w-3.5 h-3.5" />
                          Foto / Video
                          <input
                            type="file"
                            accept="image/*,video/*"
                            onChange={handleUploadSceneMedia}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {/* 6 Built-in Cinema Scenes */}
                      <div>
                        <p className="text-xs text-zinc-400 mb-2">
                          Gerçekçi Sinema Sahneleri
                        </p>
                        <div className="grid grid-cols-6 gap-2">
                          {STOCK_ASSETS.map((asset) => {
                            const active = selectedScene.src === asset.src;
                            return (
                              <button
                                key={asset.key}
                                type="button"
                                title={asset.label}
                                onClick={() =>
                                  updateSelectedScene({
                                    mediaType: "image",
                                    src: asset.src,
                                    assetKey: asset.key,
                                    label: asset.label,
                                  })
                                }
                                className={`relative aspect-[9/14] rounded-lg overflow-hidden border transition-all ${
                                  active
                                    ? "border-[#E11D48] ring-1 ring-[#E11D48]"
                                    : "border-zinc-800 opacity-75 hover:opacity-100"
                                }`}
                              >
                                <img
                                  src={asset.src}
                                  alt={asset.label}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Caption + AI Polish */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs text-zinc-400">
                            Sahne Altyazısı
                          </label>
                          <button
                            type="button"
                            disabled={
                              captionLoading || !selectedScene.caption.trim()
                            }
                            onClick={handlePolishCaption}
                            className="text-xs font-medium text-zinc-300 hover:text-white disabled:opacity-40 transition-colors"
                          >
                            {captionLoading
                              ? "Öneriliyor..."
                              : "AI İle Güçlendir"}
                          </button>
                        </div>
                        <input
                          type="text"
                          value={selectedScene.caption}
                          onChange={(e) => {
                            setCaptionSuggestions([]);
                            updateSelectedScene({ caption: e.target.value });
                          }}
                          placeholder="Ekranda görünecek kısa cümle..."
                          className="w-full h-9 rounded-lg border border-zinc-800 bg-[#09090B] px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                        />
                        {captionSuggestions.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {captionSuggestions.map((sug, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => {
                                  updateSelectedScene({ caption: sug });
                                  setCaptionSuggestions([]);
                                }}
                                className="w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-200 transition-colors"
                              >
                                {sug}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Duration */}
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-zinc-400">Sahne Süresi</span>
                          <span className="font-mono tabular-nums text-zinc-100">
                            {selectedScene.duration.toFixed(1)} sn · Maks{" "}
                            {maxSliderForSelected.toFixed(1)} sn
                          </span>
                        </div>
                        <input
                          type="range"
                          min={MIN_SCENE_DURATION}
                          max={maxSliderForSelected}
                          step={0.5}
                          value={selectedScene.duration}
                          onChange={(e) =>
                            updateSelectedScene({
                              duration: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#E11D48] cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
                        />
                      </div>

                      {/* Motion & Transition */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Kamera Hareketi
                          </label>
                          <select
                            value={selectedScene.motion}
                            onChange={(e) =>
                              updateSelectedScene({
                                motion: e.target.value as CameraMotion,
                              })
                            }
                            className="w-full h-9 rounded-lg border border-zinc-800 bg-[#09090B] px-2.5 text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
                          >
                            {MOTION_OPTIONS.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Sahne Geçişi
                          </label>
                          <select
                            value={selectedScene.transition}
                            onChange={(e) =>
                              updateSelectedScene({
                                transition: e.target.value as TransitionType,
                              })
                            }
                            className="w-full h-9 rounded-lg border border-zinc-800 bg-[#09090B] px-2.5 text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
                          >
                            {TRANSITION_OPTIONS.map((tr) => (
                              <option key={tr.id} value={tr.id}>
                                {tr.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SUB-TAB 3: Sinema Görünümü & Renk */}
                  {studioSubTab === "look" && (
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-zinc-400 mb-2">
                          Sinema Renk Profili (LUT)
                        </p>
                        <div className="grid grid-cols-1 gap-1.5">
                          {LUT_OPTIONS.map((lut) => {
                            const active = project.lut === lut.id;
                            return (
                              <button
                                key={lut.id}
                                type="button"
                                onClick={() => updateProject({ lut: lut.id })}
                                className={`flex items-center gap-3 px-3 py-2 rounded-lg border text-left transition-colors ${
                                  active
                                    ? "border-zinc-500 bg-zinc-800/80 text-white"
                                    : "border-zinc-800/80 bg-[#0D0D10] text-zinc-300 hover:border-zinc-700"
                                }`}
                              >
                                <span
                                  className="w-5 h-5 rounded shrink-0 border border-white/10"
                                  style={{ background: lut.swatch }}
                                />
                                <span className="min-w-0 flex-1 flex items-baseline justify-between gap-2">
                                  <span className="text-xs font-semibold">
                                    {lut.label}
                                  </span>
                                  <span className="text-[11px] text-zinc-400 truncate">
                                    {lut.desc}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-zinc-400">35mm Film Greni</span>
                          <span className="font-mono tabular-nums text-zinc-200">
                            %{project.filmGrain}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={80}
                          step={2}
                          value={project.filmGrain}
                          onChange={(e) =>
                            updateProject({ filmGrain: Number(e.target.value) })
                          }
                          className="w-full accent-[#E11D48] cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateProject({ vignette: !project.vignette })
                          }
                          className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                            project.vignette
                              ? "border-zinc-500 bg-zinc-800 text-white"
                              : "border-zinc-800 bg-[#0D0D10] text-zinc-400"
                          }`}
                        >
                          Lens Gölgesi
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateProject({ letterbox: !project.letterbox })
                          }
                          className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                            project.letterbox
                              ? "border-zinc-500 bg-zinc-800 text-white"
                              : "border-zinc-800 bg-[#0D0D10] text-zinc-400"
                          }`}
                        >
                          Sinema Bandı
                        </button>
                      </div>

                      <div>
                        <p className="text-xs text-zinc-400 mb-2">
                          Altyazı Tipografisi
                        </p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {CAPTION_STYLE_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateProject({ captionStyle: opt.id })
                              }
                              className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                                project.captionStyle === opt.id
                                  ? "border-zinc-500 bg-zinc-800 text-white"
                                  : "border-zinc-800 bg-[#0D0D10] text-zinc-400 hover:text-zinc-200"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SUB-TAB 4: Türkçe AI Seslendirme & Müzik */}
                  {studioSubTab === "audio" && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-zinc-300">
                            Türkçe AI Seslendirme
                          </label>
                          {project.voiceoverAudioUrl && (
                            <span className="text-[11px] text-emerald-400">
                              Ses hazır
                            </span>
                          )}
                        </div>
                        <textarea
                          rows={3}
                          value={project.voiceoverScript}
                          onChange={(e) =>
                            updateProject({ voiceoverScript: e.target.value })
                          }
                          placeholder="Videonun üzerinde okunacak doğal metin..."
                          className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none resize-none"
                        />

                        <div className="flex gap-2">
                          <select
                            aria-label="Ses seçimi"
                            value={project.voiceoverVoice}
                            onChange={(e) =>
                              updateProject({
                                voiceoverVoice: e.target.value as VoiceOption,
                              })
                            }
                            className="flex-1 h-9 rounded-lg border border-zinc-800 bg-[#09090B] px-2.5 text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
                          >
                            {VOICE_OPTIONS.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.label} · {v.character}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={
                              voiceLoading || !project.voiceoverScript.trim()
                            }
                            onClick={handleGenerateVoiceover}
                            className="h-9 px-3.5 rounded-lg bg-zinc-100 hover:bg-white disabled:bg-zinc-800 disabled:text-zinc-500 text-xs font-semibold text-zinc-950 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors"
                          >
                            {voiceLoading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Film className="w-3.5 h-3.5" />
                            )}
                            Ses Üret
                          </button>
                        </div>

                        {voiceError && (
                          <p className="text-xs text-rose-400">{voiceError}</p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-zinc-800/80 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                            <Music className="w-3.5 h-3.5 text-zinc-400" />
                            Arka Plan Müziği
                          </span>
                          <label className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white cursor-pointer">
                            <Upload className="w-3 h-3" />
                            MP3 Yükle
                            <input
                              type="file"
                              accept="audio/*"
                              onChange={handleUploadCustomMusic}
                              className="sr-only"
                            />
                          </label>
                        </div>

                        {project.customMusicName ? (
                          <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs">
                            <span className="truncate text-zinc-200">
                              {project.customMusicName}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateProject({
                                  customMusicName: undefined,
                                  customMusicUrl: undefined,
                                })
                              }
                              className="text-zinc-400 hover:text-rose-400 ml-2 shrink-0"
                            >
                              Kaldır
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5">
                            {MUSIC_OPTIONS.map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() =>
                                  updateProject({ musicMood: m.id })
                                }
                                className={`px-3 py-2 rounded-lg border text-left transition-colors flex items-center justify-between ${
                                  project.musicMood === m.id
                                    ? "border-zinc-500 bg-zinc-800 text-white"
                                    : "border-zinc-800 bg-[#0D0D10] text-zinc-400 hover:text-zinc-200"
                                }`}
                              >
                                <span className="text-xs font-medium">
                                  {m.label}
                                </span>
                                <span className="text-[10px] font-mono text-zinc-500">
                                  {m.bpm}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}

                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-zinc-400">Müzik Seviyesi</span>
                            <span className="font-mono tabular-nums text-zinc-300">
                              %{Math.round(project.musicVolume * 100)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={project.musicVolume}
                            onChange={(e) =>
                              updateProject({
                                musicVolume: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#E11D48] cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Compact Single-Row Native Sponsor Bar + Mobile Install */}
              <div className="shrink-0 flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <SponsorCard
                    hdCredits={hdCredits}
                    onWatchRewardAd={openRewardAdModal}
                  />
                </div>
                <div className="hidden xl:block shrink-0">
                  <PWAInstallButton />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "templates" && (
          <TemplatesView onSelectTemplate={handleSelectTemplate} />
        )}

        {activeTab === "projects" && (
          <ProjectsView
            projects={savedProjects}
            currentProjectId={project.id}
            onLoadProject={handleLoadSavedProject}
            onDeleteProject={handleDeleteSavedProject}
            onCreateNew={() => {
              const fresh = createInitialProject();
              setProject(fresh);
              setSelectedSceneId(fresh.scenes[0].id);
              setCurrentTime(0);
              setActiveTab("studio");
            }}
          />
        )}

        {activeTab === "sponsors" && (
          <SponsorsView
            hdCredits={hdCredits}
            onWatchRewardAd={openRewardAdModal}
          />
        )}
      </main>

      <OfflineIndicator />

      <ExportAdModal
        isOpen={modalOpen}
        initialMode={modalMode}
        project={project}
        mediaMap={mediaMapRef.current}

        hdCredits={hdCredits}
        onConsumeCredit={() => setHdCredits((c) => Math.max(0, c - 1))}
        onEarnCredit={() => setHdCredits((c) => c + 1)}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
