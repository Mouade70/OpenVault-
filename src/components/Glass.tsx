import { LiquidGlass, useBrowserDetection } from "@creativoma/liquid-glass";
import { useEffect, useState, type CSSProperties, type ElementType, type ReactNode } from "react";

/**
 * OpenVault glass material — real Liquid Glass via @creativoma/liquid-glass
 * (MIT, zero deps). Per Apple HIG layer discipline this is ONLY for the
 * functional layer that floats above content: header, sidebar, tab bar,
 * palette, sheets, hero search, filter pills, segmented controls and
 * prominent buttons. Content cards stay opaque.
 *
 * Variants:
 *  - "regular": text-heavy chrome (sidebar, palette, sheet). Stronger tint,
 *    more blur, no edge refraction (large surface, legibility first).
 *  - "clear": small controls over rich content (tab bar, pills, buttons).
 *    Light tint + Chromium edge refraction; Safari/Firefox/reduced-motion
 *    fall back to the library's regular frost automatically.
 */

function useDarkTheme(): boolean {
  const [dark, setDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark",
  );
  useEffect(() => {
    const root = document.documentElement;
    const update = () => setDark(root.dataset.theme === "dark");
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

export interface GlassSurfaceProps {
  as?: ElementType;
  variant?: "regular" | "clear";
  className?: string;
  contentClassName?: string;
  style?: CSSProperties;
  children?: ReactNode;
  [key: string]: unknown;
}

export function GlassSurface({
  as = "div",
  variant = "regular",
  className,
  contentClassName,
  style,
  children,
  ...rest
}: GlassSurfaceProps) {
  const dark = useDarkTheme();
  const { prefersReducedTransparency } = useBrowserDetection();
  const clear = variant === "clear";
  const tint = prefersReducedTransparency
    ? dark
      ? "rgba(26, 28, 34, 0.94)"
      : "rgba(255, 255, 255, 0.94)"
    : dark
      ? clear
        ? "rgba(24, 26, 34, 0.89)"
        : "rgba(22, 24, 32, 0.90)"
      : clear
        ? "rgba(255, 255, 255, 0.83)"
        : "rgba(255, 255, 255, 0.87)";
  return (
    <LiquidGlass
      as={as}
      className={className}
      contentClassName={contentClassName}
      style={style}
      tintColor={tint}
      backdropBlur={clear ? 20 : 24}
      displacementScale={clear ? 60 : 36}
      turbulenceBaseFrequency="0.01 0.01"
      refraction={clear && !prefersReducedTransparency ? 0.65 : 0}
      {...rest}
    >
      {children}
    </LiquidGlass>
  );
}
