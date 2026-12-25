export type Source =
  | "github"
  | "huggingface"
  | "curated"
  | "flathub"
  | "fdroid"
  | "itch"
  | "freetogame"
  | "cheapshark"
  | "winget"
  | "homebrew"
  | "steam"
  | "playstation"
  | "gog"
  | "apple"
  | "ps4"
  | "ps5";

export type Kind =
  | "repo"
  | "model"
  | "dataset"
  | "space"
  | "prompt"
  | "skill"
  | "agent"
  | "mcp"
  | "tool"
  | "app"
  | "game"
  | "script"
  | "resource";

export type CategoryId =
  | "prompts"
  | "skills"
  | "tools"
  | "ai"
  | "hacking"
  | "scripts"
  | "apps"
  | "opensource"
  | "huggingface"
  | "developers"
  | "games"
  | "ps4"
  | "ps5";

export type Platform = "windows" | "macos" | "linux" | "android" | "ios" | "web" | "self-hosted" | "ps4" | "ps5";

/** One normalized record. Every provider (JSON, GitHub, Hugging Face) produces this shape. */
export interface Resource {
  /** Unique inside its source. */
  id: string;
  source: Source;
  kind: Kind;
  category: CategoryId;
  title: string;
  owner?: string;
  description: string;
  url: string;
  tags: string[];
  homepage?: string;
  license?: string;
  language?: string;
  stars?: number;
  /** Stars gained between two committed snapshots (never extrapolated). */
  starsDelta?: number;
  forks?: number;
  issues?: number;
  downloads?: number;
  likes?: number;
  /** ISO date of the last upstream change. */
  updated?: string;
  created?: string;
  /** Hugging Face pipeline tag. */
  pipeline?: string;
  /** Hugging Face library or Space SDK. */
  library?: string;
  /** Space hardware/runtime, when the Hub reports it. */
  runtime?: string;
  /** Hand-picked entry: no live metrics are claimed. */
  curated?: boolean;
  /** Prompt text. Plain text only, rendered in a <pre> — never as HTML. */
  text?: string;
  /** Repository archived upstream (shown as a health warning). */
  archived?: boolean;
  /** App Store: supported platforms, curated from the official download page. */
  platforms?: Platform[];
  /** App Store: grouping ids (design, video, dev, productivity, security, utility, ai, audio). */
  store?: string[];
  /** App Store: "owner/name" when the project is hosted on GitHub. */
  repo?: string;
  /** Games: icon/cover URL published by the source (Flathub, F-Droid, PlayStation Store, App Store, GOG, …). */
  icon?: string;
  /** Games: screenshot URLs published by the source. */
  screenshots?: string[];
  /** Games: direct package link (.flatpakref / APK) on the source server. */
  download?: string;
  /** Games: installs last month as reported by Flathub (never estimated). */
  installs?: number;
  /** Games/deals: current price in USD as reported by the source (0 = free). PlayStation prices are US-store USD. */
  price?: number;
  /** Deals: regular (pre-sale) price in USD as reported by CheapShark. */
  normalPrice?: number;
  /** Deals: discount percentage (0-100) as reported by CheapShark. */
  savings?: number;
  /** Deals: CheapShark deal rating (0-10), when reported. */
  dealRating?: number;
  /** Deals: store selling at this price (e.g. "Steam"), as named by CheapShark. */
  storeName?: string;
  /** Games: genre as labelled by the source (itch.io / FreeToGame). */
  genre?: string;
  /** Install command published by the package source (brew / winget). */
  install?: string;
  /** Package version as reported by the source. */
  version?: string;
  /** Games: story / overview text published by the source. */
  story?: string;
  /** Games: system requirements text published by the source. */
  requirements?: string | { os?: string; processor?: string; memory?: string; graphics?: string; storage?: string };
  /** Games: rating score as reported by the source (scale in ratingText). */
  rating?: number;
  /** Games: human rating label, e.g. "Very Positive" or "Metacritic 89". */
  ratingText?: string;
  /** Games: number of ratings/recommendations behind the score. */
  ratingCount?: number;
  /** Games: Metascore when the source reports one. */
  metacritic?: number;
  /** PS4/PS5 homebrew: supported firmware range, e.g. "9.00" or "5.05-11.00", or "varies"/"any". */
  firmware?: string;
  /** PS4 homebrew: section grouping. */
  ps4Category?: string;
  /** PS5 homebrew: section grouping. */
  ps5Category?: string;
}

export interface DataFile {
  generatedAt: string;
  source: string;
  note?: string;
  demo?: boolean;
  items: Resource[];
}

/** A curated "proprietary app → open-source alternatives" group. */
export interface AlternativeGroup {
  id: string;
  target: string;
  targetUrl: string;
  /** Short description of what the proprietary product does. */
  targetNote: string;
  category: string;
  alternatives: Resource[];
}

export interface HealthEntry {
  url: string;
  status: number | null;
  ok: boolean;
  checkedAt: string;
  note?: string;
}

export interface HealthFile {
  generatedAt: string;
  checked: number;
  entries: HealthEntry[];
}

export interface HistorySnapshot {
  date: string;
  /** repo full name → star count at that date. */
  stars: Record<string, number>;
}

export interface HistoryFile {
  generatedAt: string;
  /** Oldest first, capped by the collector. */
  snapshots: HistorySnapshot[];
}
