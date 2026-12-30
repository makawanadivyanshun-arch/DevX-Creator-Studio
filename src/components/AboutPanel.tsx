import { useState } from "react";
import { Check, ExternalLink, Globe, Mail, Pencil, Save, X } from "lucide-react";
import type { StudioAboutProfile } from "../types";

interface AboutPanelProps {
  profile: StudioAboutProfile;
  onSave: (next: StudioAboutProfile) => void;
  capabilities: { geminiReady: boolean; openaiReady: boolean };
}

interface SocialRow {
  key: keyof Pick<
    StudioAboutProfile,
    "website" | "youtube" | "instagram" | "facebook" | "telegram" | "github" | "twitter" | "email"
  >;
  label: string;
  placeholder: string;
  isEmail?: boolean;
}

const SOCIAL_FIELDS: SocialRow[] = [
  { key: "website", label: "From Dev Studio वेबसाइट", placeholder: "https://..." },
  { key: "youtube", label: "YouTube चैनल", placeholder: "https://youtube.com/@..." },
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/..." },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/..." },
  { key: "telegram", label: "Telegram", placeholder: "https://t.me/..." },
  { key: "github", label: "GitHub", placeholder: "https://github.com/..." },
  { key: "twitter", label: "X / Twitter", placeholder: "https://x.com/..." },
  { key: "email", label: "संपर्क ईमेल", placeholder: "you@example.com", isEmail: true },
];

export function AboutPanel({ profile, onSave, capabilities }: AboutPanelProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StudioAboutProfile>(profile);

  const handleOpenEdit = () => {
    setDraft(profile);
    setEditing(true);
  };

  const handleSave = () => {
    onSave({
      ...draft,
      brandTitle: draft.brandTitle.trim() || "From Dev Studio",
    });
    setEditing(false);
  };

  const activeLinks = SOCIAL_FIELDS.filter((f) => Boolean(profile[f.key]?.trim()));

  return (
    <section className="animate-view-enter mx-auto max-w-4xl space-y-6">
      {/* From Dev Studio Hero Card */}
      <div className="rounded-xl border border-[#E4E6EB] bg-white p-6 lg:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECEEF2] pb-6">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-extrabold tracking-tight text-[#111318] sm:text-4xl [text-wrap:balance]">
              {profile.brandTitle || "From Dev Studio"}
            </h1>
            <p className="mt-2 text-base font-medium text-[#4B5563]">
              {profile.tagline}
            </p>
          </div>
          {!editing ? (
            <button
              type="button"
              onClick={handleOpenEdit}
              className="press-scale inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E4E6EB] px-3.5 py-2 text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6]"
            >
              <Pencil className="h-3.5 w-3.5" />
              लिंक्स बदलें
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="press-scale inline-flex items-center gap-1 rounded-lg border border-[#E4E6EB] px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6]"
              >
                <X className="h-3.5 w-3.5" />
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="press-scale inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C]"
              >
                <Save className="h-3.5 w-3.5" />
                सेव करें
              </button>
            </div>
          )}
        </div>

        {!editing ? (
          <>
            <p className="mt-6 max-w-3xl text-sm leading-7 text-[#374151]">
              {profile.bio}
            </p>

            {/* Social Media Links */}
            <div className="mt-8 border-t border-[#ECEEF2] pt-6">
              <h2 className="mb-4 text-sm font-bold text-[#111318]">
                सोशल मीडिया और संपर्क लिंक
              </h2>

              {activeLinks.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {activeLinks.map((item, idx) => {
                    const value = profile[item.key].trim();
                    const href = item.isEmail
                      ? `mailto:${value}`
                      : value.startsWith("http")
                        ? value
                        : `https://${value}`;
                    return (
                      <a
                        key={item.key}
                        href={href}
                        target={item.isEmail ? undefined : "_blank"}
                        rel={item.isEmail ? undefined : "noopener noreferrer"}
                        style={{ animationDelay: `${idx * 55}ms` }}
                        className="animate-item-reveal hover-lift flex items-center justify-between gap-3 rounded-lg border border-[#E4E6EB] bg-[#FAFBFD] px-4 py-3 text-left transition-colors hover:border-[#DC2626]/50"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#111318]">
                            {item.label}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[11px] text-[#6B7280]">
                            {value}
                          </div>
                        </div>
                        {item.isEmail ? (
                          <Mail className="h-4 w-4 shrink-0 text-[#6B7280]" />
                        ) : item.key === "website" ? (
                          <Globe className="h-4 w-4 shrink-0 text-[#6B7280]" />
                        ) : (
                          <ExternalLink className="h-4 w-4 shrink-0 text-[#6B7280]" />
                        )}
                      </a>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#6B7280]">
                  “लिंक्स बदलें” दबाकर अपने Instagram, X/Twitter, Telegram और वेबसाइट
                  लिंक जोड़ें।
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="mt-6 flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  स्टूडियो नाम
                </label>
                <input
                  type="text"
                  value={draft.brandTitle}
                  onChange={(e) => setDraft({ ...draft, brandTitle: e.target.value })}
                  className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-sm text-[#111318] focus:border-[#DC2626] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  टैगलाइन
                </label>
                <input
                  type="text"
                  value={draft.tagline}
                  onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                  className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-sm text-[#111318] focus:border-[#DC2626] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                परिचय (Bio)
              </label>
              <textarea
                rows={3}
                value={draft.bio}
                onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                className="w-full resize-y rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-sm text-[#111318] focus:border-[#DC2626] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[#ECEEF2] pt-4 sm:grid-cols-2">
              {SOCIAL_FIELDS.map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-xs font-medium text-[#374151]">
                    {field.label}
                  </label>
                  <input
                    type={field.isEmail ? "email" : "url"}
                    value={draft[field.key]}
                    placeholder={field.placeholder}
                    onChange={(e) =>
                      setDraft({ ...draft, [field.key]: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 font-mono text-xs text-[#111318] placeholder:text-[#9CA3AF] focus:border-[#DC2626] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Connected AI Engines (Server-side Secrets Info — no key input UI) */}
      <div className="rounded-xl border border-[#E4E6EB] bg-white p-6">
        <h2 className="text-sm font-bold text-[#111318]">
          सर्वर-साइड AI इंजन (सिंगल सीक्रेट्स सेटअप)
        </h2>
        <p className="mt-1 text-xs text-[#6B7280]">
          सुरक्षा के लिए API कीज़ को कभी ब्राउज़र में नहीं डाला जाता। उन्हें AI Studio के{" "}
          <span className="font-semibold text-[#111318]">Settings → Secrets</span> पैनल
          में सेट किया जाता है।
        </p>

        <div className="mt-4 divide-y divide-[#ECEEF2] rounded-lg border border-[#E4E6EB]">
          <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
            <div>
              <div className="font-semibold text-[#111318]">Gemini AI</div>
              <div className="text-xs text-[#6B7280]">
                वीडियो फ़्रेम समझना, हिंदी टाइटल, डिस्क्रिप्शन और सुधार सूची
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#374151]">
              {capabilities.geminiReady ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  चालू है
                </>
              ) : (
                <span className="text-amber-700">GEMINI_API_KEY आवश्यक</span>
              )}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
            <div>
              <div className="font-semibold text-[#111318]">
                OpenAI (ChatGPT) इमेज थंबनेल
              </div>
              <div className="text-xs text-[#6B7280]">
                कस्टम 16:9 AI थंबनेल बैकग्राउंड जनरेशन के लिए वैकल्पिक
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#374151]">
              {capabilities.openaiReady ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  चालू है
                </>
              ) : (
                <span className="text-[#6B7280]">वैकल्पिक (OPENAI_API_KEY)</span>
              )}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
