import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { STUDIO_BACKDROPS, type ThumbnailSettings } from "../types";
import { loadImageElement } from "../utils/videoFrames";

export interface ThumbnailCanvasHandle {
  toDataUrl: (mimeType?: "image/png" | "image/jpeg", quality?: number) => string | null;
  download: (format: "png" | "jpg", filenameBase?: string) => void;
  copyToClipboard: () => Promise<boolean>;
}

interface ThumbnailCanvasProps {
  settings: ThumbnailSettings;
  videoFrameUrl: string | null;
  customImageUrl: string | null;
  channelName: string;
  className?: string;
}

const CANVAS_W = 1280;
const CANVAS_H = 720;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(250, 204, 21, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const cleaned = text.trim().replace(/\s+/g, " ");
  if (!cleaned) return [];
  const words = cleaned.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }

  const consumedWords = lines.join(" ").split(" ").filter(Boolean).length;
  const remaining = words.slice(consumedWords).join(" ");
  if (remaining) {
    lines.push(remaining);
  } else if (current && lines.length < maxLines) {
    lines.push(current);
  }

  return lines.slice(0, maxLines);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const canvasRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > canvasRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = (w - drawW) / 2;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetY = (h - drawH) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}

export const ThumbnailCanvas = forwardRef<ThumbnailCanvasHandle, ThumbnailCanvasProps>(
  function ThumbnailCanvas(
    { settings, videoFrameUrl, customImageUrl, channelName, className = "" },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [renderError, setRenderError] = useState(false);

    useImperativeHandle(ref, () => ({
      toDataUrl(mimeType = "image/png", quality = 0.94) {
        if (!canvasRef.current) return null;
        try {
          return canvasRef.current.toDataURL(mimeType, quality);
        } catch {
          return null;
        }
      },
      download(format: "png" | "jpg", filenameBase = "hinditube-thumbnail") {
        if (!canvasRef.current) return;
        const mime = format === "jpg" ? "image/jpeg" : "image/png";
        const dataUrl = canvasRef.current.toDataURL(mime, format === "jpg" ? 0.93 : 1);
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = `${filenameBase}.${format}`;
        link.click();
      },
      async copyToClipboard() {
        if (!canvasRef.current || !navigator.clipboard || typeof ClipboardItem === "undefined") {
          return false;
        }
        return new Promise<boolean>((resolve) => {
          canvasRef.current?.toBlob(async (blob) => {
            if (!blob) {
              resolve(false);
              return;
            }
            try {
              await navigator.clipboard.write([
                new ClipboardItem({ "image/png": blob }),
              ]);
              resolve(true);
            } catch {
              resolve(false);
            }
          }, "image/png");
        });
      },
    }));

    useEffect(() => {
      let cancelled = false;

      async function render() {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        if (document.fonts?.ready) {
          try {
            await document.fonts.ready;
          } catch {
            // Continue rendering
          }
        }
        if (cancelled) return;

        let imgSrc: string | null = null;
        if (settings.backdrop === "video-frame" && videoFrameUrl) {
          imgSrc = videoFrameUrl;
        } else if (settings.backdrop === "custom" && customImageUrl) {
          imgSrc = customImageUrl;
        } else {
          const found =
            STUDIO_BACKDROPS.find((b) => b.id === settings.backdrop) || STUDIO_BACKDROPS[0];
          imgSrc = found.src;
        }

        const baseGrad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
        baseGrad.addColorStop(0, "#0F1218");
        baseGrad.addColorStop(0.55, "#171C26");
        baseGrad.addColorStop(1, "#26161B");
        ctx.fillStyle = baseGrad;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        if (imgSrc) {
          try {
            const img = await loadImageElement(imgSrc);
            if (cancelled) return;
            ctx.save();
            const contrastPct = Math.max(85, Math.min(135, settings.contrastBoost));
            const satPct = Math.round(100 + (contrastPct - 100) * 1.15);
            ctx.filter = `contrast(${contrastPct}%) saturate(${satPct}%)`;
            drawCoverImage(ctx, img, CANVAS_W, CANVAS_H);
            ctx.restore();
            setRenderError(false);
          } catch {
            setRenderError(true);
          }
        }

        // Directional contrast scrim
        const scrim = Math.max(0, Math.min(90, settings.scrimOpacity)) / 100;
        ctx.save();
        if (settings.layout === "left-bold") {
          const grad = ctx.createLinearGradient(0, 0, CANVAS_W * 0.85, 0);
          grad.addColorStop(0, `rgba(9, 11, 16, ${Math.min(0.95, scrim + 0.32)})`);
          grad.addColorStop(0.52, `rgba(9, 11, 16, ${Math.min(0.86, scrim + 0.14)})`);
          grad.addColorStop(1, `rgba(9, 11, 16, ${Math.max(0.08, scrim * 0.25)})`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        } else if (settings.layout === "bottom-band") {
          const grad = ctx.createLinearGradient(0, CANVAS_H * 0.24, 0, CANVAS_H);
          grad.addColorStop(0, `rgba(9, 11, 16, ${Math.max(0.06, scrim * 0.2)})`);
          grad.addColorStop(0.55, `rgba(9, 11, 16, ${Math.min(0.88, scrim + 0.16)})`);
          grad.addColorStop(1, `rgba(9, 11, 16, ${Math.min(0.96, scrim + 0.36)})`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        } else {
          const radial = ctx.createRadialGradient(
            CANVAS_W / 2,
            CANVAS_H / 2,
            CANVAS_W * 0.08,
            CANVAS_W / 2,
            CANVAS_H / 2,
            CANVAS_W * 0.72
          );
          radial.addColorStop(0, `rgba(9, 11, 16, ${Math.min(0.85, scrim + 0.22)})`);
          radial.addColorStop(1, `rgba(9, 11, 16, ${Math.min(0.95, scrim + 0.34)})`);
          ctx.fillStyle = radial;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        }
        ctx.restore();

        // Optional cinematic spotlight glow matching accent color
        if (settings.showGlow) {
          ctx.save();
          const gx = settings.layout === "left-bold" ? CANVAS_W * 0.18 : CANVAS_W * 0.5;
          const gy = settings.layout === "bottom-band" ? CANVAS_H * 0.85 : CANVAS_H * 0.45;
          const glow = ctx.createRadialGradient(gx, gy, 30, gx, gy, 540);
          glow.addColorStop(0, hexToRgba(settings.accentColor, 0.24));
          glow.addColorStop(0.55, hexToRgba(settings.accentColor, 0.08));
          glow.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = glow;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          ctx.restore();
        }

        // Optional sharp studio frame border
        if (settings.showBorderFrame) {
          ctx.save();
          ctx.strokeStyle = hexToRgba(settings.accentColor, 0.85);
          ctx.lineWidth = 10;
          ctx.strokeRect(5, 5, CANVAS_W - 10, CANVAS_H - 10);
          ctx.restore();
        } else {
          ctx.fillStyle = settings.accentColor;
          ctx.fillRect(0, CANVAS_H - 10, CANVAS_W, 10);
        }

        const scaleFactor = settings.headlineScale / 100;
        const isTeko = settings.font === "teko";
        const headlineFontFamily = isTeko
          ? '"Teko", "Noto Sans Devanagari", sans-serif'
          : '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
        const bodyFontFamily = '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';

        const headlineSize = Math.round((isTeko ? 128 : 94) * scaleFactor);
        const lineHeight = Math.round(headlineSize * (isTeko ? 0.94 : 1.18));
        const subSize = Math.round(36 * Math.min(1.2, Math.max(0.82, scaleFactor)));

        ctx.textBaseline = "top";

        if (settings.layout === "left-bold") {
          const padX = 72;
          const maxTextW = CANVAS_W * 0.63;

          ctx.font = `${isTeko ? 700 : 800} ${headlineSize}px ${headlineFontFamily}`;
          const headlineLines = wrapTextLines(ctx, settings.headline, maxTextW, 3);
          ctx.font = `600 ${subSize}px ${bodyFontFamily}`;
          const subLines = wrapTextLines(ctx, settings.subheadline, maxTextW, 2);

          const kickerH = settings.kicker.trim() ? 52 : 0;
          const kickerGap = kickerH ? 24 : 0;
          const headlineH = headlineLines.length * lineHeight;
          const subGap = subLines.length ? 22 : 0;
          const subH = subLines.length * Math.round(subSize * 1.32);

          const totalH = kickerH + kickerGap + headlineH + subGap + subH;
          let cursorY = Math.max(66, Math.round((CANVAS_H - totalH) / 2 - 8));

          if (settings.kicker.trim()) {
            ctx.font = `700 28px ${bodyFontFamily}`;
            const kickerText = settings.kicker.trim();
            const kw = ctx.measureText(kickerText).width;
            drawRoundedRect(ctx, padX, cursorY, kw + 38, kickerH, 6);
            ctx.fillStyle = settings.accentColor;
            ctx.fill();

            ctx.fillStyle = isLightHex(settings.accentColor) ? "#111318" : "#FFFFFF";
            ctx.textAlign = "left";
            ctx.fillText(kickerText, padX + 19, cursorY + 10);
            cursorY += kickerH + kickerGap;
          }

          ctx.font = `${isTeko ? 700 : 800} ${headlineSize}px ${headlineFontFamily}`;
          ctx.textAlign = "left";
          headlineLines.forEach((line, idx) => {
            ctx.save();
            ctx.shadowColor = "rgba(0,0,0,0.72)";
            ctx.shadowBlur = 20;
            ctx.shadowOffsetY = 6;
            ctx.lineWidth = Math.max(6, Math.round(headlineSize * 0.085));
            ctx.strokeStyle = "rgba(10,12,16,0.94)";
            ctx.lineJoin = "round";
            ctx.strokeText(line, padX, cursorY);

            ctx.fillStyle =
              headlineLines.length >= 2 && idx === headlineLines.length - 1
                ? settings.accentColor
                : settings.textColor;
            ctx.fillText(line, padX, cursorY);
            ctx.restore();
            cursorY += lineHeight;
          });

          if (subLines.length > 0) {
            cursorY += subGap;
            ctx.font = `600 ${subSize}px ${bodyFontFamily}`;
            subLines.forEach((line) => {
              ctx.save();
              ctx.shadowColor = "rgba(0,0,0,0.76)";
              ctx.shadowBlur = 12;
              ctx.shadowOffsetY = 3;
              ctx.fillStyle = "rgba(255,255,255,0.95)";
              ctx.fillText(line, padX, cursorY);
              ctx.restore();
              cursorY += Math.round(subSize * 1.32);
            });
          }
        } else if (settings.layout === "bottom-band") {
          const padX = 72;
          const maxTextW = CANVAS_W - padX * 2;
          ctx.textAlign = "left";

          const hSize = Math.round(headlineSize * 0.96);
          const hLineH = Math.round(hSize * (isTeko ? 0.92 : 1.15));
          ctx.font = `${isTeko ? 700 : 800} ${hSize}px ${headlineFontFamily}`;
          const headlineLines = wrapTextLines(ctx, settings.headline, maxTextW, 2);
          ctx.font = `600 ${subSize}px ${bodyFontFamily}`;
          const subLines = wrapTextLines(ctx, settings.subheadline, maxTextW, 1);

          const totalH =
            headlineLines.length * hLineH + (subLines.length ? Math.round(subSize * 1.35) + 14 : 0);
          let cursorY = CANVAS_H - totalH - 60;

          if (settings.kicker.trim()) {
            ctx.font = `700 28px ${bodyFontFamily}`;
            const kickerText = settings.kicker.trim();
            const kw = ctx.measureText(kickerText).width;
            drawRoundedRect(ctx, padX, 52, kw + 38, 50, 6);
            ctx.fillStyle = settings.accentColor;
            ctx.fill();
            ctx.fillStyle = isLightHex(settings.accentColor) ? "#111318" : "#FFFFFF";
            ctx.fillText(kickerText, padX + 19, 61);
          }

          ctx.font = `${isTeko ? 700 : 800} ${hSize}px ${headlineFontFamily}`;
          headlineLines.forEach((line, idx) => {
            ctx.save();
            ctx.shadowColor = "rgba(0,0,0,0.78)";
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 5;
            ctx.lineWidth = Math.max(6, Math.round(hSize * 0.085));
            ctx.strokeStyle = "rgba(10,12,16,0.94)";
            ctx.lineJoin = "round";
            ctx.strokeText(line, padX, cursorY);
            ctx.fillStyle = idx === 0 ? settings.textColor : settings.accentColor;
            ctx.fillText(line, padX, cursorY);
            ctx.restore();
            cursorY += hLineH;
          });

          if (subLines.length > 0) {
            cursorY += 12;
            ctx.font = `600 ${subSize}px ${bodyFontFamily}`;
            ctx.fillStyle = "rgba(255,255,255,0.94)";
            ctx.fillText(subLines[0], padX, cursorY);
          }
        } else {
          const maxTextW = CANVAS_W * 0.84;
          ctx.textAlign = "center";

          ctx.font = `${isTeko ? 700 : 800} ${headlineSize}px ${headlineFontFamily}`;
          const headlineLines = wrapTextLines(ctx, settings.headline, maxTextW, 2);
          ctx.font = `600 ${subSize}px ${bodyFontFamily}`;
          const subLines = wrapTextLines(ctx, settings.subheadline, maxTextW, 2);

          const kickerH = settings.kicker.trim() ? 52 : 0;
          const kickerGap = kickerH ? 26 : 0;
          const headlineH = headlineLines.length * lineHeight;
          const subGap = subLines.length ? 20 : 0;
          const subH = subLines.length * Math.round(subSize * 1.3);

          const totalH = kickerH + kickerGap + headlineH + subGap + subH;
          let cursorY = Math.max(64, Math.round((CANVAS_H - totalH) / 2 - 6));

          if (settings.kicker.trim()) {
            ctx.font = `700 28px ${bodyFontFamily}`;
            const kickerText = settings.kicker.trim();
            const kw = ctx.measureText(kickerText).width;
            const bx = (CANVAS_W - (kw + 40)) / 2;
            drawRoundedRect(ctx, bx, cursorY, kw + 40, kickerH, 6);
            ctx.fillStyle = settings.accentColor;
            ctx.fill();
            ctx.fillStyle = isLightHex(settings.accentColor) ? "#111318" : "#FFFFFF";
            ctx.fillText(kickerText, CANVAS_W / 2, cursorY + 10);
            cursorY += kickerH + kickerGap;
          }

          ctx.font = `${isTeko ? 700 : 800} ${headlineSize}px ${headlineFontFamily}`;
          headlineLines.forEach((line, idx) => {
            ctx.save();
            ctx.shadowColor = "rgba(0,0,0,0.82)";
            ctx.shadowBlur = 22;
            ctx.shadowOffsetY = 6;
            ctx.lineWidth = Math.max(7, Math.round(headlineSize * 0.088));
            ctx.strokeStyle = "rgba(10,12,16,0.94)";
            ctx.lineJoin = "round";
            ctx.strokeText(line, CANVAS_W / 2, cursorY);
            ctx.fillStyle =
              headlineLines.length >= 2 && idx === headlineLines.length - 1
                ? settings.accentColor
                : settings.textColor;
            ctx.fillText(line, CANVAS_W / 2, cursorY);
            ctx.restore();
            cursorY += lineHeight;
          });

          if (subLines.length > 0) {
            cursorY += subGap;
            ctx.font = `600 ${subSize}px ${bodyFontFamily}`;
            subLines.forEach((line) => {
              ctx.save();
              ctx.shadowColor = "rgba(0,0,0,0.78)";
              ctx.shadowBlur = 12;
              ctx.fillStyle = "rgba(255,255,255,0.95)";
              ctx.fillText(line, CANVAS_W / 2, cursorY);
              ctx.restore();
              cursorY += Math.round(subSize * 1.3);
            });
          }
        }

        // Optional channel watermark
        if (settings.showChannelMark && channelName.trim()) {
          ctx.save();
          ctx.font = `600 22px ${bodyFontFamily}`;
          ctx.textAlign = "right";
          ctx.textBaseline = "middle";
          const label = channelName.trim().slice(0, 28);
          const lw = ctx.measureText(label).width;
          drawRoundedRect(ctx, CANVAS_W - lw - 76, 36, lw + 36, 40, 6);
          ctx.fillStyle = "rgba(10, 12, 16, 0.76)";
          ctx.fill();
          ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
          ctx.fillText(label, CANVAS_W - 58, 56);
          ctx.restore();
        }
      }

      render();
      return () => {
        cancelled = true;
      };
    }, [settings, videoFrameUrl, customImageUrl, channelName]);

    const popKey = `${settings.backdrop}-${settings.layout}-${settings.font}-${settings.accentColor}-${settings.showBorderFrame}-${settings.showGlow}`;

    return (
      <div
        className={`group relative w-full aspect-video overflow-hidden rounded-lg bg-[#0F1218] transition-shadow duration-300 hover:shadow-xl ${className}`}
      >
        <div
          key={popKey}
          className="h-full w-full animate-canvas-pop"
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className={`h-full w-full block object-contain transition-transform duration-500 ${
              settings.motionPreview ? "animate-ken-burns" : "group-hover:scale-[1.015]"
            }`}
            aria-label="YouTube 16:9 हिंदी थंबनेल प्रीव्यू"
          />
        </div>
        {renderError && (
          <div className="pointer-events-none absolute bottom-3 left-3 rounded bg-black/80 px-2.5 py-1 text-xs text-white">
            बैकड्रॉप लोड नहीं हुआ — डार्क स्टूडियो बैकग्राउंड उपयोग किया गया है।
          </div>
        )}
      </div>
    );
  }
);
