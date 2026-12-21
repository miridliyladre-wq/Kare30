import React, { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { SPONSOR_CAMPAIGNS } from "../data/presets";
import {
  ensureAdSenseScript,
  getWebAdSenseConfig,
} from "../services/adService";

interface SponsorCardProps {
  hdCredits: number;
  onWatchRewardAd: () => void;
}

export const SponsorCard: React.FC<SponsorCardProps> = ({
  hdCredits,
  onWatchRewardAd,
}) => {
  const [index, setIndex] = useState(0);
  const [imgError, setImgError] = useState(false);
  const adSense = getWebAdSenseConfig();

  useEffect(() => {
    if (adSense.enabled) {
      ensureAdSenseScript(adSense.clientId)
        .then(() => {
          try {
            const w = window as unknown as { adsbygoogle?: unknown[] };
            w.adsbygoogle = w.adsbygoogle || [];
            w.adsbygoogle.push({});
          } catch {
            // ignore duplicate push
          }
        })
        .catch(() => {});
      return;
    }

    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % SPONSOR_CAMPAIGNS.length);
      setImgError(false);
    }, 18000);
    return () => clearInterval(id);
  }, [adSense.enabled, adSense.clientId]);

  // Live Google AdSense banner unit when configured in production .env
  if (adSense.enabled) {
    return (
      <aside
        aria-label="Reklam alanı"
        className="shrink-0 border border-zinc-800 bg-[#121215] rounded-xl px-3 py-2 flex items-center justify-between gap-3"
      >
        <div className="flex-1 min-w-0 overflow-hidden">
          <ins
            className="adsbygoogle block"
            style={{ display: "block", minHeight: "50px" }}
            data-ad-client={adSense.clientId}
            data-ad-slot={adSense.bannerSlot}
            data-ad-format="horizontal"
            data-full-width-responsive="true"
          />
        </div>
        <button
          type="button"
          onClick={onWatchRewardAd}
          className="h-8 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Play className="w-3 h-3 text-[#E11D48]" />
          +1 HD ({hdCredits})
        </button>
      </aside>
    );
  }

  const campaign = SPONSOR_CAMPAIGNS[index];

  return (
    <aside
      aria-label="Sponsorlu alan"
      className="shrink-0 border border-zinc-800 bg-[#121215] rounded-xl px-3.5 py-2.5 flex items-center gap-3"
    >
      <div className="w-10 h-10 rounded-lg overflow-hidden bg-zinc-900 shrink-0 border border-zinc-800">
        {!imgError ? (
          <img
            src={campaign.previewImage}
            alt={campaign.brand}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-500">
            Reklam
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
          <span className="font-medium text-zinc-300">Sponsorlu</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{campaign.brand}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums shrink-0">{hdCredits} HD Hak</span>
        </div>
        <p className="text-xs font-medium text-zinc-100 truncate mt-0.5">
          {campaign.headline}
        </p>
      </div>

      <button
        type="button"
        onClick={onWatchRewardAd}
        className="h-8 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
      >
        <Play className="w-3 h-3 text-[#E11D48]" />
        +1 HD Hak
      </button>
    </aside>
  );
};
