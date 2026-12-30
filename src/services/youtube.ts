import type { YouTubeChannelStats, YouTubeVideoItem } from "../types";

const YT_BASE = "https://www.googleapis.com/youtube/v3";

export class YouTubeAuthError extends Error {
  constructor(message = "Google सेशन समाप्त हो गया है। कृपया दोबारा साइन इन करें।") {
    super(message);
    this.name = "YouTubeAuthError";
  }
}

async function ytFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  const resp = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });
  if (resp.status === 401) {
    throw new YouTubeAuthError();
  }
  return resp;
}

export async function fetchMyChannel(token: string): Promise<YouTubeChannelStats | null> {
  const url = `${YT_BASE}/channels?part=snippet,statistics,contentDetails&mine=true`;
  const resp = await ytFetch(url, token);
  if (!resp.ok) {
    const errBody = await resp.json().catch(() => null);
    throw new Error(
      errBody?.error?.message || "YouTube चैनल जानकारी लोड नहीं हो सकी।"
    );
  }
  const data = await resp.json();
  const item = data?.items?.[0];
  if (!item) return null;

  return {
    id: item.id,
    title: item.snippet?.title || "",
    description: item.snippet?.description || "",
    thumbnailUrl:
      item.snippet?.thumbnails?.medium?.url ||
      item.snippet?.thumbnails?.default?.url ||
      "",
    subscriberCount: String(item.statistics?.subscriberCount ?? "0"),
    viewCount: String(item.statistics?.viewCount ?? "0"),
    videoCount: String(item.statistics?.videoCount ?? "0"),
    uploadsPlaylistId: item.contentDetails?.relatedPlaylists?.uploads || "",
  };
}

export async function fetchMyVideos(
  token: string,
  uploadsPlaylistId: string,
  maxResults = 24
): Promise<YouTubeVideoItem[]> {
  if (!uploadsPlaylistId) return [];

  const listUrl = `${YT_BASE}/playlistItems?part=snippet&playlistId=${encodeURIComponent(
    uploadsPlaylistId
  )}&maxResults=${maxResults}`;
  const listResp = await ytFetch(listUrl, token);
  if (!listResp.ok) {
    const errBody = await listResp.json().catch(() => null);
    throw new Error(
      errBody?.error?.message || "चैनल के वीडियो की सूची नहीं मिल सकी।"
    );
  }
  const listData = await listResp.json();
  const ids: string[] = (listData?.items || [])
    .map((it: { snippet?: { resourceId?: { videoId?: string } } }) =>
      it.snippet?.resourceId?.videoId
    )
    .filter((id: unknown): id is string => typeof id === "string" && id.length > 0);

  if (ids.length === 0) return [];

  const videosUrl = `${YT_BASE}/videos?part=snippet,statistics,status&id=${encodeURIComponent(
    ids.join(",")
  )}`;
  const videosResp = await ytFetch(videosUrl, token);
  if (!videosResp.ok) {
    const errBody = await videosResp.json().catch(() => null);
    throw new Error(
      errBody?.error?.message || "वीडियो आँकड़े (व्यूज़ / लाइक्स) लोड नहीं हो सके।"
    );
  }
  const videosData = await videosResp.json();
  return (videosData?.items || []).map(
    (v: {
      id: string;
      snippet?: {
        title?: string;
        description?: string;
        tags?: string[];
        categoryId?: string;
        publishedAt?: string;
        thumbnails?: {
          medium?: { url?: string };
          high?: { url?: string };
          default?: { url?: string };
        };
      };
      status?: { privacyStatus?: "public" | "unlisted" | "private" };
      statistics?: {
        viewCount?: string;
        likeCount?: string;
        commentCount?: string;
      };
    }): YouTubeVideoItem => ({
      id: v.id,
      title: v.snippet?.title || "",
      description: v.snippet?.description || "",
      tags: Array.isArray(v.snippet?.tags) ? v.snippet.tags : [],
      categoryId: v.snippet?.categoryId || "22",
      publishedAt: v.snippet?.publishedAt || "",
      thumbnailUrl:
        v.snippet?.thumbnails?.medium?.url ||
        v.snippet?.thumbnails?.high?.url ||
        v.snippet?.thumbnails?.default?.url ||
        "",
      privacyStatus: v.status?.privacyStatus || "private",
      viewCount: Number(v.statistics?.viewCount ?? 0),
      likeCount: Number(v.statistics?.likeCount ?? 0),
      commentCount: Number(v.statistics?.commentCount ?? 0),
    })
  );
}

export async function updateYouTubeVideoMetadata(
  token: string,
  payload: {
    id: string;
    title: string;
    description: string;
    tags: string[];
    categoryId: string;
    privacyStatus: "public" | "unlisted" | "private";
  }
): Promise<void> {
  const url = `${YT_BASE}/videos?part=snippet,status`;
  const resp = await ytFetch(url, token, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: payload.id,
      snippet: {
        title: payload.title.slice(0, 100),
        description: payload.description.slice(0, 5000),
        tags: payload.tags.slice(0, 30),
        categoryId: payload.categoryId || "22",
      },
      status: {
        privacyStatus: payload.privacyStatus,
      },
    }),
  });
  if (!resp.ok) {
    const errBody = await resp.json().catch(() => null);
    throw new Error(
      errBody?.error?.message || "वीडियो अपडेट नहीं हो सका।"
    );
  }
}

export async function uploadThumbnailToYouTube(
  token: string,
  videoId: string,
  dataUrl: string
): Promise<void> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const url = `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(
    videoId
  )}&uploadType=media`;
  const resp = await ytFetch(url, token, {
    method: "POST",
    headers: {
      "Content-Type": blob.type || "image/png",
    },
    body: blob,
  });
  if (!resp.ok) {
    const errBody = await resp.json().catch(() => null);
    throw new Error(
      errBody?.error?.message || "थंबनेल YouTube पर सेट नहीं हो सका।"
    );
  }
}

export async function uploadVideoToYouTube(
  token: string,
  file: File,
  metadata: {
    title: string;
    description: string;
    tags: string[];
    privacyStatus: "public" | "unlisted" | "private";
  },
  onProgress?: (pct: number) => void
): Promise<string> {
  const initResp = await ytFetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    token,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(file.size),
        "X-Upload-Content-Type": file.type || "video/mp4",
      },
      body: JSON.stringify({
        snippet: {
          title: metadata.title.slice(0, 100),
          description: metadata.description.slice(0, 5000),
          tags: metadata.tags.slice(0, 30),
          categoryId: "22",
        },
        status: {
          privacyStatus: metadata.privacyStatus,
        },
      }),
    }
  );

  if (!initResp.ok) {
    const errBody = await initResp.json().catch(() => null);
    throw new Error(
      errBody?.error?.message || "YouTube अपलोड शुरू नहीं हो सका।"
    );
  }

  const uploadUrl = initResp.headers.get("Location");
  if (!uploadUrl) {
    throw new Error("YouTube ने अपलोड लोकेशन नहीं दी।");
  }

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader("Content-Type", file.type || "video/mp4");

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status === 401) {
        reject(new YouTubeAuthError());
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText);
          resolve(parsed.id || "");
        } catch {
          resolve("");
        }
      } else {
        try {
          const parsed = JSON.parse(xhr.responseText);
          reject(
            new Error(parsed?.error?.message || "वीडियो अपलोड असफल रहा।")
          );
        } catch {
          reject(new Error("वीडियो अपलोड असफल रहा।"));
        }
      }
    };

    xhr.onerror = () => reject(new Error("नेटवर्क समस्या से अपलोड रुक गया।"));
    xhr.send(file);
  });
}
