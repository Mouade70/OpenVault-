import { getJSON } from "../http";
import type { Resource } from "../types";

const API = "https://huggingface.co/api";

export type HubType = "models" | "datasets" | "spaces";
export type HubSort = "downloads" | "likes" | "lastModified" | "createdAt" | "trending";

interface HubItem {
  id: string;
  modelId?: string;
  author?: string;
  likes?: number;
  downloads?: number;
  tags?: string[];
  pipeline_tag?: string;
  library_name?: string;
  sdk?: string;
  lastModified?: string;
  createdAt?: string;
  private?: boolean;
  gated?: boolean | string;
  runtime?: {
    stage?: string;
    hardware?: { current?: string | null };
  };
}

const PIPELINE_LABELS: Record<string, string> = {
  "text-generation": "Text generation",
  "text2text-generation": "Text generation",
  "image-text-to-text": "Multimodal",
  "any-to-any": "Multimodal",
  "text-to-image": "Image generation",
  "image-to-image": "Image generation",
  "text-to-video": "Video",
  "text-to-audio": "Audio",
  "text-to-speech": "Audio",
  "automatic-speech-recognition": "Audio",
  "audio-classification": "Audio",
  "feature-extraction": "Embeddings",
  "sentence-similarity": "Embeddings",
  "text-classification": "Classification",
  "token-classification": "Classification",
  "image-classification": "Vision",
  "object-detection": "Vision",
  "image-segmentation": "Vision",
  "zero-shot-image-classification": "Vision",
  "fill-mask": "Text generation",
  summarization: "Text generation",
  translation: "Text generation",
  "question-answering": "Text generation",
};

export function pipelineLabel(tag?: string): string | undefined {
  if (!tag) return undefined;
  return PIPELINE_LABELS[tag] ?? tag.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function hubUrl(type: HubType, id: string): string {
  const base = type === "models" ? "" : type + "/";
  return `https://huggingface.co/${base}${id}`;
}

function normalize(item: HubItem, type: HubType): Resource {
  const id = item.id;
  const [ownerFromId, ...rest] = id.split("/");
  const author = item.author ?? (rest.length ? ownerFromId : undefined);
  const title = rest.length ? rest.join("/") : id;
  const isSpace = type === "spaces";
  const isDataset = type === "datasets";
  const tags = (item.tags ?? []).filter((t) => !t.includes(":")).slice(0, 8);
  const descriptor = isDataset
    ? "Dataset"
    : isSpace
      ? `${(item.sdk ?? "web").replace(/\b\w/g, (c) => c.toUpperCase())} Space`
      : item.pipeline_tag
        ? `${pipelineLabel(item.pipeline_tag)} model`
        : "Model";

  return {
    id,
    source: "huggingface",
    kind: isSpace ? "space" : isDataset ? "dataset" : "model",
    category: "huggingface",
    title,
    owner: author,
    description:
      `${descriptor}${author ? ` by ${author}` : ""}` +
      (!isSpace && !isDataset && item.library_name ? `, built with ${item.library_name}` : "") +
      ".",
    url: hubUrl(type, id),
    tags,
    downloads: item.downloads,
    likes: item.likes,
    pipeline: type === "models" ? item.pipeline_tag : undefined,
    library: type === "models" ? item.library_name : item.sdk,
    runtime: isSpace ? item.runtime?.hardware?.current ?? item.runtime?.stage : undefined,
    updated: item.lastModified,
    created: item.createdAt,
  };
}

interface ListOptions {
  search?: string;
  sort?: HubSort;
  /** Pipeline tag, e.g. "text-generation". Models only. */
  filter?: string;
  limit?: number;
  signal?: AbortSignal;
}

export async function listHub(
  type: HubType,
  options: ListOptions = {},
): Promise<Resource[]> {
  const params = new URLSearchParams({
    limit: String(options.limit ?? 24),
    full: "false",
  });
  if (options.search?.trim()) params.set("search", options.search.trim());
  if (options.sort && options.sort !== "trending") params.set("sort", options.sort);
  if (options.sort === "trending") params.set("sort", "trendingScore");
  params.set("direction", "-1");
  if (options.filter) params.set("filter", options.filter);

  const data = await getJSON<HubItem[]>(`${API}/${type}?${params}`, {
    signal: options.signal,
    ttl: 10 * 60 * 1000,
  });
  // The Hub can include private/gated entries in odd cases; never assume accessibility.
  return data
    .filter((item) => item && typeof item.id === "string" && !item.private)
    .map((item) => normalize(item, type))
    .sort((a, b) => (b.downloads ?? -1) - (a.downloads ?? -1));
}

export async function getHubItem(type: HubType, id: string, signal?: AbortSignal): Promise<Resource> {
  const item = await getJSON<HubItem>(`${API}/${type}/${id}`, { signal, ttl: 15 * 60 * 1000 });
  return normalize(item, type);
}

export const PIPELINE_FILTERS: { value: string; label: string }[] = [
  { value: "text-generation", label: "Text generation" },
  { value: "text-to-image", label: "Image generation" },
  { value: "text-to-speech", label: "Audio" },
  { value: "automatic-speech-recognition", label: "Speech recognition" },
  { value: "image-classification", label: "Vision" },
  { value: "feature-extraction", label: "Embeddings" },
  { value: "text-classification", label: "Classification" },
  { value: "image-text-to-text", label: "Multimodal" },
];
