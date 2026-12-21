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
  audioEngine: StudioAudioEngine;
  quality: "720p" | "1080p";
  watermark: boolean;
  onProgress: (percent: number) => void;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  extension: string;
}

function pickSupportedMimeType(): { mimeType: string; extension: string } {
  const candidates = [
    { mimeType: "video/mp4;codecs=avc1,mp4a.40.2", extension: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", extension: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", extension: "webm" },
    { mimeType: "video/webm", extension: "webm" },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "", extension: "webm" };
}

export async function exportProjectVideo({
  project,
  mediaMap,
  audioEngine,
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

  // Combine video stream + studio audio mix stream
  const videoStream = offscreen.captureStream(30);
  const audioStream = audioEngine.getExportAudioStream();
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioStream.getAudioTracks(),
  ]);

  const { mimeType, extension } = pickSupportedMimeType();
  const bitrate = quality === "1080p" ? 8_000_000 : 4_500_000;
  const recorder = new MediaRecorder(
    combinedStream,
    mimeType
      ? { mimeType, videoBitsPerSecond: bitrate }
      : { videoBitsPerSecond: bitrate }
  );

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<ExportResult>((resolve, reject) => {
    let rafId = 0;

    recorder.onerror = () => {
      cancelAnimationFrame(rafId);
      audioEngine.stop();
      reject(new Error("Video kaydı sırasında bir hata oluştu."));
    };

    recorder.onstop = () => {
      cancelAnimationFrame(rafId);
      audioEngine.stop();
      const blob = new Blob(chunks, {
        type: mimeType || "video/webm",
      });
      const safeTitle =
        project.title
          .toLowerCase()
          .replace(/[^a-z0-9ğüşıöç]+/gi, "-")
          .replace(/^-|-$/g, "") || "kare30-video";
      resolve({
        blob,
        filename: `${safeTitle}-${quality}.${extension}`,
        extension,
      });
    };

    // Start real-time synced capture
    audioEngine.start(0);
    recorder.start(250);
    const startPerf = performance.now();

    const step = () => {
      const elapsedSec = (performance.now() - startPerf) / 1000;
      const clampedSec = Math.min(totalDuration, elapsedSec);

      renderCinemaFrame(ctx, project, mediaMap, clampedSec, {
        showSafeZones: false,
        watermark,
      });

      onProgress(Math.min(99, Math.round((clampedSec / totalDuration) * 100)));

      if (elapsedSec >= totalDuration) {
        onProgress(100);
        if (recorder.state === "recording") {
          recorder.stop();
        }
        return;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  });
}
