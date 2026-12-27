import {
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  BadgePercent,
  Bot,
  Code2,
  ChevronRight,
  CloudOff,
  Command,
  Compass,
  Database,
  Download,
  FileCheck2,
  FileText,
  Gamepad2,
  GitCompare,
  Github,
  HeartPulse,
  History,
  Home,
  Joystick,
  Languages,
  Layers,
  LibraryBig,
  Menu,
  Moon,
  PanelLeftClose,
  Repeat,
  Search,
  Store,
  Sun,
  Trash2,
  TrendingUp,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { categories } from "../data/categories";
import { useData } from "../data/DataContext";
import { useI18n, LANGS, formatDate, type Lang, type TranslationKey } from "../i18n";
import { detailPath, href, useRoute } from "../lib/router";
import { resourceKey, useVault } from "../lib/store";
import { AppIcon } from "./AppIcon";
import { sourceLabel } from "./ResourceCard";
import { toast } from "./Toaster";
import { CommandPalette } from "./CommandPalette";
import { GlassSurface } from "./Glass";
import {
  ChristmasDecor,
  FestiveMenu,
  loadChristmasPrefs,
  saveChristmasPrefs,
  type ChristmasPrefs,
} from "./Christmas";

type Theme = "light" | "dark";

interface NavItem {
  to: string;
  key: TranslationKey;
  icon: LucideIcon;
}

const PRIMARY: NavItem[] = [
  { to: "/", key: "nav.home", icon: Home },
  { to: "/store", key: "nav.apps", icon: Store },
  { to: "/games", key: "nav.games", icon: Gamepad2 },
  { to: "/search", key: "nav.search", icon: Search },
  { to: "/vault", key: "nav.library", icon: Bookmark },
  { to: "/collections", key: "nav.collections", icon: LibraryBig },
];

const SIDEBAR: { title: string; items: NavItem[] }[] = [
  {
    title: "Discover",
    items: [
      { to: "/", key: "nav.home", icon: Home },
      { to: "/explore", key: "nav.explore", icon: Compass },
      { to: "/search", key: "nav.search", icon: Search },
      { to: "/trending", key: "nav.trending", icon: TrendingUp },
      { to: "/ai", key: "nav.ai", icon: Bot },
      { to: "/collections", key: "nav.collections", icon: LibraryBig },
      { to: "/sources", key: "nav.sources", icon: Database },
    ],
  },
  {
    title: "Ecosystem",
    items: [
      { to: "/store", key: "nav.store", icon: Store },
      { to: "/games", key: "nav.games", icon: Gamepad2 },
      { to: "/playstation", key: "nav.playstation", icon: Joystick },
      { to: "/prompts", key: "nav.prompts", icon: FileText },
      { to: "/skills", key: "nav.categories", icon: Layers },
      { to: "/alternatives", key: "nav.alternatives", icon: Repeat },
      { to: "/deals", key: "nav.deals", icon: BadgePercent },
      { to: "/opensource-apps", key: "nav.opensourceApps", icon: Code2 },
    ],
  },
  {
    title: "Build",
    items: [
      { to: "/toolkit", key: "nav.toolkit", icon: Wrench },
      { to: "/downloads", key: "nav.downloads", icon: Download },
      { to: "/compare", key: "nav.compare", icon: GitCompare },
      { to: "/health", key: "nav.health", icon: HeartPulse },
    ],
  },
  {
    title: "Personal",
    items: [
      { to: "/vault", key: "nav.library", icon: Bookmark },
      { to: "/submit", key: "nav.submit", icon: FileCheck2 },
    ],
  },
];

const BOTTOM = [PRIMARY[0], PRIMARY[1], PRIMARY[2], PRIMARY[4]];

const FOOTER: { title: string; links: { to: string; label?: string; key?: TranslationKey }[] }[] = [
  {
    title: "Discover",
    links: [
      { to: "/explore", label: "All categories" },
      { to: "/trending", label: "Trending" },
      { to: "/ai", label: "AI discovery" },
      { to: "/store", label: "App Store" },
      { to: "/collections", key: "nav.collections" },
      { to: "/games", key: "nav.games" },
    ],
  },
  {
    title: "Build",
    links: [
      { to: "/toolkit", label: "Developer toolkit" },
      { to: "/downloads", label: "Download center" },
      { to: "/prompts", label: "Prompt workspace" },
      { to: "/compare", label: "Compare center" },
    ],
  },
  {
    title: "Learn",
    links: [
      { to: "/about", label: "About" },
      { to: "/health", label: "Resource health" },
      { to: "/alternatives", label: "Open alternatives" },
      { to: "/deals", label: "Deals" },
      { to: "/opensource-apps", label: "Open-source apps" },
      { to: "/submit", label: "Submit a resource" },
      { to: "/sources", key: "nav.sources" },
    ],
  },
  {
    title: "Legal",
    links: [
      { to: "/privacy", label: "Privacy" },
      { to: "/terms", label: "Terms" },
      { to: "/github", label: "GitHub search" },
      { to: "/huggingface", label: "Hugging Face" },
    ],
  },
];

function BrandMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="2.6" fill="currentColor" />
      <path d="M12 14.6V18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function Layout({ children }: { children: ReactNode }) {
  const route = useRoute();
  const { generatedAt, demo } = useData();
  const { t, lang, setLang } = useI18n();
  const reduce = useReducedMotion();

  const [theme, setTheme] = useState<Theme>(
    () => (document.documentElement.dataset.theme as Theme) || "light",
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [rail, setRail] = useState(() => {
    try {
      return localStorage.getItem("openvault:rail") === "true";
    } catch {
      return false;
    }
  });
  const [install, setInstall] = useState<InstallPromptEvent | null>(null);
  const [christmas, setChristmas] = useState<ChristmasPrefs>(() => loadChristmasPrefs());
  const [online, setOnline] = useState(() => navigator.onLine);
  const vault = useVault();
  const [recentOpen, setRecentOpen] = useState(false);
  // store.ts has no clearRecent(); clearing hides the current list in this
  // session and empties it in localStorage, so a reload stays cleared and
  // the next resource viewed (new front of the list) shows up again.
  const [clearedRecent, setClearedRecent] = useState<ReadonlySet<string>>(new Set());
  const recentFrontRef = useRef<string | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const langRef = useRef<HTMLDetailsElement>(null);

  // A cover/icon the source no longer serves must vanish, not show a
  // broken-image glyph over a grey slab (capture phase: img errors don't bubble).
  useEffect(() => {
    const onError = (event: Event) => {
      const el = event.target as HTMLElement | null;
      if (el?.tagName === "IMG") el.classList.add("img-broken");
    };
    document.addEventListener("error", onError, true);
    return () => document.removeEventListener("error", onError, true);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("openvault:theme", theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    saveChristmasPrefs(christmas);
  }, [christmas]);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setScrollProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
        setShowBackToTop(window.scrollY > 600);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [route.path]);

  // A newly viewed resource becomes the front of `recent`; un-hide it.
  useEffect(() => {
    const front = vault.recent[0] ? resourceKey(vault.recent[0]) : null;
    if (front && recentFrontRef.current && front !== recentFrontRef.current) {
      setClearedRecent((cleared) => {
        if (!cleared.has(front)) return cleared;
        const next = new Set(cleared);
        next.delete(front);
        return next;
      });
    }
    recentFrontRef.current = front;
  }, [vault.recent]);

  useEffect(() => {
    if (!recentOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setRecentOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [recentOpen]);

  const visibleRecent = vault.recent.filter((item) => !clearedRecent.has(resourceKey(item)));

  const clearRecent = () => {
    setClearedRecent(new Set(vault.recent.map(resourceKey)));
    try {
      const raw = localStorage.getItem("openvault:v1");
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        parsed.recent = [];
        localStorage.setItem("openvault:v1", JSON.stringify(parsed));
      }
    } catch {
      /* storage disabled: the in-session hide above still applies */
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem("openvault:rail", String(rail));
    } catch {
      /* ignore */
    }
  }, [rail]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
      if ((event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (event.key === "/" && !typing) {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onToggle = () => setTheme((value) => (value === "dark" ? "light" : "dark"));
    window.addEventListener("openvault:theme", onToggle);
    return () => window.removeEventListener("openvault:theme", onToggle);
  }, []);

  useEffect(() => {
    setSheetOpen(false);
    setRecentOpen(false);
    langRef.current?.removeAttribute("open");
  }, [route.path]);

  useEffect(() => {
    const onSet = (event: Event) => {
      setInstall(event as InstallPromptEvent);
    };
    const onInstalled = () => setInstall(null);
    const onOnline = () => {
      setOnline(true);
      toast(t("state.online"), "success");
    };
    const onOffline = () => {
      setOnline(false);
      toast(t("state.offline"), "warning");
    };
    const onUpdate = () => setUpdateReady(true);
    window.addEventListener("beforeinstallprompt", onSet);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("openvault:update", onUpdate);
    return () => {
      window.removeEventListener("beforeinstallprompt", onSet);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("openvault:update", onUpdate);
    };
  }, [t]);

  const isActive = (to: string) =>
    to === "/playstation"
      ? ["/playstation", "/ps4", "/ps5"].includes(route.path)
      : to === "/"
        ? route.path === "/"
        : route.path === to || route.path.startsWith(to + "/");

  const promptInstall = async () => {
    if (!install) return;
    await install.prompt();
    const choice = await install.userChoice;
    if (choice.outcome === "dismissed") setInstall(null);
  };

  const changeLang = (next: Lang) => {
    setLang(next);
    langRef.current?.removeAttribute("open");
  };

  const renderLink = (item: NavItem, className: string) => {
    const Icon = item.icon;
    return (
      <a
        key={item.to}
        className={className}
        href={href(item.to)}
        aria-current={isActive(item.to) ? "page" : undefined}
        title={t(item.key)}
      >
        <Icon size={16} />
        <span className="sidebar-label">{t(item.key)}</span>
      </a>
    );
  };

  return (
    <div className="app-shell" data-rail={rail}>
      <div
        className="scroll-progress"
        role="progressbar"
        aria-label="Page scroll progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(scrollProgress * 100)}
      >
        <span style={{ transform: `scaleX(${scrollProgress})` }} />
      </div>
      <a className="skip-link" href="#main">
        {t("shell.skip")}
      </a>

      <header className="site-header">
        <GlassSurface variant="clear" className="header-inner glass-chrome" contentClassName="header-inner-content">
          <a className="brand notranslate" translate="no" href={href("/")} aria-label="OpenVault home">
            <span className="brand-mark">
              <BrandMark />
            </span>
            OpenVault
            <span className="brand-tag">V3</span>
          </a>

          <nav className="main-nav" aria-label="Main">
            {PRIMARY.map((item) => (
              <a
                key={item.to}
                className="nav-link"
                href={href(item.to)}
                aria-current={isActive(item.to) ? "page" : undefined}
              >
                {t(item.key)}
              </a>
            ))}
          </nav>

          <div className="header-actions">
            <button className="search-trigger" onClick={() => setPaletteOpen(true)} aria-label={t("shell.search")}>
              <Command size={13} />
              <span>{t("action.search")}</span>
              <span className="spacer" />
              <kbd>⌘K</kbd>
            </button>

            {!online && (
              <span className="badge badge-warn" title={t("state.offline")}>
                <CloudOff size={12} /> {t("shell.offline")}
              </span>
            )}

            {updateReady && (
              <button className="btn btn-sm" onClick={() => window.location.reload()} title={t("state.update")}>
                {t("action.reload")}
              </button>
            )}

            <details className="menu lang-menu hide-compact" ref={langRef}>
              <summary className="icon-btn" aria-label={t("action.language")} title={t("action.language")}>
                <Languages size={16} />
              </summary>
              <div className="menu-panel lang-panel">
                {LANGS.map((entry) => (
                  <button
                    key={entry.id}
                    className="menu-item"
                    onClick={() => changeLang(entry.id)}
                    aria-pressed={lang === entry.id}
                  >
                    <span className="menu-item-title">{entry.native}</span>
                    <span className="menu-item-desc">{entry.label}</span>
                  </button>
                ))}
              </div>
            </details>

            <button
              type="button"
              className="icon-btn recent-trigger hide-compact"
              onClick={() => setRecentOpen(true)}
              aria-label={t("nav.recent")}
              aria-haspopup="dialog"
              aria-expanded={recentOpen}
              title={t("nav.recent")}
            >
              <History size={16} />
              {visibleRecent.length > 0 && <span className="recent-dot" aria-hidden="true" />}
            </button>

            <FestiveMenu prefs={christmas} onChange={setChristmas} />

            <button
              className="icon-btn"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={t("action.theme")}
              title={t("action.theme")}
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <a
              className="icon-btn hide-compact"
              href={href("/vault")}
              aria-label={t("nav.vault")}
              aria-current={isActive("/vault") ? "page" : undefined}
              title={t("nav.vault")}
            >
              <Bookmark size={16} />
            </a>

            {install && (
              <button className="btn btn-sm" onClick={promptInstall} title={t("action.install")}>
                <Download size={13} /> <span className="install-label">{t("action.install")}</span>
              </button>
            )}

            <button className="icon-btn mobile-search" onClick={() => setPaletteOpen(true)} aria-label={t("action.search")}>
              <Search size={17} />
            </button>
            <button
              className="icon-btn mobile-toggle"
              onClick={() => setSheetOpen(true)}
              aria-label={t("action.menu")}
              aria-expanded={sheetOpen}
            >
              <Menu size={18} />
            </button>
          </div>
        </GlassSurface>
      </header>

      <GlassSurface as="aside" className="sidebar glass-chrome" contentClassName="sidebar-content" aria-label="Sections">
        {SIDEBAR.map((group) => (
          <div key={group.title}>
            <div className="sidebar-section">{group.title}</div>
            {group.items.map((item) => renderLink(item, "sidebar-link"))}
          </div>
        ))}
        <div className="sidebar-foot">
          <a className="sidebar-link" href={href("/about")} title={t("nav.about")}>
            <ArrowUpRight size={16} />
            <span className="sidebar-label">{t("nav.about")}</span>
          </a>
          <button className="sidebar-toggle" onClick={() => setRail((value) => !value)} aria-label="Collapse sidebar">
            {rail ? <ChevronRight size={15} className="rtl-flip" /> : <PanelLeftClose size={15} className="rtl-flip" />}
            <span className="sidebar-label">{rail ? "" : "Collapse"}</span>
          </button>
          <p className="tiny faint" style={{ padding: "6px 10px 0" }}>
            {demo
              ? "Demo data"
              : generatedAt
                ? `${t("shell.snapshot")}: ${formatDate(generatedAt, lang)}`
                : t("shell.noSnapshot")}
          </p>
        </div>
      </GlassSurface>

      <main id="main" className="app-main">
        <ChristmasDecor
          prefs={christmas}
          onDismissBanner={() => setChristmas((prefs) => ({ ...prefs, banner: false }))}
        />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={route.path}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 0.61, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <a className="brand notranslate" translate="no" href={href("/")}>
                <span className="brand-mark">
                  <BrandMark />
                </span>
                OpenVault
              </a>
              <p className="small muted" style={{ marginTop: 10, maxWidth: "36ch" }}>
                Discover. Explore. Build. A static, honest index of open-source projects, AI models, apps,
                prompts and developer resources.
              </p>
              <div className="row" style={{ marginTop: 14 }}>
                <a className="small row muted" href={href("/about")}>
                  <Github size={14} /> How it works
                </a>
                <a className="small row muted" href={href("/health")}>
                  <HeartPulse size={14} /> Resource health
                </a>
              </div>
            </div>
            {FOOTER.map((group) => (
              <div className="footer-col" key={group.title}>
                <h3>{group.title}</h3>
                {group.links.map((link) => (
                  <a className="footer-link" key={link.to + (link.label ?? link.key)} href={href(link.to)}>
                    {link.key ? t(link.key) : link.label}
                  </a>
                ))}
              </div>
            ))}
          </div>
          <div className="footer-bottom">
            <span>{t("shell.footerNote")}</span>
            <span>
              {demo
                ? "Demo data — run npm run collect for live snapshots."
                : generatedAt
                  ? `${t("shell.snapshot")}: ${formatDate(generatedAt, lang)}`
                  : t("shell.noSnapshot")}
            </span>
          </div>
        </div>
      </footer>

      <GlassSurface as="nav" variant="clear" className="bottom-tabs glass-chrome" contentClassName="bottom-tabs-content" aria-label="Mobile navigation">
        {BOTTOM.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.to}
              className="bottom-tab"
              href={href(item.to)}
              aria-current={isActive(item.to) ? "page" : undefined}
            >
              <Icon size={18} />
              {t(item.key)}
            </a>
          );
        })}
        <button className="bottom-tab" onClick={() => setSheetOpen(true)} aria-label={t("action.menu")}>
          <Menu size={18} />
          {t("nav.more")}
        </button>
      </GlassSurface>

      {sheetOpen && (
        <div
          className="sheet-backdrop"
          onMouseDown={(event) => event.target === event.currentTarget && setSheetOpen(false)}
        >
          <GlassSurface className="sheet glass-chrome" contentClassName="sheet-content" role="dialog" aria-modal="true" aria-label={t("action.menu")}>
            <span className="sheet-grabber" aria-hidden="true" />
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
              <span className="strong">OpenVault</span>
              <button className="icon-btn" onClick={() => setSheetOpen(false)} aria-label={t("action.close")}>
                <X size={17} />
              </button>
            </div>

            <div className="sheet-grid">
              {SIDEBAR.flatMap((group) => group.items)
                .filter((item, index, list) => list.findIndex((entry) => entry.to === item.to) === index)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <a
                      key={item.to}
                      className="sidebar-link"
                      href={href(item.to)}
                      aria-current={isActive(item.to) ? "page" : undefined}
                    >
                      <Icon size={16} />
                      {t(item.key)}
                    </a>
                  );
                })}
            </div>

            <div className="sidebar-section" style={{ paddingInline: 0 }}>
              {t("action.language")}
            </div>
            <div className="row">
              {LANGS.map((entry) => (
                <button
                  key={entry.id}
                  className="chip"
                  aria-pressed={lang === entry.id}
                  onClick={() => changeLang(entry.id)}
                >
                  {entry.native}
                </button>
              ))}
            </div>

            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn btn-sm" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                {theme === "dark" ? <Sun size={13} /> : <Moon size={13} />} {t("action.theme")}
              </button>
              {install && (
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    void promptInstall();
                    setSheetOpen(false);
                  }}
                >
                  <Download size={13} /> {t("action.install")}
                </button>
              )}
            </div>

            <div className="sidebar-section" style={{ paddingInline: 0 }}>
              {t("nav.categories")}
            </div>
            <div className="row">
              {categories.map((category) => (
                <a key={category.id} className="chip" href={href(category.path)}>
                  {category.title}
                </a>
              ))}
            </div>
          </GlassSurface>
        </div>
      )}

      {showBackToTop && (
        <button
          type="button"
          className="back-to-top"
          aria-label="Back to top"
          title="Back to top"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            })
          }
        >
          <ArrowUp size={17} />
        </button>
      )}

      {recentOpen && (
        <div
          className="drawer-backdrop"
          onMouseDown={(event) => event.target === event.currentTarget && setRecentOpen(false)}
        >
          <aside className="recent-drawer" role="dialog" aria-modal="true" aria-label={t("nav.recent")}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
              <h2 className="h3 row" style={{ gap: 8 }}>
                <History size={16} aria-hidden="true" /> {t("nav.recent")}
              </h2>
              <button className="icon-btn" onClick={() => setRecentOpen(false)} aria-label={t("action.close")}>
                <X size={16} />
              </button>
            </div>
            {visibleRecent.length ? (
              <>
                <div className="stack gap-1 recent-list">
                  {visibleRecent.map((item) => (
                    <a
                      key={resourceKey(item)}
                      className="recent-item"
                      href={href(detailPath(item.source, item.id))}
                      onClick={() => setRecentOpen(false)}
                    >
                      <AppIcon resource={item} size={34} />
                      <span className="recent-item-main">
                        <span className="dl-title">{item.title}</span>
                        <span className="dl-sub">
                          {sourceLabel(item)}
                          {item.owner ? ` · ${item.owner}` : ""}
                        </span>
                      </span>
                    </a>
                  ))}
                </div>
                <button type="button" className="btn btn-sm btn-danger" onClick={clearRecent} style={{ marginTop: 14 }}>
                  <Trash2 size={13} /> {t("action.clear")}
                </button>
              </>
            ) : (
              <p className="small muted" style={{ marginTop: 10 }}>
                Nothing viewed yet. Resources you open will appear here for quick return.
              </p>
            )}
          </aside>
        </div>
      )}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
