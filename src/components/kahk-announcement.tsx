"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Bump the version to show the announcement again to everyone. */
const SEEN_KEY = "diine:kahk-announcement:v1";

/** Pages where a pop-up would interrupt the customer mid-task. */
const QUIET = ["/checkout", "/cart", "/events/", "/order/"];

/**
 * Tells customers the Kahk menu is new. Shown once per browser, a moment after
 * the page settles, and never mid-checkout. Closing it, or following it to the
 * menu, both count as seen.
 */
export function KahkAnnouncement() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (QUIET.some((p) => pathname.startsWith(p))) return;
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
    } catch {
      return; // storage blocked: better never shown than shown on every page
    }
    const t = window.setTimeout(() => setOpen(true), 1200);
    return () => window.clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function close() {
    try {
      localStorage.setItem(SEEN_KEY, new Date().toISOString());
    } catch {}
    setOpen(false);
  }

  function seeKahk(e: React.MouseEvent) {
    close();
    // Already on the menu: use its own bar, so Kahk lands below it.
    const chip = document.querySelector<HTMLElement>('[data-slug="kahk"]');
    if (chip) {
      e.preventDefault();
      chip.click();
      return;
    }
    e.preventDefault();
    router.push("/menu#kahk");
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kahk-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 backdrop-blur-sm sm:items-center"
      onClick={close}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-line bg-cream p-7 shadow-xl sm:p-9"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute end-3 top-3 p-2 text-ink-faint transition-colors hover:text-ink"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>

        <p className="eyebrow">New on the menu</p>
        <h2
          id="kahk-title"
          className="mt-3 font-display text-[30px] font-semibold leading-tight text-ink sm:text-[34px]"
        >
          Kahk is here
        </h2>
        <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
          Plain, malban, agwa, agameya and ein gamal kahk, ghorayeba, petit four
          and biscuits, by the kilo. Or try an assorted box of 1 kg or 1.5 kg.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link
            href="/menu#kahk"
            onClick={seeKahk}
            className="btn-primary"
          >
            See the Kahk menu
          </Link>
          <button
            type="button"
            onClick={close}
            className="px-3 py-3 text-[15px] text-ink-soft transition-colors hover:text-ink"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
