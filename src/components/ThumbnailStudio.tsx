import { useRef, useState, type ChangeEvent } from "react";
import { Check, Copy, Download, ImagePlus, Loader2, Sparkles } from "lucide-react";
import {
  ACCENT_SWATCHES,
  STUDIO_BACKDROPS,
  THUMBNAIL_PRESETS,
  type BackdropKey,
  type ThumbnailFont,
  type ThumbnailLayout,
  type ThumbnailPreset,
  type ThumbnailSettings,
} from "../types";
import { fileToDataUrl } from "../utils/videoFrames";
import { ThumbnailCanvas, type ThumbnailCanvasHandle } from "./ThumbnailCanvas";

interface ThumbnailStudioProps {
  settings: ThumbnailSettings;
  onChange: (next: ThumbnailSettings) => void;
  videoFrameUrl: string | null;
  customImageUrl: string | null;
  onCustomImageUpload: (dataUrl: string) => void;
  channelName: string;
  visualTipHindi?: string;
  defaultAiPrompt?: string;
  openaiReady: boolean;
  onNotify?: (msg: string) => void;
}

const LAYOUT_OPTIONS: Array<{ id: ThumbnailLayout; label: string }> = [
  { id: "left-bold", label: "बाएँ बोल्ड" },
  { id: "bottom-band", label: "नीचे पट्टी" },
  { id: "center-drama", label: "बीच फ़ोकस" },
];

export function ThumbnailStudio({
  settings,
  onChange,
  videoFrameUrl,
  customImageUrl,
  onCustomImageUpload,
  channelName,
  visualTipHindi,
  defaultAiPrompt,
  openaiReady,
  onNotify,
}: ThumbnailStudioProps) {
  const canvasHandleRef = useRef<ThumbnailCanvasHandle | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [copiedImage, setCopiedImage] = useState(false);
  const [aiPrompt, setAiPrompt] = useState(
    defaultAiPrompt ||
      "Modern creator studio desk with dramatic warm rim lighting, shallow depth of field, moody dark left side"
  );
  const [isGeneratingAiBg, setIsGeneratingAiBg] = useState(false);
  const [aiBgError, setAiBgError] = useState<string | null>(null);

  const handleGenerateAiBackground = async () => {
    if (!aiPrompt.trim()) return;
    setIsGeneratingAiBg(true);
    setAiBgError(null);
    try {
      const resp = await fetch("/api/generate-thumbnail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiBgError(data.error || "AI थंबनेल बैकग्राउंड नहीं बन सका।");
        return;
      }
      if (data.dataUrl) {
        onCustomImageUpload(data.dataUrl);
        onChange({ ...settings, backdrop: "custom" });
        onNotify?.("OpenAI (ChatGPT) थंबनेल बैकग्राउंड तैयार");
      }
    } catch {
      setAiBgError("सर्वर से संपर्क करने में समस्या हुई।");
    } finally {
      setIsGeneratingAiBg(false);
    }
  };

  const update = <K extends keyof ThumbnailSettings>(key: K, value: ThumbnailSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const applyPreset = (preset: ThumbnailPreset) => {
    onChange({
      ...settings,
      backdrop: preset.backdrop,
      layout: preset.layout,
      font: preset.font,
      accentColor: preset.accentColor,
      scrimOpacity: preset.scrimOpacity,
      contrastBoost: preset.contrastBoost,
      showGlow: preset.showGlow,
      showBorderFrame: preset.showBorderFrame,
    });
  };

  const handleBackdropSelect = (key: BackdropKey) => {
    const preset = STUDIO_BACKDROPS.find((b) => b.id === key);
    if (preset) {
      onChange({
        ...settings,
        backdrop: key,
        scrimOpacity: preset.defaultScrim,
        accentColor: preset.defaultAccent,
      });
    } else {
      update("backdrop", key);
    }
  };

  const handleUploadCustomImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await fileToDataUrl(file);
      onCustomImageUpload(url);
      onChange({ ...settings, backdrop: "custom" });
    } catch {
      // Ignore unreadable file
    }
    e.target.value = "";
  };

  const handleCopyImage = async () => {
    const ok = await canvasHandleRef.current?.copyToClipboard();
    if (ok) {
      setCopiedImage(true);
      window.setTimeout(() => setCopiedImage(false), 1800);
    }
  };

  return (
    <div className="animate-view-enter flex flex-col gap-6 rounded-xl border border-[#E4E6EB] bg-white p-5 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#111318]">
            हिंदी थंबनेल स्टूडियो
          </h2>
          <p className="text-xs text-[#6B7280] tabular-nums">
            1280 × 720 px · 16:9 YouTube साइज़ · लाइव देवनागरी रेंडरिंग
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyImage}
            className="press-scale flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6]"
          >
            {copiedImage ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                कॉपी हो गया
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                इमेज कॉपी करें
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => canvasHandleRef.current?.download("jpg", "hinditube-thumbnail")}
            className="press-scale flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6]"
          >
            <Download className="h-3.5 w-3.5" />
            JPG
          </button>
          <button
            type="button"
            onClick={() => canvasHandleRef.current?.download("png", "hinditube-thumbnail")}
            className="press-scale flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C]"
          >
            <Download className="h-3.5 w-3.5" />
            PNG डाउनलोड करें
          </button>
        </div>
      </div>

      {/* Live 1280x720 Canvas */}
      <ThumbnailCanvas
        ref={canvasHandleRef}
        settings={settings}
        videoFrameUrl={videoFrameUrl}
        customImageUrl={customImageUrl}
        channelName={channelName}
        className="border border-[#E4E6EB]"
      />

      {visualTipHindi && (
        <p className="animate-item-reveal text-xs leading-relaxed text-[#4B5563]">
          <span className="font-semibold text-[#111318]">थंबनेल सुझाव: </span>
          {visualTipHindi}
        </p>
      )}

      {/* Server-side OpenAI (ChatGPT) AI Thumbnail Background Generator */}
      <div className="rounded-lg border border-[#E4E6EB] bg-[#FAFBFD] p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#111318]">
            <Sparkles className="h-3.5 w-3.5 text-[#DC2626]" />
            <span>AI थंबनेल बैकग्राउंड (OpenAI / ChatGPT)</span>
          </div>
          <span className="text-[11px] text-[#6B7280]">
            {openaiReady
              ? "चालू है (सर्वर सीक्रेट से जुड़ा)"
              : "वैकल्पिक: Settings → Secrets में OPENAI_API_KEY जोड़ें"}
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Describe the 16:9 thumbnail scene (e.g., dramatic news studio, cinematic city night)"
            className="flex-1 rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs text-[#111318] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleGenerateAiBackground}
            disabled={isGeneratingAiBg || !aiPrompt.trim()}
            className="press-scale inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#111318] px-4 py-2 text-xs font-semibold text-white hover:bg-[#272B35] disabled:opacity-55"
          >
            {isGeneratingAiBg ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                बन रहा है...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                AI बैकग्राउंड बनाएँ
              </>
            )}
          </button>
        </div>

        {aiBgError && (
          <p className="mt-2 text-xs font-medium text-[#DC2626]">{aiBgError}</p>
        )}
      </div>

      {/* Quick Style Presets */}
      <div className="border-t border-[#ECEEF2] pt-5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#374151]">
            रेडी स्टाइल प्रीसेट (एक क्लिक में बदलें)
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {THUMBNAIL_PRESETS.map((preset, i) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              style={{ animationDelay: `${i * 45}ms` }}
              className={`animate-item-reveal hover-lift press-scale flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                settings.backdrop === preset.backdrop &&
                settings.layout === preset.layout
                  ? "border-[#DC2626] bg-red-50/50 text-[#111318]"
                  : "border-[#E4E6EB] bg-white text-[#374151] hover:border-[#9CA3AF]"
              }`}
            >
              <span>{preset.label}</span>
              <span
                className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                style={{ backgroundColor: preset.accentColor }}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>

      {/* Background Picker */}
      <div className="border-t border-[#ECEEF2] pt-5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#374151]">
            बैकग्राउंड फ़ोटो चुनें
          </span>
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="press-scale inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C]"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            अपनी फ़ोटो अपलोड करें
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadCustomImage}
            className="hidden"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {videoFrameUrl && (
            <button
              type="button"
              onClick={() => handleBackdropSelect("video-frame")}
              className={`hover-lift group overflow-hidden rounded-lg border text-left ${
                settings.backdrop === "video-frame"
                  ? "border-[#DC2626] ring-2 ring-[#DC2626]/20"
                  : "border-[#E4E6EB] hover:border-[#9CA3AF]"
              }`}
            >
              <div className="aspect-video w-full overflow-hidden bg-[#111318]">
                <img
                  src={videoFrameUrl}
                  alt="चयनित वीडियो फ़्रेम"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="truncate px-2 py-1.5 text-[11px] font-medium text-[#111318]">
                वीडियो फ़्रेम
              </div>
            </button>
          )}

          {customImageUrl && (
            <button
              type="button"
              onClick={() => handleBackdropSelect("custom")}
              className={`hover-lift group overflow-hidden rounded-lg border text-left ${
                settings.backdrop === "custom"
                  ? "border-[#DC2626] ring-2 ring-[#DC2626]/20"
                  : "border-[#E4E6EB] hover:border-[#9CA3AF]"
              }`}
            >
              <div className="aspect-video w-full overflow-hidden bg-[#111318]">
                <img
                  src={customImageUrl}
                  alt="अपलोड की गई फ़ोटो"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="truncate px-2 py-1.5 text-[11px] font-medium text-[#111318]">
                मेरी फ़ोटो
              </div>
            </button>
          )}

          {STUDIO_BACKDROPS.map((backdrop) => {
            const active = settings.backdrop === backdrop.id;
            return (
              <button
                key={backdrop.id}
                type="button"
                onClick={() => handleBackdropSelect(backdrop.id)}
                className={`hover-lift group overflow-hidden rounded-lg border text-left ${
                  active
                    ? "border-[#DC2626] ring-2 ring-[#DC2626]/20"
                    : "border-[#E4E6EB] hover:border-[#9CA3AF]"
                }`}
              >
                <div className="aspect-video w-full overflow-hidden bg-[#111318]">
                  <img
                    src={backdrop.src}
                    alt={backdrop.labelHindi}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="truncate px-2 py-1.5 text-[11px] font-medium text-[#111318]">
                  {backdrop.labelHindi}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Text & Styling Controls */}
      <div className="grid grid-cols-1 gap-5 border-t border-[#ECEEF2] pt-5 md:grid-cols-2">
        <div className="flex flex-col gap-3.5">
          <div>
            <label
              htmlFor="thumb-headline"
              className="mb-1 block text-xs font-medium text-[#374151]"
            >
              मुख्य टेक्स्ट (हेडलाइन)
            </label>
            <input
              id="thumb-headline"
              type="text"
              value={settings.headline}
              onChange={(e) => update("headline", e.target.value)}
              className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-sm font-semibold text-[#111318] transition-colors focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="thumb-subheadline"
              className="mb-1 block text-xs font-medium text-[#374151]"
            >
              दूसरी लाइन (सब-हेडलाइन)
            </label>
            <input
              id="thumb-subheadline"
              type="text"
              value={settings.subheadline}
              onChange={(e) => update("subheadline", e.target.value)}
              className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-sm text-[#111318] transition-colors focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="thumb-kicker"
              className="mb-1 block text-xs font-medium text-[#374151]"
            >
              छोटा लेबल (ऊपर की पट्टी — वैकल्पिक)
            </label>
            <input
              id="thumb-kicker"
              type="text"
              value={settings.kicker}
              onChange={(e) => update("kicker", e.target.value)}
              placeholder="जैसे: पूरा सच, नया वीडियो"
              className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-sm text-[#111318] transition-colors focus:border-[#DC2626] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3.5">
          {/* Layout & Font */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1 block text-xs font-medium text-[#374151]">
                लेआउट
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F1F3F6] p-1">
                {LAYOUT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => update("layout", opt.id)}
                    className={`truncate rounded-md px-1.5 py-1.5 text-[11px] font-semibold transition-all duration-200 ${
                      settings.layout === opt.id
                        ? "bg-white text-[#111318] shadow-xs"
                        : "text-[#6B7280] hover:text-[#111318]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1 block text-xs font-medium text-[#374151]">
                हिंदी फ़ॉन्ट
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F1F3F6] p-1">
                {(
                  [
                    { id: "noto", label: "नोटो बोल्ड" },
                    { id: "teko", label: "टेको" },
                  ] as Array<{ id: ThumbnailFont; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => update("font", f.id)}
                    className={`whitespace-nowrap rounded-md px-2 py-1.5 text-[11px] font-semibold transition-all duration-200 ${
                      settings.font === f.id
                        ? "bg-white text-[#111318] shadow-xs"
                        : "text-[#6B7280] hover:text-[#111318]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Accent Color */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[#374151]">
              हाइलाइट रंग
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_SWATCHES.map((swatch) => {
                const active = settings.accentColor.toUpperCase() === swatch.hex.toUpperCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => update("accentColor", swatch.hex)}
                    aria-label={swatch.name}
                    title={swatch.name}
                    className={`h-7 w-7 rounded-full border transition-transform duration-200 ${
                      active
                        ? "scale-115 border-[#111318] ring-2 ring-[#111318]/20"
                        : "border-[#D1D5DB] hover:scale-110"
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-[#374151]">टेक्स्ट साइज़</span>
                <span className="font-mono tabular-nums text-[#6B7280]">
                  {settings.headlineScale}%
                </span>
              </div>
              <input
                type="range"
                min={72}
                max={128}
                value={settings.headlineScale}
                onChange={(e) => update("headlineScale", Number(e.target.value))}
                className="w-full accent-[#DC2626]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-[#374151]">अँधेरा</span>
                <span className="font-mono tabular-nums text-[#6B7280]">
                  {settings.scrimOpacity}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={85}
                value={settings.scrimOpacity}
                onChange={(e) => update("scrimOpacity", Number(e.target.value))}
                className="w-full accent-[#DC2626]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-[#374151]">कंट्रास्ट</span>
                <span className="font-mono tabular-nums text-[#6B7280]">
                  {settings.contrastBoost}%
                </span>
              </div>
              <input
                type="range"
                min={90}
                max={130}
                value={settings.contrastBoost}
                onChange={(e) => update("contrastBoost", Number(e.target.value))}
                className="w-full accent-[#DC2626]"
              />
            </div>
          </div>

          {/* Visual Effect Toggles */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#374151]">
              <input
                type="checkbox"
                checked={settings.showGlow}
                onChange={(e) => update("showGlow", e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] accent-[#DC2626]"
              />
              ग्लो लाइट
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#374151]">
              <input
                type="checkbox"
                checked={settings.showBorderFrame}
                onChange={(e) => update("showBorderFrame", e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] accent-[#DC2626]"
              />
              बॉर्डर फ़्रेम
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#374151]">
              <input
                type="checkbox"
                checked={settings.motionPreview}
                onChange={(e) => update("motionPreview", e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] accent-[#DC2626]"
              />
              लाइव ज़ूम एनिमेशन
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#374151]">
              <input
                type="checkbox"
                checked={settings.showChannelMark}
                onChange={(e) => update("showChannelMark", e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] accent-[#DC2626]"
              />
              चैनल नाम
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
