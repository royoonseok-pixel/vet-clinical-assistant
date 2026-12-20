"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";

export type ToastTone = "info" | "success" | "error" | "warning";

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function triggerGlassToast(message: string, tone: ToastTone = "info") {
  switch (tone) {
    case "success":
      toast.success(message);
      break;
    case "error":
      toast.error(message);
      break;
    case "warning":
      toast.warning(message);
      break;
    default:
      toast.info(message);
      break;
  }
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: (message: string, tone: ToastTone = "info") => {
        triggerGlassToast(message, tone);
      },
    };
  }
  return ctx;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const showToast = useCallback(
    (message: string, tone: ToastTone = "info") => {
      triggerGlassToast(message, tone);
    },
    [],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <GlassToaster
        aria-label="시스템 알림"
        side="bottom"
        align="end"
        title="임상 알림"
        labels={{ less: "접기", clear: "모두 지우기" }}
      />
    </ToastContext.Provider>
  );
}
