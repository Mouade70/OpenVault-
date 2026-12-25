import { Check, Info, TriangleAlert, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

export type ToastTone = "info" | "success" | "warning";

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

let nextId = 1;
let items: Toast[] = [];
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function toast(message: string, tone: ToastTone = "info") {
  const entry = { id: nextId++, message, tone };
  items = [...items, entry].slice(-3);
  emit();
  window.setTimeout(() => dismissToast(entry.id), 3800);
}

export function dismissToast(id: number) {
  items = items.filter((item) => item.id !== id);
  emit();
}

function useToasts(): Toast[] {
  const [snapshot, setSnapshot] = useState(items);
  useEffect(() => {
    const listener = () => setSnapshot(items);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return snapshot;
}

const ICONS = { info: Info, success: Check, warning: TriangleAlert };

export function Toaster() {
  const toasts = useToasts();
  const reduce = useReducedMotion();
  return (
    <div className="toaster" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((entry) => {
          const Icon = ICONS[entry.tone];
          return (
            <motion.div
              key={entry.id}
              className={`toast toast-${entry.tone}`}
              initial={reduce ? false : { opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? undefined : { opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 0.61, 0.36, 1] }}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{entry.message}</span>
              <button onClick={() => dismissToast(entry.id)} aria-label="Dismiss notification">
                <X size={13} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
