import type { ExtractedFrame } from "../types";

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins % 60).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function captureFrameFromVideo(
  video: HTMLVideoElement,
  maxWidth = 1280,
  quality = 0.85
): ExtractedFrame | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;

  const scale = Math.min(1, maxWidth / vw);
  const width = Math.round(vw * scale);
  const height = Math.round(vh * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, width, height);
  const mimeType = "image/jpeg";
  const dataUrl = canvas.toDataURL(mimeType, quality);
  const base64 = dataUrl.split(",")[1] || "";

  return {
    id: `frame-${Date.now()}-${Math.round(video.currentTime * 100)}`,
    timestampSec: video.currentTime,
    dataUrl,
    base64,
    mimeType,
  };
}

export async function extractKeyframesFromFile(
  file: File,
  count = 6
): Promise<{ durationSec: number; width: number; height: number; frames: ExtractedFrame[] }> {
  const objectUrl = URL.createObjectURL(file);

  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  video.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error("Could not load video metadata in time.")),
        12000
      );
      video.onloadedmetadata = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error("This video format could not be decoded by your browser."));
      };
    });

    const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
    const width = video.videoWidth;
    const height = video.videoHeight;

    const frames: ExtractedFrame[] = [];
    const safeCount = Math.max(1, Math.min(6, count));

    const targets: number[] = [];
    if (durationSec <= 0.5) {
      targets.push(0);
    } else {
      for (let i = 0; i < safeCount; i++) {
        // Sample between 8% and 90% so we avoid black intro/outro frames
        const ratio = safeCount === 1 ? 0.3 : 0.08 + (0.82 * i) / (safeCount - 1);
        targets.push(durationSec * ratio);
      }
    }

    for (const targetSec of targets) {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => resolve(), 3500);
        const onSeeked = () => {
          window.clearTimeout(timer);
          video.removeEventListener("seeked", onSeeked);
          resolve();
        };
        video.addEventListener("seeked", onSeeked);
        try {
          video.currentTime = targetSec;
        } catch {
          window.clearTimeout(timer);
          video.removeEventListener("seeked", onSeeked);
          resolve();
        }
      });

      const frame = captureFrameFromVideo(video, 960, 0.78);
      if (frame) {
        frames.push(frame);
      }
    }

    return { durationSec, width, height, frames };
  } finally {
    video.src = "";
    URL.revokeObjectURL(objectUrl);
  }
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image could not be loaded."));
    img.src = src;
  });
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read file."));
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}
