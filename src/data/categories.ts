import type { CategoryId } from "../lib/types";

export interface Category {
  id: CategoryId;
  path: string;
  title: string;
  short: string;
  blurb: string;
  /** Curated/GitHub JSON file inside public/data, or null when the page uses live APIs. */
  file: string | null;
  /** Kind label shown on cards. */
  kindLabel: string;
}

export const categories: Category[] = [
  {
    id: "prompts",
    path: "/prompts",
    title: "Prompts",
    short: "Prompts",
    blurb: "Prompt libraries, engineering guides and prompt collections you can copy into your own workflow.",
    file: "prompts.json",
    kindLabel: "Prompt library",
  },
  {
    id: "skills",
    path: "/skills",
    title: "Agent Skills",
    short: "Skills",
    blurb: "Reusable agent skills and tool-use packages for AI coding agents and assistants.",
    file: "skills.json",
    kindLabel: "Skill",
  },
  {
    id: "tools",
    path: "/tools",
    title: "Developer Tools",
    short: "Tools",
    blurb: "CLI utilities, editors, terminal tools and everyday developer tooling.",
    file: "tools.json",
    kindLabel: "Tool",
  },
  {
    id: "ai",
    path: "/ai",
    title: "AI",
    short: "AI",
    blurb: "Open models, inference engines, agent frameworks and AI engineering projects.",
    file: "ai.json",
    kindLabel: "AI project",
  },
  {
    id: "hacking",
    path: "/hacking",
    title: "Cybersecurity",
    short: "Security",
    blurb: "Defensive security, authorized penetration testing, malware analysis and vulnerability research.",
    file: "hacking.json",
    kindLabel: "Security tool",
  },
  {
    id: "scripts",
    path: "/scripts",
    title: "Scripts",
    short: "Scripts",
    blurb: "Automation scripts, dotfiles, installers and small utilities that save a few hours.",
    file: "scripts.json",
    kindLabel: "Script",
  },
  {
    id: "apps",
    path: "/apps",
    title: "Apps",
    short: "Apps",
    blurb: "Desktop and mobile applications you can build, run and fork.",
    file: "apps.json",
    kindLabel: "App",
  },
  {
    id: "opensource",
    path: "/open-source",
    title: "Open Source",
    short: "Open source",
    blurb: "Notable open-source projects, self-hosted software and awesome lists.",
    file: "opensource.json",
    kindLabel: "Repository",
  },
  {
    id: "huggingface",
    path: "/huggingface",
    title: "Hugging Face",
    short: "Hugging Face",
    blurb: "Models, datasets and Spaces from the Hugging Face Hub, with live metrics.",
    file: null,
    kindLabel: "Hub resource",
  },
  {
    id: "ps4",
    path: "/ps4",
    title: "PS4 Homebrew",
    short: "PS4",
    blurb: "Legitimate PS4 homebrew: exploits and hosts, payloads, homebrew apps and tools. No pirated games.",
    file: "ps4.json",
    kindLabel: "PS4 homebrew",
  },
  {
    id: "ps5",
    path: "/ps5",
    title: "PS5 Homebrew",
    short: "PS5",
    blurb: "Legitimate PS5 homebrew: exploits and hosts, payloads, homebrew apps and tools. No pirated games.",
    file: "ps5.json",
    kindLabel: "PS5 homebrew",
  },
  {
    id: "developers",
    path: "/developers",
    title: "Developer Resources",
    short: "Dev resources",
    blurb: "Documentation, roadmaps, interview prep and reference material worth bookmarking.",
    file: "developers.json",
    kindLabel: "Resource",
  },
];

export const categoryById = Object.fromEntries(categories.map((c) => [c.id, c])) as Record<
  CategoryId,
  Category
>;

export const categoryByPath = Object.fromEntries(categories.map((c) => [c.path, c])) as Record<
  string,
  Category
>;
