import { PartyPopper, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * New Year decoration layer (27 December – 6 January): subtle gold/teal
 * fireworks sparkles, a greeting banner with a live countdown to
 * 1 January, and glass "2027" numerals in the homepage hero.
 * Replaces the Christmas layer. Toggleable from the header button;
 * prefs persist in localStorage. No snow, ever.
 */

export interface NewYearPrefs {
  enabled: boolean;
  enabledByUser?: boolean;
  fireworks: boolean;
  banner: boolean;
  hero: boolean;
}

const STORAGE_KEY = "openvault:newyear-decor";
export const NEWYEAR_PREFS_EVENT = "openvault:newyear-prefs";

function inSeason(date = new Date()): boolean {
  const month = date.getMonth();
  const day = date.getDate();
  return (month === 11 && day >= 27) || (month === 0 && day <= 6);
}

const DEFAULTS: NewYearPrefs = { enabled: true, fireworks: true, banner: true, hero: true };

function normalizePrefs(source: Partial<NewYearPrefs>): NewYearPrefs {
  return {
    enabled: source.enabled ?? DEFAULTS.enabled,
    ...(source.enabledByUser !== undefined ? { enabledByUser: source.enabledByUser } : null),
    fireworks: source.fireworks ?? DEFAULTS.fireworks,
    banner: source.banner ?? DEFAULTS.banner,
    hero: source.hero ?? DEFAULTS.hero,
  };
}

export function loadNewYearPrefs(): NewYearPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const prefs = normalizePrefs(JSON.parse(raw) as Partial<NewYearPrefs>);
      if (!prefs.enabledByUser) prefs.enabled = inSeason();
      return prefs;
    }
  } catch { /* ignore */ }
  return { ...DEFAULTS, enabled: inSeason() };
}

export function saveNewYearPrefs(prefs: NewYearPrefs): void {
  const clean = normalizePrefs(prefs);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent(NEWYEAR_PREFS_EVENT, { detail: clean }));
}

export function useNewYearPrefs(): NewYearPrefs {
  const [prefs, setPrefs] = useState<NewYearPrefs>(() => loadNewYearPrefs());
  useEffect(() => {
    const reload = () => setPrefs(loadNewYearPrefs());
    const onCustom = (event: Event) => {
      const detail = (event as CustomEvent<NewYearPrefs>).detail;
      if (detail) setPrefs(normalizePrefs({ ...loadNewYearPrefs(), ...detail }));
      else reload();
    };
    window.addEventListener(NEWYEAR_PREFS_EVENT, onCustom);
    window.addEventListener("storage", reload);
    return () => {
      window.removeEventListener(NEWYEAR_PREFS_EVENT, onCustom);
      window.removeEventListener("storage", reload);
    };
  }, []);
  return prefs;
}

/** Next 1 January (the coming New Year), or this year's if just passed. */
function newYearTarget(now = new Date()): Date {
  const jan1 = new Date(now.getFullYear(), 0, 1);
  // Within the 27 Dec – 6 Jan window after midnight, count to next year
  // only before Jan 1; after it, the banner celebrates the new year.
  return now < jan1 || now.getMonth() === 11
    ? new Date(now.getFullYear() + (now.getMonth() === 11 ? 1 : 0), 0, 1)
    : jan1;
}

function useCountdown(): string {
  const [label, setLabel] = useState("");
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const target = newYearTarget(now);
      const diff = target.getTime() - now.getTime();
      if (diff <= 0) { setLabel(`Welcome to ${now.getFullYear()}`); return; }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setLabel(`${d}d ${h}h ${m}m ${s}s to ${target.getFullYear()}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return label;
}

const BURSTS = [
  { x: 120, y: 34, r: 26, color: "#f59e0b", delay: 0 },
  { x: 380, y: 24, r: 19, color: "#14b8a6", delay: 0.8 },
  { x: 640, y: 38, r: 28, color: "#38bdf8", delay: 1.6 },
  { x: 900, y: 22, r: 18, color: "#fbbf24", delay: 0.4 },
  { x: 1150, y: 36, r: 25, color: "#2dd4bf", delay: 1.2 },
  { x: 1360, y: 26, r: 17, color: "#f59e0b", delay: 2 },
];

function FireworksStrip() {
  return (
    <div className="ny-fireworks" aria-hidden="true">
      <svg viewBox="0 0 1400 74" preserveAspectRatio="xMidYMin slice">
        {BURSTS.map((b) => (
          <g key={b.x} className="ny-burst" style={{ transformOrigin: `${b.x}px ${b.y}px`, animationDelay: `${b.delay}s` }}>
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * Math.PI * 2;
              return (
                <line key={i} x1={b.x + Math.cos(a) * b.r * 0.35} y1={b.y + Math.sin(a) * b.r * 0.35}
                  x2={b.x + Math.cos(a) * b.r} y2={b.y + Math.sin(a) * b.r}
                  stroke={b.color} strokeWidth="2" strokeLinecap="round" opacity="0.85" />
              );
            })}
            <circle cx={b.x} cy={b.y} r="2.6" fill="#fffbeb" />
          </g>
        ))}
        {Array.from({ length: 28 }, (_, i) => (
          <circle key={i} className="ny-spark" cx={30 + i * 49} cy={10 + ((i * 23) % 52)} r={i % 3 === 0 ? 2 : 1.3}
            fill={i % 2 ? "#fbbf24" : "#5eead4"} style={{ animationDelay: `${(i % 7) * 0.35}s` }} />
        ))}
      </svg>
    </div>
  );
}

/** Glass 2027 numerals with fireworks for the homepage hero. */
export function NewYearHero({ className = "" }: { className?: string }) {
  const year = newYearTarget().getFullYear();
  return (
    <div className={`ny-hero ${className}`.trim()} role="img" aria-label={`Happy New Year ${year}`}>
      <svg viewBox="0 0 340 300" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="nyGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde68a" /><stop offset="55%" stopColor="#f59e0b" /><stop offset="100%" stopColor="#b45309" />
          </linearGradient>
          <linearGradient id="nyTeal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#99f6e4" /><stop offset="55%" stopColor="#14b8a6" /><stop offset="100%" stopColor="#0f766e" />
          </linearGradient>
        </defs>
        {[
          { x: 52, y: 52, r: 30, c: "#f59e0b" }, { x: 292, y: 44, r: 24, c: "#14b8a6" },
          { x: 170, y: 30, r: 18, c: "#38bdf8" }, { x: 316, y: 128, r: 16, c: "#fbbf24" },
          { x: 28, y: 140, r: 15, c: "#2dd4bf" },
        ].map((b) => (
          <g key={`${b.x}-${b.y}`} className="ny-burst" style={{ transformOrigin: `${b.x}px ${b.y}px` }}>
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * Math.PI * 2;
              return <line key={i} x1={b.x + Math.cos(a) * b.r * 0.35} y1={b.y + Math.sin(a) * b.r * 0.35}
                x2={b.x + Math.cos(a) * b.r} y2={b.y + Math.sin(a) * b.r} stroke={b.c} strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />;
            })}
            <circle cx={b.x} cy={b.y} r="3" fill="#fffbeb" />
          </g>
        ))}
        <text x="170" y="196" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="104" fontWeight="800" letterSpacing="-3" fill="url(#nyGold)">{year}</text>
        <text x="170" y="238" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" fontSize="21" fontWeight="700" letterSpacing="5" fill="url(#nyTeal)">HAPPY NEW YEAR</text>
        <line x1="70" y1="258" x2="270" y2="258" stroke="url(#nyGold)" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      </svg>
    </div>
  );
}

export function NewYearDecor({ prefs, onDismissBanner }: { prefs: NewYearPrefs; onDismissBanner: () => void }) {
  const countdown = useCountdown();
  if (!prefs.enabled) return null;
  const year = newYearTarget().getFullYear();
  return (
    <>
      {prefs.fireworks && <FireworksStrip />}
      {prefs.banner && (
        <div className="ny-banner" role="status">
          <span className="row" style={{ gap: 8, justifyContent: "center" }}>
            <PartyPopper size={15} aria-hidden="true" />
            <span><strong>Happy New Year {year}!</strong> {countdown} — new tools, new builds, same vault.</span>
          </span>
          <button type="button" className="ny-banner-close" onClick={onDismissBanner} aria-label="Dismiss New Year banner">×</button>
        </div>
      )}
    </>
  );
}

function ToggleRow({ label, on, disabled, onToggle }: { label: string; on: boolean; disabled?: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="festive-toggle-row" disabled={disabled} aria-pressed={on} onClick={onToggle}>
      <span className="row" style={{ gap: 8 }}><Sparkles size={14} /> {label}</span>
      <span className={`pill-state${on && !disabled ? " on" : ""}`}>{on ? "ON" : "OFF"}</span>
    </button>
  );
}

export function FestiveMenu({ prefs, onChange }: { prefs: NewYearPrefs; onChange: (prefs: NewYearPrefs) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("mousedown", onPointer); window.removeEventListener("keydown", onKey); };
  }, [open]);
  const update = (patch: Partial<NewYearPrefs>) =>
    onChange({ ...prefs, ...patch, ...("enabled" in patch ? { enabledByUser: true } : null) });
  return (
    <div className="festive-menu" ref={ref}>
      <button type="button" className={`icon-btn festive-trigger${prefs.enabled ? " is-active" : ""}`}
        onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="New Year decorations" title="New Year decorations">
        <PartyPopper size={16} />
      </button>
      {open && (
        <div className="festive-popover" role="dialog" aria-label="New Year decoration settings">
          <div className="festive-popover-head">
            <span className="row" style={{ gap: 6 }}><PartyPopper size={14} /><strong>New Year Decor</strong></span>
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close"><X size={14} /></button>
          </div>
          <ToggleRow label="Decorations" on={prefs.enabled} onToggle={() => update({ enabled: !prefs.enabled })} />
          <ToggleRow label="Fireworks" on={prefs.fireworks} disabled={!prefs.enabled} onToggle={() => update({ fireworks: !prefs.fireworks })} />
          <ToggleRow label="2027 Hero (home)" on={prefs.hero} disabled={!prefs.enabled} onToggle={() => update({ hero: !prefs.hero })} />
          <ToggleRow label="Greeting Banner" on={prefs.banner} disabled={!prefs.enabled} onToggle={() => update({ banner: !prefs.banner })} />
        </div>
      )}
    </div>
  );
}
