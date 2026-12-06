import type { ProductCategory } from "./products";

export type SeafoodCategorySlug = "fresh" | "dried" | "frozen";

export type SeafoodCategoryPageConfig = {
  slug: SeafoodCategorySlug;
  path: `/seafood/${SeafoodCategorySlug}`;
  apiCategory: ProductCategory;
  label: string;
  shortLabel: string;
  eyebrow: string;
  headingLead: string;
  headingAccent: string;
  metaTitle: string;
  metaDescription: string;
  ogImage: string;
  intro: string;
  sourcingNote: string;
  deliverySummary: string;
  localTerms: string[];
};

export const SEAFOOD_CATEGORY_PAGES: Record<
  SeafoodCategorySlug,
  SeafoodCategoryPageConfig
> = {
  fresh: {
    slug: "fresh",
    path: "/seafood/fresh",
    apiCategory: "Fresh seafood",
    label: "Fresh seafood",
    shortLabel: "Fresh",
    eyebrow: "FRESH CATCH · BANTAYAN ISLAND TO CEBU",
    headingLead: "Fresh Bantayan catch,",
    headingAccent: "packed on ice.",
    metaTitle: "Fresh Bantayan Seafood Delivery Cebu — Crabs, Scallops & Shells",
    metaDescription:
      "Fresh Bantayan Island alimasag (lambay), takab scallops, wasay-wasay, binga & baliad shells packed on ice via Ceres North Bus (5 kg+) or Bantayan drop.",
    ogImage: "/images/crab.jpg",
    intro:
      "Fresh Bantayan Island alimasag (lambay), takab scallops, wasay-wasay, binga, baliad, and bunsod shells sourced direct from morning fishing boats after your quote request.",
    sourcingNote:
      "We do not keep our own stocked seafood. Every fresh order is checked with Bantayan Island boats and confirmed by quotation before you pay via GCash or Maya.",
    deliverySummary:
      "Free direct delivery across Bantayan, Santa Fe & Madridejos (3 kg min) or iced Ceres Bus Cargo to Cebu North Bus Terminal (5 kg min).",
    localTerms: [
      "Alimasag / Lambay (Blue Crabs)",
      "Takab Scallops",
      "Wasay-Wasay (Hammer Oyster)",
      "Binga, Baliad & Bunsod Shells",
    ],
  },
  dried: {
    slug: "dried",
    path: "/seafood/dried",
    apiCategory: "Dried seafood",
    label: "Dried seafood & buwad",
    shortLabel: "Dried & Buwad",
    eyebrow: "SUN-DRIED BUWAD · DIRECT FROM BANTAYAN",
    headingLead: "Bantayan danggit",
    headingAccent: "and island buwad.",
    metaTitle: "Bantayan Danggit & Buwad Supplier Cebu — Wholesale & Retail",
    metaDescription:
      "Authentic sun-dried Bantayan danggit, dried pusit (nukos) & gahot buwad sourced direct from island producers. Ships to Cebu via trucking or bus (5 kg+).",
    ogImage: "/images/dried-fish.jpg",
    intro:
      "Authentic sun-dried Bantayan danggit buwad, dried pusit (buwad nukos), and gahot dried fish sourced straight from Bantayan Island drying racks for Cebu homes, pasalubong, and resellers.",
    sourcingNote:
      "Direct island sourcing instead of multiple market middlemen. Tell us your kilos and preferred cut, and we confirm current producer pricing in your personal quotation.",
    deliverySummary:
      "Free direct delivery within Bantayan Island (3 kg min) or Cebu dispatch via Jessamae Island Trucking (~1 day transit) and Ceres Bus Cargo (5 kg min).",
    localTerms: [
      "Danggit Buwad (Sun-Dried)",
      "Dried Pusit / Buwad Nukos",
      "Gahot Dried Fish",
      "Wholesale & Retail Cebu Buwad",
    ],
  },
  frozen: {
    slug: "frozen",
    path: "/seafood/frozen",
    apiCategory: "Frozen seafood",
    label: "Frozen seafood",
    shortLabel: "Frozen",
    eyebrow: "CLEANED & ICED · KITCHEN & WHOLESALE READY",
    headingLead: "Frozen Bantayan",
    headingAccent: "scallop meat & catch.",
    metaTitle: "Frozen Scallops Meat & Bantayan Seafood Supplier Cebu",
    metaDescription:
      "Clean, iced Bantayan Island frozen scallop meat for Cebu homes, baked scallops & restaurant kitchens. Request today’s supplier-confirmed quote (5 kg+).",
    ogImage: "/images/scallops.jpg",
    intro:
      "Cleaned, shucked Bantayan Island frozen scallop meat and chilled catch prepared to order for Cebu home cooks, baked scallops trays, catering, and restaurant kitchens.",
    sourcingNote:
      "Sourced to order from trusted Bantayan Island suppliers with verified weights and iced styrofoam packing confirmed upfront in your quote.",
    deliverySummary:
      "Free Bantayan Island delivery (3 kg min) or cold-packed Ceres Bus Cargo to Cebu North Bus Terminal for fast same-day pickup (5 kg min).",
    localTerms: [
      "Shucked Scallops Meat",
      "Baked Scallops Supply Cebu",
      "Restaurant & Catering Bulk",
      "Iced Ceres Bus Dispatch",
    ],
  },
};

export const SEAFOOD_CATEGORY_LIST: SeafoodCategoryPageConfig[] = [
  SEAFOOD_CATEGORY_PAGES.fresh,
  SEAFOOD_CATEGORY_PAGES.dried,
  SEAFOOD_CATEGORY_PAGES.frozen,
];

export function categoryConfigForApiCategory(
  category: ProductCategory,
): SeafoodCategoryPageConfig | null {
  return (
    SEAFOOD_CATEGORY_LIST.find((entry) => entry.apiCategory === category) ??
    null
  );
}
