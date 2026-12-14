"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./logo";
import { useCart } from "@/lib/cart";

const NAV = [
  { href: "/menu", label: "Menu" },
  { href: "/our-work", label: "Our Work" },
  { href: "/events", label: "Events" },
];

export function SiteHeader() {
  const { count, ready } = useCart();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Search lives on the menu. From anywhere else, go there with the box ready;
  // on the menu already, just put the cursor in it.
  const openSearch = () => {
    const box = document.getElementById("menu-search") as HTMLInputElement | null;
    if (box) {
      box.focus({ preventScroll: true });
      box.scrollIntoView({ block: "nearest" });
      return;
    }
    router.push("/menu?search=1");
  };

  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line-soft bg-cream/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-content items-center gap-4 px-5 sm:h-24 sm:px-8">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="-ms-2 p-2 text-ink md:hidden"
          >
            <svg width="20" height="14" viewBox="0 0 20 14" fill="none" aria-hidden="true">
              {open ? (
                <path d="M2 2l16 10M18 2L2 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              ) : (
                <path d="M0 1h20M0 7h20M0 13h14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              )}
            </svg>
          </button>

          <Link href="/" aria-label="The Diine, home">
            <Logo size="header" />
          </Link>

          <nav className="ms-10 hidden items-center gap-9 md:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-[15px] text-ink-soft transition-colors hover:text-ink"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="ms-auto flex items-center gap-3">
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search the menu"
              className="flex items-center gap-2 rounded-full border border-ink/20 px-3.5 py-2 text-[14px] text-ink transition-colors hover:border-ink/50"
            >
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="7" cy="7" r="5.2" stroke="currentColor" strokeWidth="1.3" />
                <path d="M11 11l4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
              <span className="hidden sm:inline">Search</span>
            </button>
            <Link
              href="/cart"
              className="relative flex items-center gap-2 rounded-full border border-ink/20 px-4 py-2 text-[14px] transition-colors hover:border-ink/50"
            >
              <svg width="15" height="16" viewBox="0 0 15 16" fill="none" aria-hidden="true">
                <path
                  d="M1 4.5h13l-1.1 9.2a1 1 0 01-1 .8H3.1a1 1 0 01-1-.8L1 4.5zM5 4.5V3a2.5 2.5 0 015 0v1.5"
                  stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"
                />
              </svg>
              <span className="tabular-nums">{ready ? count : 0}</span>
              <span className="sr-only">items in cart</span>
            </Link>
          </div>
        </div>

        {open && (
          <nav className="border-t border-line-soft bg-cream-warm px-5 py-2 md:hidden">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="block border-b border-line-soft py-3.5 text-ink last:border-0"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

    </>
  );
}
