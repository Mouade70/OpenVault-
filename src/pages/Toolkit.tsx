import {
  Binary,
  Braces,
  CaseSensitive,
  Clock,
  Copy,
  Fingerprint,
  GitCompare,
  Hash,
  KeyRound,
  Link2,
  Palette,
  Regex,
  Type,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { useCopy, useSeo } from "../lib/hooks";
import { toast } from "../components/Toaster";
import type { LucideIcon } from "lucide-react";

/* ---------------------------------------------------------------- helpers */

function fold(text: string): string {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): string {
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function words(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  const full = clean.length === 3 ? clean.split("").map((char) => char + char).join("") : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function rgbToHsl(r: number, g: number, b: number): string {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const light = (max + min) / 2;
  const delta = max - min;
  let hue = 0;
  if (delta) {
    if (max === rn) hue = ((gn - bn) / delta) % 6;
    else if (max === gn) hue = (bn - rn) / delta + 2;
    else hue = (rn - gn) / delta + 4;
    hue = Math.round(hue * 60);
    if (hue < 0) hue += 360;
  }
  const sat = delta ? delta / (1 - Math.abs(2 * light - 1)) : 0;
  return `hsl(${hue} ${Math.round(sat * 100)}% ${Math.round(light * 100)}%)`;
}

function diffLines(before: string, after: string): string {
  const a = before.split("\n");
  const b = after.split("\n");
  const rows: string[] = [];
  const table: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      rows.push(`  ${a[i]}`);
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      rows.push(`- ${a[i++]}`);
    } else {
      rows.push(`+ ${b[j++]}`);
    }
  }
  while (i < a.length) rows.push(`- ${a[i++]}`);
  while (j < b.length) rows.push(`+ ${b[j++]}`);
  return rows.join("\n") || "No differences.";
}

/* ------------------------------------------------------------- components */

function Panel({ children }: { children: ReactNode }) {
  return <div className="tool-panel">{children}</div>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="tool-label">{label}</span>
      {children}
    </div>
  );
}

function CopyButton({ value }: { value: string }) {
  const [copied, copy] = useCopy();
  return (
    <button className="btn btn-sm" onClick={() => copy(value)} disabled={!value}>
      <Copy size={13} /> {copied ? "Copied" : "Copy"}
    </button>
  );
}

function HashTool() {
  const [text, setText] = useState("");
  const [algorithm, setAlgorithm] = useState("SHA-256");
  const [digest, setDigest] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const bytes = await crypto.subtle.digest(algorithm, new TextEncoder().encode(text));
      setDigest(
        [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join(""),
      );
    } catch (error) {
      toast((error as Error).message, "warning");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel>
      <Field label="Text">
        <textarea className="tool-area" value={text} onChange={(event) => setText(event.target.value)} placeholder="Text to hash…" />
      </Field>
      <div className="tool-row">
        <select className="select" value={algorithm} onChange={(event) => setAlgorithm(event.target.value)} aria-label="Hash algorithm">
          {["SHA-256", "SHA-1", "SHA-384", "SHA-512"].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <button className="btn btn-sm btn-primary" onClick={run} disabled={busy || !text}>
          {busy ? "Hashing…" : "Hash"}
        </button>
      </div>
      <div className="tool-output">{digest || "Digest appears here. Computed locally with Web Crypto."}</div>
      <CopyButton value={digest} />
    </Panel>
  );
}

function Base64Tool() {
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const [text, setText] = useState("");
  const output = useMemo(() => {
    if (!text) return "";
    try {
      return mode === "encode" ? toBase64(text) : fromBase64(text);
    } catch {
      return "Invalid input for this direction.";
    }
  }, [text, mode]);

  const swap = () => {
    if (!output || output.startsWith("Invalid")) return;
    setText(output);
    setMode(mode === "encode" ? "decode" : "encode");
  };

  return (
    <Panel>
      <div className="tool-row">
        <div className="seg">
          <button aria-pressed={mode === "encode"} onClick={() => setMode("encode")}>
            Encode
          </button>
          <button aria-pressed={mode === "decode"} onClick={() => setMode("decode")}>
            Decode
          </button>
        </div>
        <button className="btn btn-sm" onClick={swap} disabled={!output}>
          Use output as input
        </button>
      </div>
      <Field label="Input">
        <textarea className="tool-area" value={text} onChange={(event) => setText(event.target.value)} spellCheck={false} />
      </Field>
      <div className="tool-output">{output || "UTF-8 safe. Binary files are out of scope."}</div>
      <CopyButton value={output} />
    </Panel>
  );
}

function UrlTool() {
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const [text, setText] = useState("");
  const output = useMemo(() => {
    try {
      return mode === "encode" ? encodeURIComponent(text) : decodeURIComponent(text);
    } catch {
      return "Malformed percent-encoding.";
    }
  }, [text, mode]);

  return (
    <Panel>
      <div className="seg">
        <button aria-pressed={mode === "encode"} onClick={() => setMode("encode")}>
          Component encode
        </button>
        <button aria-pressed={mode === "decode"} onClick={() => setMode("decode")}>
          Decode
        </button>
      </div>
      <Field label="Input">
        <textarea className="tool-area" value={text} onChange={(event) => setText(event.target.value)} spellCheck={false} />
      </Field>
      <div className="tool-output">{output}</div>
      <CopyButton value={output} />
    </Panel>
  );
}

function JsonTool() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ output: string; status: string; ok: boolean }>({
    output: "",
    status: "Paste JSON to validate.",
    ok: true,
  });

  const format = (spaces: number) => {
    try {
      const parsed = JSON.parse(text) as unknown;
      setResult({ output: JSON.stringify(parsed, null, spaces), status: "Valid JSON.", ok: true });
    } catch (error) {
      setResult({ output: "", status: (error as Error).message, ok: false });
    }
  };

  return (
    <Panel>
      <Field label="JSON">
        <textarea className="tool-area" value={text} onChange={(event) => setText(event.target.value)} spellCheck={false} />
      </Field>
      <div className="tool-row">
        <button className="btn btn-sm" onClick={() => format(2)}>
          Format
        </button>
        <button className="btn btn-sm" onClick={() => format(0)}>
          Minify
        </button>
        <span className={`tool-status ${result.ok ? "tool-status-ok" : "tool-status-bad"}`}>{result.status}</span>
      </div>
      <div className="tool-output">{result.output}</div>
      <CopyButton value={result.output} />
    </Panel>
  );
}

function JwtTool() {
  const [token, setToken] = useState("");
  const decoded = useMemo(() => {
    const parts = token.trim().split(".");
    if (parts.length < 2) return null;
    const read = (part: string) => {
      const base64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)))) as unknown;
    };
    try {
      return { header: read(parts[0]), payload: read(parts[1]) };
    } catch {
      return null;
    }
  }, [token]);

  return (
    <Panel>
      <div className="notice notice-amber">
        <KeyRound size={15} />
        <div>Decoding only. The signature is not verified, so a readable token proves nothing about authenticity.</div>
      </div>
      <Field label="JWT">
        <textarea className="tool-area" style={{ minHeight: 110 }} value={token} onChange={(event) => setToken(event.target.value)} spellCheck={false} />
      </Field>
      {decoded ? (
        <div className="tool-grid2">
          <div>
            <span className="tool-label">Header</span>
            <pre className="tool-output">{JSON.stringify(decoded.header, null, 2)}</pre>
          </div>
          <div>
            <span className="tool-label">Payload</span>
            <pre className="tool-output">{JSON.stringify(decoded.payload, null, 2)}</pre>
          </div>
        </div>
      ) : (
        <p className={`tool-status ${token ? "tool-status-bad" : ""}`}>
          {token ? "Not a decodable JWT." : "Paste a token to inspect its claims."}
        </p>
      )}
    </Panel>
  );
}

function TimeTool() {
  const [value, setValue] = useState(String(Math.floor(Date.now() / 1000)));
  const parsed = useMemo(() => {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const numeric = /^-?\d+$/.test(trimmed) ? Number(trimmed) : NaN;
    const date = Number.isFinite(numeric)
      ? new Date(trimmed.length <= 10 ? numeric * 1000 : numeric)
      : new Date(trimmed);
    if (Number.isNaN(date.getTime())) return null;
    return {
      iso: date.toISOString(),
      local: date.toLocaleString(),
      unix: Math.floor(date.getTime() / 1000),
      unixMs: date.getTime(),
    };
  }, [value]);

  return (
    <Panel>
      <div className="tool-row">
        <button className="btn btn-sm" onClick={() => setValue(String(Math.floor(Date.now() / 1000)))}>
          Now (seconds)
        </button>
        <button className="btn btn-sm" onClick={() => setValue(String(Date.now()))}>
          Now (ms)
        </button>
      </div>
      <Field label="Unix seconds, milliseconds or an ISO date">
        <input className="tool-area" style={{ minHeight: 0, height: 40 }} value={value} onChange={(event) => setValue(event.target.value)} />
      </Field>
      {parsed ? (
        <div className="stack gap-1">
          {Object.entries(parsed).map(([label, output]) => (
            <div className="kv" key={label}>
              <dt>{label}</dt>
              <dd className="mono">{String(output)}</dd>
            </div>
          ))}
        </div>
      ) : (
        <p className="tool-status tool-status-bad">Not a valid date or timestamp.</p>
      )}
    </Panel>
  );
}

function UuidTool() {
  const [count, setCount] = useState(5);
  const [list, setList] = useState<string[]>([]);
  const generate = () => setList(Array.from({ length: Math.min(50, Math.max(1, count)) }, () => crypto.randomUUID()));

  return (
    <Panel>
      <div className="tool-row">
        <input
          className="tool-area"
          style={{ minHeight: 0, height: 40, width: 90 }}
          type="number"
          min={1}
          max={50}
          value={count}
          onChange={(event) => setCount(Number(event.target.value))}
          aria-label="How many UUIDs"
        />
        <button className="btn btn-sm btn-primary" onClick={generate}>
          Generate v4 UUIDs
        </button>
        <CopyButton value={list.join("\n")} />
      </div>
      <div className="tool-output">{list.join("\n") || "Generated with crypto.randomUUID()."}</div>
    </Panel>
  );
}

function DiffTool() {
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [output, setOutput] = useState("");

  const run = () => {
    const a = before.split("\n");
    const b = after.split("\n");
    if (a.length * b.length > 250_000) {
      setOutput("Too large to compare here (over ~250k line pairs). Split the input first.");
      return;
    }
    setOutput(diffLines(before, after));
  };

  return (
    <Panel>
      <div className="tool-grid2">
        <Field label="Before">
          <textarea className="tool-area" value={before} onChange={(event) => setBefore(event.target.value)} spellCheck={false} />
        </Field>
        <Field label="After">
          <textarea className="tool-area" value={after} onChange={(event) => setAfter(event.target.value)} spellCheck={false} />
        </Field>
      </div>
      <div className="tool-row">
        <button className="btn btn-sm btn-primary" onClick={run}>
          Compare lines
        </button>
        <span className="tiny faint">Line-based LCS diff. Prefixes: space unchanged, − removed, + added.</span>
      </div>
      <pre className="tool-output" style={{ whiteSpace: "pre" }}>{output}</pre>
    </Panel>
  );
}

function CaseTool() {
  const [text, setText] = useState("");
  const parts = words(text);
  const variants = {
    camelCase: parts.map((word, index) => (index ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word.toLowerCase())).join(""),
    PascalCase: parts.map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase()).join(""),
    snake_case: parts.map((word) => word.toLowerCase()).join("_"),
    "kebab-case": parts.map((word) => word.toLowerCase()).join("-"),
    "Title Case": parts.map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase()).join(" "),
    CONSTANT_CASE: parts.map((word) => word.toUpperCase()).join("_"),
  };

  return (
    <Panel>
      <Field label="Input">
        <input className="tool-area" style={{ minHeight: 0, height: 40 }} value={text} onChange={(event) => setText(event.target.value)} />
      </Field>
      <div className="stack gap-1">
        {Object.entries(variants).map(([label, value]) => (
          <div className="dl-item" key={label}>
            <span className="dl-kind">{label}</span>
            <span className="dl-item-main mono">{value || "—"}</span>
            <CopyButton value={value} />
          </div>
        ))}
      </div>
    </Panel>
  );
}

function SlugTool() {
  const [text, setText] = useState("");
  const slug = fold(text)
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

  return (
    <Panel>
      <Field label="Title">
        <input className="tool-area" style={{ minHeight: 0, height: 40 }} value={text} onChange={(event) => setText(event.target.value)} placeholder="Crème brûlée & café" />
      </Field>
      <div className="tool-output">{slug || "—"}</div>
      <CopyButton value={slug} />
      <p className="tiny faint">Accents are folded to ASCII; non-Latin scripts are preserved.</p>
    </Panel>
  );
}

function RegexTool() {
  const [pattern, setPattern] = useState("");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState("");

  const result = useMemo(() => {
    if (!pattern) return { matches: [] as string[], error: "" };
    try {
      const safe = flags.replace(/[^gimsuy]/g, "");
      const expression = new RegExp(pattern, safe.includes("g") ? safe : safe + "g");
      const matches = [...text.slice(0, 20_000).matchAll(expression)].slice(0, 200).map((match) => {
        const index = match.index ?? 0;
        return `${index}: ${match[0]}`;
      });
      return { matches, error: "" };
    } catch (error) {
      return { matches: [], error: (error as Error).message };
    }
  }, [pattern, flags, text]);

  return (
    <Panel>
      <div className="tool-row">
        <div className="field" style={{ flex: 1 }}>
          <Regex size={14} aria-hidden="true" />
          <input value={pattern} onChange={(event) => setPattern(event.target.value)} placeholder="Pattern, e.g. \\b\\w+@\\w+\\.\\w+" aria-label="Pattern" />
        </div>
        <div className="field" style={{ width: 90 }}>
          <input value={flags} onChange={(event) => setFlags(event.target.value)} aria-label="Flags" />
        </div>
      </div>
      <Field label="Test text">
        <textarea className="tool-area" value={text} onChange={(event) => setText(event.target.value)} spellCheck={false} />
      </Field>
      {result.error ? (
        <p className="tool-status tool-status-bad">{result.error}</p>
      ) : (
        <>
          <p className="tool-status tool-status-ok">{result.matches.length} match{result.matches.length === 1 ? "" : "es"}</p>
          <div className="tool-output">{result.matches.join("\n") || "No matches."}</div>
        </>
      )}
    </Panel>
  );
}

function ColorTool() {
  const [hex, setHex] = useState("#2f6feb");
  const rgb = hexToRgb(hex);
  const output = rgb
    ? `HEX   ${hex.startsWith("#") ? hex : "#" + hex}\nRGB   rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})\nHSL   ${rgbToHsl(...rgb)}`
    : "Enter a 3- or 6-digit hex colour.";

  return (
    <Panel>
      <div className="tool-row">
        <input type="color" value={rgb ? `#${[hex.replace("#", "")].map((v) => (v.length === 3 ? v.split("").map((c) => c + c).join("") : v))[0]}` : "#000000"} onChange={(event) => setHex(event.target.value)} aria-label="Pick a colour" style={{ width: 46, height: 38, border: "1px solid var(--line)", borderRadius: 8, background: "none" }} />
        <div className="field" style={{ flex: 1 }}>
          <input value={hex} onChange={(event) => setHex(event.target.value)} aria-label="Hex colour" />
        </div>
      </div>
      <div className="tool-output">{output}</div>
      <CopyButton value={output} />
    </Panel>
  );
}

/* ------------------------------------------------------------------ page */

interface Tool {
  id: string;
  title: string;
  note: string;
  icon: LucideIcon;
  render: () => ReactNode;
}

const TOOLS: Tool[] = [
  { id: "hash", title: "Hash generator", note: "SHA-1/256/384/512 via Web Crypto", icon: Hash, render: () => <HashTool /> },
  { id: "base64", title: "Base64", note: "UTF-8 encode and decode", icon: Binary, render: () => <Base64Tool /> },
  { id: "url", title: "URL encoder", note: "Component encode and decode", icon: Link2, render: () => <UrlTool /> },
  { id: "json", title: "JSON formatter", note: "Validate, format, minify", icon: Braces, render: () => <JsonTool /> },
  { id: "jwt", title: "JWT inspector", note: "Decode claims, never verify", icon: KeyRound, render: () => <JwtTool /> },
  { id: "time", title: "Timestamp", note: "Unix, ISO and local time", icon: Clock, render: () => <TimeTool /> },
  { id: "uuid", title: "UUID v4", note: "Cryptographic random ids", icon: Fingerprint, render: () => <UuidTool /> },
  { id: "diff", title: "Text diff", note: "Line-based LCS", icon: GitCompare, render: () => <DiffTool /> },
  { id: "case", title: "Case converter", note: "camel, snake, kebab, title", icon: CaseSensitive, render: () => <CaseTool /> },
  { id: "slug", title: "Slug generator", note: "Accent folding, URL safe", icon: Type, render: () => <SlugTool /> },
  { id: "regex", title: "Regex tester", note: "Pattern, flags, matches", icon: Regex, render: () => <RegexTool /> },
  { id: "color", title: "Colour converter", note: "HEX, RGB and HSL", icon: Palette, render: () => <ColorTool /> },
];

export function ToolkitPage() {
  useSeo(
    "Developer toolkit — OpenVault",
    "Twelve utilities that run entirely in your browser: hashes, Base64, JSON, JWT decoding, timestamps, UUIDs, text diff, case, slugs, regex and colours.",
  );
  const { t } = useI18n();
  const [active, setActive] = useState(TOOLS[0].id);
  const tool = TOOLS.find((entry) => entry.id === active) ?? TOOLS[0];

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Twelve local utilities</p>
        <h1 className="h1">{t("nav.toolkit")}</h1>
        <p className="lede">
          Everything here runs in this tab. No input is uploaded, logged or sent to a model. The JWT tool decodes only —
          it never claims a token is valid.
        </p>
      </div>

      <div className="tool-layout">
        <nav className="tool-nav" aria-label="Tools">
          {TOOLS.map((entry) => {
            const Icon = entry.icon;
            return (
              <button key={entry.id} aria-pressed={entry.id === tool.id} onClick={() => setActive(entry.id)}>
                <Icon size={15} />
                {entry.title}
              </button>
            );
          })}
        </nav>

        <section aria-label={tool.title}>
          <div className="stack gap-1" style={{ marginBottom: 14 }}>
            <h2 className="h2">{tool.title}</h2>
            <p className="small muted">{tool.note}</p>
          </div>
          {tool.render()}
        </section>
      </div>
    </div>
  );
}
