import { Search, X } from "lucide-react";
import { useRef } from "react";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  onSubmit?: () => void;
  busy?: boolean;
}

export function SearchField({ value, onChange, placeholder, autoFocus, onSubmit, busy }: SearchFieldProps) {
  const ref = useRef<HTMLInputElement>(null);

  return (
    <div className="field">
      <Search size={15} aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        value={value}
        autoFocus={autoFocus}
        placeholder={placeholder ?? "Search…"}
        aria-label={placeholder ?? "Search"}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onSubmit?.();
          if (event.key === "Escape") onChange("");
        }}
      />
      {busy && <span className="spinner" aria-hidden="true" />}
      {value && (
        <button
          type="button"
          className="icon-btn"
          style={{ width: 24, height: 24 }}
          onClick={() => onChange("")}
          aria-label="Clear search"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}
