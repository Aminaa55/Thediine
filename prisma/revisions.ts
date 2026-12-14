/**
 * One-off menu revisions, applied once to a deployed database.
 *
 * `bootstrap.ts` only ever ADDS what is missing, so a price the business has
 * changed in `catalogue.ts` never reaches a database that already holds the
 * dish. A revision closes that gap for the dishes it names, and only them:
 *
 *  - It runs once. When it finishes, a `revision:<id>` setting is written, and
 *    every later deployment skips it. An edit made in admin afterwards stands.
 *  - It touches only the slugs it lists, bringing each in line with the
 *    catalogue: price, variants (by name), options (by group and choice name),
 *    category and section. Name, description and admin note only with `text`;
 *    the portion only with `unit`. Allergen tags are only ever added.
 *  - Nothing is deleted. A variant or choice no longer offered is marked
 *    unavailable, because an order line may still point at it. Orders keep
 *    their own copies of names and prices, so no order changes.
 *
 * On a fresh database the catalogue is already current, so a revision finds
 * nothing to change and simply records itself.
 */
import type { PrismaClient } from "@prisma/client";
import { CATALOGUE, type SeedProduct } from "./catalogue";
import { poundsToPiastres } from "../src/lib/money";

type Touch = {
  slug: string;
  /** Also bring the name, description and admin note in line. */
  text?: boolean;
  /** Also bring the portion in line. */
  unit?: boolean;
  /** Place the dish directly after this one in its category. */
  after?: string;
};

/**
 * `retire` archives dishes no longer sold, never deleting them, so past orders
 * still read correctly. Archived dishes leave the customer menu.
 */
type Revision = { id: string; touch: Touch[]; retire?: string[] };

export const REVISIONS: Revision[] = [
  {
    // The December 2026 price list, and the dishes added with it.
    id: "2026-12-menu",
    touch: [
      // main courses
      { slug: "egyptian-fattah-moza" },
      { slug: "roast-veal-fakhda", after: "roast-fakhda" },
      { slug: "grilled-kofta-mini-chicken-shish", unit: true },
      { slug: "lebanese-fattah-chicken" },
      { slug: "tagine-meammar-pigeon-fillet" },
      { slug: "sharkasia" },
      { slug: "roast-salmon-side" },
      { slug: "grilled-shrimps" },
      { slug: "macaroni-bechamel", after: "heart-kidneys-shareya" },
      { slug: "lasagna", unit: true, text: true, after: "macaroni-bechamel" },
      { slug: "kofta-dawood-basha", after: "lasagna" },
      // side dishes
      { slug: "mahshi" },
      { slug: "cream-spinach-chicken", text: true, unit: true },
      { slug: "eggplant-rolls-avocado-mozzarella" },
      { slug: "rokak-cones" },
      { slug: "negresco", text: true, unit: true },
      { slug: "kobeba" },
      { slug: "hawawshi", text: true },
      { slug: "mini-hawawshi", text: true },
      { slug: "cannelloni", after: "mini-hawawshi" },
      { slug: "artichoke-mushroom-rose", after: "cannelloni" },
      // finger food
      { slug: "mixed-mini-bites" },
      { slug: "mini-pizza" },
      { slug: "mini-fried-chicken-balls" },
      { slug: "salty-profiteroles" },
      { slug: "hawawshi-triangles", text: true },
      { slug: "mini-hawawshi-finger-food", text: true, unit: true },
      { slug: "sambousak-finger-food", text: true, unit: true },
      { slug: "mini-soiree-buns" },
      { slug: "chicken-shawerma-kilo" },
      { slug: "meat-shawerma-kilo", after: "chicken-shawerma-kilo" },
      { slug: "finger-food-package-50", text: true },
      { slug: "finger-food-package-70", text: true },
      // frozen & ready to cook
      { slug: "frozen-macaroni-bechamel", unit: true },
      { slug: "frozen-lasagna-minced-meat", unit: true },
      { slug: "frozen-cannelloni" },
      { slug: "frozen-grilled-beef-kofta" },
      { slug: "frozen-beef-kofta-pane" },
      { slug: "frozen-kofta-dawood-basha", unit: true },
      { slug: "frozen-chicken-kofta-mozzarella" },
      { slug: "frozen-cheese-goulash-tray" },
      { slug: "frozen-minced-meat-goulash-tray" },
      { slug: "frozen-roqaq-minced-meat-mozzarella" },
      { slug: "frozen-kobeba" },
      { slug: "frozen-hawawshi" },
      // salads & desserts
      { slug: "caesar-salad" },
      { slug: "kunafa-cream" },
      { slug: "chocolate-cake" },
      { slug: "golden-basbousa-cake" },
      { slug: "om-ali-creme-brulee" },
      { slug: "om-ali" },
      { slug: "creme-brulee" },
      { slug: "profiteroles-caramel-custard" },
      { slug: "cloud-cake", unit: true },
    ],
  },
  {
    // The seafood package, sold until now as one dish with three sizes, becomes
    // three packages of its own: 50, 70 and 100 guests. Bootstrap adds them;
    // this places them after the 70-guest package and retires the old one.
    id: "2026-12-seafood-packages",
    touch: [
      { slug: "finger-food-package-seafood-50", after: "finger-food-package-70" },
      { slug: "finger-food-package-seafood-70", after: "finger-food-package-seafood-50" },
      { slug: "finger-food-package-seafood-100", after: "finger-food-package-seafood-70" },
    ],
    retire: ["finger-food-package-70-seafood"],
  },
];

function find(slug: string): { product: SeedProduct; categorySlug: string } {
  for (const c of CATALOGUE) {
    const product = c.products.find((p) => p.slug === slug);
    if (product) return { product, categorySlug: c.slug };
  }
  throw new Error(`revision: "${slug}" is not in the catalogue`);
}

/** Applies every revision not yet recorded. Returns a line per change made. */
export async function applyRevisions(db: PrismaClient): Promise<string[]> {
  const log: string[] = [];
  for (const rev of REVISIONS) {
    const key = `revision:${rev.id}`;
    if (await db.setting.findUnique({ where: { key } })) continue;

    // Checked in full before anything is written.
    for (const t of rev.touch) find(t.slug);

    await db.$transaction(
      async (tx) => {
        for (const t of rev.touch) {
          const line = await touch(tx as unknown as PrismaClient, t);
          if (line) log.push(`${rev.id}: ${line}`);
        }
        for (const slug of rev.retire ?? []) {
          const { count } = await tx.product.updateMany({
            where: { slug, archivedAt: null },
            data: { archivedAt: new Date(), isAvailable: false },
          });
          if (count) log.push(`${rev.id}: ${slug} retired`);
        }
        await tx.setting.create({ data: { key, value: new Date().toISOString() } });
      },
      { timeout: 120_000, maxWait: 20_000 },
    );
  }
  return log;
}

async function touch(db: PrismaClient, t: Touch): Promise<string | null> {
  const { product: p, categorySlug } = find(t.slug);
  const existing = await db.product.findUnique({
    where: { slug: p.slug },
    include: { variants: true, optionGroups: { include: { choices: true } } },
  });
  if (!existing) return null; // bootstrap creates it from the catalogue as it is now

  const category = await db.category.findUniqueOrThrow({ where: { slug: categorySlug } });
  const wantsVariants = (p.variants?.length ?? 0) > 0;
  const moves: string[] = [];

  const basePrice = wantsVariants ? null : poundsToPiastres(p.price!);
  if (existing.basePrice !== basePrice) {
    moves.push(`price ${egp(existing.basePrice)} → ${egp(basePrice)}`);
  }
  if (existing.categoryId !== category.id) moves.push(`moved to ${category.nameEn}`);

  await db.product.update({
    where: { id: existing.id },
    data: {
      basePrice,
      categoryId: category.id,
      menuGroups: p.groups ?? [],
      ...(t.text && {
        nameEn: p.name,
        descriptionEn: p.description ?? null,
        reviewNote: p.note ?? null,
      }),
      ...(t.unit && { sellingUnitEn: p.unit ?? null, unitConfirmed: p.unit !== undefined }),
      ...(p.eventPricing && {
        eventPricingEnabled: p.eventPricing.enabled ?? true,
        eventPricingNote: p.eventPricing.note ?? null,
      }),
    },
  });

  // ---------------------------------------------------------------- variants
  const keepVariants = new Set((p.variants ?? []).map((v) => v.name));
  for (const [i, v] of (p.variants ?? []).entries()) {
    const price = poundsToPiastres(v.price);
    const match = existing.variants.find((x) => x.nameEn === v.name);
    if (!match) {
      await db.productVariant.create({
        data: { productId: existing.id, nameEn: v.name, price, sortOrder: i },
      });
      moves.push(`+ "${v.name}" ${v.price}`);
    } else if (match.price !== price || !match.isAvailable || match.sortOrder !== i) {
      await db.productVariant.update({
        where: { id: match.id },
        data: { price, isAvailable: true, sortOrder: i },
      });
      if (match.price !== price) moves.push(`"${v.name}" ${egp(match.price)} → ${v.price}`);
    }
  }
  for (const v of existing.variants) {
    if (!keepVariants.has(v.nameEn) && v.isAvailable) {
      await db.productVariant.update({ where: { id: v.id }, data: { isAvailable: false } });
      moves.push(`- "${v.nameEn}" hidden`);
    }
  }

  // ----------------------------------------------------------------- options
  for (const [gi, g] of (p.options ?? []).entries()) {
    const shape = {
      type: (g.pick?.max ?? 1) > 1 ? ("MULTI" as const) : ("SINGLE" as const),
      isRequired: (g.pick?.min ?? 1) > 0,
      minSelect: g.pick?.min ?? 1,
      maxSelect: g.pick?.max ?? 1,
      sortOrder: gi,
    };
    const group = existing.optionGroups.find((x) => x.nameEn === g.name);
    if (!group) {
      await db.optionGroup.create({
        data: {
          productId: existing.id, nameEn: g.name, ...shape,
          choices: { create: g.choices.map((c, ci) => ({ nameEn: c, priceDelta: 0, sortOrder: ci })) },
        },
      });
      moves.push(`+ choice of ${g.name.toLowerCase()}`);
      continue;
    }
    await db.optionGroup.update({ where: { id: group.id }, data: shape });
    for (const [ci, c] of g.choices.entries()) {
      const match = group.choices.find((x) => x.nameEn === c);
      if (!match) {
        await db.optionChoice.create({
          data: { groupId: group.id, nameEn: c, priceDelta: 0, sortOrder: ci },
        });
        moves.push(`+ ${g.name.toLowerCase()} "${c}"`);
      } else if (!match.isAvailable || match.sortOrder !== ci) {
        await db.optionChoice.update({
          where: { id: match.id }, data: { isAvailable: true, sortOrder: ci },
        });
      }
    }
    const keep = new Set(g.choices);
    for (const c of group.choices) {
      if (!keep.has(c.nameEn) && c.isAvailable) {
        await db.optionChoice.update({ where: { id: c.id }, data: { isAvailable: false } });
        moves.push(`- ${g.name.toLowerCase()} "${c.nameEn}" hidden`);
      }
    }
  }

  // --------------------------------------------------------------- allergens
  const held = new Set(
    (await db.productAllergen.findMany({
      where: { productId: existing.id },
      select: { allergen: { select: { slug: true } } },
    })).map((a) => a.allergen.slug),
  );
  for (const slug of p.allergens ?? []) {
    if (held.has(slug)) continue;
    const allergen = await db.allergen.findUnique({ where: { slug } });
    if (!allergen) throw new Error(`${p.slug}: unknown allergen "${slug}"`);
    await db.productAllergen.create({
      data: { productId: existing.id, allergenId: allergen.id, reviewed: p.allergensReviewed ?? false },
    });
  }

  // ---------------------------------------------------------------- position
  if (t.after) {
    const anchor = await db.product.findUnique({ where: { slug: t.after } });
    if (anchor && anchor.categoryId === category.id) {
      await db.product.updateMany({
        where: { categoryId: category.id, sortOrder: { gt: anchor.sortOrder }, id: { not: existing.id } },
        data: { sortOrder: { increment: 1 } },
      });
      await db.product.update({
        where: { id: existing.id }, data: { sortOrder: anchor.sortOrder + 1 },
      });
    }
  }

  return moves.length ? `${p.name}: ${moves.join(", ")}` : null;
}

function egp(piastres: number | null) {
  return piastres === null ? "—" : String(piastres / 100);
}
