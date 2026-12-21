import React, { useState } from "react";
import { Download, Smartphone, WifiOff, X } from "lucide-react";
import { useOnlineStatus, usePWAInstall } from "../hooks/usePWAInstall";

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="h-8 px-3 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
      >
        <Download className="w-3.5 h-3.5 text-[#E11D48]" />
        Uygulamayı Yükle
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="h-8 px-3 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
      >
        <Smartphone className="w-3.5 h-3.5 text-[#E11D48]" />
        {isIOS ? "iOS'a Yükle" : "Android / iOS Kurulum"}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#121215] p-5 text-zinc-100 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-sm font-bold text-white">
                Android ve iOS Cihazlara Kurulum
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Kapat"
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-zinc-300 leading-relaxed">
              <div>
                <p className="font-semibold text-white">iPhone / iPad (iOS Safari)</p>
                <p className="mt-0.5 text-zinc-400">
                  1. Safari alt çubuğundaki <strong>Paylaş</strong> simgesine dokunun.<br />
                  2. <strong>Ana Ekrana Ekle</strong> seçeneğini seçip onaylayın.
                </p>
              </div>
              <div className="pt-2 border-t border-zinc-800/80">
                <p className="font-semibold text-white">Android (Chrome)</p>
                <p className="mt-0.5 text-zinc-400">
                  1. Sağ üst menüden <strong>Uygulamayı yükle</strong> veya <strong>Ana ekrana ekle</strong> seçeneğine dokunun.<br />
                  2. Mağaza paketi (.apk / .ipa) için GitHub reposundaki Capacitor adımlarını kullanabilirsiniz.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full h-9 rounded-lg bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 transition-colors"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-zinc-950/95 px-3 py-2 text-xs font-medium text-amber-300 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Çevrimdışı mod — Yerel kurgu ve dışa aktarma çalışmaya devam eder.</span>
    </div>
  );
};
