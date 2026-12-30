export type VideoFormat = "long" | "shorts";
export type ToneOption = "engaging" | "educational" | "dramatic" | "warm";
export type BackdropKey = "video-frame" | "tech" | "vlog" | "news" | "edu" | "custom";
export type ThumbnailLayout = "left-bold" | "bottom-band" | "center-drama";
export type ThumbnailFont = "teko" | "noto";
export type ActiveView = "create" | "thumbnail" | "channel" | "history" | "about";

export const DEFAULT_CHANNEL_URL =
  "https://www.youtube.com/channel/UCaQSYYdqNCXk62Qe9WD_L0g";

export interface StudioBackdrop {
  id: Exclude<BackdropKey, "video-frame" | "custom">;
  label: string;
  labelHindi: string;
  src: string;
  defaultScrim: number;
  defaultAccent: string;
}

export const STUDIO_BACKDROPS: StudioBackdrop[] = [
  {
    id: "tech",
    label: "Tech Studio",
    labelHindi: "टेक स्टूडियो",
    src: "/src/assets/images/backdrop_tech_studio_1798628794544.jpg",
    defaultScrim: 45,
    defaultAccent: "#FACC15",
  },
  {
    id: "vlog",
    label: "Cinematic Vlog",
    labelHindi: "सिनेमैटिक व्लॉग",
    src: "/src/assets/images/backdrop_vlog_cinematic_1798628795924.jpg",
    defaultScrim: 52,
    defaultAccent: "#FB923C",
  },
  {
    id: "news",
    label: "News / Drama",
    labelHindi: "न्यूज़ / ड्रामा",
    src: "/src/assets/images/backdrop_news_drama_1798628795416.jpg",
    defaultScrim: 40,
    defaultAccent: "#EF4444",
  },
  {
    id: "edu",
    label: "Editorial",
    labelHindi: "एडिटोरियल",
    src: "/src/assets/images/backdrop_edu_editorial_1798628797022.jpg",
    defaultScrim: 58,
    defaultAccent: "#38BDF8",
  },
];

export const ACCENT_SWATCHES: Array<{ hex: string; name: string }> = [
  { hex: "#FACC15", name: "पीला" },
  { hex: "#EF4444", name: "लाल" },
  { hex: "#FFFFFF", name: "सफ़ेद" },
  { hex: "#22C55E", name: "हरा" },
  { hex: "#38BDF8", name: "नीला" },
  { hex: "#FB923C", name: "नारंगी" },
];

export interface ExtractedFrame {
  id: string;
  timestampSec: number;
  dataUrl: string;
  base64: string;
  mimeType: string;
}

export interface HindiTitleOption {
  text: string;
  angle: string;
}

export interface PerformanceIssue {
  issue: string;
  fix: string;
  priority: "उच्च" | "मध्यम" | "सामान्य";
}

export interface PerformanceCheckItem {
  label: string;
  status: "pass" | "warn";
  note: string;
}

export interface PerformanceChecklist {
  overallVerdictHindi: string;
  strengths: string[];
  issuesAndFixes: PerformanceIssue[];
  checklist: PerformanceCheckItem[];
}

export interface ThumbnailBlueprint {
  headline: string;
  subheadline: string;
  kicker: string;
  recommendedBackdrop: string;
  accentColor: string;
  layout: ThumbnailLayout;
  visualTipHindi: string;
  imagePromptEnglish?: string;
}

export interface GeneratedKit {
  videoSummaryHindi: string;
  titles: HindiTitleOption[];
  descriptionHindi: string;
  tagsHindi: string[];
  pinnedCommentHindi: string;
  thumbnail: ThumbnailBlueprint;
  performanceChecklist: PerformanceChecklist;
}

export interface ThumbnailSettings {
  headline: string;
  subheadline: string;
  kicker: string;
  backdrop: BackdropKey;
  layout: ThumbnailLayout;
  font: ThumbnailFont;
  accentColor: string;
  textColor: string;
  headlineScale: number;
  scrimOpacity: number;
  contrastBoost: number;
  showChannelMark: boolean;
  showGlow: boolean;
  showBorderFrame: boolean;
  motionPreview: boolean;
}

export interface ThumbnailPreset {
  id: string;
  label: string;
  backdrop: Exclude<BackdropKey, "video-frame" | "custom">;
  layout: ThumbnailLayout;
  font: ThumbnailFont;
  accentColor: string;
  scrimOpacity: number;
  contrastBoost: number;
  showGlow: boolean;
  showBorderFrame: boolean;
}

export const THUMBNAIL_PRESETS: ThumbnailPreset[] = [
  {
    id: "breaking",
    label: "ब्रेकिंग न्यूज़",
    backdrop: "news",
    layout: "bottom-band",
    font: "teko",
    accentColor: "#EF4444",
    scrimOpacity: 44,
    contrastBoost: 116,
    showGlow: true,
    showBorderFrame: true,
  },
  {
    id: "tech-pro",
    label: "टेक रिव्यू",
    backdrop: "tech",
    layout: "left-bold",
    font: "noto",
    accentColor: "#FACC15",
    scrimOpacity: 46,
    contrastBoost: 110,
    showGlow: true,
    showBorderFrame: false,
  },
  {
    id: "vlog-warm",
    label: "देसी व्लॉग",
    backdrop: "vlog",
    layout: "left-bold",
    font: "noto",
    accentColor: "#FB923C",
    scrimOpacity: 50,
    contrastBoost: 112,
    showGlow: false,
    showBorderFrame: true,
  },
  {
    id: "edu-clean",
    label: "एजुकेशन",
    backdrop: "edu",
    layout: "center-drama",
    font: "noto",
    accentColor: "#38BDF8",
    scrimOpacity: 58,
    contrastBoost: 104,
    showGlow: true,
    showBorderFrame: false,
  },
];

export interface ChannelProfile {
  url: string;
  name: string;
  description: string;
  thumbnailUrl: string;
  lastFetchedAt?: string;
}

export interface StudioAboutProfile {
  brandTitle: string;
  tagline: string;
  bio: string;
  youtube: string;
  instagram: string;
  facebook: string;
  telegram: string;
  github: string;
  twitter: string;
  website: string;
  email: string;
}

export const DEFAULT_ABOUT_PROFILE: StudioAboutProfile = {
  brandTitle: "From Dev Studio",
  tagline: "क्रिएटर्स के लिए तेज़, सरल और हिंदी-फ़र्स्ट YouTube स्टूडियो",
  bio: "From Dev Studio में आपका स्वागत है। यह प्लेटफ़ॉर्म आपके वीडियो को समझकर हिंदी में टाइटल, SEO डिस्क्रिप्शन, थंबनेल और वीडियो सुधार की पूरी सूची तैयार करता है, साथ ही Google Sign-In से YouTube चैनल जोड़कर अपलोड और एडिट भी करता है।",
  youtube: "https://youtube.com/@fromdevstudio?si=NkSv5BJ7vMk9rzYK",
  instagram: "https://www.instagram.com/fromdevstudio?gwpx=MWU0Z3pweHZobHlzNA==",
  facebook: "https://www.facebook.com/share/19on3ZC8Xh/",
  telegram: "https://t.me/FromDevstudio",
  github: "https://github.com/makawanadivyanshun-arch",
  twitter: "",
  website: "https://makawanadivyanshun-arch.github.io/FromDevstudiowebsite/",
  email: "makawanadivyanshun@gmail.com",
};

export interface YouTubeChannelStats {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  subscriberCount: string;
  viewCount: string;
  videoCount: string;
  uploadsPlaylistId: string;
}

export interface YouTubeVideoItem {
  id: string;
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
  publishedAt: string;
  thumbnailUrl: string;
  privacyStatus: "public" | "unlisted" | "private";
  viewCount: number;
  likeCount: number;
  commentCount: number;
}

export interface HistoryEntry {
  id: string;
  createdAt: string;
  sourceLabel: string;
  format: VideoFormat;
  selectedTitle: string;
  kit: GeneratedKit;
  thumbnailSettings: ThumbnailSettings;
  previewDataUrl?: string;
}

export function createDefaultThumbnailSettings(
  overrides?: Partial<ThumbnailSettings>
): ThumbnailSettings {
  return {
    headline: "पूरी सच्चाई जानिए",
    subheadline: "स्टेप-बाय-स्टेप पूरी जानकारी हिंदी में",
    kicker: "नया वीडियो",
    backdrop: "tech",
    layout: "left-bold",
    font: "noto",
    accentColor: "#FACC15",
    textColor: "#FFFFFF",
    headlineScale: 100,
    scrimOpacity: 50,
    contrastBoost: 108,
    showChannelMark: true,
    showGlow: true,
    showBorderFrame: true,
    motionPreview: true,
    ...overrides,
  };
}
