import { SlidersHorizontal, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useI18n } from "../i18n";

/**
 * Filter toolbar. Desktop: full bar as before. Mobile: collapses to a
 * single compact sticky row (Filters button); tapping opens the full
 * filter panel as an opaque sheet-like block under the header instead of
 * a giant pinned panel covering the screen while scrolling.
 */
export function FilterBar({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  return (
    <div className={`toolbar filterbar${open ? " open" : ""}`}>
      <button
        type="button"
        className="chip filter-toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X size={15} aria-hidden="true" /> : <SlidersHorizontal size={15} aria-hidden="true" />}
        {t("action.filters")}
      </button>
      {children}
    </div>
  );
}
