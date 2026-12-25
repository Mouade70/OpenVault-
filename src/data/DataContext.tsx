import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useAsync } from "../lib/hooks";
import { loadLocal, type LocalIndex } from "../lib/providers/local";
import { setSearchIndex } from "../lib/search";

interface DataContextValue extends LocalIndex {
  loading: boolean;
  error?: string;
  reload: () => void;
}

const empty: LocalIndex = { items: [], files: {}, demo: false, generatedAt: "" };

const DataContext = createContext<DataContextValue>({ ...empty, loading: true, reload: () => {} });

export function DataProvider({ children }: { children: ReactNode }) {
  const { data, loading, error, reload } = useAsync(() => loadLocal(), []);

  useEffect(() => {
    if (data) setSearchIndex(data.items);
  }, [data]);

  const value = useMemo<DataContextValue>(
    () => ({ ...(data ?? empty), loading, error, reload }),
    [data, loading, error, reload],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  return useContext(DataContext);
}
