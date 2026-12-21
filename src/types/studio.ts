export type AspectRatio = "9:16" | "16:9" | "1:1";

export type LutPreset =
  | "cinema_natural"
  | "golden_hour"
  | "night_street"
  | "leica_bw"
  | "crisp_social";

export type CameraMotion =
  | "dolly_in"
  | "dolly_out"
  | "pan_right"
  | "pan_left"
  | "handheld_drift";

export type TransitionType = "crossfade" | "whip_pan" | "film_dip";

export type MusicMood = "lofi" | "cinematic" | "upbeat" | "ambient" | "none";

export type CaptionStyle =
  | "social_pop"
  | "minimal_sub"
  | "editorial_serif"
  | "bold_hook";

export type VoiceOption = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";

export interface StockAsset {
  key: string;
  label: string;
  category: string;
  src: string;
}

export interface VideoScene {
  id: string;
  mediaType: "image" | "video";
  src: string;
  assetKey?: string;
  label: string;
  caption: string;
  duration: number; // seconds, total across all scenes <= 30.0
  motion: CameraMotion;
  transition: TransitionType;
}

export interface VideoProject {
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  lut: LutPreset;
  filmGrain: number; // 0 to 100
  vignette: boolean;
  letterbox: boolean;
  captionStyle: CaptionStyle;
  musicMood: MusicMood;
  musicVolume: number; // 0 to 1
  customMusicName?: string;
  customMusicUrl?: string;
  voiceoverScript: string;
  voiceoverVoice: VoiceOption;
  voiceoverStyle: string;
  voiceoverAudioUrl?: string;
  voiceoverVolume: number; // 0 to 1
  socialCaption: string;
  scenes: VideoScene[];
  updatedAt: number;
}

export interface SponsorCampaign {
  id: string;
  brand: string;
  headline: string;
  body: string;
  cta: string;
  category: string;
  accentHex: string;
  previewImage: string;
}

export const MAX_VIDEO_DURATION = 30;
export const MIN_SCENE_DURATION = 2;
export const MAX_SCENE_DURATION = 12;

export function getTotalDuration(scenes: VideoScene[]): number {
  const total = scenes.reduce((sum, s) => sum + s.duration, 0);
  return Math.round(total * 10) / 10;
}
