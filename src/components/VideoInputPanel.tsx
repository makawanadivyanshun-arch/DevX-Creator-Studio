import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  Camera,
  ExternalLink,
  Film,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  ChannelProfile,
  ExtractedFrame,
  ToneOption,
  VideoFormat,
} from "../types";
import { captureFrameFromVideo, formatTimecode } from "../utils/videoFrames";

interface VideoInputPanelProps {
  channel: ChannelProfile;
  inputMode: "upload" | "topic";
  onInputModeChange: (mode: "upload" | "topic") => void;
  videoFile: File | null;
  videoObjectUrl: string | null;
  videoDurationSec: number;
  frames: ExtractedFrame[];
  selectedFrameId: string | null;
  isExtractingFrames: boolean;
  frameExtractError: string | null;
  onVideoFileSelect: (file: File) => void;
  onClearVideo: () => void;
  onSelectFrame: (frame: ExtractedFrame) => void;
  onCaptureCustomFrame: (frame: ExtractedFrame) => void;
  videoUrl: string;
  onVideoUrlChange: (url: string) => void;
  videoTitleHint: string;
  onFetchVideoMeta: () => void;
  isFetchingVideoMeta: boolean;
  topicText: string;
  onTopicTextChange: (val: string) => void;
  extraNotes: string;
  onExtraNotesChange: (val: string) => void;
  format: VideoFormat;
  onFormatChange: (fmt: VideoFormat) => void;
  tone: ToneOption;
  onToneChange: (tone: ToneOption) => void;
  isGenerating: boolean;
  onGenerate: () => void;
  onOpenChannelSettings: () => void;
}

const TONE_OPTIONS: Array<{ value: ToneOption; label: string }> = [
  { value: "engaging", label: "रोचक और ऊर्जावान" },
  { value: "educational", label: "शैक्षिक और सरल" },
  { value: "dramatic", label: "न्यूज़ / ड्रामा" },
  { value: "warm", label: "व्लॉग और दोस्ताना" },
];

export function VideoInputPanel({
  channel,
  inputMode,
  onInputModeChange,
  videoFile,
  videoObjectUrl,
  videoDurationSec,
  frames,
  selectedFrameId,
  isExtractingFrames,
  frameExtractError,
  onVideoFileSelect,
  onClearVideo,
  onSelectFrame,
  onCaptureCustomFrame,
  videoUrl,
  onVideoUrlChange,
  videoTitleHint,
  onFetchVideoMeta,
  isFetchingVideoMeta,
  topicText,
  onTopicTextChange,
  extraNotes,
  onExtraNotesChange,
  format,
  onFormatChange,
  tone,
  onToneChange,
  isGenerating,
  onGenerate,
  onOpenChannelSettings,
}: VideoInputPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onVideoFileSelect(file);
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("video/")) {
      onVideoFileSelect(file);
    }
  };

  const handleCaptureCurrent = () => {
    const video = videoElRef.current;
    if (!video) return;
    const frame = captureFrameFromVideo(video, 1280, 0.88);
    if (frame) onCaptureCustomFrame(frame);
  };

  const channelShortId = channel.url.split("/").filter(Boolean).pop() || "चैनल";

  return (
    <aside className="animate-item-reveal flex flex-col gap-6 rounded-xl border border-[#E4E6EB] bg-white p-5 lg:p-6">
      {/* Linked Channel Summary */}
      <div className="flex items-start justify-between gap-3 border-b border-[#ECEEF2] pb-4">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-[#6B7280]">जुड़ा हुआ YouTube चैनल</div>
          <div className="mt-0.5 truncate text-sm font-semibold text-[#111318]">
            {channel.name || "आपका YouTube चैनल"}
          </div>
          <a
            href={channel.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 inline-flex max-w-full items-center gap-1 font-mono text-[11px] text-[#4B5563] transition-colors hover:text-[#DC2626]"
          >
            <span className="truncate">{channelShortId}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        </div>
        <button
          type="button"
          onClick={onOpenChannelSettings}
          className="press-scale shrink-0 whitespace-nowrap rounded-md border border-[#E4E6EB] px-2.5 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6]"
        >
          बदलें
        </button>
      </div>

      {/* Mode Switcher */}
      <div
        className="grid grid-cols-2 gap-1 rounded-lg bg-[#F1F3F6] p-1"
        role="tablist"
        aria-label="वीडियो इनपुट विकल्प"
      >
        <button
          type="button"
          role="tab"
          aria-selected={inputMode === "upload"}
          onClick={() => onInputModeChange("upload")}
          className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-all duration-200 ${
            inputMode === "upload"
              ? "bg-white text-[#111318] shadow-xs"
              : "text-[#6B7280] hover:text-[#111318]"
          }`}
        >
          वीडियो अपलोड
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={inputMode === "topic"}
          onClick={() => onInputModeChange("topic")}
          className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-all duration-200 ${
            inputMode === "topic"
              ? "bg-white text-[#111318] shadow-xs"
              : "text-[#6B7280] hover:text-[#111318]"
          }`}
        >
          लिंक / विषय
        </button>
      </div>

      {/* Upload Mode */}
      {inputMode === "upload" ? (
        <div key="mode-upload" className="animate-item-reveal flex flex-col gap-3">
          {!videoFile || !videoObjectUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`group flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-8 text-center transition-all duration-200 ${
                isDragging
                  ? "scale-[1.01] border-[#DC2626] bg-red-50/50"
                  : "border-[#CBD0D8] bg-[#FAFBFD] hover:border-[#DC2626]/60 hover:bg-red-50/20"
              }`}
            >
              <div className={isDragging ? "" : "animate-float-slow"}>
                <Upload className="h-6 w-6 text-[#6B7280] transition-colors group-hover:text-[#DC2626]" />
              </div>
              <p className="mt-3 text-sm font-semibold text-[#111318]">
                अपना वीडियो यहाँ ड्रॉप करें
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                MP4, WebM या MOV · फ़्रेम आपके ब्राउज़र में तुरंत निकलेंगे
              </p>
              <span className="mt-3 text-xs font-semibold text-[#DC2626]">
                वीडियो फ़ाइल चुनें
              </span>
            </div>
          ) : (
            <div className="animate-item-reveal flex flex-col gap-3">
              <div className="overflow-hidden rounded-lg bg-[#0F1218]">
                <video
                  ref={videoElRef}
                  src={videoObjectUrl}
                  controls
                  playsInline
                  className="aspect-video w-full object-contain"
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-[#4B5563]">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Film className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
                  <span className="truncate font-medium text-[#111318]">
                    {videoFile.name}
                  </span>
                </div>
                <span className="shrink-0 font-mono tabular-nums text-[#6B7280]">
                  {formatTimecode(videoDurationSec)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCaptureCurrent}
                  className="press-scale flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6]"
                >
                  <Camera className="h-3.5 w-3.5" />
                  यह फ़्रेम थंबनेल में लें
                </button>
                <button
                  type="button"
                  onClick={onClearVideo}
                  aria-label="वीडियो हटाएँ"
                  className="press-scale flex items-center justify-center rounded-lg border border-[#E4E6EB] p-2 text-[#6B7280] hover:border-red-200 hover:bg-red-50 hover:text-[#DC2626]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {isExtractingFrames && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#DC2626]" />
                    वीडियो से मुख्य फ़्रेम निकाले जा रहे हैं...
                  </div>
                  <div className="indeterminate-track h-1 w-full rounded-full bg-[#ECEEF2]" />
                </div>
              )}

              {frameExtractError && (
                <p className="text-xs text-[#DC2626]">{frameExtractError}</p>
              )}

              {frames.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs text-[#6B7280]">
                    <span>थंबनेल के लिए फ़्रेम चुनें</span>
                    <span className="font-mono tabular-nums">{frames.length}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {frames.map((frame, i) => {
                      const active = frame.id === selectedFrameId;
                      return (
                        <button
                          key={frame.id}
                          type="button"
                          onClick={() => onSelectFrame(frame)}
                          style={{ animationDelay: `${i * 55}ms` }}
                          className={`animate-item-reveal hover-lift group relative aspect-video overflow-hidden rounded-md border ${
                            active
                              ? "border-[#DC2626] ring-2 ring-[#DC2626]/25"
                              : "border-[#E4E6EB] hover:border-[#9CA3AF]"
                          }`}
                        >
                          <img
                            src={frame.dataUrl}
                            alt={`फ़्रेम ${formatTimecode(frame.timestampSec)}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 py-0.5 font-mono text-[10px] tabular-nums text-white">
                            {formatTimecode(frame.timestampSec)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      ) : (
        <div key="mode-topic" className="animate-item-reveal flex flex-col gap-3">
          <div>
            <label
              htmlFor="yt-video-url"
              className="mb-1.5 block text-xs font-medium text-[#374151]"
            >
              YouTube वीडियो लिंक (वैकल्पिक)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  id="yt-video-url"
                  type="url"
                  value={videoUrl}
                  onChange={(e) => onVideoUrlChange(e.target.value)}
                  placeholder="https://youtube.com/watch?v=..."
                  className="w-full rounded-lg border border-[#E4E6EB] bg-white py-2 pl-8 pr-3 text-xs text-[#111318] placeholder:text-[#9CA3AF] transition-colors focus:border-[#DC2626] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={onFetchVideoMeta}
                disabled={isFetchingVideoMeta || !videoUrl.trim()}
                className="press-scale flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E4E6EB] px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-50"
              >
                {isFetchingVideoMeta ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                जानकारी लाएँ
              </button>
            </div>
            {videoTitleHint && (
              <p className="animate-item-reveal mt-1.5 text-xs text-[#4B5563]">
                वीडियो मिला: <span className="font-medium text-[#111318]">{videoTitleHint}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="topic-textarea"
              className="mb-1.5 block text-xs font-medium text-[#374151]"
            >
              वीडियो का विषय / स्क्रिप्ट / सारांश
            </label>
            <textarea
              id="topic-textarea"
              rows={5}
              value={topicText}
              onChange={(e) => onTopicTextChange(e.target.value)}
              placeholder="वीडियो के बारे में लिखें — सारा टाइटल, डिस्क्रिप्शन, टैग्स और थंबनेल केवल हिंदी में बनेगा।"
              className="w-full resize-y rounded-lg border border-[#E4E6EB] bg-white px-3 py-2.5 text-sm leading-relaxed text-[#111318] placeholder:text-[#9CA3AF] transition-colors focus:border-[#DC2626] focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Additional Notes */}
      <div>
        <label
          htmlFor="extra-notes"
          className="mb-1.5 block text-xs font-medium text-[#374151]"
        >
          खास जानकारी / मुख्य बात (वैकल्पिक)
        </label>
        <input
          id="extra-notes"
          type="text"
          value={extraNotes}
          onChange={(e) => onExtraNotesChange(e.target.value)}
          placeholder="जैसे: दर्शक कौन हैं, या कोई खास शब्द जो जोड़ना हो"
          className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs text-[#111318] placeholder:text-[#9CA3AF] transition-colors focus:border-[#DC2626] focus:outline-none"
        />
      </div>

      {/* Format & Tone */}
      <div className="grid grid-cols-1 gap-4 border-t border-[#ECEEF2] pt-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-[#374151]">
            वीडियो फ़ॉर्मैट
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F1F3F6] p-1">
            <button
              type="button"
              onClick={() => onFormatChange("long")}
              className={`whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-semibold transition-all duration-200 ${
                format === "long"
                  ? "bg-white text-[#111318] shadow-xs"
                  : "text-[#6B7280] hover:text-[#111318]"
              }`}
            >
              लॉन्ग वीडियो
            </button>
            <button
              type="button"
              onClick={() => onFormatChange("shorts")}
              className={`whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-semibold transition-all duration-200 ${
                format === "shorts"
                  ? "bg-white text-[#111318] shadow-xs"
                  : "text-[#6B7280] hover:text-[#111318]"
              }`}
            >
              शॉर्ट्स
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="tone-select"
            className="mb-1.5 block text-xs font-medium text-[#374151]"
          >
            हिंदी शैली
          </label>
          <select
            id="tone-select"
            value={tone}
            onChange={(e) => onToneChange(e.target.value as ToneOption)}
            className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs font-medium text-[#111318] transition-colors focus:border-[#DC2626] focus:outline-none"
          >
            {TONE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Primary Action */}
      <button
        type="button"
        onClick={onGenerate}
        disabled={isGenerating}
        className="press-scale hover-lift flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#DC2626] px-4 py-3 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-65"
      >
        {isGenerating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            हिंदी पैकेज तैयार हो रहा है...
          </>
        ) : (
          <span>हिंदी टाइटल, डिस्क्रिप्शन और थंबनेल बनाएँ</span>
        )}
      </button>
    </aside>
  );
}
