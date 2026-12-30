import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

const ALLOWED_YT_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
]);

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY सेट नहीं है। कृपया Settings > Secrets में GEMINI_API_KEY जोड़ें।"
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function validateYouTubeUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (!ALLOWED_YT_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    parsed.protocol = "https:";
    return parsed;
  } catch {
    return null;
  }
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .trim();
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) {
    const remMins = mins % 60;
    return `${hrs}:${String(remMins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

const app = express();
app.use(express.json({ limit: "25mb" }));

// Expose boolean server-side provider availability (never expose secrets)
app.get("/api/capabilities", (_req, res) => {
  res.json({
    geminiReady: Boolean(process.env.GEMINI_API_KEY),
    openaiReady: Boolean(process.env.OPENAI_API_KEY),
  });
});

// Fetch public YouTube channel or video metadata safely via allowlisted YouTube hosts
app.post("/api/youtube-info", async (req, res) => {
  try {
    const rawUrl = typeof req.body?.url === "string" ? req.body.url : "";
    const parsed = validateYouTubeUrl(rawUrl);
    if (!parsed) {
      res.status(400).json({ error: "कृपया सही YouTube लिंक डालें।" });
      return;
    }

    const normalizedUrl = parsed.toString();
    const isVideo =
      parsed.hostname.toLowerCase() === "youtu.be" ||
      parsed.pathname.includes("/watch") ||
      parsed.pathname.includes("/shorts/");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      if (isVideo) {
        const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(normalizedUrl)}&format=json`;
        const oembedResp = await fetch(oembedUrl, { signal: controller.signal });
        if (oembedResp.ok) {
          const data = (await oembedResp.json()) as {
            title?: string;
            author_name?: string;
            author_url?: string;
            thumbnail_url?: string;
          };
          res.json({
            type: "video",
            title: data.title ?? "",
            authorName: data.author_name ?? "",
            authorUrl: data.author_url ?? "",
            thumbnailUrl: data.thumbnail_url ?? "",
            url: normalizedUrl,
          });
          return;
        }
      }

      const pageResp = await fetch(normalizedUrl, {
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; FromDevStudio/1.0)",
          "Accept-Language": "hi,en;q=0.8",
        },
      });

      if (!pageResp.ok) {
        res.status(404).json({
          error: "इस YouTube लिंक से सार्वजनिक जानकारी नहीं मिल सकी।",
        });
        return;
      }

      const html = await pageResp.text();
      const ogTitleMatch = html.match(
        /<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i
      );
      const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
      const ogDescMatch = html.match(
        /<meta\s+property=["']og:description["']\s+content=["']([^"']+)["']/i
      );
      const ogImageMatch = html.match(
        /<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i
      );

      const rawTitle = ogTitleMatch?.[1] || titleMatch?.[1] || "";
      const cleanedTitle = decodeHtmlEntities(
        rawTitle.replace(/\s*-\s*YouTube\s*$/i, "")
      );
      const cleanedDesc = decodeHtmlEntities(ogDescMatch?.[1] || "");

      res.json({
        type: isVideo ? "video" : "channel",
        title: cleanedTitle,
        description: cleanedDesc,
        thumbnailUrl: ogImageMatch?.[1] || "",
        url: normalizedUrl,
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "YouTube जानकारी लाने में समय अधिक लगा।"
        : "अभी YouTube जानकारी उपलब्ध नहीं है।";
    res.status(502).json({ error: message });
  }
});

interface IncomingFrame {
  mimeType: string;
  data: string;
  timestampSec: number;
}

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    videoSummaryHindi: {
      type: "string",
      description: "2-sentence Hindi summary of what the video is about.",
    },
    titles: {
      type: "array",
      description: "Exactly 5 high-CTR YouTube video titles strictly in Hindi (Devanagari).",
      items: {
        type: "object",
        properties: {
          text: {
            type: "string",
            description: "Catchy YouTube title strictly in Hindi Devanagari script (max 80 chars).",
          },
          angle: {
            type: "string",
            description: "Short Hindi label: जिज्ञासा, SEO, भावनात्मक, लिस्ट, or सीधा.",
          },
        },
        required: ["text", "angle"],
      },
    },
    descriptionHindi: {
      type: "string",
      description:
        "Complete SEO-optimized YouTube description strictly in Hindi (Devanagari). Include a strong opening hook, bullet points, chapters/timestamps if duration is given, a Subscribe CTA with the exact channel link, and 5-8 hashtags.",
    },
    tagsHindi: {
      type: "array",
      description: "12 to 15 relevant YouTube SEO tags primarily in Hindi Devanagari and searched Hinglish terms.",
      items: { type: "string" },
    },
    pinnedCommentHindi: {
      type: "string",
      description: "One engaging pinned comment question strictly in Hindi.",
    },
    thumbnail: {
      type: "object",
      properties: {
        headline: {
          type: "string",
          description: "Ultra-punchy 2 to 4 words strictly in Hindi Devanagari for bold thumbnail text.",
        },
        subheadline: {
          type: "string",
          description: "Short supporting line of 3 to 6 words strictly in Hindi Devanagari.",
        },
        kicker: {
          type: "string",
          description: "Optional 1 to 2 word Hindi label like 'पूरा सच', 'नया वीडियो', 'जरूर देखें'.",
        },
        recommendedBackdrop: {
          type: "string",
          description: "One of: video-frame, tech, vlog, news, edu.",
        },
        accentColor: {
          type: "string",
          description: "One vibrant hex color: #FACC15, #EF4444, #22C55E, #38BDF8, or #FB923C.",
        },
        layout: {
          type: "string",
          description: "One of: left-bold, bottom-band, center-drama.",
        },
        visualTipHindi: {
          type: "string",
          description: "One short practical Hindi tip to improve thumbnail CTR.",
        },
        imagePromptEnglish: {
          type: "string",
          description: "Clean English prompt for generating a text-free 16:9 YouTube thumbnail background image matching this video topic.",
        },
      },
      required: [
        "headline",
        "subheadline",
        "kicker",
        "recommendedBackdrop",
        "accentColor",
        "layout",
        "visualTipHindi",
        "imagePromptEnglish",
      ],
    },
    performanceChecklist: {
      type: "object",
      description: "Practical Hindi review of how this video will perform on YouTube and what to improve.",
      properties: {
        overallVerdictHindi: {
          type: "string",
          description: "2 crisp Hindi sentences explaining how well this video will perform and who will watch it.",
        },
        strengths: {
          type: "array",
          description: "3 to 4 short Hindi bullet points highlighting what works well.",
          items: { type: "string" },
        },
        issuesAndFixes: {
          type: "array",
          description: "3 to 4 potential weaknesses/issues and concrete Hindi fixes.",
          items: {
            type: "object",
            properties: {
              issue: { type: "string", description: "What could hurt views/retention (in Hindi)." },
              fix: { type: "string", description: "Exact actionable fix in Hindi." },
              priority: {
                type: "string",
                description: "Strictly one of: उच्च, मध्यम, सामान्य.",
              },
            },
            required: ["issue", "fix", "priority"],
          },
        },
        checklist: {
          type: "array",
          description: "Exactly 6 practical checklist items covering Hook, Visual Quality, Pacing, Title/Thumbnail Fit, Audience Engagement/CTA, and SEO.",
          items: {
            type: "object",
            properties: {
              label: { type: "string", description: "Short Hindi check name." },
              status: { type: "string", description: "Strictly 'pass' or 'warn'." },
              note: { type: "string", description: "Short 1-sentence Hindi explanation." },
            },
            required: ["label", "status", "note"],
          },
        },
      },
      required: ["overallVerdictHindi", "strengths", "issuesAndFixes", "checklist"],
    },
  },
  required: [
    "videoSummaryHindi",
    "titles",
    "descriptionHindi",
    "tagsHindi",
    "pinnedCommentHindi",
    "thumbnail",
    "performanceChecklist",
  ],
};

app.post("/api/generate", async (req, res) => {
  try {
    const body = req.body ?? {};
    const channelUrl =
      typeof body.channelUrl === "string"
        ? body.channelUrl.trim().slice(0, 300)
        : "https://www.youtube.com/channel/UCaQSYYdqNCXk62Qe9WD_L0g";
    const channelName =
      typeof body.channelName === "string" ? body.channelName.trim().slice(0, 120) : "";
    const topicText =
      typeof body.topicText === "string" ? body.topicText.trim().slice(0, 4000) : "";
    const extraNotes =
      typeof body.extraNotes === "string" ? body.extraNotes.trim().slice(0, 1500) : "";
    const videoUrl =
      typeof body.videoUrl === "string" ? body.videoUrl.trim().slice(0, 300) : "";
    const videoTitleHint =
      typeof body.videoTitleHint === "string"
        ? body.videoTitleHint.trim().slice(0, 300)
        : "";
    const fileName =
      typeof body.fileName === "string" ? body.fileName.trim().slice(0, 200) : "";
    const format = body.format === "shorts" ? "shorts" : "long";
    const tone =
      typeof body.tone === "string" ? body.tone.trim().slice(0, 60) : "engaging";
    const durationSec =
      typeof body.durationSec === "number" && Number.isFinite(body.durationSec)
        ? Math.max(0, body.durationSec)
        : 0;

    const rawFrames = Array.isArray(body.frames) ? body.frames : [];
    const frames: IncomingFrame[] = rawFrames
      .slice(0, 6)
      .filter(
        (f: unknown): f is IncomingFrame =>
          typeof f === "object" &&
          f !== null &&
          typeof (f as IncomingFrame).data === "string" &&
          typeof (f as IncomingFrame).mimeType === "string" &&
          (f as IncomingFrame).mimeType.startsWith("image/")
      )
      .map((f: IncomingFrame) => ({
        mimeType: f.mimeType,
        data: f.data,
        timestampSec:
          typeof f.timestampSec === "number" && Number.isFinite(f.timestampSec)
            ? f.timestampSec
            : 0,
      }));

    if (frames.length === 0 && !topicText && !videoTitleHint && !extraNotes && !videoUrl) {
      res.status(400).json({
        error: "पहले वीडियो अपलोड करें या वीडियो का विषय/लिंक लिखें।",
      });
      return;
    }

    const ai = getAiClient();

    const toneInstructions: Record<string, string> = {
      engaging: "High-energy, curiosity-driven, relatable Indian YouTube creator voice.",
      educational: "Clear, authoritative, trustworthy teacher/explainer Hindi tone.",
      dramatic: "Bold, newsroom/documentary high-impact Hindi storytelling tone.",
      warm: "Friendly, authentic, conversational vlog-style Hindi tone.",
    };

    const systemInstruction = [
      "You are an expert Indian YouTube Growth Strategist, Video Auditor, and Hindi Copywriter.",
      "CRITICAL RULE: Every visible output field (summary, titles, description, pinned comment, thumbnail text, visualTipHindi, performanceChecklist) MUST be written strictly in natural, idiomatic HINDI using Devanagari script (देवनागरी), except imagePromptEnglish which must be in English for an image generator (and must explicitly say 'no text, no logos, no watermarks').",
      "For tagsHindi, prefer Hindi Devanagari plus popular searched Hinglish terms.",
      "Keep thumbnail headline VERY short (2–4 strong words).",
      "For performanceChecklist, be genuinely honest and constructive about what works well and what might hurt retention/CTR so the creator can actually improve the video before or after publishing.",
      `Embed the exact YouTube channel URL inside descriptionHindi: ${channelUrl}`,
    ].join("\n");

    const promptParts: string[] = [
      `Video Format: ${format === "shorts" ? "YouTube Shorts (vertical 9:16)" : "Long-form YouTube Video (16:9)"}`,
      `Desired Tone: ${toneInstructions[tone] || toneInstructions.engaging}`,
      `Channel URL: ${channelUrl}`,
    ];
    if (channelName) promptParts.push(`Channel Name: ${channelName}`);
    if (fileName) promptParts.push(`Uploaded File Name: ${fileName}`);
    if (durationSec > 0) {
      promptParts.push(
        `Video Duration: ${formatDuration(durationSec)} (${Math.round(durationSec)} seconds)`
      );
    }
    if (videoUrl) promptParts.push(`YouTube Video URL: ${videoUrl}`);
    if (videoTitleHint) promptParts.push(`Video Title Context: ${videoTitleHint}`);
    if (topicText) promptParts.push(`User Topic / Script / Notes:\n${topicText}`);
    if (extraNotes) promptParts.push(`Additional Creator Instructions:\n${extraNotes}`);

    if (frames.length > 0) {
      const timestamps = frames
        .map((f, i) => `Frame ${i + 1} at ${formatDuration(f.timestampSec)}`)
        .join(", ");
      promptParts.push(
        `Analyze the attached ${frames.length} video keyframes (${timestamps}). Produce the Hindi titles, description, SEO tags, thumbnail concept, and honest video performance/improvement checklist strictly from these frames and notes.`
      );
    } else {
      promptParts.push(
        "No video frames were attached. Base the Hindi package and performance checklist on the topic, URL, and notes above."
      );
    }

    const inputBlocks: Array<
      | { type: "image"; mime_type: string; data: string }
      | { type: "text"; text: string }
    > = [];

    for (const frame of frames) {
      inputBlocks.push({
        type: "image",
        mime_type: frame.mimeType,
        data: frame.data,
      });
    }
    inputBlocks.push({
      type: "text",
      text: promptParts.join("\n"),
    });

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: systemInstruction,
      input: inputBlocks,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: RESPONSE_SCHEMA,
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: "Gemini से जवाब नहीं मिला। कृपया दोबारा प्रयास करें।" });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({ error: "हिंदी जवाब पढ़ने में समस्या आई। कृपया फिर से बनाएँ।" });
      return;
    }

    res.json({ result: parsed });
  } catch (err: unknown) {
    console.error("Error in /api/generate:", err);
    const rawMsg = err instanceof Error ? err.message : "सर्वर में त्रुटि आई।";
    const status =
      rawMsg.includes("GEMINI_API_KEY") || rawMsg.includes("API_KEY_INVALID")
        ? 400
        : rawMsg.includes("RESOURCE_EXHAUSTED") || rawMsg.includes("429")
          ? 429
          : 500;
    res.status(status).json({ error: rawMsg });
  }
});

// Server-side AI Thumbnail generation via OpenAI (ChatGPT) API key from Secrets
app.post("/api/generate-thumbnail", async (req, res) => {
  try {
    const openAiKey = process.env.OPENAI_API_KEY;
    if (!openAiKey) {
      res.status(400).json({
        error:
          "OpenAI (ChatGPT) इमेज जनरेशन के लिए Settings > Secrets में OPENAI_API_KEY जोड़ें। अभी आप वीडियो फ़्रेम या स्टूडियो बैकड्रॉप से थंबनेल बना सकते हैं।",
      });
      return;
    }

    const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    if (!rawPrompt) {
      res.status(400).json({ error: "कृपया थंबनेल बैकग्राउंड के लिए विवरण लिखें।" });
      return;
    }

    const safePrompt = `${rawPrompt.slice(0, 900)}. Cinematic 16:9 YouTube thumbnail background photo, clean negative space on the left for bold headline overlay, dramatic lighting, ultra sharp, no text, no letters, no logos, no watermarks.`;

    const resp = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-image-1",
        prompt: safePrompt,
        size: "1536x1024",
        quality: "medium",
      }),
    });

    const data = (await resp.json()) as {
      data?: Array<{ b64_json?: string; url?: string }>;
      error?: { message?: string };
    };

    if (!resp.ok) {
      res.status(resp.status >= 400 && resp.status < 600 ? resp.status : 502).json({
        error: data?.error?.message || "OpenAI से इमेज जनरेट नहीं हो सकी।",
      });
      return;
    }

    const first = data?.data?.[0];
    if (first?.b64_json) {
      res.json({ dataUrl: `data:image/png;base64,${first.b64_json}` });
      return;
    }
    res.status(502).json({ error: "OpenAI ने इमेज डेटा नहीं लौटाया।" });
  } catch (err) {
    console.error("Error in /api/generate-thumbnail:", err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "थंबनेल बनाने में त्रुटि आई।",
    });
  }
});

// Optimize / auto-improve an existing YouTube video's metadata using real stats + Gemini
app.post("/api/improve-video", async (req, res) => {
  try {
    const body = req.body ?? {};
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
    const description =
      typeof body.description === "string" ? body.description.trim().slice(0, 3000) : "";
    const viewCount = Number(body.viewCount) || 0;
    const likeCount = Number(body.likeCount) || 0;
    const commentCount = Number(body.commentCount) || 0;
    const channelUrl =
      typeof body.channelUrl === "string" ? body.channelUrl.trim().slice(0, 300) : "";

    if (!title) {
      res.status(400).json({ error: "वीडियो का मौजूदा टाइटल आवश्यक है।" });
      return;
    }

    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction:
        "You are an expert Indian YouTube optimization strategist. Improve the video's title, description, and SEO tags strictly in natural Hindi (Devanagari). Give honest feedback based on its real views, likes, and comments.",
      input: [
        `Current Title: ${title}`,
        `Current Description: ${description || "(empty)"}`,
        `Current Real Stats: ${viewCount} views, ${likeCount} likes, ${commentCount} comments`,
        channelUrl ? `Channel URL: ${channelUrl}` : "",
        "Rewrite a sharper, higher-CTR Hindi title, an SEO-optimized Hindi description keeping the channel URL, 10–14 Hindi/Hinglish tags, and 2–3 short Hindi notes on what was improved.",
      ]
        .filter(Boolean)
        .join("\n"),
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            improvedTitle: { type: "string" },
            improvedDescription: { type: "string" },
            improvedTags: { type: "array", items: { type: "string" } },
            reasonHindi: { type: "string" },
          },
          required: ["improvedTitle", "improvedDescription", "improvedTags", "reasonHindi"],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: "Gemini से सुधार सुझाव नहीं मिला।" });
      return;
    }
    res.json({ result: JSON.parse(rawText) });
  } catch (err) {
    console.error("Error in /api/improve-video:", err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "वीडियो सुधार सुझाव तैयार नहीं हो सका।",
    });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`From Dev Studio running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
