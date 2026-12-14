"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductCard } from "./product-card";
import type { ListedProduct } from "@/lib/catalog";
import { DEFAULT_EVENT_TIERS, type EventTier } from "@/lib/event-pricing";

type Category = {
  slug: string;
  nameEn: string;
  /** Sections inside this course, in order. Empty means one flat list. */
  groupsEn?: string[];
  products: ListedProduct[];
};

/**
 * Browsing the whole menu.
 *
 * Every course is on the page, one after another, so finishing Frozen and
 * scrolling on leads straight into Salads. The bar at the top JUMPS to a
 * course rather than hiding the others, landing on the course's heading, and
 * follows along as the customer scrolls.
 *
 * The course in view is kept in the address (#salads), so opening a dish and
 * pressing Back returns to the top of that course rather than the top of the
 * menu. Search filters across every dish at once and takes over the view
 * while it has a query.
 */
export function MenuBrowser({
  categories,
  initialCategory = null,
  tiers = DEFAULT_EVENT_TIERS,
}: {
  categories: Category[];
  /** A course to open at, as /menu/salads does. */
  initialCategory?: string | null;
  /** The shared event pricing ladder, passed down to every card. */
  tiers?: EventTier[];
}) {
  const params = useSearchParams();
  const [active, setActive] = useState<string | null>(initialCategory);
  const [query, setQuery] = useState(params.get("q") ?? "");
  // Carry the event context through every link, so the journey is never lost.
  const forEvent = params.get("for") === "event";

  const barRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // While a jump is scrolling, the scroll-follower stands down so the chip
  // pressed stays lit instead of flickering through every course passed.
  const jumping = useRef(false);

  const all = useMemo(
    () => categories.flatMap((c) => c.products.map((p) => ({ p, cat: c }))),
    [categories],
  );

  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return null;
    return all.filter(({ p, cat }) => {
      const hay = [
        p.nameEn,
        p.descriptionEn ?? "",
        cat.nameEn,
        ...(p.menuGroups ?? []),
      ].join(" ").toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [query, all]);

  /** How far below the top of the window the sticky header and bar end. */
  const offset = useCallback(() => {
    const bar = barRef.current;
    return bar ? bar.getBoundingClientRect().bottom + 12 : 160;
  }, []);

  const remember = useCallback((slug: string | null) => {
    const url = new URL(window.location.href);
    url.hash = slug ?? "";
    window.history.replaceState(window.history.state, "", url.toString());
  }, []);

  const jumpTo = useCallback(
    (slug: string | null, smooth = true) => {
      setActive(slug);
      remember(slug);
      let top = 0;
      if (slug) {
        const section = document.getElementById(slug);
        if (!section) return;
        // The heading, not the section's padding above it, sits under the bar.
        const el = section.querySelector("h2") ?? section;
        // Pinned to the top of the course: the bar's position is measured once
        // it is stuck, so the heading lands just beneath it, never behind it.
        const stuckTop = barRef.current
          ? parseFloat(getComputedStyle(barRef.current).top) || 0
          : 0;
        const barHeight = barRef.current?.offsetHeight ?? 0;
        top = el.getBoundingClientRect().top + window.scrollY - stuckTop - barHeight - 12;
      } else if (barRef.current) {
        const stuckTop = parseFloat(getComputedStyle(barRef.current).top) || 0;
        top = Math.min(window.scrollY, barRef.current.getBoundingClientRect().top + window.scrollY - stuckTop);
      }
      top = Math.max(0, top);
      // A glide reads well across a screen or two; across thirty courses of
      // dishes it is a long wait, and a phone may stop it short. Far jumps,
      // and every restore, land at once ("instant" also overrides the site's
      // smooth-scrolling CSS, which "auto" would not).
      const far = Math.abs(top - window.scrollY) > window.innerHeight * 2;
      const behavior: ScrollBehavior = smooth && !far ? "smooth" : "instant";
      jumping.current = true;
      window.scrollTo({ top, behavior });
      window.setTimeout(() => (jumping.current = false), behavior === "smooth" ? 900 : 80);
    },
    [remember],
  );

  // Open at the course in the address (back from a dish), or the one asked for.
  useEffect(() => {
    const fromHash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    const start = categories.some((c) => c.slug === fromHash) ? fromHash : initialCategory;
    if (params.get("search") !== null) {
      inputRef.current?.focus();
      return;
    }
    if (!start) return;
    // The browser would otherwise restore its own remembered position on Back,
    // racing this one. The course is the thing to come back to, so take over,
    // and land again once late layout (photographs) has settled.
    const before = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const timers = [0, 150, 450].map((ms) => window.setTimeout(() => jumpTo(start, false), ms));
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.history.scrollRestoration = before;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Follow along: the course whose heading has passed under the bar is current.
  useEffect(() => {
    if (results) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (jumping.current) return;
        const line = offset() + 4;
        let current: string | null = null;
        for (const c of categories) {
          const el = document.getElementById(c.slug);
          if (el && el.getBoundingClientRect().top <= line) current = c.slug;
        }
        setActive((prev) => {
          if (prev !== current) remember(current);
          return current;
        });
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [categories, offset, remember, results]);

  // Keep the lit chip in view in the bar, which scrolls sideways on a phone.
  useEffect(() => {
    const row = chipsRef.current;
    const chip = row?.querySelector<HTMLElement>(`[data-slug="${active ?? "all"}"]`);
    if (!row || !chip) return;
    const left = chip.offsetLeft - row.clientWidth / 2 + chip.offsetWidth / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [active]);

  return (
    <div>
      {/* Search + course bar. Sits directly under the site header. */}
      <div
        ref={barRef}
        className="sticky top-[72px] z-30 border-y border-line-soft bg-cream/95 backdrop-blur sm:top-24"
      >
        <div className="mx-auto max-w-content px-5 sm:px-8">
          <div className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:gap-6">
            <label className="relative flex-1 lg:max-w-xs">
              <span className="sr-only">Search the menu</span>
              <svg
                width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"
                className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-ink-faint"
              >
                <circle cx="7" cy="7" r="5.2" stroke="currentColor" strokeWidth="1.3" />
                <path d="M11 11l4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
              <input
                ref={inputRef}
                id="menu-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search the menu"
                className="w-full rounded-full border border-line bg-cream-warm py-2.5 pe-4 ps-11 text-[15px] text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
              />
            </label>

            <div
              ref={chipsRef}
              className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden"
            >
              <Chip
                slug="all"
                label="All"
                active={!results && active === null}
                onClick={() => { setQuery(""); jumpTo(null); }}
              />
              {categories.map((c) => (
                <Chip
                  key={c.slug}
                  slug={c.slug}
                  label={c.nameEn}
                  count={c.products.length}
                  active={!results && active === c.slug}
                  onClick={() => {
                    if (results) {
                      setQuery("");
                      // Once the full menu is back on the page.
                      window.setTimeout(() => jumpTo(c.slug, false), 30);
                    } else {
                      jumpTo(c.slug);
                    }
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-content px-5 pb-10 sm:px-8">
        {results ? (
          <section className="pt-12">
            <p className="text-[15px] text-ink-soft">
              {results.length === 0
                ? "Nothing matched that."
                : `${results.length} ${results.length === 1 ? "dish" : "dishes"} matching "${query.trim()}"`}
            </p>
            {results.length > 0 && (
              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {results.map(({ p }) => (
                  <ProductCard key={p.id} product={p} forEvent={forEvent} tiers={tiers} />
                ))}
              </div>
            )}
            {results.length === 0 && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-6 text-[15px] text-gold underline underline-offset-4"
              >
                Clear the search
              </button>
            )}
          </section>
        ) : (
          categories.map((category, i) => (
            <section
              key={category.slug}
              id={category.slug}
              // The last course is given room to rise to the top of the screen,
              // so jumping to it lands on its heading like every other course.
              className={`pt-16 ${i === categories.length - 1 ? "min-h-[calc(100vh-180px)]" : ""}`}
            >
              <div className="flex items-baseline gap-4">
                <h2 className="font-display text-[27px] font-semibold text-ink sm:text-[33px]">
                  {category.nameEn}
                </h2>
                <span className="text-[13.5px] tabular-nums text-ink-faint">
                  {category.products.length}
                </span>
              </div>
              <span className="hair mt-3" aria-hidden="true" />

              <CourseDishes category={category} forEvent={forEvent} tiers={tiers} />
            </section>
          ))
        )}
      </div>
    </div>
  );
}

/**
 * A course's dishes, in sections where the course has them.
 *
 * Main Courses is divided into Meat, Poultry and Seafood; everything else is
 * one list and reads exactly as it always did. A dish may belong to more than
 * one section and is then listed in each — it is still one dish, with one
 * price and one page, shown twice.
 */
function CourseDishes({
  category, forEvent, tiers,
}: { category: Category; forEvent: boolean; tiers: EventTier[] }) {
  const grid = "mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3";
  const sections = (category.groupsEn ?? []).filter((g) =>
    category.products.some((p) => p.menuGroups?.includes(g)),
  );

  if (sections.length === 0) {
    return (
      <div className={grid}>
        {category.products.map((p) => (
          <ProductCard key={p.id} product={p} forEvent={forEvent} tiers={tiers} />
        ))}
      </div>
    );
  }

  // Anything not put in a section leads, rather than being stranded at the end.
  const loose = category.products.filter((p) => (p.menuGroups?.length ?? 0) === 0);

  return (
    <>
      {loose.length > 0 && (
        <div className={grid}>
          {loose.map((p) => (
            <ProductCard key={p.id} product={p} forEvent={forEvent} tiers={tiers} />
          ))}
        </div>
      )}

      {sections.map((section) => {
        const dishes = category.products.filter((p) => p.menuGroups?.includes(section));
        return (
          <section key={section} className="mt-12 first:mt-8">
            <div className="flex items-baseline gap-4">
              <h3 className="font-display text-[21px] font-semibold text-ink sm:text-[24px]">
                {section}
              </h3>
              <span className="text-[13px] tabular-nums text-ink-faint">{dishes.length}</span>
              <span className="h-px flex-1 bg-line-soft" aria-hidden="true" />
            </div>
            <div className={grid}>
              {dishes.map((p) => (
                <ProductCard
                  key={`${section}-${p.id}`}
                  product={p}
                  forEvent={forEvent}
                  tiers={tiers}
                />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

function Chip({
  slug, label, count, active, onClick,
}: { slug: string; label: string; count?: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      data-slug={slug}
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-2 whitespace-nowrap rounded-full border px-5 py-2 text-[14.5px] transition-colors ${
        active
          ? "border-ink bg-ink text-cream"
          : "border-line bg-cream-warm text-ink-soft hover:border-ink/40"
      }`}
    >
      {label}
      {count !== undefined && (
        <span className={`tabular-nums text-[12px] ${active ? "text-cream/60" : "text-ink-faint"}`}>
          {count}
        </span>
      )}
    </button>
  );
}
