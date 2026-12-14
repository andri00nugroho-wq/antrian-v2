const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
  "www.youtu.be",
]);

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

export function getYouTubeVideoId(value: string): string | null {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      !YOUTUBE_HOSTS.has(url.hostname.toLowerCase().replace(/\.$/, "")) ||
      (url.port !== "" && url.port !== "443") ||
      url.username ||
      url.password
    ) {
      return null;
    }

    const segments = url.pathname.split("/").filter(Boolean);
    let videoId = "";
    if (url.hostname === "youtu.be" || url.hostname === "www.youtu.be") {
      videoId = segments[0] ?? "";
    } else if (url.pathname.replace(/\/$/, "") === "/watch") {
      videoId = url.searchParams.get("v") ?? "";
    } else if (segments.length >= 2 && ["embed", "shorts", "live"].includes(segments[0])) {
      videoId = segments[1];
    }

    return VIDEO_ID_PATTERN.test(videoId) ? videoId : null;
  } catch {
    return null;
  }
}

export function youtubeEmbedUrl(
  videoId: string,
  options: { autoplay?: boolean; controls?: boolean; loop?: boolean } = {},
): string {
  const { autoplay = false, controls = true, loop = false } = options;
  const params = new URLSearchParams({
    autoplay: autoplay ? "1" : "0",
    controls: controls ? "1" : "0",
    playsinline: "1",
    rel: "0",
  });
  if (autoplay) params.set("mute", "1");
  if (loop) {
    params.set("loop", "1");
    params.set("playlist", videoId);
  }
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}
