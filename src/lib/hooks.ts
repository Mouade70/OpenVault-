import { useCallback, useEffect, useRef, useState } from "react";
export interface AsyncState<T> {
  data?: T;
  error?: string;
  loading: boolean;
  reload: () => void;
}

export function useAsync<T>(run: (signal: AbortSignal) => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let alive = true;
    setState((prev) => ({ data: prev.data, loading: true }));
    run(controller.signal)
      .then((data) => {
        if (alive) setState({ data, loading: false });
      })
      .catch((error: Error) => {
        if (!alive || error.name === "AbortError") return;
        setState({ error: error.message, loading: false });
      });
    return () => {
      alive = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);
  return { ...state, reload };
}

export function useDebounced<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useSeo(title: string, description?: string) {
  useEffect(() => {
    document.title = title;
    if (description) {
      const tag = document.querySelector('meta[name="description"]');
      tag?.setAttribute("content", description.slice(0, 300));
      document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
    }
  }, [title, description]);
}

export function useCopy(): [boolean, (text: string) => void] {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = useCallback((text: string) => {
    const done = () => {
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    };
    navigator.clipboard?.writeText(text).then(done).catch(() => {
      // Clipboard blocked (insecure context): fall back to a prompt so the link is still copyable.
      window.prompt("Copy this link", text);
    });
  }, []);
  return [copied, copy];
}
