export const site = {
  name: "OpenVault",
  tagline: "Discover open-source tools, models and prompts.",
  description:
    "OpenVault is a fast, open-source discovery engine for GitHub repositories, Hugging Face models and datasets, prompts, agent skills, developer tools and ethical security projects.",
  /** Set to "owner/repo" after publishing your fork. Enables the issue-based submit flow. */
  repo: "",
  dataCollectedWith: "GitHub REST API and the Hugging Face Hub API",
};

export function issueUrl(title: string, body: string): string | null {
  if (!site.repo) return null;
  return `https://github.com/${site.repo}/issues/new?${new URLSearchParams({ title, body, labels: "resource" })}`;
}
