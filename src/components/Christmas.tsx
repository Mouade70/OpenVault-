import { Lightbulb, Snowflake, Sparkles, TreePine, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

/**
 * Christmas decoration layer, ported from the live Vercel edition
 * (openvault-orcin.vercel.app) into source so Git and production match.
 *
 * Preferences persist in localStorage under the same key the live build
 * used ("openvault:christmas-decor"), so existing visitors keep their
 * choices. First-time visitors get decorations only in season
 * (1 December – 6 January); the snowflake button in the header can
 * toggle everything at any time of year.
 */

export type SnowLevel = "light" | "medium" | "heavy";

export interface ChristmasPrefs {
  enabled: boolean;
  garland: boolean;
  lights: boolean;
  snow: boolean;
  snowLevel: SnowLevel;
  banner: boolean;
}

const STORAGE_KEY = "openvault:christmas-decor";

function inSeason(date = new Date()): boolean {
  const month = date.getMonth(); // 0-based
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 6);
}

const DEFAULTS: ChristmasPrefs = {
  enabled: true,
  garland: true,
  lights: true,
  snow: true,
  snowLevel: "medium",
  banner: true,
};

export function loadChristmasPrefs(): ChristmasPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<ChristmasPrefs>) };
  } catch {
    /* ignore */
  }
  return { ...DEFAULTS, enabled: inSeason() };
}

export function saveChristmasPrefs(prefs: ChristmasPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

function SnowflakeGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
        <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
        <path d="M12 5l-2-2M12 5l2-2M12 19l-2 2M12 19l2 2" />
        <path d="M5 12l-2-2M5 12l-2 2M19 12l2-2M19 12l2 2" />
        <path d="M7.05 7.05l-2.6.5M7.05 7.05l.5-2.6M16.95 16.95l2.6-.5M16.95 16.95l-.5 2.6" />
        <path d="M16.95 7.05l2.6.5M16.95 7.05l-.5-2.6M7.05 16.95l-2.6-.5M7.05 16.95l.5 2.6" />
      </g>
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </svg>
  );
}

interface OrnamentSpec {
  x: number;
  drop: number;
  color: string;
  highlight: string;
  accent: string;
  delay: number;
}

function Ornament({ x, drop, color, highlight, accent, delay }: OrnamentSpec) {
  return (
    <g
      className="xmas-ornament"
      style={{ transformOrigin: `${x}px 8px`, animationDelay: `${delay}s` }}
    >
      <line x1={x} y1={8} x2={x} y2={drop - 11} stroke="#d4af37" strokeWidth="1" opacity="0.85" />
      <circle cx={x} cy={drop - 12} r="2.2" fill="none" stroke="#f5d061" strokeWidth="1.2" />
      <rect x={x - 3.5} y={drop - 10} width="7" height="4" rx="1" fill="url(#goldCap)" />
      <circle cx={x} cy={drop + 2} r="10.5" fill={color} stroke="rgba(0,0,0,0.22)" strokeWidth="0.6" />
      <path
        d={`M ${x - 10} ${drop + 2} Q ${x} ${drop + 6} ${x + 10} ${drop + 2}`}
        fill="none"
        stroke={accent}
        strokeWidth="1.4"
        opacity="0.7"
      />
      <ellipse
        cx={x - 3.5}
        cy={drop - 2.5}
        rx="3"
        ry="1.8"
        transform={`rotate(-28 ${x - 3.5} ${drop - 2.5})`}
        fill={highlight}
        opacity="0.75"
      />
      <circle cx={x - 5.2} cy={drop + 1.2} r="1" fill="#ffffff" opacity="0.65" />
    </g>
  );
}

const ORNAMENTS: OrnamentSpec[] = [
  { x: 90, drop: 36, color: "url(#ballRed)", highlight: "#fecaca", accent: "#fde68a", delay: 0 },
  { x: 240, drop: 44, color: "url(#ballGold)", highlight: "#fef9c3", accent: "#92400e", delay: 0.7 },
  { x: 390, drop: 34, color: "url(#ballGreen)", highlight: "#bbf7d0", accent: "#fde68a", delay: 1.4 },
  { x: 540, drop: 46, color: "url(#ballRed)", highlight: "#fecaca", accent: "#ffffff", delay: 0.3 },
  { x: 690, drop: 35, color: "url(#ballBlue)", highlight: "#e0f2fe", accent: "#f8fafc", delay: 1.1 },
  { x: 840, drop: 45, color: "url(#ballGold)", highlight: "#fef9c3", accent: "#dc2626", delay: 1.8 },
  { x: 990, drop: 34, color: "url(#ballRed)", highlight: "#fecaca", accent: "#fde68a", delay: 0.5 },
  { x: 1140, drop: 44, color: "url(#ballGreen)", highlight: "#bbf7d0", accent: "#fde68a", delay: 1.3 },
  { x: 1290, drop: 36, color: "url(#ballBlue)", highlight: "#e0f2fe", accent: "#fde68a", delay: 0.9 },
];

const BULB_COLORS = [
  { fill: "#ff5c5c", glow: "rgba(255,92,92,0.7)" },
  { fill: "#ffd166", glow: "rgba(255,209,102,0.75)" },
  { fill: "#38d9a9", glow: "rgba(56,217,169,0.7)" },
  { fill: "#74c0fc", glow: "rgba(116,192,252,0.7)" },
];

const HOLLY_X = [165, 465, 765, 1065, 1345];

function Garland({ showLights }: { showLights: boolean }) {
  const swags = [0, 1, 2, 3, 4, 5, 6];
  const bulbs = Array.from({ length: 18 }, (_, index) => {
    const x = 40 + index * 76;
    const t = (x % 200) / 200;
    const y = 11 + Math.sin(t * Math.PI) * 14;
    return { x, y, ...BULB_COLORS[index % BULB_COLORS.length], delay: (index % 6) * 0.4 };
  });

  return (
    <div className="xmas-garland-wrap" aria-hidden="true">
      <svg className="xmas-garland-svg" viewBox="0 0 1400 74" preserveAspectRatio="xMidYMin slice">
        <defs>
          <linearGradient id="pineDark" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#14532d" />
            <stop offset="100%" stopColor="#0f3d21" />
          </linearGradient>
          <linearGradient id="pineLight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1f7a44" />
            <stop offset="100%" stopColor="#166534" />
          </linearGradient>
          <linearGradient id="goldCap" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#b45309" />
            <stop offset="50%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#a16207" />
          </linearGradient>
          <radialGradient id="ballRed" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ff6b6b" />
            <stop offset="55%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </radialGradient>
          <radialGradient id="ballGold" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="55%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#854d0e" />
          </radialGradient>
          <radialGradient id="ballGreen" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#4ade80" />
            <stop offset="55%" stopColor="#16a34a" />
            <stop offset="100%" stopColor="#14532d" />
          </radialGradient>
          <radialGradient id="ballBlue" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="55%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#0c4a6e" />
          </radialGradient>
        </defs>

        {swags.map((swag) => {
          const start = swag * 200;
          const end = start + 200;
          const mid = start + 100;
          return (
            <g key={swag}>
              <path
                d={`M ${start - 8} 2 Q ${mid} 28 ${end + 8} 2`}
                fill="none"
                stroke="url(#pineDark)"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d={`M ${start - 4} 3 Q ${mid} 25 ${end + 4} 3`}
                fill="none"
                stroke="url(#pineLight)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray="6 5"
              />
              <path
                d={`M ${start} 5 Q ${mid} 22 ${end} 5`}
                fill="none"
                stroke="#22c55e"
                strokeWidth="2.5"
                strokeDasharray="3 9"
                opacity="0.45"
              />
            </g>
          );
        })}

        {HOLLY_X.map((x) => (
          <g key={x} transform={`translate(${x}, 12)`}>
            <path d="M0 0 C-8 -6 -14 -2 -16 4 C-10 3 -5 5 0 2 Z" fill="#15803d" stroke="#052e16" strokeWidth="0.6" />
            <path d="M0 0 C8 -6 14 -2 16 4 C10 3 5 5 0 2 Z" fill="#166534" stroke="#052e16" strokeWidth="0.6" />
            <circle cx="-2.4" cy="2.6" r="2.6" fill="#dc2626" />
            <circle cx="2.5" cy="2.4" r="2.4" fill="#b91c1c" />
            <circle cx="0" cy="-0.4" r="2.5" fill="#ef4444" />
            <circle cx="-0.8" cy="-1.2" r="0.7" fill="#fecaca" />
          </g>
        ))}

        {ORNAMENTS.map((ornament) => (
          <Ornament key={ornament.x} {...ornament} />
        ))}

        {showLights &&
          bulbs.map((bulb, index) => (
            <g key={index} className="xmas-bulb-svg" style={{ animationDelay: `${bulb.delay}s` }}>
              <rect x={bulb.x - 2.3} y={bulb.y - 3.5} width="4.6" height="4" rx="1" fill="#1f2937" />
              <ellipse
                cx={bulb.x}
                cy={bulb.y + 4}
                rx="3.4"
                ry="4.8"
                fill={bulb.fill}
                style={{ filter: `drop-shadow(0 0 5px ${bulb.glow})` }}
              />
              <ellipse cx={bulb.x - 1} cy={bulb.y + 2.4} rx="1" ry="1.6" fill="#ffffff" opacity="0.7" />
            </g>
          ))}
      </svg>
    </div>
  );
}

function CornerSprig({ side }: { side: "left" | "right" }) {
  return (
    <svg className={`xmas-corner xmas-corner-${side}`} viewBox="0 0 110 90" aria-hidden="true">
      <path d="M-4 6 Q34 12 68 38" fill="none" stroke="#14532d" strokeWidth="9" strokeLinecap="round" />
      <path d="M-4 18 Q28 34 46 68" fill="none" stroke="#166534" strokeWidth="7" strokeLinecap="round" />
      <path d="M6 12 Q42 8 76 16" fill="none" stroke="#15803d" strokeWidth="5" strokeLinecap="round" />
      <path d="M22 18 C10 8 4 18 16 24 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.8" />
      <path d="M22 18 C34 8 40 18 28 24 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="0.8" />
      <path d="M20 22 L12 42 L19 36 L22 44 L24 22 Z" fill="#b91c1c" />
      <circle cx="22" cy="19" r="3.6" fill="#dc2626" stroke="#fde68a" strokeWidth="0.8" />
      <circle cx="48" cy="24" r="3.2" fill="#dc2626" />
      <circle cx="53" cy="27" r="2.8" fill="#b91c1c" />
      <circle cx="49" cy="30" r="2.8" fill="#ef4444" />
      <circle cx="47" cy="23" r="0.9" fill="#fecaca" />
      <path d="M36 40 C36 32 46 32 46 40 L49 48 L33 48 Z" fill="#eab308" stroke="#854d0e" strokeWidth="0.8" />
      <circle cx="41" cy="49.5" r="2.2" fill="#a16207" />
    </svg>
  );
}

function Snowfall({ level }: { level: SnowLevel }) {
  const count = level === "light" ? 14 : level === "heavy" ? 42 : 26;
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => ({
        id: index,
        left: (index * 37.7) % 100,
        size: 11 + (index % 5) * 4,
        duration: 9 + (index % 7) * 2.1,
        delay: -((index * 1.45) % 14),
        opacity: 0.35 + (index % 5) * 0.11,
      })),
    [count],
  );

  return (
    <div className="christmas-snow" aria-hidden="true">
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className="snowflake"
          style={
            {
              left: `${flake.left}%`,
              top: "-6%",
              animationDelay: `${flake.delay}s`,
              "--snow-size": `${flake.size}px`,
              "--snow-duration": `${flake.duration}s`,
              "--snow-opacity": String(flake.opacity),
            } as CSSProperties
          }
        >
          <SnowflakeGlyph size={flake.size} />
        </span>
      ))}
    </div>
  );
}

/** Fixed decoration layer + greeting banner, as on the live edition. */
export function ChristmasDecor({
  prefs,
  onDismissBanner,
}: {
  prefs: ChristmasPrefs;
  onDismissBanner: () => void;
}) {
  if (!prefs.enabled) return null;
  return (
    <>
      {prefs.garland && <Garland showLights={prefs.lights} />}
      {prefs.garland && (
        <>
          <CornerSprig side="left" />
          <CornerSprig side="right" />
        </>
      )}
      {prefs.snow && <Snowfall level={prefs.snowLevel} />}
      {prefs.banner && (
        <div className="xmas-banner" role="status">
          <span className="row" style={{ gap: 8, justifyContent: "center" }}>
            <TreePine size={15} aria-hidden="true" />
            <span>
              <strong>Merry Christmas!</strong> Happy Holidays from OpenVault — toggle garland, lights
              &amp; snow anytime from the snowflake button above.
            </span>
          </span>
          <button
            type="button"
            className="xmas-banner-close"
            onClick={onDismissBanner}
            aria-label="Dismiss holiday banner"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}

function ToggleRow({
  label,
  icon,
  on,
  disabled,
  onToggle,
}: {
  label: string;
  icon: React.ReactNode;
  on: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="festive-toggle-row"
      disabled={disabled}
      aria-pressed={on}
      onClick={onToggle}
    >
      <span className="row" style={{ gap: 8 }}>
        {icon} {label}
      </span>
      <span className={`pill-state${on && !disabled ? " on" : ""}`}>{on ? "ON" : "OFF"}</span>
    </button>
  );
}

/** Snowflake button + settings popover for the header. */
export function FestiveMenu({
  prefs,
  onChange,
}: {
  prefs: ChristmasPrefs;
  onChange: (prefs: ChristmasPrefs) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const update = (patch: Partial<ChristmasPrefs>) => onChange({ ...prefs, ...patch });

  return (
    <div className="festive-menu" ref={ref}>
      <button
        type="button"
        className={`icon-btn festive-trigger${prefs.enabled ? " is-active" : ""}`}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Holiday decorations"
        title="Holiday decorations & snow"
      >
        <Snowflake size={16} />
      </button>
      {open && (
        <div className="festive-popover" role="dialog" aria-label="Christmas decoration settings">
          <div className="festive-popover-head">
            <span className="row" style={{ gap: 6 }}>
              <TreePine size={14} />
              <strong>Holiday Decor</strong>
            </span>
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close">
              <X size={14} />
            </button>
          </div>
          <ToggleRow
            label="Decorations"
            icon={<Sparkles size={14} />}
            on={prefs.enabled}
            onToggle={() => update({ enabled: !prefs.enabled })}
          />
          <ToggleRow
            label="Pine Garland & Ornaments"
            icon={<TreePine size={14} />}
            on={prefs.garland}
            disabled={!prefs.enabled}
            onToggle={() => update({ garland: !prefs.garland })}
          />
          <ToggleRow
            label="String Lights"
            icon={<Lightbulb size={14} />}
            on={prefs.lights}
            disabled={!prefs.enabled}
            onToggle={() => update({ lights: !prefs.lights })}
          />
          <ToggleRow
            label="Falling Snow"
            icon={<Snowflake size={14} />}
            on={prefs.snow}
            disabled={!prefs.enabled}
            onToggle={() => update({ snow: !prefs.snow })}
          />
          <div className="festive-density">
            <span className="tiny faint">Snow intensity</span>
            <div className="row" style={{ gap: 4 }}>
              {(["light", "medium", "heavy"] as SnowLevel[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  className="chip"
                  disabled={!prefs.enabled || !prefs.snow}
                  aria-pressed={prefs.snowLevel === level}
                  onClick={() => update({ snowLevel: level })}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
          <ToggleRow
            label="Greeting Banner"
            icon={<TreePine size={14} />}
            on={prefs.banner}
            disabled={!prefs.enabled}
            onToggle={() => update({ banner: !prefs.banner })}
          />
        </div>
      )}
    </div>
  );
}
