"use client";

import React, { useEffect } from "react";
import { ArrowLeft, Delete, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TactileNumpadProps {
  title: string;
  unit?: string;
  value: string;
  onChange: (val: string) => void;
  onClose: () => void;
  onConfirm?: () => void;
  allowDecimal?: boolean;
  maxLength?: number;
}

export function TactileNumpad({
  title,
  unit,
  value,
  onChange,
  onClose,
  onConfirm,
  allowDecimal = true,
  maxLength = 8,
}: TactileNumpadProps) {
  // Prevent body scrolling while numpad is open
  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, []);

  const handlePress = (key: string) => {
    if (key === ".") {
      if (!allowDecimal) return;
      if (value.includes(".")) return;
      if (!value) {
        onChange("0.");
        return;
      }
    }
    if (value.length < maxLength) {
      onChange(value === "0" && key !== "." ? key : value + key);
    }
  };

  const handleBackspace = () => {
    onChange(value.length <= 1 ? "" : value.slice(0, -1));
  };

  const handleClear = () => {
    onChange("");
  };

  const handleDone = () => {
    if (onConfirm) onConfirm();
    onClose();
  };

  const keys = [
    "1", "2", "3",
    "4", "5", "6",
    "7", "8", "9",
    allowDecimal ? "." : "C", "0", "back",
  ];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/50 backdrop-blur-xs animate-fade-in">
      <div className="mx-auto flex h-full w-full max-w-lg flex-col bg-slate-50 shadow-2xl">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 shadow-xs">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-slate-100 p-3 text-slate-700 active:scale-95"
            aria-label="Back"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div className="text-center">
            <p className="text-lg font-extrabold text-ink-900">{title}</p>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="flex min-h-[48px] items-center rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700 active:scale-95 hover:bg-rose-100"
          >
            Clear
          </button>
        </header>

        {/* Display */}
        <div className="flex flex-col items-center justify-center py-6 px-4">
          <div className="flex w-full flex-col items-center justify-center rounded-3xl border-2 border-brand-200 bg-white px-6 py-5 shadow-sm">
            <p className="text-5xl font-extrabold tracking-tight text-ink-900 sm:text-6xl">
              {value || "0"}
            </p>
            {unit && (
              <p className="mt-1 text-base font-bold text-slate-500">
                {unit}
              </p>
            )}
          </div>
        </div>

        {/* Tactile Keypad */}
        <div className="grid flex-1 grid-cols-3 gap-3 px-4 pb-3">
          {keys.map((k, idx) => (
            <button
              key={`${k}-${idx}`}
              type="button"
              onClick={() => {
                if (k === "back") handleBackspace();
                else if (k === "C") handleClear();
                else handlePress(k);
              }}
              className={cn(
                "flex min-h-[64px] items-center justify-center rounded-2xl text-3xl font-extrabold shadow-sm transition-all active:scale-95 active:shadow-inner",
                k === "back"
                  ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                  : k === "C"
                  ? "bg-rose-100 text-rose-800 hover:bg-rose-200"
                  : "bg-white text-ink-900 hover:bg-slate-100"
              )}
            >
              {k === "back" ? <Delete className="h-8 w-8 text-amber-900" /> : k}
            </button>
          ))}
        </div>

        {/* Confirmation Button */}
        <div className="p-4 pt-0">
          <button
            type="button"
            onClick={handleDone}
            className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-2xl font-extrabold text-white shadow-lg shadow-emerald-600/30 transition-all hover:bg-emerald-700 active:scale-98"
          >
            <Check className="h-7 w-7" />
            <span>Confirm & Done</span>
          </button>
        </div>
      </div>
    </div>
  );
}
