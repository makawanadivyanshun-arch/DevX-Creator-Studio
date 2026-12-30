import { Trash2 } from "lucide-react";
import type { HistoryEntry } from "../types";

interface HistoryPanelProps {
  entries: HistoryEntry[];
  onLoad: (entry: HistoryEntry) => void;
  onDelete: (id: string) => void;
  onStartCreate: () => void;
}

export function HistoryPanel({
  entries,
  onLoad,
  onDelete,
  onStartCreate,
}: HistoryPanelProps) {
  if (entries.length === 0) {
    return (
      <section className="animate-view-enter mx-auto max-w-2xl rounded-xl border border-[#E4E6EB] bg-white p-10 text-center">
        <h2 className="text-lg font-bold text-[#111318]">
          अभी कोई सेव किया हुआ पैकेज नहीं है
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#4B5563]">
          जब भी आप कोई हिंदी टाइटल, डिस्क्रिप्शन और थंबनेल बनाएँ, उसे यहाँ सेव
          करके बाद में कभी भी दोबारा खोल सकते हैं।
        </p>
        <button
          type="button"
          onClick={onStartCreate}
          className="press-scale mt-5 whitespace-nowrap rounded-lg bg-[#DC2626] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
        >
          पहला हिंदी पैकेज बनाएँ
        </button>
      </section>
    );
  }

  return (
    <section className="animate-view-enter mx-auto max-w-5xl rounded-xl border border-[#E4E6EB] bg-white p-5 lg:p-6">
      <div className="mb-5 flex items-center justify-between border-b border-[#ECEEF2] pb-4">
        <div>
          <h2 className="text-lg font-bold text-[#111318]">
            सेव किए गए हिंदी पैकेज
          </h2>
          <p className="text-xs text-[#6B7280] tabular-nums">
            कुल {entries.length} सेव किए गए प्रोजेक्ट
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map((entry, idx) => (
          <article
            key={entry.id}
            style={{ animationDelay: `${idx * 55}ms` }}
            className="animate-item-reveal hover-lift flex flex-col overflow-hidden rounded-lg border border-[#E4E6EB] bg-white"
          >
            <div className="aspect-video w-full overflow-hidden bg-[#0F1218]">
              {entry.previewDataUrl ? (
                <img
                  src={entry.previewDataUrl}
                  alt={entry.selectedTitle}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center px-4 text-center text-sm font-bold text-white">
                  {entry.thumbnailSettings.headline}
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-col p-4">
              <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[#111318]">
                {entry.selectedTitle}
              </h3>
              <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#6B7280]">
                <span>{entry.format === "shorts" ? "शॉर्ट्स" : "लॉन्ग"}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {new Date(entry.createdAt).toLocaleDateString("hi-IN")}
                </span>
              </div>

              <div className="mt-4 flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onLoad(entry)}
                  className="press-scale flex-1 rounded-md border border-[#E4E6EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6]"
                >
                  खोलें
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(entry.id)}
                  aria-label="पैकेज हटाएँ"
                  className="press-scale rounded-md border border-[#E4E6EB] p-1.5 text-[#6B7280] hover:border-red-200 hover:bg-red-50 hover:text-[#DC2626]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
