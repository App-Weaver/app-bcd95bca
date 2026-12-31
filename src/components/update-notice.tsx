"use client";

import { useEffect, useState } from "react";

const buildVersion = process.env.NEXT_PUBLIC_APP_VERSION ?? "";
const checkIntervalMs = 60_000;

export function UpdateNotice() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !buildVersion) return;

    let cancelled = false;
    const checkVersion = async () => {
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        if (!response.ok) return;
        const { version } = (await response.json()) as { version?: unknown };
        if (!cancelled && typeof version === "string" && version && version !== buildVersion) {
          setUpdateAvailable(true);
        }
      } catch {
        // Stay silent when the check fails.
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void checkVersion();
    };

    const intervalId = window.setInterval(checkVersion, checkIntervalMs);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  if (!updateAvailable || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="wpa-tag animate-notice-in fixed right-4 bottom-4 z-50 flex items-center gap-3 px-4 py-3 text-sm text-[#2B2A24]"
    >
      <span className="font-bold">An update is available.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="wpa-cta wpa-display px-3 py-1.5 text-xs font-bold transition"
      >
        Refresh
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss update notice"
        className="rounded-[4px] border border-[#2B2A24]/30 bg-[#E6DEC8] px-1.5 font-bold text-[#2B2A24] transition hover:bg-[#D5C5A3]"
      >
        ×
      </button>
    </div>
  );
}
