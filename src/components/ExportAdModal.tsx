import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Film,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { SPONSOR_CAMPAIGNS } from "../data/presets";
import { LoadedMedia } from "../engine/cinemaCanvas";
import { exportProjectVideo, ExportResult } from "../engine/videoExporter";
import { showNativeRewardedAd } from "../services/adService";
import { getTotalDuration, VideoProject } from "../types/studio";

interface ExportAdModalProps {
  isOpen: boolean;
  initialMode: "export" | "reward_only";
  project: VideoProject;
  mediaMap: Map<string, LoadedMedia>;
  hdCredits: number;
  onConsumeCredit: () => void;
  onEarnCredit: () => void;
  onClose: () => void;
}

type ModalPhase = "select" | "watching_ad" | "rendering" | "done" | "error";

interface QualityAnalysis {
  summary: string;
  strengths: string[];
  improvements: string[];
}

export const ExportAdModal: React.FC<ExportAdModalProps> = ({
  isOpen,
  initialMode,
  project,
  mediaMap,
  hdCredits,
  onConsumeCredit,
  onEarnCredit,
  onClose,
}) => {
  const [phase, setPhase] = useState<ModalPhase>(
    initialMode === "reward_only" ? "watching_ad" : "select"
  );
  const [adSecondsLeft, setAdSecondsLeft] = useState(5);
  const [adCampaignIndex, setAdCampaignIndex] = useState(0);
  const [pendingHdAfterAd, setPendingHdAfterAd] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [exportQuality, setExportQuality] = useState<"720p" | "1080p">("1080p");
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);

  // Free-tier Gemini AI quality check state
  const [qaLoading, setQaLoading] = useState(false);
  const [qaResult, setQaResult] = useState<QualityAnalysis | null>(null);
  const [qaError, setQaError] = useState<string | null>(null);

  const totalDuration = getTotalDuration(project.scenes);
  const campaign = SPONSOR_CAMPAIGNS[adCampaignIndex % SPONSOR_CAMPAIGNS.length];

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setRenderProgress(0);
    setExportResult(null);
    setQaResult(null);
    setQaError(null);
    setAdCampaignIndex(Math.floor(Math.random() * SPONSOR_CAMPAIGNS.length));

    if (initialMode === "reward_only") {
      setPendingHdAfterAd(false);
      // Try native Android/iOS AdMob rewarded video first when running in Capacitor
      showNativeRewardedAd().then((nativeResult) => {
        if (nativeResult === true) {
          onEarnCredit();
          setPhase("select");
        } else {
          setAdSecondsLeft(5);
          setPhase("watching_ad");
        }
      });
    } else {
      setPendingHdAfterAd(false);
      setPhase("select");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialMode]);

  useEffect(() => {
    return () => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  useEffect(() => {
    if (!isOpen || phase !== "watching_ad") return;
    if (adSecondsLeft <= 0) return;

    const timer = window.setTimeout(() => {
      setAdSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [isOpen, phase, adSecondsLeft]);

  if (!isOpen) return null;

  const triggerFileDownload = (url: string, filename: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const startRender = async (quality: "720p" | "1080p", watermark: boolean, useCredit = false) => {
    setExportQuality(quality);
    setRenderProgress(0);
    setErrorMsg(null);
    setPhase("rendering");
    try {
      const result = await exportProjectVideo({
        project,
        mediaMap,
              quality,
        watermark,
        onProgress: (pct) => setRenderProgress(pct),
      });
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      if (useCredit) onConsumeCredit();
      const url = URL.createObjectURL(result.blob);
      setDownloadUrl(url);
      setExportResult(result);
      setPhase("done");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Dışa aktarma tamamlanamadı."
      );
      setPhase("error");
    }
  };

  const handleChoose1080p = async () => {
    if (hdCredits > 0) {
      startRender("1080p", false, true);
      return;
    }
    // Check native AdMob Rewarded Video on Android/iOS first
    const nativeReward = await showNativeRewardedAd();
    if (nativeReward === true) {
      startRender("1080p", false);
      return;
    }
    setPendingHdAfterAd(true);
    setAdSecondsLeft(5);
    setPhase("watching_ad");
  };

  const handleFinishRewardAd = () => {
    if (pendingHdAfterAd) {
      setPendingHdAfterAd(false);
      startRender("1080p", false);
    } else {
      onEarnCredit();
      setPhase("select");
    }
  };

  const handleRunQualityCheck = async () => {
    if (qaLoading) return;
    setQaLoading(true);
    setQaError(null);
    try {
      const res = await fetch("/api/quality/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: project.title,
          aspectRatio: project.aspectRatio,
          totalDuration,
          lut: project.lut,
          musicMood: project.musicMood,
          hasVoiceover: Boolean(project.voiceoverAudioUrl || project.voiceoverScript.trim()),
          scenes: project.scenes.map((s) => ({
            label: s.label,
            caption: s.caption,
            duration: s.duration,
            motion: s.motion,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analiz tamamlanamadı.");
      setQaResult(data);
    } catch (err) {
      setQaError(err instanceof Error ? err.message : "Analiz yapılamadı.");
    } finally {
      setQaLoading(false);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(project.socialCaption);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-zinc-800 bg-[#121215] p-6 text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-zinc-800">
          <div>
            <h2
              id="export-modal-title"
              className="text-lg font-bold tracking-tight text-white"
            >
              {phase === "watching_ad"
                ? "Sponsorlu Reklam Molası"
                : phase === "rendering"
                  ? "Sinematik Video İşleniyor"
                  : phase === "done"
                    ? "Videonuz Hazır"
                    : "Videoyu Dışa Aktar"}
            </h2>
            <p className="mt-1 text-xs text-zinc-400 tabular-nums">
              {project.title} · {totalDuration.toFixed(1)} sn · {project.aspectRatio}
            </p>
          </div>
          {phase !== "rendering" && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* PHASE 1: Select Quality / Ad-Supported Flow + Free AI Quality Check */}
        {phase === "select" && (
          <div className="mt-4 space-y-3">
            {/* Free AI Quality Check */}
            <div className="rounded-xl border border-zinc-800 bg-[#0D0D10] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-zinc-100">
                    İndirmeden Önce AI Kalite Kontrolü
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Ücretsiz Gemini API ile ilk 3 sn kancası, sahne ritmi ve altyazıyı denetle.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={qaLoading}
                  onClick={handleRunQualityCheck}
                  className="h-8 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  {qaLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#E11D48]" />
                  )}
                  Analiz Et
                </button>
              </div>

              {qaError && (
                <p className="mt-2 text-xs text-rose-400">{qaError}</p>
              )}

              {qaResult && (
                <div className="mt-3 pt-3 border-t border-zinc-800/80 space-y-2 text-xs">
                  <p className="text-zinc-200 leading-relaxed">{qaResult.summary}</p>
                  {qaResult.strengths.length > 0 && (
                    <div className="text-emerald-400/90 space-y-0.5">
                      {qaResult.strengths.map((s, i) => (
                        <p key={i}>+ {s}</p>
                      ))}
                    </div>
                  )}
                  {qaResult.improvements.length > 0 && (
                    <div className="text-amber-300/90 space-y-0.5">
                      {qaResult.improvements.map((imp, i) => (
                        <p key={i}>- {imp}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#E11D48]/50 bg-[#18181D] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">
                    1080p Full HD · Filigransız
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {hdCredits > 0
                      ? `Mevcut ${hdCredits} ücretsiz HD hakkınızdan 1 adet kullanılır.`
                      : "5 saniyelik kısa ödüllü reklam sonrası tamamen ücretsiz ve filigransız indirin."}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-zinc-300 shrink-0">
                  {hdCredits > 0 ? "1 Hak" : "5 sn Reklam"}
                </span>
              </div>
              <button
                type="button"
                onClick={handleChoose1080p}
                className="mt-3 w-full h-10 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
              >
                {hdCredits > 0 ? (
                  <>
                    <Download className="w-4 h-4" />
                    1080p Filigransız İndir
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    5 sn Reklam İzle ve 1080p İndir
                  </>
                )}
              </button>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-[#141418] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-zinc-100">
                    720p HD · Hızlı İndirme
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Reklam beklemeden anında indirilir. Sağ alt köşede küçük Kare30 imzası yer alır.
                  </p>
                </div>
                <span className="text-xs font-mono text-zinc-400 shrink-0">
                  Ücretsiz
                </span>
              </div>
              <button
                type="button"
                onClick={() => startRender("720p", true)}
                className="mt-3 w-full h-10 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-sm font-medium text-zinc-100 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Film className="w-4 h-4" />
                720p Olarak Hemen İndir
              </button>
            </div>
          </div>
        )}

        {/* PHASE 2: Interactive 5-Second Rewarded Sponsor Ad */}
        {phase === "watching_ad" && (
          <div className="mt-5">
            <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
              <div className="relative h-56 w-full">
                <img
                  src={campaign.previewImage}
                  alt={campaign.brand}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/25" />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-xs text-zinc-200">
                  <span className="font-medium">
                    Sponsorlu · {campaign.brand}
                  </span>
                  <span className="font-mono tabular-nums">
                    {adSecondsLeft > 0
                      ? `Ödül için ${adSecondsLeft} sn`
                      : "Ödül açıldı"}
                  </span>
                </div>
                <div className="absolute bottom-4 left-4 right-4">
                  <p className="text-base font-bold text-white leading-snug">
                    {campaign.headline}
                  </p>
                  <p className="mt-1 text-xs text-zinc-300 leading-relaxed">
                    {campaign.body}
                  </p>
                </div>
              </div>
              <div className="h-1 w-full bg-zinc-800">
                <div
                  className="h-full bg-[#E11D48] transition-all duration-1000 ease-linear"
                  style={{ width: `${((5 - adSecondsLeft) / 5) * 100}%` }}
                />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-xs text-zinc-400">
                Sponsor desteği Kare30 stüdyosunu ücretsiz tutar.
              </p>
              <button
                type="button"
                disabled={adSecondsLeft > 0}
                onClick={handleFinishRewardAd}
                className={`h-10 px-4 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  adSecondsLeft > 0
                    ? "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                    : "bg-[#E11D48] text-white hover:bg-[#BE123C]"
                }`}
              >
                {adSecondsLeft > 0
                  ? `Bekleyin (${adSecondsLeft}s)`
                  : pendingHdAfterAd
                    ? "1080p Üretimi Başlat"
                    : "+1 HD Hakkını Al"}
              </button>
            </div>
          </div>
        )}

        {/* PHASE 3: Real-time Canvas + Web Audio Video Rendering */}
        {phase === "rendering" && (
          <div className="mt-6 py-4">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-zinc-200 font-medium">
                {exportQuality} sinema karesi ve ses miksi işleniyor...
              </span>
              <span className="font-mono tabular-nums text-zinc-100 font-semibold">
                %{renderProgress}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-[#E11D48] transition-all duration-150"
                style={{ width: `${renderProgress}%` }}
              />
            </div>
            <p className="mt-3 text-xs text-zinc-400 leading-relaxed">
              Gerçek zamanlı seslendirme, müzik ve 35mm renk tonlaması tek video dosyasında birleştiriliyor. Lütfen bu pencereyi kapatmayın.
            </p>
          </div>
        )}

        {/* PHASE 4: Export Completed */}
        {phase === "done" && exportResult && downloadUrl && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">
                  {exportResult.filename} hazır
                </p>
                <p className="text-xs text-zinc-400 tabular-nums">
                  {exportQuality} · {(exportResult.blob.size / (1024 * 1024)).toFixed(2)} MB · {exportResult.extension.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerFileDownload(downloadUrl, exportResult.filename)}
                className="h-9 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
              >
                İndir
              </button>
            </div>

            {exportResult.extension === "webm" && (
              <p className="text-xs text-amber-200">
                Bu tarayıcı WebM kaydetti, MP4 değil. Paylaşacağınız uygulama WebM kabul etmiyorsa MP4 destekleyen bir tarayıcı kullanın.
              </p>
            )}
            {typeof navigator.canShare === "function" && navigator.canShare({
              files: [new File([exportResult.blob], exportResult.filename, { type: exportResult.blob.type })],
            }) && (
              <button type="button" className="w-full rounded-lg bg-rose-700 p-2 text-sm text-white"
                onClick={() => navigator.share({
                  files: [new File([exportResult.blob], exportResult.filename, { type: exportResult.blob.type })],
                }).catch((error: DOMException) => {
                  if (error.name !== "AbortError") setErrorMsg("Paylaşım açılamadı. Videoyu indirip paylaşabilirsiniz.");
                })}>
                Videoyu Paylaş
              </button>
            )}
            {errorMsg && <p role="alert" className="text-xs text-rose-200">{errorMsg}</p>}

            {project.socialCaption && (
              <div className="rounded-xl border border-zinc-800 bg-[#0D0D10] p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-zinc-400">
                    Paylaşıma Hazır Açıklama & Etiketler
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    className="inline-flex items-center gap-1 text-xs font-medium text-zinc-200 hover:text-white transition-colors"
                  >
                    {copiedCaption ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Kopyalandı
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Kopyala
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {project.socialCaption}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full h-10 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm font-medium text-white transition-colors"
            >
              Stüdyoya Dön
            </button>
          </div>
        )}

        {/* PHASE 5: Error */}
        {phase === "error" && (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-rose-400">{errorMsg}</p>
            <button
              type="button"
              onClick={() => setPhase("select")}
              className="w-full h-10 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm font-medium text-white"
            >
              Tekrar Dene
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
