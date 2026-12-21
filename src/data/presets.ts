import {
  CameraMotion,
  CaptionStyle,
  LutPreset,
  MusicMood,
  SponsorCampaign,
  StockAsset,
  TransitionType,
  VideoProject,
  VoiceOption,
} from "../types/studio";

export const STOCK_ASSETS: StockAsset[] = [
  {
    key: "istanbul_morning",
    label: "Boğazda Sabah Kahvesi",
    category: "Yaşam & Gezi",
    src: "/src/assets/images/scene_istanbul_morning_1797841711815.jpg",
  },
  {
    key: "artisan_espresso",
    label: "Buzlu Espresso Dökümü",
    category: "Kafe & Gurme",
    src: "/src/assets/images/scene_artisan_espresso_1797841710117.jpg",
  },
  {
    key: "street_runner",
    label: "Şafak Köprü Koşusu",
    category: "Spor & Motivasyon",
    src: "/src/assets/images/scene_street_runner_1797841710629.jpg",
  },
  {
    key: "luxury_product",
    label: "Minimalist Ürün Çekimi",
    category: "Ticari & Reklam",
    src: "/src/assets/images/scene_luxury_product_1797841713513.jpg",
  },
  {
    key: "mountain_road",
    label: "Akdeniz Kıyı Yolu",
    category: "Doğa & Yolculuk",
    src: "/src/assets/images/scene_mountain_road_1797841712873.jpg",
  },
  {
    key: "chef_flame",
    label: "Şef Mutfak Sunumu",
    category: "Gastronomi",
    src: "/src/assets/images/scene_chef_flame_1797841714172.jpg",
  },
];

export function getAssetByKey(key: string): StockAsset {
  return STOCK_ASSETS.find((a) => a.key === key) || STOCK_ASSETS[0];
}

export const LUT_OPTIONS: {
  id: LutPreset;
  label: string;
  desc: string;
  swatch: string;
}[] = [
  {
    id: "cinema_natural",
    label: "Doğal Sinema",
    desc: "Dengeli 35mm film kontrastı",
    swatch: "linear-gradient(135deg, #27272a, #71717a, #d4d4d8)",
  },
  {
    id: "golden_hour",
    label: "Altın Saat",
    desc: "Sıcak güneş ışığı tonlaması",
    swatch: "linear-gradient(135deg, #451a03, #b45309, #fde68a)",
  },
  {
    id: "night_street",
    label: "Gece Kontrast",
    desc: "Derin gölge ve sinematik ışık",
    swatch: "linear-gradient(135deg, #09090b, #1e3a5f, #93c5fd)",
  },
  {
    id: "leica_bw",
    label: "Belgesel S&B",
    desc: "Gümüş film siyah beyaz",
    swatch: "linear-gradient(135deg, #09090b, #52525b, #fafafa)",
  },
  {
    id: "crisp_social",
    label: "Canlı Reels",
    desc: "Net, parlak sosyal medya tonu",
    swatch: "linear-gradient(135deg, #18181b, #e11d48, #fbbf24)",
  },
];

export const MOTION_OPTIONS: { id: CameraMotion; label: string }[] = [
  { id: "dolly_in", label: "Yavaş Yakınlaş" },
  { id: "dolly_out", label: "Geniş Açıya Açıl" },
  { id: "pan_right", label: "Sağa Sinema Kaydır" },
  { id: "pan_left", label: "Sola Sinema Kaydır" },
  { id: "handheld_drift", label: "Doğal El Kamerası" },
];

export const TRANSITION_OPTIONS: { id: TransitionType; label: string }[] = [
  { id: "crossfade", label: "Yumuşak Geçiş" },
  { id: "whip_pan", label: "Hızlı Kaydırma" },
  { id: "film_dip", label: "Sinema Kararma" },
];

export const MUSIC_OPTIONS: { id: MusicMood; label: string; bpm: string }[] = [
  { id: "lofi", label: "Lo-Fi Akış", bpm: "84 BPM" },
  { id: "cinematic", label: "Sinematik Piyano", bpm: "72 BPM" },
  { id: "upbeat", label: "Ritmik Reels", bpm: "116 BPM" },
  { id: "ambient", label: "Derin Belgesel", bpm: "64 BPM" },
  { id: "none", label: "Müzik Yok", bpm: "Sessiz" },
];

export const CAPTION_STYLE_OPTIONS: { id: CaptionStyle; label: string }[] = [
  { id: "social_pop", label: "Vurgulu Sosyal" },
  { id: "minimal_sub", label: "Sade Alt Yazı" },
  { id: "editorial_serif", label: "Sinematik Serif" },
  { id: "bold_hook", label: "Büyük Başlık" },
];

export const VOICE_OPTIONS: { id: VoiceOption; label: string; character: string }[] = [
  { id: "Kore", label: "Duru (Kadın)", character: "Doğal & akıcı" },
  { id: "Fenrir", label: "Kerem (Erkek)", character: "Derin sinematik" },
  { id: "Puck", label: "Mert (Erkek)", character: "Enerjik sosyal" },
  { id: "Zephyr", label: "Selin (Kadın)", character: "Sıcak hikaye" },
  { id: "Charon", label: "Arda (Erkek)", character: "Belgesel & haber" },
];

export const SPONSOR_CAMPAIGNS: SponsorCampaign[] = [
  {
    id: "aeterna_audio",
    brand: "Aeterna Studio",
    headline: "Stüdyo kalitesinde saf akustik deneyim.",
    body: "İçerik üreticileri için sıfır gecikmeli aktif gürültü engelleme ve 48 saat pil ömrü.",
    cta: "Koleksiyonu İncele",
    category: "Ses Ekipmanı",
    accentHex: "#E11D48",
    previewImage: "/src/assets/images/scene_luxury_product_1797841713513.jpg",
  },
  {
    id: "roast_craft",
    brand: "Minoa Roastery",
    headline: "Taze kavrulmuş tek kökenli çekirdekler kapında.",
    body: "İlk abonelik siparişinde %20 indirim ve ücretsiz demleme rehberi hediye.",
    cta: "Aboneliği Keşfet",
    category: "Gurme Kahve",
    accentHex: "#D97706",
    previewImage: "/src/assets/images/scene_artisan_espresso_1797841710117.jpg",
  },
  {
    id: "stride_run",
    brand: "Veloce Run Lab",
    headline: "Her şafakta kendi rekorunu yenile.",
    body: "Karbon tabanlı yeni nesil yol koşu serisi şimdi Türkiye genelinde stokta.",
    cta: "Seriyi Gör",
    category: "Spor & Koşu",
    accentHex: "#2563EB",
    previewImage: "/src/assets/images/scene_street_runner_1797841710629.jpg",
  },
];

export const STUDIO_TEMPLATES: {
  id: string;
  name: string;
  subtitle: string;
  durationLabel: string;
  project: Omit<VideoProject, "id" | "updatedAt">;
}[] = [
  {
    id: "tpl_istanbul_morning",
    name: "İstanbul Sabahı",
    subtitle: "Boğaz manzarası ve kahve rutini için sıcak yaşam tarzı Reels",
    durationLabel: "15 sn · 9:16",
    project: {
      title: "İstanbul Sabahı",
      aspectRatio: "9:16",
      lut: "golden_hour",
      filmGrain: 26,
      vignette: true,
      letterbox: false,
      captionStyle: "editorial_serif",
      musicMood: "lofi",
      musicVolume: 0.45,
      voiceoverScript:
        "Şehir henüz uyanırken boğazın serin rüzgarı ve taze bir fincan kahve, güne en gerçek başlangıç.",
      voiceoverVoice: "Kore",
      voiceoverStyle: "Sıcak, sakin ve sinematik anlatıcı",
      voiceoverVolume: 0.95,
      socialCaption:
        "Sabahın en güzel 15 saniyesi Boğaz'da başlar. Senin sabah ritüelin ne? #istanbul #sabahkahvesi #reels #sinematik",
      scenes: [
        {
          id: "sc_1",
          mediaType: "image",
          assetKey: "istanbul_morning",
          src: "/src/assets/images/scene_istanbul_morning_1797841711815.jpg",
          label: "Boğaz Terası",
          caption: "Şehir uyanırken ilk ışık",
          duration: 5,
          motion: "dolly_in",
          transition: "crossfade",
        },
        {
          id: "sc_2",
          mediaType: "image",
          assetKey: "artisan_espresso",
          src: "/src/assets/images/scene_artisan_espresso_1797841710117.jpg",
          label: "Taze Kahve",
          caption: "Her yudumda taze enerji",
          duration: 5,
          motion: "handheld_drift",
          transition: "crossfade",
        },
        {
          id: "sc_3",
          mediaType: "image",
          assetKey: "mountain_road",
          src: "/src/assets/images/scene_mountain_road_1797841712873.jpg",
          label: "Yeni Rota",
          caption: "Bugün senin hikayen başlıyor",
          duration: 5,
          motion: "dolly_out",
          transition: "film_dip",
        },
      ],
    },
  },
  {
    id: "tpl_luxury_product",
    name: "Premium Ürün Lansmanı",
    subtitle: "Marka ve e-ticaret reklamları için yüksek gerçekçilikli vitrin",
    durationLabel: "14 sn · 9:16",
    project: {
      title: "Aeterna Lansman Reklamı",
      aspectRatio: "9:16",
      lut: "cinema_natural",
      filmGrain: 18,
      vignette: true,
      letterbox: true,
      captionStyle: "bold_hook",
      musicMood: "upbeat",
      musicVolume: 0.5,
      voiceoverScript:
        "Gürültüyü dışarıda bırak. Saf detay, mimari tasarım ve sınırsız netlik. Yeni seri şimdi satışta.",
      voiceoverVoice: "Fenrir",
      voiceoverStyle: "Karizmatik, net lüks marka reklam sesi",
      voiceoverVolume: 0.95,
      socialCaption:
        "Tasarım ve sesin kusursuz dengesi. Detaylar profildeki bağlantıda. #tasarım #ürünçekimi #teknoloji #reklam",
      scenes: [
        {
          id: "sc_p1",
          mediaType: "image",
          assetKey: "luxury_product",
          src: "/src/assets/images/scene_luxury_product_1797841713513.jpg",
          label: "Ürün Yakın Plan",
          caption: "Gürültüyü tamamen geride bırak",
          duration: 5,
          motion: "dolly_in",
          transition: "whip_pan",
        },
        {
          id: "sc_p2",
          mediaType: "image",
          assetKey: "street_runner",
          src: "/src/assets/images/scene_street_runner_1797841710629.jpg",
          label: "Hareket Halinde",
          caption: "Her adımda seninle uyumlu",
          duration: 4.5,
          motion: "pan_right",
          transition: "whip_pan",
        },
        {
          id: "sc_p3",
          mediaType: "image",
          assetKey: "luxury_product",
          src: "/src/assets/images/scene_luxury_product_1797841713513.jpg",
          label: "Final Vitrin",
          caption: "Yeni seri şimdi koleksiyonda",
          duration: 4.5,
          motion: "dolly_out",
          transition: "film_dip",
        },
      ],
    },
  },
  {
    id: "tpl_dawn_runner",
    name: "Şafak Motivasyon Reels",
    subtitle: "Spor, disiplin ve kişisel gelişim için tempolu 20 saniye",
    durationLabel: "20 sn · 9:16",
    project: {
      title: "Şafak Disiplini",
      aspectRatio: "9:16",
      lut: "crisp_social",
      filmGrain: 22,
      vignette: true,
      letterbox: false,
      captionStyle: "social_pop",
      musicMood: "upbeat",
      musicVolume: 0.52,
      voiceoverScript:
        "Herkes uyurken atılan o ilk adım her şeyi değiştirir. Yağmur, rüzgar ya da yorgunluk fark etmez. Bugün bahaneleri bırak ve yola çık.",
      voiceoverVoice: "Puck",
      voiceoverStyle: "Dinamik, motive edici ve enerjik",
      voiceoverVolume: 0.95,
      socialCaption:
        "06:00 disiplini her gün yeniden yazılır. Kaydet ve yarın sabah izle. #motivasyon #koşu #spor #disiplin",
      scenes: [
        {
          id: "sc_r1",
          mediaType: "image",
          assetKey: "street_runner",
          src: "/src/assets/images/scene_street_runner_1797841710629.jpg",
          label: "İlk Adım",
          caption: "Herkes uyurken fark yarat",
          duration: 5,
          motion: "dolly_in",
          transition: "whip_pan",
        },
        {
          id: "sc_r2",
          mediaType: "image",
          assetKey: "mountain_road",
          src: "/src/assets/images/scene_mountain_road_1797841712873.jpg",
          label: "Ufuk Çizgisi",
          caption: "Yol ne kadar uzun olursa olsun",
          duration: 5,
          motion: "pan_left",
          transition: "crossfade",
        },
        {
          id: "sc_r3",
          mediaType: "image",
          assetKey: "artisan_espresso",
          src: "/src/assets/images/scene_artisan_espresso_1797841710117.jpg",
          label: "Odaklanma",
          caption: "Zihnini net tut ritmi yakala",
          duration: 5,
          motion: "handheld_drift",
          transition: "whip_pan",
        },
        {
          id: "sc_r4",
          mediaType: "image",
          assetKey: "istanbul_morning",
          src: "/src/assets/images/scene_istanbul_morning_1797841711815.jpg",
          label: "Ödül Anı",
          caption: "Günün kazananı sensin",
          duration: 5,
          motion: "dolly_out",
          transition: "film_dip",
        },
      ],
    },
  },
  {
    id: "tpl_full_30s_story",
    name: "Akdeniz & Lezzet Hikayesi",
    subtitle: "Tam 30 saniyelik 5 sahneli sinematik gezi ve gastronomi filmi",
    durationLabel: "30 sn · 9:16",
    project: {
      title: "Akdenizden Sofraya 30 Saniye",
      aspectRatio: "9:16",
      lut: "golden_hour",
      filmGrain: 30,
      vignette: true,
      letterbox: true,
      captionStyle: "minimal_sub",
      musicMood: "cinematic",
      musicVolume: 0.48,
      voiceoverScript:
        "Kıyı boyunca uzanan virajlar, güneşin ısıttığı taş sokaklar ve usta ellerde sanata dönüşen tatlar. Her karede gerçek bir yolculuk, her saniyede unutulmaz bir an.",
      voiceoverVoice: "Zephyr",
      voiceoverStyle: "Duygusal, belgesel tadında sıcak hikaye anlatıcısı",
      voiceoverVolume: 0.95,
      socialCaption:
        "30 saniyede Akdeniz'in ruhu ve gastronomi tutkusu. Tam ekran izlemenizi öneririz. #gezi #gastronomi #akdeniz #sinema",
      scenes: [
        {
          id: "sc_30_1",
          mediaType: "image",
          assetKey: "mountain_road",
          src: "/src/assets/images/scene_mountain_road_1797841712873.jpg",
          label: "Kıyı Yolu",
          caption: "Güneşin denize dokunduğu kıyı",
          duration: 6,
          motion: "dolly_in",
          transition: "crossfade",
        },
        {
          id: "sc_30_2",
          mediaType: "image",
          assetKey: "istanbul_morning",
          src: "/src/assets/images/scene_istanbul_morning_1797841711815.jpg",
          label: "Teras Molası",
          caption: "Zamanın yavaşladığı o an",
          duration: 6,
          motion: "pan_right",
          transition: "crossfade",
        },
        {
          id: "sc_30_3",
          mediaType: "image",
          assetKey: "artisan_espresso",
          src: "/src/assets/images/scene_artisan_espresso_1797841710117.jpg",
          label: "Barista Dokunuşu",
          caption: "Aromanın en saf hali",
          duration: 6,
          motion: "handheld_drift",
          transition: "film_dip",
        },
        {
          id: "sc_30_4",
          mediaType: "image",
          assetKey: "chef_flame",
          src: "/src/assets/images/scene_chef_flame_1797841714172.jpg",
          label: "Usta Sunum",
          caption: "Usta ellerde özenli final",
          duration: 6,
          motion: "dolly_in",
          transition: "crossfade",
        },
        {
          id: "sc_30_5",
          mediaType: "image",
          assetKey: "mountain_road",
          src: "/src/assets/images/scene_mountain_road_1797841712873.jpg",
          label: "Gün Batımı Kapanış",
          caption: "Yeni rotalarda buluşmak üzere",
          duration: 6,
          motion: "dolly_out",
          transition: "film_dip",
        },
      ],
    },
  },
];

export function createInitialProject(): VideoProject {
  const tpl = STUDIO_TEMPLATES[0];
  return {
    ...tpl.project,
    id: `proj_${Date.now()}`,
    scenes: tpl.project.scenes.map((s) => ({ ...s })),
    updatedAt: Date.now(),
  };
}
