import { HttpError } from "./http";
import { getRepo } from "./providers/github";
import { getHubItem, type HubType } from "./providers/huggingface";
import { loadLocal } from "./providers/local";
import type { Resource } from "./types";

const HUB_TYPES: HubType[] = ["models", "datasets", "spaces"];

/**
 * Resolve a detail route. The local snapshot is authoritative (it already has the
 * metrics the site displays); otherwise the record is fetched from the source API.
 */
export async function resolveResource(source: string, id: string): Promise<Resource> {
  const index = await loadLocal();
  const local = index.items.find((item) => item.source === source && item.id === id);
  if (local) return local;

  if (source === "github") return getRepo(id);

  if (source === "huggingface") {
    for (const type of HUB_TYPES) {
      try {
        return await getHubItem(type, id);
      } catch (error) {
        if ((error as HttpError).status !== 404) throw error;
      }
    }
    throw new HttpError("This Hugging Face resource was not found, or it is private.", 404);
  }

  throw new HttpError("Unknown resource source.", 404);
}
