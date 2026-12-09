/**
 * Private, local catalog review only. Never import into the app or publish its key.
 * npx tsx tools/content_authoring/verify-youtube-metadata.ts --ids ID,ID
 * The private key stays outside the served project, mode 600; evidence has no key.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { homedir } from "node:os";

const defaultDirectory = "work/youtube-metadata-check";
const defaultKeyFile = resolve(
  homedir(),
  ".config/breakaway/youtube-review/api-key.private",
);
const args = process.argv.slice(2);
function option(name: string, fallback: string): string {
  const index = args.indexOf(name);
  if (index === -1) return fallback;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`Missing ${name} value`);
  return value;
}

async function main() {
  const ids = [...new Set(option("--ids", "ObncYq18lMw,LHBtCXuA4zI").split(","))];
  if (ids.length < 1 || ids.length > 50 || ids.some((id) => !/^[\w-]{11}$/.test(id))) {
    throw new Error("Provide 1–50 valid YouTube video IDs via --ids");
  }
  const keyFile = resolve(option("--key-file", defaultKeyFile));
  if (statSync(keyFile).mode & 0o077)
    throw new Error("Private key file must have mode 600");
  const apiKey = readFileSync(keyFile, "utf8").trim();
  if (!apiKey) throw new Error("Private key file is empty");
  const url = new URL("https://www.googleapis.com/youtube/v3/videos");
  url.searchParams.set("part", "id,status,snippet,contentDetails");
  url.searchParams.set("id", ids.join(","));
  url.searchParams.set(
    "fields",
    "kind,etag,pageInfo,items(id,snippet(title,channelId,channelTitle,publishedAt),status(embeddable,madeForKids,privacyStatus,uploadStatus),contentDetails(duration,regionRestriction,contentRating))",
  );
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "X-Goog-Api-Key": apiKey },
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw new Error(
      "YouTube metadata request failed before a response; no secrets logged",
    );
  }
  if (!response.ok) {
    // Never echo raw API errors: they can include credential/request information.
    throw new Error(
      `YouTube Data API returned HTTP ${response.status}; no evidence written`,
    );
  }
  const raw = (await response.json()) as {
    kind?: string;
    items?: {
      id: string;
      snippet?: { title?: string };
      status?: { madeForKids?: boolean; embeddable?: boolean };
      contentDetails?: { duration?: string };
    }[];
  };
  if (raw.kind !== "youtube#videoListResponse" || !Array.isArray(raw.items)) {
    throw new Error("Unexpected YouTube API response; no evidence written");
  }
  const retrievedAt = new Date();
  const expiresAt = new Date(retrievedAt.getTime() + 30 * 86400000);
  const videos = ids.map((id) => {
    const item = raw.items!.find((item) => item.id === id);
    return {
      id,
      returned: !!item,
      title: item?.snippet?.title ?? null,
      madeForKids:
        typeof item?.status?.madeForKids === "boolean" ? item.status.madeForKids : null,
      embeddable:
        typeof item?.status?.embeddable === "boolean" ? item.status.embeddable : null,
      duration: item?.contentDetails?.duration ?? null,
    };
  });
  const evidence = {
    retrievedAt: retrievedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    project: "breakaway-analysis-2026-1115",
    endpoint: "https://www.googleapis.com/youtube/v3/videos",
    part: "id,status,snippet,contentDetails",
    source: "Official YouTube Data API v3 videos.list; one batch request",
    refreshPolicy:
      "Refresh or delete cached API data within 30 days. Missing status remains unknown; never infer false.",
    documentation: {
      madeForKids:
        "https://developers.google.com/youtube/data/guides/made_for_kids_status",
      refreshPolicy:
        "https://developers.google.com/youtube/terms/developer-policies#e.-handling-youtube-data-and-content",
      quota: "https://developers.google.com/youtube/data/reference/rest/v3/videos/list",
    },
    videos,
    response: raw,
  };
  const outputFile = resolve(option("--out", `${defaultDirectory}/evidence.json`));
  if (outputFile === keyFile)
    throw new Error("Evidence output cannot overwrite the key file");
  mkdirSync(dirname(outputFile), { recursive: true });
  writeFileSync(outputFile, JSON.stringify(evidence, null, 2) + "\n");
  console.log(
    JSON.stringify(
      {
        outputFile,
        retrievedAt: evidence.retrievedAt,
        expiresAt: evidence.expiresAt,
        videos,
      },
      null,
      2,
    ),
  );
  if (
    videos.some(
      (video) =>
        !video.returned || video.madeForKids === null || video.embeddable === null,
    )
  ) {
    process.exitCode = 2;
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "YouTube metadata review failed",
  );
  process.exitCode = 1;
});
