import { BadgePercent, Gift, Info, Sparkles, TicketPercent } from "lucide-react";
import { useMemo, useState } from "react";
import { CoverCard, Shelf } from "../components/StoreUI";
import { EmptyState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useSeo } from "../lib/hooks";
import { href } from "../lib/router";
import { dealScore, isDeal, isFree, recommend, savingsOf } from "../lib/smart";
import { useVault } from "../lib/store";
import type { Resource } from "../lib/types";

const TABS = [
  { id: "best", label: "Best deals" },
  { id: "discount", label: "Biggest discount" },
  { id: "free", label: "Free games" },
  { id: "under10", label: "Under $10" },
  { id: "smart", label: "For you" },
] as const;

export function DealsPage() {
  useSeo("Deals — OpenVault", "Real discounts and free games from Steam, GOG, PlayStation Store, itch.io and FreeToGame snapshots. No invented coupon codes.");
  const { items, loading, generatedAt } = useData();
  const { t, lang } = useI18n();
  const vault = useVault();
  const [tab, setTab] = useState<string>("best");
  const [visible, setVisible] = useState(48);

  const deals = useMemo(() => items.filter(isDeal), [items]);
  const free = useMemo(
    () => items.filter((i) => i.kind === "game" && isFree(i)).sort((a, b) => (b.ratingCount ?? 0) - (a.ratingCount ?? 0)),
    [items],
  );
  const recs = useMemo(() => recommend(items, vault, 24), [items, vault]);

  const list: Resource[] = useMemo(() => {
    const by = {
      best: [...deals].sort((a, b) => dealScore(b) - dealScore(a)),
      discount: [...deals].sort((a, b) => (savingsOf(b) ?? 0) - (savingsOf(a) ?? 0)),
      free,
      under10: deals.filter((i) => (i.price ?? 99) < 10).sort((a, b) => dealScore(b) - dealScore(a)),
      smart: recs.map((r) => r.item),
    } as Record<string, Resource[]>;
    return by[tab] ?? by.best;
  }, [tab, deals, free, recs]);

  const maxSaving = deals.reduce((m, i) => Math.max(m, savingsOf(i) ?? 0), 0);
  const reasonOf = new Map(recs.map((r) => [`${r.item.source}:${r.item.id}`, r.reasons.join(" · ")]));

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 18 }}>
        <p className="eyebrow"><BadgePercent size={13} /> {lang === "ar" ? "عروض حقيقية من المتاجر" : "Real store discounts"}</p>
        <h1 className="h1">{t("nav.deals")}</h1>
        <p className="lede">
          {lang === "ar"
            ? `${deals.length} لعبة مخفّضة (حتى -${maxSaving}%) و${free.length} لعبة مجانية من Steam وGOG وPlayStation Store وitch.io وFreeToGame. الأسعار بالدولار كما يعلنها كل متجر وقد تتغير — أكّد دائمًا في صفحة المتجر.`
            : `${deals.length} discounted games (up to -${maxSaving}%) and ${free.length} free games from Steam, GOG, PlayStation Store, itch.io and FreeToGame snapshots${generatedAt ? ` · data ${generatedAt.slice(0, 10)}` : ""}. Prices are USD as reported by each store and can change — always confirm on the store page.`}
        </p>
      </div>

      <div className="feat-stats">
        <div className="feat-stat"><strong>{deals.length}</strong><span>{lang === "ar" ? "لعبة مخفّضة" : "games on sale"}</span></div>
        <div className="feat-stat"><strong>-{maxSaving}%</strong><span>{lang === "ar" ? "أكبر تخفيض" : "biggest discount"}</span></div>
        <div className="feat-stat"><strong>{free.length}</strong><span>{lang === "ar" ? "لعبة مجانية" : "free games"}</span></div>
      </div>

      <div className="feat-tabs" role="tablist" aria-label="Deals">
        {TABS.map((entry) => (
          <button key={entry.id} role="tab" aria-selected={tab === entry.id}
            className={`feat-tab${tab === entry.id ? " is-active" : ""}`}
            onClick={() => { setTab(entry.id); setVisible(48); }}>
            {entry.id === "free" ? <Gift size={14} /> : entry.id === "smart" ? <Sparkles size={14} /> : <BadgePercent size={14} />}
            {entry.label}
          </button>
        ))}
      </div>

      {tab === "smart" && (
        <p className="feat-note"><Sparkles size={14} />
          {vault.bookmarks.length || vault.recent.length
            ? "Picked by the local smart algorithm from your saved items, recent views, searches, ratings and prices. Nothing leaves your device."
            : "Save or open a few items and these picks get personal. For now: quality, ratings and value."}
        </p>
      )}

      {loading ? <div className="skeleton-grid" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <div className="skeleton" key={i} />)}</div>
      : list.length === 0 ? <EmptyState title={t("state.noResults")} message={t("state.noResultsBody")} />
      : (
        <>
          <div className="feat-grid">
            {list.slice(0, visible).map((item) => (
              <div key={`${item.source}:${item.id}`} className="feat-cell">
                <CoverCard resource={item} />
                {tab === "smart" && reasonOf.get(`${item.source}:${item.id}`) && (
                  <p className="feat-reason">{reasonOf.get(`${item.source}:${item.id}`)}</p>
                )}
                {tab !== "smart" && isDeal(item) && (
                  <p className="feat-reason">Deal score {dealScore(item)}/100</p>
                )}
              </div>
            ))}
          </div>
          {visible < list.length && (
            <button className="feat-more" onClick={() => setVisible((v) => v + 48)}>Show more ({list.length - visible})</button>
          )}
        </>
      )}

      <section className="glass-panel feat-coupons">
        <h2 className="h2" style={{ fontSize: "1.05rem" }}><TicketPercent size={16} /> Coupons</h2>
        <p className="small muted">
          <Info size={13} /> Honest answer: OpenVault has no reliable coupon-code source yet. CheapShark (the deal
          aggregator in the collector) bot-blocks this network, so its snapshot is empty, and no store above publishes
          reusable public codes in its data. Rather than invent codes that fail at checkout, this page shows only real
          store discounts and free games. When a verifiable coupon source is connected, codes will appear here with
          their source and expiry.
        </p>
        <p className="small"><a className="section-link" href={href("/alternatives")}>Looking for a free alternative instead?</a></p>
      </section>

      {tab !== "free" && free.length > 0 && (
        <Shelf title="Free right now" subtitle="Free-to-play and free games, most rated first" seeAll={{ href: href("/games"), label: "See All" }}>
          {free.slice(0, 12).map((item) => (
            <div className="shelf-card-cover" key={`${item.source}:${item.id}`}><CoverCard resource={item} /></div>
          ))}
        </Shelf>
      )}
    </div>
  );
}
