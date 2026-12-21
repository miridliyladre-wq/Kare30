import { getTotalDuration, VideoProject } from "../types/studio";
import { StudioAudioEngine } from "./audioEngine";
import {
  getCanvasDimensions,
  LoadedMedia,
  renderCinemaFrame,
} from "./cinemaCanvas";

export interface ExportVideoParams {
  project: VideoProject;
  mediaMap: Map<string, LoadedMedia>;
  quality: "720p" | "1080p";
  watermark: boolean;
  onProgress: (percent: number) => void;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  extension: string;
}

function pickSupportedMimeType(): string | undefined {
  return [
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4;codecs=avc1.420028,mp4a.40.2",
    "video/mp4;codecs=avc1.42E028,mp4a.40.2",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ].find((mime) => MediaRecorder.isTypeSupported(mime));
}

async function identifyContainer(blob: Blob): Promise<"mp4" | "webm"> {
  const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  if (header.length >= 8 && String.fromCharCode(...header.slice(4, 8)) === "ftyp") return "mp4";
  if (header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3) return "webm";
  throw new Error("Tarayıcı geçerli bir video dosyası oluşturmadı.");
}


export async function exportProjectVideo({
  project,
  mediaMap,
  quality,
  watermark,
  onProgress,
}: ExportVideoParams): Promise<ExportResult> {
  const totalDuration = Math.min(30, getTotalDuration(project.scenes));
  if (totalDuration <= 0) {
    throw new Error("Dışa aktarılacak sahne bulunamadı.");
  }

  const { width, height } = getCanvasDimensions(project.aspectRatio, quality);
  const offscreen = document.createElement("canvas");
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext("2d");
  if (!ctx) {
    throw new Error("Video işleme motoru başlatılamadı.");
  }

  if (typeof offscreen.captureStream !== "function" || typeof MediaRecorder === "undefined") {
    throw new Error("Bu cihazda video kaydı desteklenmiyor. Güncel Safari veya Chrome ile tekrar deneyin.");
  }
  if (project.scenes.some((scene) => !mediaMap.has(scene.src))) {
    throw new Error("Bazı sahneler henüz yüklenmedi. Önizlemeyi kontrol edip tekrar deneyin.");
  }
  if (document.hidden) throw new Error("Video üretimi için bu sekmeyi ekranda tutun.");

  const audioEngine = new StudioAudioEngine();
  const audioStream = audioEngine.getExportAudioStream();
  let videoStream: MediaStream | undefined;
  try {
    audioEngine.setConfig(project.musicMood, project.musicVolume, project.voiceoverVolume);
    await Promise.all([
      audioEngine.loadVoiceoverFromUrl(project.voiceoverAudioUrl),
      audioEngine.loadCustomMusicFromUrl(project.customMusicUrl),
      document.fonts?.ready,
    ]);
    renderCinemaFrame(ctx, project, mediaMap, 0, { showSafeZones: false, watermark });
    videoStream = offscreen.captureStream(30);
    const combinedStream = new MediaStream([
      ...videoStream.getVideoTracks(),
      ...audioStream.getAudioTracks(),
    ]);
    const mimeType = pickSupportedMimeType();
    const videoBitsPerSecond = quality === "1080p" ? 8_000_000 : 4_500_000;
    const recorder = new MediaRecorder(combinedStream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond });
    const chunks: BlobPart[] = [];
    const blob = await new Promise<Blob>((resolve, reject) => {
      let rafId = 0;
      let timeoutId = 0;
      let settled = false;
      const reset = () => {
        cancelAnimationFrame(rafId);
        window.clearTimeout(timeoutId);
        document.removeEventListener("visibilitychange", onVisibility);
        audioEngine.stop();
      };
      const fail = (message: string) => {
        if (settled) return;
        settled = true;
        reset();
        if (recorder.state !== "inactive") recorder.stop();
        reject(new Error(message));
      };
      const onVisibility = () => {
        if (document.hidden) fail("Sekme arka plana geçti. Videoyu tamamlamak için yeniden deneyin.");
      };
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onerror = () => fail("Video kaydı sırasında bir hata oluştu.");
      recorder.onstop = () => {
        if (settled) return;
        settled = true;
        reset();
        resolve(new Blob(chunks));
      };
      const step = () => {
        try {
          const elapsed = (performance.now() - startedAt) / 1000;
          renderCinemaFrame(ctx, project, mediaMap, Math.min(elapsed, Math.max(0, totalDuration - 0.001)), {
            showSafeZones: false, watermark,
          });
          onProgress(Math.min(99, Math.round(elapsed / totalDuration * 100)));
          if (elapsed >= totalDuration) {
            if (recorder.state === "recording") recorder.stop();
          } else {
            rafId = requestAnimationFrame(step);
          }
        } catch {
          fail("Video işlenemedi. Yüklenen dosyaların biçimini kontrol edin.");
        }
      };
      const startedAt = performance.now();
      try {
        recorder.start(250);
        audioEngine.start(0);
        document.addEventListener("visibilitychange", onVisibility);
        timeoutId = window.setTimeout(() => fail("Video üretimi zaman aşımına uğradı."), (totalDuration + 8) * 1000);
        rafId = requestAnimationFrame(step);
      } catch {
        fail("Kayıt başlatılamadı. Daha düşük çözünürlükle tekrar deneyin.");
      }
    });
    const extension = await identifyContainer(blob);
    const safeTitle = project.title.toLocaleLowerCase("tr-TR")
      .replace(/[^a-z0-9ğüşıöç]+/gi, "-").replace(/^-|-$/g, "") || "kare30-video";
    onProgress(100);
    return {
      blob: new Blob([blob], { type: `video/${extension}` }),
      filename: `${safeTitle}-${quality}.${extension}`,
      extension,
    };
  } finally {
    videoStream?.getTracks().forEach((track) => track.stop());
    audioStream.getTracks().forEach((track) => track.stop());
    await audioEngine.dispose().catch(() => {});
  }
}
