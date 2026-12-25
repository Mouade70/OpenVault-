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
      <Search size={16} aria-hidden="true" className="field-icon" />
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
      {value && !busy && (
        <button
          type="button"
          className="field-clear"
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
          aria-label="Clear search"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
