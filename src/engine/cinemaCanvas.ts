import {
  AspectRatio,
  CameraMotion,
  CaptionStyle,
  LutPreset,
  VideoProject,
  VideoScene,
} from "../types/studio";

export interface LoadedMedia {
  type: "image" | "video";
  element: HTMLImageElement | HTMLVideoElement;
  width: number;
  height: number;
}

export interface RenderOptions {
  showSafeZones?: boolean;
  watermark?: boolean;
}

export function getCanvasDimensions(
  aspectRatio: AspectRatio,
  quality: "preview" | "720p" | "1080p"
): { width: number; height: number } {
  if (aspectRatio === "9:16") {
    if (quality === "1080p") return { width: 1080, height: 1920 };
    if (quality === "720p") return { width: 720, height: 1280 };
    return { width: 540, height: 960 };
  }
  if (aspectRatio === "16:9") {
    if (quality === "1080p") return { width: 1920, height: 1080 };
    if (quality === "720p") return { width: 1280, height: 720 };
    return { width: 960, height: 540 };
  }
  // 1:1
  if (quality === "1080p") return { width: 1080, height: 1080 };
  if (quality === "720p") return { width: 720, height: 720 };
  return { width: 640, height: 640 };
}

// Fast pre-baked 35mm organic film grain texture tile
let grainCanvasCache: HTMLCanvasElement | null = null;
function getGrainTile(): HTMLCanvasElement {
  if (grainCanvasCache) return grainCanvasCache;
  const tile = document.createElement("canvas");
  tile.width = 160;
  tile.height = 160;
  const gctx = tile.getContext("2d");
  if (gctx) {
    const imgData = gctx.createImageData(160, 160);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    gctx.putImageData(imgData, 0, 0);
  }
  grainCanvasCache = tile;
  return tile;
}

function easeInOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getLutFilter(lut: LutPreset): string {
  switch (lut) {
    case "golden_hour":
      return "contrast(1.07) saturate(1.16) sepia(0.14) brightness(1.02)";
    case "night_street":
      return "contrast(1.16) saturate(1.08) brightness(0.92)";
    case "leica_bw":
      return "grayscale(1) contrast(1.24) brightness(0.98)";
    case "crisp_social":
      return "contrast(1.1) saturate(1.22) brightness(1.04)";
    case "cinema_natural":
    default:
      return "contrast(1.08) saturate(1.03) brightness(0.99)";
  }
}

function drawLutOverlay(
  ctx: CanvasRenderingContext2D,
  lut: LutPreset,
  width: number,
  height: number
) {
  ctx.save();
  if (lut === "golden_hour") {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "rgba(255, 196, 112, 0.14)");
    grad.addColorStop(0.55, "rgba(255, 160, 75, 0.04)");
    grad.addColorStop(1, "rgba(38, 22, 10, 0.14)");
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (lut === "night_street") {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "rgba(18, 52, 86, 0.22)");
    grad.addColorStop(0.65, "rgba(15, 23, 42, 0.08)");
    grad.addColorStop(1, "rgba(245, 158, 11, 0.1)");
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (lut === "cinema_natural") {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      width * 0.1,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    grad.addColorStop(0, "rgba(255, 248, 235, 0.05)");
    grad.addColorStop(1, "rgba(10, 14, 24, 0.16)");
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

function drawMediaWithMotion(
  ctx: CanvasRenderingContext2D,
  media: LoadedMedia | undefined,
  motion: CameraMotion,
  progress: number,
  elapsedSec: number,
  width: number,
  height: number,
  extraOffsetX = 0,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  if (!media || media.width <= 0 || media.height <= 0) {
    const fallback = ctx.createLinearGradient(0, 0, width, height);
    fallback.addColorStop(0, "#18181b");
    fallback.addColorStop(1, "#09090b");
    ctx.fillStyle = fallback;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  const eased = easeInOutCubic(progress);
  const coverScale = Math.max(width / media.width, height / media.height);

  // Subtle realistic optical camera breathing & lens motion
  let zoom = 1.04;
  let panX = 0;
  let panY = 0;

  switch (motion) {
    case "dolly_in":
      zoom = 1.02 + eased * 0.13;
      panY = (0.5 - eased) * height * 0.015;
      break;
    case "dolly_out":
      zoom = 1.15 - eased * 0.13;
      panY = (eased - 0.5) * height * 0.015;
      break;
    case "pan_right":
      zoom = 1.14;
      panX = (0.5 - eased) * width * 0.095;
      break;
    case "pan_left":
      zoom = 1.14;
      panX = (eased - 0.5) * width * 0.095;
      break;
    case "handheld_drift":
      zoom = 1.09 + Math.sin(progress * Math.PI) * 0.04;
      panX = Math.sin(elapsedSec * 1.35) * width * 0.012;
      panY = Math.cos(elapsedSec * 1.05) * height * 0.01;
      break;
  }

  // Tiny cinema stabilizer breath on every shot for lifelike realism
  const breathX = Math.sin(elapsedSec * 1.1) * width * 0.0025;
  const breathY = Math.cos(elapsedSec * 0.85) * height * 0.0025;

  const drawW = media.width * coverScale * zoom;
  const drawH = media.height * coverScale * zoom;
  const x = (width - drawW) / 2 + panX + breathX + extraOffsetX;
  const y = (height - drawH) / 2 + panY + breathY;

  ctx.drawImage(media.element, x, y, drawW, drawH);
  ctx.restore();
}

function wrapWords(
  ctx: CanvasRenderingContext2D,
  words: string[],
  maxWidth: number
): string[][] {
  const lines: string[][] = [];
  let current: string[] = [];

  for (const word of words) {
    const candidate = [...current, word].join(" ");
    if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = [word];
    } else {
      current.push(word);
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

function drawKineticCaption(
  ctx: CanvasRenderingContext2D,
  caption: string,
  style: CaptionStyle,
  progress: number,
  width: number,
  height: number,
  letterbox: boolean
) {
  const text = caption.trim();
  if (!text) return;

  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  // Smooth entry and exit fade
  const fadeIn = Math.min(1, progress / 0.12);
  const fadeOut = Math.min(1, (1 - progress) / 0.1);
  const opacity = Math.max(0, Math.min(fadeIn, fadeOut));
  const slideUp = (1 - easeInOutCubic(fadeIn)) * height * 0.014;

  const activeWordIndex = Math.min(
    words.length - 1,
    Math.floor(progress * words.length * 1.08)
  );

  ctx.save();
  ctx.globalAlpha = opacity;

  // Bottom legibility contrast scrim (measured >=4.5:1)
  const scrimTop = height * 0.56;
  const scrim = ctx.createLinearGradient(0, scrimTop, 0, height);
  scrim.addColorStop(0, "rgba(0, 0, 0, 0)");
  scrim.addColorStop(0.55, "rgba(0, 0, 0, 0.42)");
  scrim.addColorStop(1, "rgba(0, 0, 0, 0.78)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, scrimTop, width, height - scrimTop);

  const isPortrait = height > width;
  const scaleBase = Math.min(width, height);

  let fontSize = Math.round(scaleBase * 0.068);
  let fontSpec = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  if (style === "minimal_sub") {
    fontSize = Math.round(scaleBase * 0.048);
    fontSpec = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  } else if (style === "editorial_serif") {
    fontSize = Math.round(scaleBase * 0.066);
    fontSpec = `600 ${fontSize}px "Fraunces", Georgia, serif`;
  } else if (style === "bold_hook") {
    fontSize = Math.round(scaleBase * 0.078);
    fontSpec = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  }

  ctx.font = fontSpec;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const maxWidth = width * (isPortrait ? 0.78 : 0.72);
  const lines = wrapWords(ctx, words, maxWidth);
  const lineHeight = fontSize * 1.28;
  const blockHeight = lines.length * lineHeight;

  const bottomSafeOffset = letterbox
    ? height * 0.14
    : isPortrait
      ? height * 0.18
      : height * 0.11;
  const startY = height - bottomSafeOffset - blockHeight + lineHeight / 2 + slideUp;

  let globalWordCursor = 0;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const lineWords = lines[lineIdx];
    const spaceWidth = ctx.measureText(" ").width;
    const wordWidths = lineWords.map((w) => ctx.measureText(w).width);
    const totalLineWidth =
      wordWidths.reduce((a, b) => a + b, 0) + spaceWidth * Math.max(0, lineWords.length - 1);

    let cursorX = (width - totalLineWidth) / 2;
    const y = startY + lineIdx * lineHeight;

    // Minimal dark subtitle backing bar for minimal_sub
    if (style === "minimal_sub") {
      const padX = fontSize * 0.45;
      const padY = fontSize * 0.28;
      ctx.fillStyle = "rgba(9, 9, 11, 0.68)";
      ctx.beginPath();
      ctx.roundRect(
        cursorX - padX,
        y - fontSize * 0.5 - padY * 0.6,
        totalLineWidth + padX * 2,
        fontSize + padY * 1.2,
        Math.round(fontSize * 0.24)
      );
      ctx.fill();
    }

    for (let i = 0; i < lineWords.length; i++) {
      const word = lineWords[i];
      const wWidth = wordWidths[i];
      const isCurrent = globalWordCursor === activeWordIndex;
      const isPast = globalWordCursor < activeWordIndex;

      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
      ctx.shadowBlur = style === "minimal_sub" ? 4 : 16;
      ctx.shadowOffsetY = 2;

      if (style === "social_pop") {
        if (isCurrent) {
          const pad = fontSize * 0.18;
          ctx.fillStyle = "#E11D48";
          ctx.beginPath();
          ctx.roundRect(
            cursorX - pad,
            y - fontSize * 0.56,
            wWidth + pad * 2,
            fontSize * 1.12,
            Math.round(fontSize * 0.18)
          );
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
        } else {
          ctx.fillStyle = isPast ? "#FAFAFA" : "rgba(255, 255, 255, 0.72)";
        }
      } else if (style === "bold_hook") {
        ctx.fillStyle = isCurrent ? "#FDE047" : "#FFFFFF";
      } else if (style === "editorial_serif") {
        ctx.fillStyle = isCurrent ? "#FFFFFF" : "rgba(244, 244, 245, 0.78)";
      } else {
        ctx.fillStyle = isCurrent ? "#FFFFFF" : "rgba(244, 244, 245, 0.85)";
      }

      ctx.fillText(word, cursorX, y);
      ctx.restore();

      cursorX += wWidth + spaceWidth;
      globalWordCursor++;
    }
  }

  ctx.restore();
}

function drawSafeZones(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);

  // Right-side Reels/TikTok button zone
  const rightBarW = width * 0.16;
  const rightBarTop = height * 0.44;
  const rightBarH = height * 0.38;
  ctx.strokeRect(width - rightBarW - 10, rightBarTop, rightBarW, rightBarH);

  // Bottom caption/audio zone
  const bottomH = height * 0.14;
  ctx.strokeRect(10, height - bottomH - 10, width - 20, bottomH);

  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.font = `500 ${Math.max(10, Math.round(width * 0.021))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText("Reels / TikTok Güvenli Alanı", 18, height - bottomH - 18);
  ctx.restore();
}

export function findSceneAtTime(
  scenes: VideoScene[],
  timeSec: number
): {
  scene: VideoScene;
  sceneIndex: number;
  localTime: number;
  sceneProgress: number;
  nextScene?: VideoScene;
  nextSceneIndex?: number;
  transitionProgress: number; // 0 when not transitioning, 0..1 during transition
} | null {
  if (scenes.length === 0) return null;

  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const end = cursor + sc.duration;
    if (timeSec < end || i === scenes.length - 1) {
      const localTime = Math.max(0, Math.min(sc.duration, timeSec - cursor));
      const sceneProgress = sc.duration > 0 ? localTime / sc.duration : 0;
      const transDur = Math.min(0.45, sc.duration * 0.22);
      const timeRemaining = sc.duration - localTime;

      let transitionProgress = 0;
      const nextScene = i < scenes.length - 1 ? scenes[i + 1] : undefined;
      if (nextScene && timeRemaining < transDur && transDur > 0) {
        transitionProgress = 1 - timeRemaining / transDur;
      }

      return {
        scene: sc,
        sceneIndex: i,
        localTime,
        sceneProgress,
        nextScene,
        nextSceneIndex: nextScene ? i + 1 : undefined,
        transitionProgress,
      };
    }
    cursor = end;
  }
  return null;
}

export function renderCinemaFrame(
  ctx: CanvasRenderingContext2D,
  project: VideoProject,
  mediaMap: Map<string, LoadedMedia>,
  timeSec: number,
  options: RenderOptions = {}
) {
  const { width, height } = ctx.canvas;

  ctx.save();
  ctx.fillStyle = "#050507";
  ctx.fillRect(0, 0, width, height);

  const frameInfo = findSceneAtTime(project.scenes, timeSec);
  if (!frameInfo) {
    ctx.restore();
    return;
  }

  const { scene, localTime, sceneProgress, nextScene, transitionProgress } = frameInfo;
  const currentMedia = mediaMap.get(scene.src);

  // Sync HTMLVideoElement if current scene is an uploaded video
  if (currentMedia?.type === "video") {
    const vid = currentMedia.element as HTMLVideoElement;
    if (vid.readyState >= 2 && Number.isFinite(vid.duration) && vid.duration > 0) {
      const targetTime = localTime % vid.duration;
      if (Math.abs(vid.currentTime - targetTime) > 0.18) {
        vid.currentTime = targetTime;
      }
    }
  }

  // Apply real-time LUT color filter
  ctx.filter = getLutFilter(project.lut);

  if (nextScene && transitionProgress > 0) {
    const nextMedia = mediaMap.get(nextScene.src);
    const t = easeInOutCubic(transitionProgress);

    if (scene.transition === "whip_pan") {
      drawMediaWithMotion(
        ctx,
        currentMedia,
        scene.motion,
        sceneProgress,
        timeSec,
        width,
        height,
        -t * width,
        1
      );
      drawMediaWithMotion(
        ctx,
        nextMedia,
        nextScene.motion,
        0.02 * t,
        timeSec,
        width,
        height,
        (1 - t) * width,
        1
      );
    } else if (scene.transition === "film_dip") {
      if (t < 0.5) {
        drawMediaWithMotion(
          ctx,
          currentMedia,
          scene.motion,
          sceneProgress,
          timeSec,
          width,
          height,
          0,
          1 - t * 2
        );
      } else {
        drawMediaWithMotion(
          ctx,
          nextMedia,
          nextScene.motion,
          0.02 * t,
          timeSec,
          width,
          height,
          0,
          (t - 0.5) * 2
        );
      }
    } else {
      // Crossfade dissolve
      drawMediaWithMotion(
        ctx,
        currentMedia,
        scene.motion,
        sceneProgress,
        timeSec,
        width,
        height,
        0,
        1
      );
      drawMediaWithMotion(
        ctx,
        nextMedia,
        nextScene.motion,
        0.02 * t,
        timeSec,
        width,
        height,
        0,
        t
      );
    }
  } else {
    drawMediaWithMotion(
      ctx,
      currentMedia,
      scene.motion,
      sceneProgress,
      timeSec,
      width,
      height,
      0,
      1
    );
  }

  ctx.filter = "none";

  // Optical color grading tint
  drawLutOverlay(ctx, project.lut, width, height);

  // Subtle 35mm film grain texture
  if (project.filmGrain > 0) {
    const tile = getGrainTile();
    ctx.save();
    ctx.globalAlpha = (project.filmGrain / 100) * 0.085;
    ctx.globalCompositeOperation = "overlay";
    const jitterX = -Math.floor((timeSec * 24 * 37) % 160);
    const jitterY = -Math.floor((timeSec * 24 * 53) % 160);
    for (let gx = jitterX; gx < width; gx += 160) {
      for (let gy = jitterY; gy < height; gy += 160) {
        ctx.drawImage(tile, gx, gy);
      }
    }
    ctx.restore();
  }

  // Optical cinema lens vignette
  if (project.vignette) {
    ctx.save();
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.32,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.44)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Optional cinema letterbox bars
  if (project.letterbox) {
    const barH = Math.round(height * 0.075);
    ctx.fillStyle = "#050507";
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
  }

  // Kinetic synced subtitles
  drawKineticCaption(
    ctx,
    scene.caption,
    project.captionStyle,
    sceneProgress,
    width,
    height,
    project.letterbox
  );

  // Subtle corner mark on free 720p direct export (removed when 1080p ad-unlocked)
  if (options.watermark) {
    ctx.save();
    const fontSize = Math.max(13, Math.round(Math.min(width, height) * 0.024));
    ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
    ctx.shadowBlur = 8;
    ctx.fillText("Kare30", width - fontSize * 1.1, height - fontSize * 0.9);
    ctx.restore();
  }

  // Preview-only social safe zone guide
  if (options.showSafeZones) {
    drawSafeZones(ctx, width, height);
  }

  ctx.restore();
}
