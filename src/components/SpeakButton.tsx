"use client";

import { useState, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

function subscribe() {
  return () => {};
}

function getClientSnapshot() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function getServerSnapshot() {
  return true;
}

export function SpeakButton({
  text,
  label = "Listen",
  variant = "default",
  className,
}: {
  text: string;
  label?: string;
  variant?: "default" | "compact" | "chip";
  className?: string;
}) {
  const [speaking, setSpeaking] = useState(false);
  const supported = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  function handleSpeak(e: React.MouseEvent) {
    e.stopPropagation();
    if (!supported || typeof window === "undefined" || !window.speechSynthesis) return;

    try {
      if (speaking) {
        window.speechSynthesis.cancel();
        setSpeaking(false);
        return;
      }

      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-IN";
      u.rate = 0.9;

      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);

      setSpeaking(true);
      window.speechSynthesis.speak(u);
    } catch {
      setSpeaking(false);
    }
  }

  if (!supported) return null;

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={handleSpeak}
        title={label}
        aria-label={label}
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center rounded-xl transition-all active:scale-95",
          speaking
            ? "bg-brand-600 text-white shadow-md shadow-brand-500/30 animate-pulse"
            : "bg-white/80 text-brand-700 shadow-xs ring-1 ring-black/5 hover:bg-brand-50 hover:text-brand-800",
          className
        )}
      >
        {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>
    );
  }

  if (variant === "chip") {
    return (
      <button
        type="button"
        onClick={handleSpeak}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-all active:scale-95",
          speaking
            ? "bg-brand-600 text-white shadow-sm animate-pulse ring-2 ring-brand-300"
            : "bg-brand-50 text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100",
          className
        )}
      >
        <Volume2 className="h-3.5 w-3.5 shrink-0" />
        <span>{speaking ? "Stop" : label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleSpeak}
      className={cn(
        "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold shadow-md transition-all active:scale-98",
        speaking
          ? "bg-rose-600 text-white shadow-rose-500/30 ring-2 ring-rose-300"
          : "bg-brand-500 text-white shadow-brand-500/30 hover:bg-brand-600",
        className
      )}
    >
      {speaking ? <VolumeX className="h-5 w-5 animate-pulse" /> : <Volume2 className="h-5 w-5" />}
      <span>{speaking ? "Stop Audio" : label}</span>
    </button>
  );
}
