import { Code2, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { AppRow, chunk, Shelf } from "../components/StoreUI";
import { EmptyState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useSeo } from "../lib/hooks";
import { recommend, isOpenSource } from "../lib/smart";
import { useVault } from "../lib/store";
import type { Platform } from "../lib/types";

const PLATFORMS: { id: Platform | "all"; label: string }[] = [
  { id: "all", label: "All platforms" },
  { id: "linux", label: "Linux" },
  { id: "windows", label: "Windows" },
  { id: "macos", label: "macOS" },
  { id: "android", label: "Android" },
  { id: "ios", label: "iOS" },
  { id: "web", label: "Web" },
  { id: "self-hosted", label: "Self-hosted" },
];

export function OpenSourceAppsPage() {
  useSeo("Open-source apps — OpenVault", "Applications with a real open-source licence: Flathub free-licence apps, F-Droid, curated projects and GitHub apps, with licence and platform shown.");
  const { items, loading } = useData();
  const { t, lang } = useI18n();
  const vault = useVault();
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [visible, setVisible] = useState(60);

  const apps = useMemo(() => items.filter((i) => i.kind === "app" && isOpenSource(i)), [items]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apps
      .filter((a) => platform === "all" || a.platforms?.includes(platform))
      .filter((a) => !q || `${a.title} ${a.description} ${a.license ?? ""} ${(a.tags ?? []).join(" ")}`.toLowerCase().includes(q))
      .sort((a, b) => (b.installs ?? b.stars ?? 0) - (a.installs ?? a.stars ?? 0));
  }, [apps, query, platform]);
  const recs = useMemo(
    () => recommend(apps, vault, 9),
    [apps, vault],
  );
  const licenses = useMemo(() => new Set(apps.map((a) => a.license).filter(Boolean)).size, [apps]);

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 18 }}>
        <p className="eyebrow"><Code2 size={13} /> {lang === "ar" ? "رخصة حقيقية، ماشي ادعاء" : "Real licences, not claims"}</p>
        <h1 className="h1">{t("nav.opensourceApps")}</h1>
        <p className="lede">
          {lang === "ar"
            ? `${apps.length} تطبيق مفتوح المصدر عبر ${licenses} رخصة — تطبيقات Flathub ذات الرخصة الحرة وF-Droid ومشاريع منتقاة وGitHub. كل بطاقة تعرض رخصتها وتربط بالمشروع الأصلي.`
            : `${apps.length} open-source applications across ${licenses} licences — Flathub free-licence apps, F-Droid, curated projects and GitHub. Every card shows its licence and links to the original project.`}
        </p>
      </div>

      {recs.length > 0 && !query && platform === "all" && (
        <Shelf title="Smart picks for you" subtitle="Local algorithm: your saved items, ratings, freshness — with reasons">
          {chunk(recs, 3).map((col, i) => (
            <div className="shelf-rows" key={i}>
              {col.map((r) => (
                <div key={`${r.item.source}:${r.item.id}`}>
                  <AppRow resource={r.item} />
                  <p className="feat-reason">{r.reasons.join(" · ")}</p>
                </div>
              ))}
            </div>
          ))}
        </Shelf>
      )}

      <div className="toolbar">
        <div className="field">
          <Search size={15} aria-hidden="true" />
          <input value={query} onChange={(e) => { setQuery(e.target.value); setVisible(60); }}
            placeholder="Search apps, licences, tags…" aria-label="Search open-source apps" />
        </div>
        <select className="select" value={platform} aria-label="Platform"
          onChange={(e) => { setPlatform(e.target.value as Platform | "all"); setVisible(60); }}>
          {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </div>

      {loading ? <div className="skeleton-grid" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div className="skeleton" key={i} />)}</div>
      : filtered.length === 0 ? <EmptyState title={t("state.noResults")} message={t("state.noResultsBody")} />
      : (
        <>
          <div className="feat-apps">
            {filtered.slice(0, visible).map((app) => (
              <div key={`${app.source}:${app.id}`} className="feat-app-cell">
                <AppRow resource={app} />
                {app.license && <span className="feat-license" translate="no">{app.license}</span>}
              </div>
            ))}
          </div>
          {visible < filtered.length && (
            <button className="feat-more" onClick={() => setVisible((v) => v + 60)}>Show more ({filtered.length - visible})</button>
          )}
        </>
      )}
    </div>
  );
}
