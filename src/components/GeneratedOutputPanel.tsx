import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  SlidersHorizontal,
  UploadCloud,
} from "lucide-react";
import type { GeneratedKit, ThumbnailSettings } from "../types";
import { ThumbnailCanvas, type ThumbnailCanvasHandle } from "./ThumbnailCanvas";

type OutputSectionTab = "title" | "description" | "analysis";

interface GeneratedOutputPanelProps {
  kit: GeneratedKit | null;
  selectedTitleIndex: number;
  onSelectTitle: (idx: number) => void;
  editableDescription: string;
  onDescriptionChange: (val: string) => void;
  thumbnailSettings: ThumbnailSettings;
  videoFrameUrl: string | null;
  customImageUrl: string | null;
  channelName: string;
  isGenerating: boolean;
  error: string | null;
  onEditThumbnail: () => void;
  onSaveToHistory: () => void;
  savedNotice: boolean;
  onNotify: (msg: string) => void;
  // Direct YouTube upload support
  videoFile: File | null;
  isSignedIn: boolean;
  onRequestSignIn: () => void;
  onUploadToYouTube: (payload: {
    title: string;
    description: string;
    tags: string[];
    privacyStatus: "public" | "unlisted" | "private";
    thumbnailDataUrl: string | null;
  }) => Promise<string | null>;
  uploadProgress: number | null;
  uploadError: string | null;
  uploadedVideoId: string | null;
}

const PROGRESS_STEPS = [
  "वीडियो और विषय का विश्लेषण हो रहा है...",
  "आकर्षक हिंदी YouTube टाइटल लिखे जा रहे हैं...",
  "SEO डिस्क्रिप्शन, टैग्स और सुधार सूची बन रही है...",
  "हिंदी थंबनेल डिज़ाइन तैयार हो रहा है...",
];

function CopyButton({
  text,
  label = "कॉपी करें",
  onCopied,
}: {
  text: string;
  label?: string;
  onCopied?: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopied?.("क्लिपबोर्ड में कॉपी हो गया");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard rejection
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="press-scale inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E4E6EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6]"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" />
          कॉपी हुआ
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          {label}
        </>
      )}
    </button>
  );
}

export function GeneratedOutputPanel({
  kit,
  selectedTitleIndex,
  onSelectTitle,
  editableDescription,
  onDescriptionChange,
  thumbnailSettings,
  videoFrameUrl,
  customImageUrl,
  channelName,
  isGenerating,
  error,
  onEditThumbnail,
  onSaveToHistory,
  savedNotice,
  onNotify,
  videoFile,
  isSignedIn,
  onRequestSignIn,
  onUploadToYouTube,
  uploadProgress,
  uploadError,
  uploadedVideoId,
}: GeneratedOutputPanelProps) {
  const previewCanvasRef = useRef<ThumbnailCanvasHandle | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<OutputSectionTab>("title");
  const [privacyStatus, setPrivacyStatus] = useState<"public" | "unlisted" | "private">(
    "unlisted"
  );
  const [confirmUpload, setConfirmUpload] = useState(false);

  useEffect(() => {
    if (!isGenerating) {
      setStepIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % PROGRESS_STEPS.length);
    }, 1900);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  if (isGenerating) {
    return (
      <div className="animate-view-enter flex flex-col gap-5 rounded-xl border border-[#E4E6EB] bg-white p-6">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <h3
              key={stepIdx}
              className="animate-item-reveal text-sm font-bold text-[#111318]"
            >
              {PROGRESS_STEPS[stepIdx]}
            </h3>
            <span className="font-mono text-xs tabular-nums text-[#6B7280]">
              {stepIdx + 1}/{PROGRESS_STEPS.length}
            </span>
          </div>
          <div className="indeterminate-track h-1.5 w-full rounded-full bg-[#ECEEF2]" />
        </div>

        <div className="shimmer-bar aspect-video w-full rounded-lg bg-[#EBEEF2]" />
        <div className="space-y-3 pt-1">
          <div className="shimmer-bar h-4 w-44 rounded bg-[#EBEEF2]" />
          <div className="shimmer-bar h-12 w-full rounded-lg bg-[#F1F3F6]" />
          <div className="shimmer-bar h-12 w-full rounded-lg bg-[#F1F3F6]" />
          <div className="shimmer-bar h-12 w-full rounded-lg bg-[#F1F3F6]" />
        </div>
        <div className="shimmer-bar h-32 w-full rounded-lg bg-[#F1F3F6]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="animate-view-enter rounded-xl border border-red-200 bg-white p-6">
        <h3 className="text-sm font-bold text-[#991B1B]">
          हिंदी पैकेज तैयार नहीं हो सका
        </h3>
        <p className="mt-1.5 text-sm text-[#4B5563]">{error}</p>
      </div>
    );
  }

  if (!kit) {
    return (
      <div className="animate-view-enter flex flex-col gap-6 rounded-xl border border-[#E4E6EB] bg-white p-6 lg:p-8">
        <div className="max-w-xl">
          <h2 className="text-2xl font-bold tracking-tight text-[#111318] [text-wrap:balance]">
            वीडियो अपलोड करें — 3 सेक्शन में पूरी हिंदी रिपोर्ट पाएँ
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
            बाईं तरफ़ वीडियो अपलोड करें या विषय लिखें। आपको एक साथ 3 साफ सेक्शन
            मिलेंगे: <strong>1. टाइटल</strong>, <strong>2. डिस्क्रिप्शन</strong>{" "}
            और <strong>3. वीडियो कैसे काम करेगा (सुधार सूची)</strong> — साथ में
            1280×720 हिंदी थंबनेल और सीधा YouTube अपलोड विकल्प।
          </p>
        </div>

        <ThumbnailCanvas
          settings={thumbnailSettings}
          videoFrameUrl={videoFrameUrl}
          customImageUrl={customImageUrl}
          channelName={channelName}
          className="border border-[#E4E6EB]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ECEEF2] pt-4 text-xs text-[#6B7280]">
          <span>फ़्रेम चुनते या स्टाइल बदलते ही 16:9 लाइव प्रीव्यू तुरंत अपडेट होता है।</span>
          <button
            type="button"
            onClick={onEditThumbnail}
            className="press-scale inline-flex items-center gap-1.5 font-semibold text-[#111318] hover:text-[#DC2626]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            थंबनेल डिज़ाइन खोलें
          </button>
        </div>
      </div>
    );
  }

  const activeTitle = kit.titles[selectedTitleIndex]?.text || kit.titles[0]?.text || "";
  const tagsLine = kit.tagsHindi.join(", ");
  const copyAllPayload = `${activeTitle}\n\n${editableDescription}\n\nTags: ${tagsLine}\n\nPinned Comment: ${kit.pinnedCommentHindi}`;
  const checklist = kit.performanceChecklist;

  const handleStartUpload = async () => {
    setConfirmUpload(false);
    const dataUrl = previewCanvasRef.current?.toDataUrl("image/png", 0.95) || null;
    await onUploadToYouTube({
      title: activeTitle,
      description: editableDescription,
      tags: kit.tagsHindi,
      privacyStatus,
      thumbnailDataUrl: dataUrl,
    });
  };

  return (
    <div className="animate-view-enter flex flex-col gap-5 rounded-xl border border-[#E4E6EB] bg-white p-5 lg:p-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEEF2] pb-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-[#111318]">
            वीडियो विश्लेषण और हिंदी पैकेज
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            {kit.videoSummaryHindi}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSaveToHistory}
            className="press-scale whitespace-nowrap rounded-md border border-[#E4E6EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6]"
          >
            {savedNotice ? "इतिहास में सेव हुआ" : "सेव करें"}
          </button>
          <CopyButton
            text={copyAllPayload}
            label="सब कॉपी करें"
            onCopied={onNotify}
          />
        </div>
      </div>

      {/* Live 16:9 Thumbnail Preview (kept accessible while switching the 3 sections) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#374151]">
            16:9 हिंदी थंबनेल प्रीव्यू
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEditThumbnail}
              className="press-scale inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E4E6EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              थंबनेल एडिट / AI इमेज
            </button>
            <button
              type="button"
              onClick={() => {
                previewCanvasRef.current?.download("png", "from-dev-studio-thumbnail");
                onNotify("थंबनेल PNG डाउनलोड शुरू हुआ");
              }}
              className="press-scale inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
            >
              <Download className="h-3.5 w-3.5" />
              PNG
            </button>
          </div>
        </div>
        <ThumbnailCanvas
          ref={previewCanvasRef}
          settings={thumbnailSettings}
          videoFrameUrl={videoFrameUrl}
          customImageUrl={customImageUrl}
          channelName={channelName}
          className="border border-[#E4E6EB]"
        />
      </div>

      {/* 3 Required Sections Segmented Switcher */}
      <div
        className="grid grid-cols-3 gap-1 rounded-lg bg-[#F1F3F6] p-1"
        role="tablist"
        aria-label="वीडियो परिणाम के 3 सेक्शन"
      >
        {(
          [
            { id: "title", label: "1. टाइटल" },
            { id: "description", label: "2. डिस्क्रिप्शन" },
            { id: "analysis", label: "3. कैसे काम करेगा" },
          ] as Array<{ id: OutputSectionTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`truncate rounded-md px-2 py-2.5 text-xs font-semibold transition-all duration-200 sm:text-sm ${
              activeTab === tab.id
                ? "bg-white text-[#111318] shadow-xs"
                : "text-[#6B7280] hover:text-[#111318]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SECTION 1: TITLE */}
      {activeTab === "title" && (
        <div key="tab-title" className="animate-item-reveal space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#111318]">
                हिंदी YouTube टाइटल (5 विकल्प)
              </h3>
              <p className="text-xs text-[#6B7280]">
                पसंदीदा टाइटल पर क्लिक करें — यही YouTube अपलोड में जाएगा
              </p>
            </div>
            <CopyButton
              text={activeTitle}
              label="टाइटल कॉपी"
              onCopied={onNotify}
            />
          </div>

          <div className="divide-y divide-[#ECEEF2] overflow-hidden rounded-lg border border-[#E4E6EB]">
            {kit.titles.map((item, idx) => {
              const isActive = idx === selectedTitleIndex;
              return (
                <div
                  key={`${idx}-${item.text.slice(0, 12)}`}
                  onClick={() => onSelectTitle(idx)}
                  role="button"
                  tabIndex={0}
                  style={{ animationDelay: `${idx * 55}ms` }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectTitle(idx);
                    }
                  }}
                  className={`animate-item-reveal flex cursor-pointer items-start justify-between gap-4 px-4 py-3.5 transition-colors duration-200 ${
                    isActive ? "bg-red-50/55" : "hover:bg-[#F9FAFB]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold leading-snug text-[#111318]">
                      {item.text}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-[#6B7280]">
                      <span className="font-medium text-[#4B5563]">
                        {item.angle}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {item.text.length} अक्षर
                      </span>
                      {isActive && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#DC2626]">
                            चयनित
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <span
                    className={`mt-1 h-4 w-4 shrink-0 rounded-full border transition-all duration-200 ${
                      isActive
                        ? "scale-110 border-[5px] border-[#DC2626] bg-white"
                        : "border-[#CBD0D8] bg-white"
                    }`}
                    aria-hidden="true"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: DESCRIPTION */}
      {activeTab === "description" && (
        <div key="tab-description" className="animate-item-reveal space-y-5">
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#111318]">
                  हिंदी YouTube डिस्क्रिप्शन
                </h3>
                <p className="font-mono text-[11px] tabular-nums text-[#6B7280]">
                  {editableDescription.length} अक्षर · सीधे एडिट करें
                </p>
              </div>
              <CopyButton
                text={editableDescription}
                label="डिस्क्रिप्शन कॉपी"
                onCopied={onNotify}
              />
            </div>
            <textarea
              rows={10}
              value={editableDescription}
              onChange={(e) => onDescriptionChange(e.target.value)}
              className="w-full resize-y rounded-lg border border-[#E4E6EB] bg-[#FAFBFD] px-3.5 py-3 text-sm leading-relaxed text-[#111318] transition-colors focus:border-[#DC2626] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#111318]">SEO टैग्स</h3>
                <CopyButton
                  text={tagsLine}
                  label="टैग्स कॉपी"
                  onCopied={onNotify}
                />
              </div>
              <p className="rounded-lg border border-[#E4E6EB] bg-[#FAFBFD] p-3 text-xs leading-6 text-[#374151]">
                {tagsLine}
              </p>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#111318]">
                  पिन कमेंट सुझाव
                </h3>
                <CopyButton
                  text={kit.pinnedCommentHindi}
                  label="कॉपी"
                  onCopied={onNotify}
                />
              </div>
              <p className="rounded-lg border border-[#E4E6EB] bg-[#FAFBFD] p-3 text-xs leading-6 text-[#374151]">
                {kit.pinnedCommentHindi}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: PERFORMANCE CHECKLIST ("वीडियो कैसे काम करेगा / कैसे नहीं") */}
      {activeTab === "analysis" && (
        <div key="tab-analysis" className="animate-item-reveal space-y-5">
          {checklist ? (
            <>
              <div className="rounded-lg border border-[#E4E6EB] bg-[#FAFBFD] p-4">
                <div className="text-xs font-semibold text-[#6B7280]">
                  कुल अनुमान (वीडियो कैसा चलेगा)
                </div>
                <p className="mt-1 text-sm font-medium leading-relaxed text-[#111318]">
                  {checklist.overallVerdictHindi}
                </p>
              </div>

              {/* 6-Point Checklist */}
              <div>
                <h3 className="mb-2.5 text-sm font-bold text-[#111318]">
                  पब्लिश करने से पहले जाँच सूची
                </h3>
                <div className="divide-y divide-[#ECEEF2] rounded-lg border border-[#E4E6EB]">
                  {checklist.checklist.map((item, idx) => (
                    <div
                      key={`${idx}-${item.label}`}
                      className="flex items-start gap-3 px-4 py-3"
                    >
                      {item.status === "pass" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#111318]">
                            {item.label}
                          </span>
                          <span aria-hidden="true" className="text-[#9CA3AF]">
                            ·
                          </span>
                          <span
                            className={
                              item.status === "pass"
                                ? "font-medium text-emerald-700"
                                : "font-medium text-amber-700"
                            }
                          >
                            {item.status === "pass" ? "सही है" : "ध्यान दें"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#4B5563]">
                          {item.note}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Strengths & Fixes */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-[#E4E6EB] p-4">
                  <h3 className="text-sm font-bold text-[#111318]">
                    क्या अच्छा काम करेगा
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#374151]">
                    {checklist.strengths.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-[#E4E6EB] p-4">
                  <h3 className="text-sm font-bold text-[#111318]">
                    कमियाँ और सुधार उपाय
                  </h3>
                  <ul className="mt-2.5 space-y-3 text-xs leading-relaxed text-[#374151]">
                    {checklist.issuesAndFixes.map((row, idx) => (
                      <li key={idx} className="border-b border-[#F1F3F6] pb-2.5 last:border-b-0 last:pb-0">
                        <div className="flex items-center gap-2 font-semibold text-[#111318]">
                          <span>{row.issue}</span>
                          <span aria-hidden="true" className="text-[#9CA3AF]">
                            ·
                          </span>
                          <span className="text-[11px] text-[#DC2626]">
                            {row.priority}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[#4B5563]">उपाय: {row.fix}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#6B7280]">
              नया हिंदी पैकेज जनरेट करें ताकि वीडियो विश्लेषण सूची यहाँ दिखे।
            </p>
          )}
        </div>
      )}

      {/* Direct YouTube Upload Bar */}
      <div className="border-t border-[#ECEEF2] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E6EB] bg-[#FAFBFD] p-4">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-[#111318]">
              सीधे YouTube चैनल पर अपलोड करें
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              {!videoFile
                ? "सीधा अपलोड करने के लिए बाईं तरफ़ MP4/WebM वीडियो फ़ाइल अपलोड करें।"
                : !isSignedIn
                  ? "अपने चैनल पर अपलोड करने के लिए Google से साइन इन करें।"
                  : `तैयार फ़ाइल: ${videoFile.name} · चयनित टाइटल व थंबनेल के साथ अपलोड होगा`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSignedIn && videoFile && (
              <select
                value={privacyStatus}
                onChange={(e) =>
                  setPrivacyStatus(
                    e.target.value as "public" | "unlisted" | "private"
                  )
                }
                aria-label="YouTube प्राइवेसी"
                className="rounded-lg border border-[#E4E6EB] bg-white px-2.5 py-2 text-xs font-medium text-[#111318] focus:border-[#DC2626] focus:outline-none"
              >
                <option value="unlisted">अनलिस्टेड</option>
                <option value="private">प्राइवेट</option>
                <option value="public">पब्लिक</option>
              </select>
            )}

            {!isSignedIn ? (
              <button
                type="button"
                onClick={onRequestSignIn}
                className="press-scale inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#111318] px-4 py-2 text-xs font-semibold text-white hover:bg-[#272B35]"
              >
                Google से साइन इन करें
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmUpload(true)}
                disabled={!videoFile || uploadProgress !== null}
                className="press-scale inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50"
              >
                {uploadProgress !== null ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="h-3.5 w-3.5" />
                )}
                {uploadProgress !== null
                  ? `अपलोड ${uploadProgress}%`
                  : "YouTube पर अपलोड करें"}
              </button>
            )}
          </div>
        </div>

        {confirmUpload && (
          <div className="animate-item-reveal mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-[#78350F]">
            <span>
              क्या आप “{activeTitle}” को अपने YouTube चैनल पर ({privacyStatus})
              अपलोड करना चाहते हैं?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmUpload(false)}
                className="rounded-md border border-amber-300 bg-white px-3 py-1 font-semibold text-[#78350F]"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleStartUpload}
                className="rounded-md bg-[#DC2626] px-3 py-1 font-semibold text-white hover:bg-[#B91C1C]"
              >
                हाँ, अपलोड करें
              </button>
            </div>
          </div>
        )}

        {uploadProgress !== null && (
          <div className="mt-3 space-y-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ECEEF2]">
              <div
                className="h-full bg-[#DC2626] transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <div className="font-mono text-[11px] tabular-nums text-[#6B7280]">
              YouTube अपलोड प्रगति: {uploadProgress}%
            </div>
          </div>
        )}

        {uploadError && (
          <p className="mt-2.5 text-xs font-medium text-[#DC2626]">
            {uploadError}
          </p>
        )}

        {uploadedVideoId && (
          <p className="mt-2.5 text-xs font-medium text-emerald-700">
            अपलोड सफल!{" "}
            <a
              href={`https://www.youtube.com/watch?v=${uploadedVideoId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              YouTube पर वीडियो देखें
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
