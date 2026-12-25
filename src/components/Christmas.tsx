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
  /** Decorated tree in the homepage hero. */
  tree: boolean;
}

const STORAGE_KEY = "openvault:christmas-decor";

/** Fired on window whenever prefs are saved, so other components (Home) can react live. */
export const CHRISTMAS_PREFS_EVENT = "openvault:christmas-prefs";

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
  tree: true,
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
  window.dispatchEvent(new CustomEvent(CHRISTMAS_PREFS_EVENT, { detail: prefs }));
}

/** Read prefs and stay in sync with the header FestiveMenu (same tab) and other tabs. */
export function useChristmasPrefs(): ChristmasPrefs {
  const [prefs, setPrefs] = useState<ChristmasPrefs>(() => loadChristmasPrefs());
  useEffect(() => {
    const reload = () => setPrefs(loadChristmasPrefs());
    const onCustom = (event: Event) => {
      const detail = (event as CustomEvent<ChristmasPrefs>).detail;
      if (detail) setPrefs({ ...loadChristmasPrefs(), ...detail });
      else reload();
    };
    window.addEventListener(CHRISTMAS_PREFS_EVENT, onCustom);
    window.addEventListener("storage", reload);
    return () => {
      window.removeEventListener(CHRISTMAS_PREFS_EVENT, onCustom);
      window.removeEventListener("storage", reload);
    };
  }, []);
  return prefs;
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
              {/* snow dusting settled on top of the swag */}
              <path
                d={`M ${start + 14} 1 Q ${mid} 19 ${end - 14} 1`}
                fill="none"
                stroke="#f8fafc"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="1 14"
                opacity="0.75"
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
        sway: 14 + (index % 4) * 9,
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
              "--snow-sway": `${flake.sway}px`,
            } as CSSProperties
          }
        >
          <SnowflakeGlyph size={flake.size} />
        </span>
      ))}
    </div>
  );
}

const TREE_ORNAMENTS: { x: number; y: number; r: number; fill: string; delay: number }[] = [
  { x: 150, y: 96, r: 7, fill: "url(#treeBallRed)", delay: 0 },
  { x: 196, y: 108, r: 6, fill: "url(#treeBallGold)", delay: 0.6 },
  { x: 170, y: 128, r: 5.5, fill: "url(#treeBallBlue)", delay: 1.1 },
  { x: 122, y: 158, r: 7.5, fill: "url(#treeBallGold)", delay: 0.3 },
  { x: 176, y: 166, r: 6.5, fill: "url(#treeBallRed)", delay: 0.9 },
  { x: 222, y: 156, r: 7, fill: "url(#treeBallBlue)", delay: 1.5 },
  { x: 98, y: 222, r: 8, fill: "url(#treeBallRed)", delay: 0.5 },
  { x: 152, y: 232, r: 7, fill: "url(#treeBallGold)", delay: 1.2 },
  { x: 206, y: 226, r: 8, fill: "url(#treeBallRed)", delay: 0.1 },
  { x: 244, y: 216, r: 6.5, fill: "url(#treeBallGold)", delay: 1.7 },
  { x: 76, y: 286, r: 8.5, fill: "url(#treeBallGold)", delay: 0.8 },
  { x: 132, y: 296, r: 7.5, fill: "url(#treeBallBlue)", delay: 1.4 },
  { x: 190, y: 292, r: 8.5, fill: "url(#treeBallRed)", delay: 0.4 },
  { x: 248, y: 284, r: 7.5, fill: "url(#treeBallBlue)", delay: 1.0 },
];

const TREE_LIGHTS: { x: number; y: number; fill: string; delay: number }[] = [
  { x: 138, y: 112, fill: "#ffd166", delay: 0 },
  { x: 170, y: 104, fill: "#ff5c5c", delay: 0.5 },
  { x: 204, y: 124, fill: "#38d9a9", delay: 1 },
  { x: 112, y: 178, fill: "#74c0fc", delay: 0.3 },
  { x: 150, y: 188, fill: "#ffd166", delay: 1.3 },
  { x: 196, y: 186, fill: "#ff5c5c", delay: 0.8 },
  { x: 236, y: 172, fill: "#ffd166", delay: 1.6 },
  { x: 84, y: 246, fill: "#38d9a9", delay: 0.6 },
  { x: 128, y: 256, fill: "#ff5c5c", delay: 1.1 },
  { x: 176, y: 254, fill: "#74c0fc", delay: 0.2 },
  { x: 224, y: 248, fill: "#ffd166", delay: 1.5 },
  { x: 262, y: 234, fill: "#ff5c5c", delay: 0.9 },
  { x: 62, y: 306, fill: "#ffd166", delay: 1.2 },
  { x: 108, y: 314, fill: "#74c0fc", delay: 0.4 },
  { x: 162, y: 316, fill: "#38d9a9", delay: 1.7 },
  { x: 218, y: 310, fill: "#ff5c5c", delay: 0.7 },
  { x: 270, y: 300, fill: "#ffd166", delay: 1.4 },
];

/**
 * Refined SVG Christmas tree for the homepage hero: four layered pine
 * tiers with scalloped branch edges, snow caps, gold garland swags,
 * baubles, twinkling string lights, a gold star, gifts and snow ground.
 * Purely decorative; animation is disabled under prefers-reduced-motion
 * in styles.css.
 */
export function ChristmasTree({ className = "" }: { className?: string }) {
  return (
    <div className={`xmas-tree ${className}`.trim()} role="img" aria-label="Decorated Christmas tree">
      <svg viewBox="0 0 340 400" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="treePineTop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1f7a44" />
            <stop offset="100%" stopColor="#14532d" />
          </linearGradient>
          <linearGradient id="treePineMid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1a6b3c" />
            <stop offset="100%" stopColor="#0f3d21" />
          </linearGradient>
          <linearGradient id="treePineLow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#166534" />
            <stop offset="100%" stopColor="#0a2e19" />
          </linearGradient>
          <linearGradient id="treeTrunk" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#5b3a1e" />
            <stop offset="50%" stopColor="#7c4a24" />
            <stop offset="100%" stopColor="#4a2d16" />
          </linearGradient>
          <linearGradient id="treeGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="55%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#a16207" />
          </linearGradient>
          <radialGradient id="treeStarHalo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde68a" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="treeBallRed" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#ff6b6b" />
            <stop offset="55%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </radialGradient>
          <radialGradient id="treeBallGold" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="55%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#854d0e" />
          </radialGradient>
          <radialGradient id="treeBallBlue" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="55%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#0c4a6e" />
          </radialGradient>
          <linearGradient id="treeSnow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#dbeafe" />
          </linearGradient>
        </defs>

        {/* snow ground */}
        <ellipse cx="170" cy="364" rx="152" ry="24" fill="url(#treeSnow)" opacity="0.95" />
        <ellipse cx="96" cy="356" rx="58" ry="13" fill="#ffffff" opacity="0.85" />
        <ellipse cx="248" cy="358" rx="64" ry="14" fill="#ffffff" opacity="0.8" />

        {/* trunk */}
        <rect x="157" y="306" width="26" height="42" rx="5" fill="url(#treeTrunk)" />
        <path d="M164 312v30M176 312v30" stroke="#3f2812" strokeWidth="2" strokeLinecap="round" opacity="0.55" />

        {/* layered pine tiers, widest first */}
        <path
          d="M170 204 C126 250 84 282 38 310 Q66 298 88 316 Q110 300 132 318 Q152 302 170 320 Q188 302 208 318 Q230 300 252 316 Q274 298 302 310 C256 282 214 250 170 204 Z"
          fill="url(#treePineLow)"
        />
        <path
          d="M170 148 C134 190 100 220 62 248 Q86 238 104 254 Q122 240 140 256 Q156 242 170 258 Q184 242 200 256 Q218 240 236 254 Q254 238 278 248 C240 220 206 190 170 148 Z"
          fill="url(#treePineMid)"
        />
        <path
          d="M170 96 C142 132 116 158 88 182 Q108 174 122 188 Q136 176 150 190 Q162 178 170 192 Q180 178 192 190 Q206 176 220 188 Q234 174 252 182 C224 158 198 132 170 96 Z"
          fill="url(#treePineMid)"
        />
        <path
          d="M170 48 C150 78 132 102 112 124 Q128 118 138 128 Q150 118 160 130 Q170 120 180 130 Q192 118 202 128 Q214 118 228 124 C208 102 190 78 170 48 Z"
          fill="url(#treePineTop)"
        />

        {/* branch needle texture */}
        <g stroke="#22c55e" strokeWidth="2" strokeLinecap="round" opacity="0.28" fill="none">
          <path d="M146 92l-12 12M194 92l12 12M128 142l-14 13M214 142l14 13" />
          <path d="M106 204l-16 14M236 204l16 14M82 268l-18 15M260 268l18 15" />
          <path d="M150 272l-13 13M194 272l13 13M150 210l-12 12M192 210l12 12" />
        </g>
        <g stroke="#052e16" strokeWidth="2" strokeLinecap="round" opacity="0.35" fill="none">
          <path d="M158 118l-10 10M184 118l10 10M138 176l-12 11M204 176l12 11" />
          <path d="M116 240l-14 12M226 240l14 12M104 300l-15 12M238 300l15 12" />
        </g>

        {/* snow caps on branch edges */}
        <g stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.5">
          <path d="M124 116 Q146 96 166 66" />
          <path d="M216 116 Q196 94 178 68" />
          <path d="M100 172 Q128 146 156 112" />
          <path d="M242 172 Q214 146 186 114" />
          <path d="M76 238 Q112 208 146 168" />
          <path d="M266 238 Q230 208 196 170" />
          <path d="M54 300 Q96 268 134 228" />
          <path d="M288 300 Q246 268 208 230" />
        </g>

        {/* gold garland swags */}
        <g stroke="#d4af37" strokeWidth="2.2" fill="none" opacity="0.85" strokeLinecap="round">
          <path d="M126 110 Q170 138 214 110" />
          <path d="M102 168 Q170 204 238 168" />
          <path d="M74 234 Q170 276 266 234" />
          <path d="M50 296 Q170 342 290 296" />
        </g>

        {/* baubles */}
        {TREE_ORNAMENTS.map((ornament) => (
          <g key={`${ornament.x}-${ornament.y}`}>
            <rect x={ornament.x - 2.4} y={ornament.y - ornament.r - 3.4} width="4.8" height="3.6" rx="1" fill="url(#treeGold)" />
            <circle cx={ornament.x} cy={ornament.y} r={ornament.r} fill={ornament.fill} stroke="rgba(0,0,0,0.22)" strokeWidth="0.6" />
            <ellipse
              cx={ornament.x - ornament.r * 0.34}
              cy={ornament.y - ornament.r * 0.38}
              rx={ornament.r * 0.3}
              ry={ornament.r * 0.18}
              transform={`rotate(-28 ${ornament.x - ornament.r * 0.34} ${ornament.y - ornament.r * 0.38})`}
              fill="#ffffff"
              opacity="0.7"
            />
          </g>
        ))}

        {/* twinkling string lights */}
        {TREE_LIGHTS.map((light) => (
          <g key={`${light.x}-${light.y}`} className="xmas-tree-light" style={{ animationDelay: `${light.delay}s` }}>
            <circle cx={light.x} cy={light.y} r="6.5" fill={light.fill} opacity="0.22" />
            <circle cx={light.x} cy={light.y} r="3" fill={light.fill} />
            <circle cx={light.x - 1} cy={light.y - 1} r="1" fill="#ffffff" opacity="0.85" />
          </g>
        ))}

        {/* gold star */}
        <circle cx="170" cy="36" r="34" fill="url(#treeStarHalo)" className="xmas-tree-halo" />
        <polygon
          points="170,13 175.5,28.5 191.5,29 178.5,38.5 183,54 170,45 157,54 161.5,38.5 148.5,29 164.5,28.5"
          fill="url(#treeGold)"
          stroke="#92400e"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <circle cx="170" cy="36" r="3.2" fill="#fffbeb" opacity="0.9" />

        {/* gifts at the base */}
        <g>
          <rect x="62" y="336" width="46" height="30" rx="3" fill="#b91c1c" />
          <rect x="58" y="330" width="54" height="10" rx="3" fill="#dc2626" />
          <rect x="81" y="330" width="8" height="36" fill="#fde68a" />
          <path d="M85 330c-10-9-20-2-14 4 4 4 10 1 14-4zm0 0c10-9 20-2 14 4-4 4-10 1-14-4z" fill="#f59e0b" />
        </g>
        <g>
          <rect x="232" y="340" width="42" height="27" rx="3" fill="#166534" />
          <rect x="228" y="334" width="50" height="10" rx="3" fill="#15803d" />
          <rect x="249" y="334" width="8" height="33" fill="#fde68a" />
          <path d="M253 334c-9-8-18-2-12 4 4 3 9 0 12-4zm0 0c9-8 18-2 12 4-4 3-9 0-12-4z" fill="#dc2626" />
        </g>
        <g>
          <rect x="150" y="348" width="36" height="22" rx="3" fill="#1d4ed8" />
          <rect x="146" y="343" width="44" height="9" rx="3" fill="#2563eb" />
          <rect x="164" y="343" width="8" height="27" fill="#fde68a" />
        </g>
      </svg>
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
            label="Christmas Tree (home)"
            icon={<TreePine size={14} />}
            on={prefs.tree}
            disabled={!prefs.enabled}
            onToggle={() => update({ tree: !prefs.tree })}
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
