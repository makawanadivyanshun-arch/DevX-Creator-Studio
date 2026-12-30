import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { AboutPanel } from "./components/AboutPanel";
import { GeneratedOutputPanel } from "./components/GeneratedOutputPanel";
import { GoogleSignInButton } from "./components/GoogleSignInButton";
import { HistoryPanel } from "./components/HistoryPanel";
import { ThumbnailStudio } from "./components/ThumbnailStudio";
import { VideoInputPanel } from "./components/VideoInputPanel";
import { YouTubeChannelPanel } from "./components/YouTubeChannelPanel";
import {
  DEFAULT_ABOUT_PROFILE,
  DEFAULT_CHANNEL_URL,
  STUDIO_BACKDROPS,
  createDefaultThumbnailSettings,
  type ActiveView,
  type BackdropKey,
  type ChannelProfile,
  type ExtractedFrame,
  type GeneratedKit,
  type HistoryEntry,
  type StudioAboutProfile,
  type ThumbnailLayout,
  type ThumbnailSettings,
  type ToneOption,
  type VideoFormat,
  type YouTubeChannelStats,
  type YouTubeVideoItem,
} from "./types";
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from "./services/auth";
import {
  YouTubeAuthError,
  fetchMyChannel,
  fetchMyVideos,
  uploadThumbnailToYouTube,
  uploadVideoToYouTube,
} from "./services/youtube";
import { extractKeyframesFromFile } from "./utils/videoFrames";

const STORAGE_CHANNEL_KEY = "hinditube_channel_v1";
const STORAGE_HISTORY_KEY = "hinditube_history_v1";
const STORAGE_ABOUT_KEY = "fromdev_about_v1";

function loadStoredChannel(): ChannelProfile {
  try {
    const raw = localStorage.getItem(STORAGE_CHANNEL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ChannelProfile>;
      if (parsed.url) {
        return {
          url: parsed.url,
          name: parsed.name || "",
          description: parsed.description || "",
          thumbnailUrl: parsed.thumbnailUrl || "",
          lastFetchedAt: parsed.lastFetchedAt,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    url: DEFAULT_CHANNEL_URL,
    name: "",
    description: "",
    thumbnailUrl: "",
  };
}

function loadStoredAbout(): StudioAboutProfile {
  try {
    const raw = localStorage.getItem(STORAGE_ABOUT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudioAboutProfile>;
      return {
        brandTitle: parsed.brandTitle || DEFAULT_ABOUT_PROFILE.brandTitle,
        tagline: parsed.tagline || DEFAULT_ABOUT_PROFILE.tagline,
        bio: parsed.bio || DEFAULT_ABOUT_PROFILE.bio,
        youtube: parsed.youtube || DEFAULT_ABOUT_PROFILE.youtube,
        instagram: parsed.instagram || DEFAULT_ABOUT_PROFILE.instagram,
        facebook: parsed.facebook || DEFAULT_ABOUT_PROFILE.facebook,
        telegram: parsed.telegram || DEFAULT_ABOUT_PROFILE.telegram,
        github: parsed.github || DEFAULT_ABOUT_PROFILE.github,
        twitter: parsed.twitter || DEFAULT_ABOUT_PROFILE.twitter,
        website: parsed.website || DEFAULT_ABOUT_PROFILE.website,
        email: parsed.email || DEFAULT_ABOUT_PROFILE.email,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_ABOUT_PROFILE;
}

function loadStoredHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

function normalizeBackdrop(raw: string, hasVideoFrame: boolean): BackdropKey {
  if (raw === "video-frame" && hasVideoFrame) return "video-frame";
  if (raw === "tech" || raw === "vlog" || raw === "news" || raw === "edu") return raw;
  return hasVideoFrame ? "video-frame" : "tech";
}

function normalizeLayout(raw: string): ThumbnailLayout {
  if (raw === "bottom-band" || raw === "center-drama") return raw;
  return "left-bold";
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>("create");

  // Server-side AI capabilities (booleans only)
  const [capabilities, setCapabilities] = useState({
    geminiReady: true,
    openaiReady: false,
  });

  // Google Sign-In & Live YouTube State (in-memory token only)
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [ytChannel, setYtChannel] = useState<YouTubeChannelStats | null>(null);
  const [ytVideos, setYtVideos] = useState<YouTubeVideoItem[]>([]);
  const [isLoadingYtData, setIsLoadingYtData] = useState(false);
  const [ytDataError, setYtDataError] = useState<string | null>(null);

  // Direct upload progress state
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedVideoId, setUploadedVideoId] = useState<string | null>(null);

  // Local Channel & About Profiles
  const [channel, setChannel] = useState<ChannelProfile>(loadStoredChannel);
  const [aboutProfile, setAboutProfile] = useState<StudioAboutProfile>(loadStoredAbout);

  // Input state
  const [inputMode, setInputMode] = useState<"upload" | "topic">("upload");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoObjectUrl, setVideoObjectUrl] = useState<string | null>(null);
  const [videoDurationSec, setVideoDurationSec] = useState(0);
  const [frames, setFrames] = useState<ExtractedFrame[]>([]);
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null);
  const [isExtractingFrames, setIsExtractingFrames] = useState(false);
  const [frameExtractError, setFrameExtractError] = useState<string | null>(null);

  const [videoUrl, setVideoUrl] = useState("");
  const [videoTitleHint, setVideoTitleHint] = useState("");
  const [isFetchingVideoMeta, setIsFetchingVideoMeta] = useState(false);
  const [topicText, setTopicText] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [format, setFormat] = useState<VideoFormat>("long");
  const [tone, setTone] = useState<ToneOption>("engaging");

  // Thumbnail custom upload
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(null);

  // Output & editor state
  const [kit, setKit] = useState<GeneratedKit | null>(null);
  const [selectedTitleIndex, setSelectedTitleIndex] = useState(0);
  const [editableDescription, setEditableDescription] = useState("");
  const [thumbnailSettings, setThumbnailSettings] = useState<ThumbnailSettings>(() =>
    createDefaultThumbnailSettings()
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  // History & Toast
  const [history, setHistory] = useState<HistoryEntry[]>(loadStoredHistory);
  const [savedNotice, setSavedNotice] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  // Load server-side provider availability flags
  useEffect(() => {
    fetch("/api/capabilities")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setCapabilities({
            geminiReady: Boolean(data.geminiReady),
            openaiReady: Boolean(data.openaiReady),
          });
        }
      })
      .catch(() => {
        // Ignore network errors
      });
  }, []);

  // Initialize Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setYtChannel(null);
        setYtVideos([]);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Fetch real YouTube channel stats & videos when token is available
  const loadYouTubeData = async (token: string) => {
    setIsLoadingYtData(true);
    setYtDataError(null);
    try {
      const ch = await fetchMyChannel(token);
      setYtChannel(ch);
      if (ch) {
        setChannel((prev) => ({
          ...prev,
          name: ch.title || prev.name,
          url: `https://www.youtube.com/channel/${ch.id}`,
          thumbnailUrl: ch.thumbnailUrl || prev.thumbnailUrl,
        }));
        const vids = await fetchMyVideos(token, ch.uploadsPlaylistId, 24);
        setYtVideos(vids);
      } else {
        setYtVideos([]);
      }
    } catch (err) {
      if (err instanceof YouTubeAuthError) {
        handleSessionExpired();
      } else {
        setYtDataError(
          err instanceof Error
            ? err.message
            : "YouTube डेटा लोड नहीं हो सका।"
        );
      }
    } finally {
      setIsLoadingYtData(false);
    }
  };

  const handleSessionExpired = () => {
    clearAccessToken();
    setAccessToken(null);
    setYtChannel(null);
    setYtVideos([]);
    setAuthNotice("सेशन समाप्त हो गया है। कृपया दोबारा Google से साइन इन करें।");
    setActiveView("channel");
  };

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setAccessToken(res.accessToken);
      showToast("Google और YouTube जुड़ गया");
      await loadYouTubeData(res.accessToken);
    } catch (err) {
      console.error("Google sign-in failed:", err);
      setAuthNotice(
        "साइन इन रद्द हो गया या पॉप-अप ब्लॉक हुआ। कृपया पॉप-अप की अनुमति देकर फिर प्रयास करें।"
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setYtChannel(null);
    setYtVideos([]);
    showToast("साइन आउट हो गया");
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHANNEL_KEY, JSON.stringify(channel));
    } catch {
      // Ignore quota errors
    }
  }, [channel]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ABOUT_KEY, JSON.stringify(aboutProfile));
    } catch {
      // Ignore quota errors
    }
  }, [aboutProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // Ignore quota errors
    }
  }, [history]);

  useEffect(() => {
    return () => {
      if (videoObjectUrl) {
        URL.revokeObjectURL(videoObjectUrl);
      }
    };
  }, [videoObjectUrl]);

  const selectedFrame =
    frames.find((f) => f.id === selectedFrameId) || frames[0] || null;
  const activeVideoFrameUrl = selectedFrame ? selectedFrame.dataUrl : null;

  const handleVideoFileSelect = async (file: File) => {
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
    const nextUrl = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoObjectUrl(nextUrl);
    setFrames([]);
    setSelectedFrameId(null);
    setFrameExtractError(null);
    setUploadedVideoId(null);
    setUploadError(null);
    setIsExtractingFrames(true);
    setGenerateError(null);

    try {
      const extracted = await extractKeyframesFromFile(file, 6);
      setVideoDurationSec(extracted.durationSec);
      setFrames(extracted.frames);
      if (extracted.frames.length > 0) {
        const preferred =
          extracted.frames[Math.min(1, extracted.frames.length - 1)];
        setSelectedFrameId(preferred.id);
        setThumbnailSettings((prev) => ({
          ...prev,
          backdrop: "video-frame",
        }));
        showToast(`${extracted.frames.length} वीडियो फ़्रेम तैयार`);
      }
    } catch (err) {
      setFrameExtractError(
        err instanceof Error
          ? err.message
          : "इस वीडियो से फ़्रेम नहीं निकल सके।"
      );
    } finally {
      setIsExtractingFrames(false);
    }
  };

  const handleClearVideo = () => {
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
    setVideoFile(null);
    setVideoObjectUrl(null);
    setVideoDurationSec(0);
    setFrames([]);
    setSelectedFrameId(null);
    setFrameExtractError(null);
    setUploadedVideoId(null);
    setUploadError(null);
    if (thumbnailSettings.backdrop === "video-frame") {
      setThumbnailSettings((prev) => ({ ...prev, backdrop: "tech" }));
    }
  };

  const handleSelectFrame = (frame: ExtractedFrame) => {
    setSelectedFrameId(frame.id);
    setThumbnailSettings((prev) => ({ ...prev, backdrop: "video-frame" }));
  };

  const handleCaptureCustomFrame = (frame: ExtractedFrame) => {
    setFrames((prev) => [frame, ...prev.slice(0, 5)]);
    setSelectedFrameId(frame.id);
    setThumbnailSettings((prev) => ({ ...prev, backdrop: "video-frame" }));
    showToast("नया फ़्रेम थंबनेल में लग गया");
  };

  const handleFetchVideoMeta = async () => {
    if (!videoUrl.trim()) return;
    setIsFetchingVideoMeta(true);
    setGenerateError(null);
    try {
      const resp = await fetch("/api/youtube-info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: videoUrl.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setGenerateError(data.error || "वीडियो जानकारी नहीं मिल सकी।");
        return;
      }
      if (data.title) setVideoTitleHint(data.title);
      if (data.description && !topicText.trim()) {
        setTopicText(data.description.slice(0, 1200));
      }
      if (data.thumbnailUrl && !customImageUrl) {
        setCustomImageUrl(data.thumbnailUrl);
      }
      showToast("वीडियो जानकारी मिल गई");
    } catch {
      setGenerateError("YouTube वीडियो जानकारी लाने में समस्या हुई।");
    } finally {
      setIsFetchingVideoMeta(false);
    }
  };

  const handleGenerate = async () => {
    if (
      inputMode === "upload" &&
      frames.length === 0 &&
      !extraNotes.trim() &&
      !topicText.trim()
    ) {
      setGenerateError(
        "पहले अपना वीडियो अपलोड करें (या 'लिंक / विषय' चुनकर वीडियो का विषय लिखें)।"
      );
      setActiveView("create");
      return;
    }
    if (
      inputMode === "topic" &&
      !topicText.trim() &&
      !videoTitleHint.trim() &&
      !videoUrl.trim() &&
      !extraNotes.trim()
    ) {
      setGenerateError("कृपया वीडियो का विषय, स्क्रिप्ट या YouTube लिंक लिखें।");
      setActiveView("create");
      return;
    }

    setIsGenerating(true);
    setGenerateError(null);
    setSavedNotice(false);
    setActiveView("create");

    try {
      const payload = {
        channelUrl: channel.url,
        channelName: channel.name,
        format,
        tone,
        fileName: videoFile?.name || "",
        durationSec: videoDurationSec,
        videoUrl: videoUrl.trim(),
        videoTitleHint: videoTitleHint.trim(),
        topicText: topicText.trim(),
        extraNotes: extraNotes.trim(),
        frames:
          inputMode === "upload"
            ? frames.slice(0, 6).map((f) => ({
                mimeType: f.mimeType,
                data: f.base64,
                timestampSec: f.timestampSec,
              }))
            : [],
      };

      const resp = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setGenerateError(data.error || "हिंदी कंटेंट बनाने में समस्या आई।");
        return;
      }

      const generated = data.result as GeneratedKit;
      setKit(generated);
      setSelectedTitleIndex(0);
      setEditableDescription(generated.descriptionHindi || "");

      const nextBackdrop = normalizeBackdrop(
        generated.thumbnail?.recommendedBackdrop || "tech",
        frames.length > 0
      );
      const preset = STUDIO_BACKDROPS.find((b) => b.id === nextBackdrop);

      setThumbnailSettings((prev) => ({
        ...prev,
        headline: generated.thumbnail?.headline || prev.headline,
        subheadline: generated.thumbnail?.subheadline || prev.subheadline,
        kicker: generated.thumbnail?.kicker || "",
        backdrop: nextBackdrop,
        layout: normalizeLayout(generated.thumbnail?.layout || "left-bold"),
        accentColor:
          generated.thumbnail?.accentColor ||
          preset?.defaultAccent ||
          prev.accentColor,
        scrimOpacity: preset?.defaultScrim ?? prev.scrimOpacity,
      }));
      showToast("टाइटल, डिस्क्रिप्शन और सुधार सूची तैयार");
    } catch {
      setGenerateError("सर्वर से संपर्क करने में नेटवर्क समस्या हुई।");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUploadToYouTube = async (payload: {
    title: string;
    description: string;
    tags: string[];
    privacyStatus: "public" | "unlisted" | "private";
    thumbnailDataUrl: string | null;
  }): Promise<string | null> => {
    if (!videoFile || !accessToken) {
      setUploadError("अपलोड के लिए वीडियो फ़ाइल और Google साइन इन आवश्यक है।");
      return null;
    }
    setUploadProgress(1);
    setUploadError(null);
    setUploadedVideoId(null);
    try {
      const videoId = await uploadVideoToYouTube(
        accessToken,
        videoFile,
        {
          title: payload.title,
          description: payload.description,
          tags: payload.tags,
          privacyStatus: payload.privacyStatus,
        },
        (pct) => setUploadProgress(pct)
      );
      if (videoId && payload.thumbnailDataUrl) {
        try {
          await uploadThumbnailToYouTube(
            accessToken,
            videoId,
            payload.thumbnailDataUrl
          );
        } catch {
          // Thumbnail set requires a verified YouTube channel; keep video uploaded cleanly
        }
      }
      setUploadedVideoId(videoId);
      setUploadProgress(null);
      showToast("वीडियो YouTube पर अपलोड हो गया");
      loadYouTubeData(accessToken);
      return videoId;
    } catch (err) {
      setUploadProgress(null);
      if (err instanceof YouTubeAuthError) {
        handleSessionExpired();
      } else {
        setUploadError(
          err instanceof Error ? err.message : "वीडियो अपलोड असफल रहा।"
        );
      }
      return null;
    }
  };

  const handleSaveToHistory = () => {
    if (!kit) return;
    const entry: HistoryEntry = {
      id: `kit-${Date.now()}`,
      createdAt: new Date().toISOString(),
      sourceLabel:
        videoFile?.name || videoTitleHint || topicText.slice(0, 48) || "हिंदी वीडियो",
      format,
      selectedTitle:
        kit.titles[selectedTitleIndex]?.text || kit.titles[0]?.text || "बिना नाम",
      kit: {
        ...kit,
        descriptionHindi: editableDescription,
      },
      thumbnailSettings,
      previewDataUrl: activeVideoFrameUrl || undefined,
    };
    setHistory((prev) => [entry, ...prev].slice(0, 24));
    setSavedNotice(true);
    showToast("इतिहास में सेव हो गया");
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleLoadHistory = (entry: HistoryEntry) => {
    setKit(entry.kit);
    setSelectedTitleIndex(0);
    setEditableDescription(entry.kit.descriptionHindi);
    setThumbnailSettings({
      ...createDefaultThumbnailSettings(),
      ...entry.thumbnailSettings,
    });
    setFormat(entry.format);
    setActiveView("create");
    showToast("सेव किया पैकेज खुल गया");
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    showToast("पैकेज हटा दिया गया");
  };

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: "create", label: "बनाएँ" },
    { id: "thumbnail", label: "थंबनेल" },
    { id: "channel", label: "चैनल" },
    { id: "history", label: "इतिहास" },
    { id: "about", label: "अबाउट" },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111318]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-20 border-b border-[#E4E6EB] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveView("create")}
            className="press-scale shrink-0 whitespace-nowrap text-lg font-extrabold tracking-tight text-[#111318]"
          >
            From Dev Studio
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            className="hidden items-center gap-6 md:flex"
            aria-label="मुख्य नेविगेशन"
          >
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`relative shrink-0 whitespace-nowrap py-1 text-sm font-semibold transition-colors ${
                    active ? "text-[#111318]" : "text-[#6B7280] hover:text-[#111318]"
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#DC2626] transition-transform duration-200 ${
                      active ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (Google Sign-In or connected avatar) */}
          <div className="flex shrink-0 items-center">
            {user && accessToken ? (
              <button
                type="button"
                onClick={() => setActiveView("channel")}
                className="press-scale flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#E4E6EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6]"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || "YouTube"}
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#111318] text-[10px] text-white">
                    {(user.displayName || "Y")[0]}
                  </span>
                )}
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {ytChannel?.title || user.displayName || "मेरा चैनल"}
                </span>
              </button>
            ) : (
              <GoogleSignInButton
                compact
                onClick={handleSignIn}
                disabled={isSigningIn}
                label={isSigningIn ? "साइन इन..." : "Google साइन इन"}
              />
            )}
          </div>
        </div>

        {/* Mobile compact nav row */}
        <div className="flex items-center gap-5 overflow-x-auto border-t border-[#ECEEF2] px-4 py-2 md:hidden">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`shrink-0 whitespace-nowrap text-xs font-semibold transition-colors ${
                  active ? "text-[#DC2626]" : "text-[#6B7280]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {activeView === "create" && (
          <div
            key="view-create"
            className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[410px_minmax(0,1fr)] xl:grid-cols-[430px_minmax(0,1fr)]"
          >
            <VideoInputPanel
              channel={channel}
              inputMode={inputMode}
              onInputModeChange={setInputMode}
              videoFile={videoFile}
              videoObjectUrl={videoObjectUrl}
              videoDurationSec={videoDurationSec}
              frames={frames}
              selectedFrameId={selectedFrameId}
              isExtractingFrames={isExtractingFrames}
              frameExtractError={frameExtractError}
              onVideoFileSelect={handleVideoFileSelect}
              onClearVideo={handleClearVideo}
              onSelectFrame={handleSelectFrame}
              onCaptureCustomFrame={handleCaptureCustomFrame}
              videoUrl={videoUrl}
              onVideoUrlChange={setVideoUrl}
              videoTitleHint={videoTitleHint}
              onFetchVideoMeta={handleFetchVideoMeta}
              isFetchingVideoMeta={isFetchingVideoMeta}
              topicText={topicText}
              onTopicTextChange={setTopicText}
              extraNotes={extraNotes}
              onExtraNotesChange={setExtraNotes}
              format={format}
              onFormatChange={setFormat}
              tone={tone}
              onToneChange={setTone}
              isGenerating={isGenerating}
              onGenerate={handleGenerate}
              onOpenChannelSettings={() => setActiveView("channel")}
            />

            <GeneratedOutputPanel
              kit={kit}
              selectedTitleIndex={selectedTitleIndex}
              onSelectTitle={setSelectedTitleIndex}
              editableDescription={editableDescription}
              onDescriptionChange={setEditableDescription}
              thumbnailSettings={thumbnailSettings}
              videoFrameUrl={activeVideoFrameUrl}
              customImageUrl={customImageUrl}
              channelName={channel.name}
              isGenerating={isGenerating}
              error={generateError}
              onEditThumbnail={() => setActiveView("thumbnail")}
              onSaveToHistory={handleSaveToHistory}
              savedNotice={savedNotice}
              onNotify={showToast}
              videoFile={videoFile}
              isSignedIn={Boolean(user && accessToken)}
              onRequestSignIn={handleSignIn}
              onUploadToYouTube={handleUploadToYouTube}
              uploadProgress={uploadProgress}
              uploadError={uploadError}
              uploadedVideoId={uploadedVideoId}
            />
          </div>
        )}

        {activeView === "thumbnail" && (
          <div key="view-thumbnail" className="mx-auto max-w-5xl">
            <ThumbnailStudio
              settings={thumbnailSettings}
              onChange={setThumbnailSettings}
              videoFrameUrl={activeVideoFrameUrl}
              customImageUrl={customImageUrl}
              onCustomImageUpload={setCustomImageUrl}
              channelName={channel.name}
              visualTipHindi={kit?.thumbnail?.visualTipHindi}
              defaultAiPrompt={kit?.thumbnail?.imagePromptEnglish}
              openaiReady={capabilities.openaiReady}
              onNotify={showToast}
            />
          </div>
        )}

        {activeView === "channel" && (
          <div key="view-channel">
            <YouTubeChannelPanel
              user={user}
              accessToken={accessToken}
              isCheckingAuth={isCheckingAuth}
              isSigningIn={isSigningIn}
              authNotice={authNotice}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              ytChannel={ytChannel}
              videos={ytVideos}
              isLoadingData={isLoadingYtData}
              dataError={ytDataError}
              onRefresh={() => accessToken && loadYouTubeData(accessToken)}
              channelFallback={channel}
              onChannelFallbackChange={setChannel}
              onNotify={showToast}
              onSessionExpired={handleSessionExpired}
            />
          </div>
        )}

        {activeView === "history" && (
          <div key="view-history">
            <HistoryPanel
              entries={history}
              onLoad={handleLoadHistory}
              onDelete={handleDeleteHistory}
              onStartCreate={() => setActiveView("create")}
            />
          </div>
        )}

        {activeView === "about" && (
          <div key="view-about">
            <AboutPanel
              profile={aboutProfile}
              onSave={(next) => {
                setAboutProfile(next);
                showToast("अबाउट प्रोफ़ाइल सेव हो गई");
              }}
              capabilities={capabilities}
            />
          </div>
        )}
      </main>

      {/* Smooth Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          className="animate-toast-in fixed bottom-6 left-1/2 z-50 whitespace-nowrap rounded-lg bg-[#111318] px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
