import { useState } from "react";
import {
  ExternalLink,
  Loader2,
  LogOut,
  Pencil,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import type {
  ChannelProfile,
  YouTubeChannelStats,
  YouTubeVideoItem,
} from "../types";
import { updateYouTubeVideoMetadata } from "../services/youtube";
import { GoogleSignInButton } from "./GoogleSignInButton";

interface YouTubeChannelPanelProps {
  user: User | null;
  accessToken: string | null;
  isCheckingAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  ytChannel: YouTubeChannelStats | null;
  videos: YouTubeVideoItem[];
  isLoadingData: boolean;
  dataError: string | null;
  onRefresh: () => void;
  channelFallback: ChannelProfile;
  onChannelFallbackChange: (next: ChannelProfile) => void;
  onNotify: (msg: string) => void;
  onSessionExpired: () => void;
}

const PRIVACY_LABEL: Record<YouTubeVideoItem["privacyStatus"], string> = {
  public: "पब्लिक",
  unlisted: "अनलिस्टेड",
  private: "प्राइवेट",
};

function formatCompact(num: number | string): string {
  const n = Number(num) || 0;
  return new Intl.NumberFormat("hi-IN").format(n);
}

export function YouTubeChannelPanel({
  user,
  accessToken,
  isCheckingAuth,
  isSigningIn,
  authNotice,
  onSignIn,
  onSignOut,
  ytChannel,
  videos,
  isLoadingData,
  dataError,
  onRefresh,
  channelFallback,
  onChannelFallbackChange,
  onNotify,
  onSessionExpired,
}: YouTubeChannelPanelProps) {
  const [editingVideo, setEditingVideo] = useState<YouTubeVideoItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editTags, setEditTags] = useState("");
  const [editPrivacy, setEditPrivacy] =
    useState<YouTubeVideoItem["privacyStatus"]>("public");
  const [editReason, setEditReason] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const openEditModal = (video: YouTubeVideoItem) => {
    setEditingVideo(video);
    setEditTitle(video.title);
    setEditDesc(video.description);
    setEditTags(video.tags.join(", "));
    setEditPrivacy(video.privacyStatus);
    setEditReason(null);
    setEditError(null);
    setConfirmSaveOpen(false);
  };

  const handleAutoImprove = async () => {
    if (!editingVideo) return;
    setIsOptimizing(true);
    setEditError(null);
    try {
      const resp = await fetch("/api/improve-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          description: editDesc,
          viewCount: editingVideo.viewCount,
          likeCount: editingVideo.likeCount,
          commentCount: editingVideo.commentCount,
          channelUrl: ytChannel
            ? `https://www.youtube.com/channel/${ytChannel.id}`
            : channelFallback.url,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setEditError(data.error || "सुधार सुझाव नहीं मिल सका।");
        return;
      }
      if (data.result?.improvedTitle) setEditTitle(data.result.improvedTitle);
      if (data.result?.improvedDescription)
        setEditDesc(data.result.improvedDescription);
      if (Array.isArray(data.result?.improvedTags))
        setEditTags(data.result.improvedTags.join(", "));
      setEditReason(data.result?.reasonHindi || null);
      onNotify("AI ने बेहतर हिंदी टाइटल और डिस्क्रिप्शन तैयार किया");
    } catch {
      setEditError("सर्वर से संपर्क करने में समस्या हुई।");
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleConfirmUpdate = async () => {
    if (!editingVideo || !accessToken) return;
    setIsSaving(true);
    setEditError(null);
    try {
      await updateYouTubeVideoMetadata(accessToken, {
        id: editingVideo.id,
        title: editTitle.trim(),
        description: editDesc.trim(),
        tags: editTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        categoryId: editingVideo.categoryId,
        privacyStatus: editPrivacy,
      });
      setConfirmSaveOpen(false);
      setEditingVideo(null);
      onNotify("वीडियो YouTube पर सफलतापूर्वक अपडेट हो गया");
      onRefresh();
    } catch (err) {
      if (err instanceof Error && err.name === "YouTubeAuthError") {
        onSessionExpired();
      } else {
        setEditError(
          err instanceof Error ? err.message : "वीडियो अपडेट नहीं हो सका।"
        );
      }
      setConfirmSaveOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <section className="mx-auto flex max-w-2xl flex-col items-center justify-center rounded-xl border border-[#E4E6EB] bg-white p-12">
        <Loader2 className="h-6 w-6 animate-spin text-[#DC2626]" />
        <p className="mt-3 text-sm text-[#4B5563]">
          Google कनेक्शन जाँचा जा रहा है...
        </p>
      </section>
    );
  }

  // Signed-out connect screen (zero fake analytics/videos)
  if (!user || !accessToken) {
    return (
      <section className="animate-view-enter mx-auto max-w-3xl space-y-6">
        <div className="rounded-xl border border-[#E4E6EB] bg-white p-8 text-center lg:p-10">
          <h2 className="text-2xl font-bold tracking-tight text-[#111318]">
            अपना YouTube चैनल जोड़ें
          </h2>
          <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-[#4B5563]">
            Google से साइन इन करके आप अपने YouTube चैनल के असली व्यूज़, लाइक्स और
            कमेंट्स देख सकते हैं, यहीं से वीडियो अपलोड कर सकते हैं, और किसी वीडियो में
            कोई कमी हो तो तुरंत AI की मदद से उसका टाइटल/डिस्क्रिप्शन सुधार सकते हैं।
          </p>

          <div className="mt-6 flex justify-center">
            <GoogleSignInButton
              onClick={onSignIn}
              disabled={isSigningIn}
              label={
                isSigningIn ? "साइन इन हो रहा है..." : "Google से साइन इन करें"
              }
            />
          </div>

          {authNotice && (
            <p className="mt-4 text-xs font-medium text-[#DC2626]">{authNotice}</p>
          )}
        </div>

        {/* Manual fallback channel URL for offline/description link usage */}
        <div className="rounded-xl border border-[#E4E6EB] bg-white p-6">
          <h3 className="text-sm font-bold text-[#111318]">
            डिफ़ॉल्ट चैनल लिंक (डिस्क्रिप्शन के लिए)
          </h3>
          <p className="mt-1 text-xs text-[#6B7280]">
            बिना साइन इन किए भी यह लिंक आपके हर जनरेटेड हिंदी डिस्क्रिप्शन में जुड़ता है।
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#374151]">
                YouTube चैनल लिंक
              </label>
              <input
                type="url"
                value={channelFallback.url}
                onChange={(e) =>
                  onChannelFallbackChange({
                    ...channelFallback,
                    url: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 font-mono text-xs text-[#111318] focus:border-[#DC2626] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#374151]">
                चैनल का नाम (वैकल्पिक)
              </label>
              <input
                type="text"
                value={channelFallback.name}
                onChange={(e) =>
                  onChannelFallbackChange({
                    ...channelFallback,
                    name: e.target.value,
                  })
                }
                placeholder="अपने चैनल का नाम लिखें"
                className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs text-[#111318] focus:border-[#DC2626] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="animate-view-enter mx-auto max-w-6xl space-y-6">
      {/* Connected Channel Header */}
      <div className="rounded-xl border border-[#E4E6EB] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {ytChannel?.thumbnailUrl ? (
              <img
                src={ytChannel.thumbnailUrl}
                alt={ytChannel.title}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-full border border-[#E4E6EB] object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#111318] text-lg font-bold text-white">
                {(ytChannel?.title || user.displayName || "Y")[0]}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold text-[#111318]">
                {ytChannel?.title || user.displayName || "मेरा YouTube चैनल"}
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                <span>{user.email}</span>
                {ytChannel?.id && (
                  <>
                    <span aria-hidden="true">·</span>
                    <a
                      href={`https://www.youtube.com/channel/${ytChannel.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#DC2626] hover:underline"
                    >
                      चैनल खोलें
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoadingData}
              className="press-scale inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingData ? "animate-spin" : ""}`}
              />
              ताज़ा करें
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="press-scale inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs font-semibold text-[#374151] hover:border-red-200 hover:bg-red-50 hover:text-[#DC2626]"
            >
              <LogOut className="h-3.5 w-3.5" />
              साइन आउट
            </button>
          </div>
        </div>

        {/* Real Channel Statistics Row */}
        {ytChannel && (
          <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#ECEEF2] pt-5">
            <div>
              <div className="text-xs text-[#6B7280]">सब्सक्राइबर्स</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#111318]">
                {formatCompact(ytChannel.subscriberCount)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6B7280]">कुल व्यूज़</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#111318]">
                {formatCompact(ytChannel.viewCount)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6B7280]">कुल वीडियो</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#111318]">
                {formatCompact(ytChannel.videoCount)}
              </div>
            </div>
          </div>
        )}
      </div>

      {dataError && (
        <div className="rounded-xl border border-red-200 bg-white p-5 text-sm text-[#991B1B]">
          {dataError}
        </div>
      )}

      {/* Live Video Analytics & Editing Table */}
      <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        <div className="flex items-center justify-between border-b border-[#ECEEF2] px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-[#111318]">
              आपके वीडियो (लाइव व्यूज़, लाइक्स और एडिट)
            </h3>
            <p className="text-xs text-[#6B7280]">
              किसी भी वीडियो में बदलाव या AI सुधार करने के लिए “एडिट करें” दबाएँ
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#6B7280]">
            {videos.length} वीडियो
          </span>
        </div>

        {isLoadingData ? (
          <div className="space-y-3 p-6">
            <div className="shimmer-bar h-14 w-full rounded-lg bg-[#F1F3F6]" />
            <div className="shimmer-bar h-14 w-full rounded-lg bg-[#F1F3F6]" />
            <div className="shimmer-bar h-14 w-full rounded-lg bg-[#F1F3F6]" />
          </div>
        ) : videos.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#6B7280]">
            इस Google खाते के YouTube चैनल पर अभी कोई वीडियो नहीं मिला। आप “बनाएँ”
            टैब से नया वीडियो अपलोड कर सकते हैं।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEF2] bg-[#FAFBFD] text-xs font-semibold text-[#6B7280]">
                <tr>
                  <th className="px-5 py-3">वीडियो</th>
                  <th className="px-4 py-3">स्थिति</th>
                  <th className="px-4 py-3 text-right">व्यूज़</th>
                  <th className="px-4 py-3 text-right">लाइक्स</th>
                  <th className="px-4 py-3 text-right">कमेंट्स</th>
                  <th className="px-4 py-3 text-right">पसंद अनुपात</th>
                  <th className="px-5 py-3 text-right">एक्शन</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF2]">
                {videos.map((v) => {
                  const likeRate =
                    v.viewCount > 0
                      ? ((v.likeCount / v.viewCount) * 100).toFixed(1)
                      : "0.0";
                  return (
                    <tr key={v.id} className="hover:bg-[#FAFBFD] transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex min-w-[260px] items-center gap-3">
                          {v.thumbnailUrl ? (
                            <img
                              src={v.thumbnailUrl}
                              alt={v.title}
                              referrerPolicy="no-referrer"
                              className="h-11 w-20 shrink-0 rounded object-cover bg-[#111318]"
                            />
                          ) : (
                            <div className="h-11 w-20 shrink-0 rounded bg-[#111318]" />
                          )}
                          <div className="min-w-0">
                            <div className="line-clamp-1 font-semibold text-[#111318]">
                              {v.title}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#6B7280]">
                              {v.publishedAt
                                ? new Date(v.publishedAt).toLocaleDateString("hi-IN")
                                : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4B5563]">
                        {PRIVACY_LABEL[v.privacyStatus]}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111318]">
                        {formatCompact(v.viewCount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111318]">
                        {formatCompact(v.likeCount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#111318]">
                        {formatCompact(v.commentCount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#4B5563]">
                        {likeRate}%
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(v)}
                          className="press-scale inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E4E6EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6]"
                        >
                          <Pencil className="h-3 w-3" />
                          एडिट करें
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit & AI Improve Modal */}
      {editingVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="YouTube वीडियो एडिट करें"
        >
          <div className="animate-view-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E4E6EB] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#ECEEF2] px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-[#111318]">
                  वीडियो एडिट और AI सुधार
                </h3>
                <p className="font-mono text-[11px] tabular-nums text-[#6B7280]">
                  {formatCompact(editingVideo.viewCount)} व्यूज़ ·{" "}
                  {formatCompact(editingVideo.likeCount)} लाइक्स ·{" "}
                  {formatCompact(editingVideo.commentCount)} कमेंट्स
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4E6EB] bg-[#FAFBFD] px-4 py-3">
                <div className="text-xs text-[#374151]">
                  AI आपके असली व्यूज़ और लाइक्स देखकर बेहतर हिंदी टाइटल और
                  डिस्क्रिप्शन सुझा सकता है।
                </div>
                <button
                  type="button"
                  onClick={handleAutoImprove}
                  disabled={isOptimizing}
                  className="press-scale inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#272B35] disabled:opacity-60"
                >
                  {isOptimizing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  AI से बेहतर बनाएँ
                </button>
              </div>

              {editReason && (
                <p className="text-xs leading-relaxed text-emerald-700">
                  {editReason}
                </p>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  टाइटल (अधिकतम 100 अक्षर)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-sm text-[#111318] focus:border-[#DC2626] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  डिस्क्रिप्शन
                </label>
                <textarea
                  rows={6}
                  maxLength={5000}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full resize-y rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-sm leading-relaxed text-[#111318] focus:border-[#DC2626] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    टैग्स (कॉमा से अलग)
                  </label>
                  <input
                    type="text"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                    className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs text-[#111318] focus:border-[#DC2626] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    प्राइवेसी
                  </label>
                  <select
                    value={editPrivacy}
                    onChange={(e) =>
                      setEditPrivacy(
                        e.target.value as YouTubeVideoItem["privacyStatus"]
                      )
                    }
                    className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-xs text-[#111318] focus:border-[#DC2626] focus:outline-none"
                  >
                    <option value="public">पब्लिक</option>
                    <option value="unlisted">अनलिस्टेड</option>
                    <option value="private">प्राइवेट</option>
                  </select>
                </div>
              </div>

              {editError && (
                <p className="text-xs font-medium text-[#DC2626]">{editError}</p>
              )}

              {/* Explicit Confirmation Step before mutating YouTube data */}
              {confirmSaveOpen && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-[#78350F]">
                  क्या आप पक्का इस वीडियो का टाइटल, डिस्क्रिप्शन, टैग्स और प्राइवेसी (
                  {PRIVACY_LABEL[editPrivacy]}) सीधे YouTube पर अपडेट करना चाहते हैं?
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#ECEEF2] px-6 py-4">
              <button
                type="button"
                onClick={() => {
                  if (confirmSaveOpen) setConfirmSaveOpen(false);
                  else setEditingVideo(null);
                }}
                className="press-scale rounded-lg border border-[#E4E6EB] px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6]"
              >
                रद्द करें
              </button>
              {!confirmSaveOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmSaveOpen(true)}
                  disabled={!editTitle.trim()}
                  className="press-scale rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50"
                >
                  बदलाव सेव करें
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmUpdate}
                  disabled={isSaving}
                  className="press-scale inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  हाँ, YouTube पर अपडेट करें
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
