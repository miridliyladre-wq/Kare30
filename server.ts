import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { allowedOrigins, cors, createLimiter, limitRequests } from "./serverGuard.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

const VALID_SCENE_KEYS = [
  "istanbul_morning",
  "artisan_espresso",
  "street_runner",
  "luxury_product",
  "mountain_road",
  "chef_flame",
] as const;

const VALID_LUTS = [
  "cinema_natural",
  "golden_hour",
  "night_street",
  "leica_bw",
  "crisp_social",
] as const;

const VALID_MOTIONS = [
  "dolly_in",
  "dolly_out",
  "pan_right",
  "pan_left",
  "handheld_drift",
] as const;

const VALID_TRANSITIONS = ["crossfade", "whip_pan", "film_dip"] as const;
const VALID_MUSIC = ["lofi", "cinematic", "upbeat", "ambient", "none"] as const;
const VALID_CAPTION_STYLES = [
  "social_pop",
  "minimal_sub",
  "editorial_serif",
  "bold_hook",
] as const;
const VALID_VOICES = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"] as const;

function extractApiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; code?: number; message?: string };
  const rawMessage = e?.message || "Sunucu hatası oluştu.";
  const status = typeof e?.status === "number" ? e.status : typeof e?.code === "number" ? e.code : 500;

  if (
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("PERMISSION_DENIED") ||
    status === 403
  ) {
    return {
      status: 403,
      message:
        "API anahtarı doğrulanamadı. Lütfen Ayarlar > Gizli Anahtarlar bölümünden GEMINI_API_KEY ayarını kontrol edin.",
    };
  }
  if (rawMessage.includes("RESOURCE_EXHAUSTED") || status === 429) {
    return {
      status: 429,
      message: "API kota sınırına ulaşıldı. Lütfen biraz bekleyip tekrar deneyin.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  // Behind a hosting proxy, set TRUST_PROXY_HOPS so limits apply per visitor, not to everyone.
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS) || 0);
  app.use("/api", cors(allowedOrigins(process.env.ALLOWED_ORIGINS)));
  app.use(express.json({ limit: "100kb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Every POST below spends AI quota.
  app.post("/api/*", limitRequests(createLimiter({
    perClient: Number(process.env.AI_LIMIT_PER_CLIENT) || 20,
    windowMs: 10 * 60 * 1000,
    perDay: Number(process.env.AI_LIMIT_PER_DAY) || 500,
  })));

  // 1. AI Director: Turns a simple Turkish idea into a timed <=30s cinematic storyboard
  app.post("/api/director/plan", async (req, res) => {
    try {
      const { idea, targetDuration = 15, aspectRatio = "9:16", tone = "sinematik" } = req.body ?? {};

      if (typeof idea !== "string" || idea.trim().length < 3) {
        res.status(400).json({ error: "Lütfen videonuz için kısa bir fikir yazın." });
        return;
      }

      const clampedDuration = Math.max(6, Math.min(30, Math.round(Number(targetDuration) || 15)));
      const sceneCount = clampedDuration <= 12 ? 3 : clampedDuration <= 22 ? 4 : 5;

      const systemInstruction = `Sen sosyal medya (Instagram Reels, TikTok, YouTube Shorts) için yüksek gerçekçilikli kısa videolar tasarlayan kıdemli bir yaratıcı yönetmensin.
Kullanıcının kısa fikrini tam olarak ${clampedDuration} saniye (kesinlikle en fazla 30 saniye) süren, ${sceneCount} sahnelik akıcı bir Türkçe video planına dönüştür.
Sahne görsellerini şu mevcut sinematik kütüphane anahtarlarından en uygun olanlarla eşleştir:
- istanbul_morning: İstanbul Boğazı, sabah kahvesi, güneşli teras, gezi, huzur, yaşam tarzı
- artisan_espresso: Buzlu espresso dökümü, kafe, modern kahve, gastronomi, sabah rutini
- street_runner: Şafakta yağmurlu köprüde koşucu, spor, motivasyon, şehir enerjisi, fitness
- luxury_product: Traverten taş üstünde mat siyah kulaklık, teknoloji, ürün tanıtımı, reklam, tasarım
- mountain_road: Akdeniz kıyı yolu, gün batımı, doğa, yolculuk, tatil, özgürlük
- chef_flame: Şef tabak sunumu, restoran mutfağı, yemek, ustalık, lezzet

Kurallar:
- Her sahnenin "caption" alanı ekranda kolay okunan, vurucu, 3-7 kelimelik doğal Türkçe olsun.
- Tüm sahnelerin süre toplamı tam olarak ${clampedDuration} saniye olmalı (her sahne 3 ile 9 saniye arası).
- "voiceoverScript" doğal konuşma dilinde, ${clampedDuration} saniyede rahat okunacak uzunlukta (yaklaşık ${Math.round(clampedDuration * 2.1)} kelime) etkileyici Türkçe seslendirme metni olsun.
- "socialCaption" paylaşmaya hazır kısa Türkçe açıklama ve 4-5 alakalı hashtag içersin.`;

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: `Video Fikri: ${idea.trim().slice(0, 500)}\nHedef Süre: ${clampedDuration} saniye\nFormat: ${String(aspectRatio).slice(0, 10)}\nAnlatım Tonu: ${String(tone).slice(0, 60)}`,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              projectTitle: { type: "string" },
              lut: { type: "string", enum: [...VALID_LUTS] },
              musicMood: { type: "string", enum: [...VALID_MUSIC] },
              captionStyle: { type: "string", enum: [...VALID_CAPTION_STYLES] },
              voiceoverScript: { type: "string" },
              socialCaption: { type: "string" },
              scenes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    sceneAssetKey: { type: "string", enum: [...VALID_SCENE_KEYS] },
                    caption: { type: "string" },
                    duration: { type: "number" },
                    motion: { type: "string", enum: [...VALID_MOTIONS] },
                    transition: { type: "string", enum: [...VALID_TRANSITIONS] },
                  },
                  required: ["sceneAssetKey", "caption", "duration", "motion", "transition"],
                },
              },
            },
            required: [
              "projectTitle",
              "lut",
              "musicMood",
              "captionStyle",
              "voiceoverScript",
              "socialCaption",
              "scenes",
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error("Yönetmen planı oluşturulamadı.");
      }

      const plan = JSON.parse(rawText);

      // Strictly normalize durations so total never exceeds 30s
      if (Array.isArray(plan.scenes) && plan.scenes.length > 0) {
        const sanitized = plan.scenes.slice(0, 6).map((s: Record<string, unknown>) => ({
          sceneAssetKey: VALID_SCENE_KEYS.includes(s.sceneAssetKey as typeof VALID_SCENE_KEYS[number])
            ? s.sceneAssetKey
            : "istanbul_morning",
          caption: typeof s.caption === "string" ? s.caption.trim().slice(0, 90) : "",
          duration: Math.max(2.5, Math.min(10, Number(s.duration) || 4)),
          motion: VALID_MOTIONS.includes(s.motion as typeof VALID_MOTIONS[number])
            ? s.motion
            : "dolly_in",
          transition: VALID_TRANSITIONS.includes(s.transition as typeof VALID_TRANSITIONS[number])
            ? s.transition
            : "crossfade",
        }));

        const sum = sanitized.reduce((acc: number, s: { duration: number }) => acc + s.duration, 0);
        if (sum > 30) {
          const factor = 30 / sum;
          for (const s of sanitized) {
            s.duration = Math.max(2, Number((s.duration * factor).toFixed(1)));
          }
        }
        plan.scenes = sanitized;
      }

      res.json(plan);
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. AI Studio Voiceover (Free-tier gemini-3.8-flash-lite-tts -> genuine WAV audio)
  app.post("/api/voiceover/generate", async (req, res) => {
    try {
      const { text, voice = "Kore", style = "Sıcak, akıcı ve doğal sosyal medya anlatıcısı" } = req.body ?? {};

      if (typeof text !== "string" || text.trim().length < 2) {
        res.status(400).json({ error: "Lütfen seslendirilecek metni girin." });
        return;
      }

      const safeVoice = VALID_VOICES.includes(voice) ? voice : "Kore";
      const safeText = text.trim().slice(0, 600);

      const interaction = await audioAi.interactions.create({
        model: "gemini-3.8-flash-lite-tts",
        input: [
          {
            type: "text",
            text: safeText,
            annotations: [
              {
                type: "speech_metadata",
                style: typeof style === "string" && style.trim() ? style.trim().slice(0, 120) : "Doğal ve net anlatım",
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: "tr-TR",
              voice: safeVoice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        throw new Error("Seslendirme oluşturulamadı.");
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || "audio/wav",
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. AI Caption Polish: Improve a single scene caption into a punchy social hook
  app.post("/api/captions/rewrite", async (req, res) => {
    try {
      const { caption, context = "" } = req.body ?? {};
      if (typeof caption !== "string" || caption.trim().length < 2) {
        res.status(400).json({ error: "İyileştirilecek metin boş olamaz." });
        return;
      }

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: `Mevcut sahne altyazısı: "${caption.trim().slice(0, 200)}"\nProje bağlamı: "${String(context).slice(0, 200)}"\nBu sahne için 3 farklı kısa, dikkat çekici, doğal Türkçe sosyal medya altyazı önerisi ver (her biri en fazla 7 kelime).`,
        generation_config: { thinking_level: "minimal" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              suggestions: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: ["suggestions"],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{"suggestions":[]}');
      res.json({ suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.slice(0, 3) : [] });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Free-tier AI Quality & Retention Analyzer (gemini-helium)
  app.post("/api/quality/analyze", async (req, res) => {
    try {
      const { title, aspectRatio, totalDuration, lut, musicMood, hasVoiceover, scenes } = req.body ?? {};
      if (!Array.isArray(scenes) || scenes.length === 0) {
        res.status(400).json({ error: "Analiz edilecek sahne bulunamadı." });
        return;
      }

      const summary = scenes
        .slice(0, 8)
        .map(
          (s: { label?: string; caption?: string; duration?: number; motion?: string }, i: number) =>
            `${i + 1}. Sahne (${s.duration ?? 0}s, hareket: ${s.motion ?? "dolly_in"}): "${s.caption || "Altyazı yok"}"`
        )
        .join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: `Proje: ${String(title || "Video")}\nFormat: ${String(aspectRatio || "9:16")}\nToplam Süre: ${Number(totalDuration || 0)} sn (Maks 30 sn)\nRenk Profili: ${String(lut || "cinema_natural")}\nMüzik: ${String(musicMood || "lofi")}\nSeslendirme: ${hasVoiceover ? "Var" : "Yok"}\nSahneler:\n${summary}`,
        system_instruction:
          "Sen sosyal medya (Reels/TikTok/Shorts) editörüsün. Bu 30 saniyelik videoyu ilk 3 saniye kancası, sahne ritmi, altyazı netliği ve ses dengesi açısından gerçekçi biçimde değerlendir. Kısa, samimi ve uygulanabilir Türkçe geri bildirim ver.",
        generation_config: { thinking_level: "minimal" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              summary: { type: "string" },
              strengths: { type: "array", items: { type: "string" } },
              improvements: { type: "array", items: { type: "string" } },
            },
            required: ["summary", "strengths", "improvements"],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || "{}");
      res.json({
        summary: parsed.summary || "Video sosyal medya paylaşımına uygun görünüyor.",
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 3) : [],
        improvements: Array.isArray(parsed.improvements) ? parsed.improvements.slice(0, 3) : [],
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Kare30 studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
