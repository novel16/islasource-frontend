import {
  API_BASE_URL,
  apiEndpoints,
  PublicApiError,
  publicApiRequest,
} from "./api";

export { PublicApiError };

export type ProductCategory =
  | "Dried seafood"
  | "Fresh seafood"
  | "Frozen seafood";
export type ProductUnit = "kg" | "pack" | "piece";

export type ProductGalleryItem = {
  image: string;
  image_alt: string;
};

export type CarouselSlide = {
  src: string;
  alt: string;
};

export type PublicProductReview = {
  id: number;
  masked_author: string;
  item_rating: number;
  service_rating: number;
  packing_rating: number;
  comment: string;
  photo_path: string;
  admin_reply: string;
  published_at: string | null;
};

export type PublicProductReviewsMeta = {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

export type PublicProductReviewPage = {
  data: PublicProductReview[];
  meta: PublicProductReviewsMeta;
};

export const PUBLIC_REVIEWS_PER_PAGE = 5;

export type Product = {
  id: number;
  name: string;
  category: ProductCategory;
  unit: ProductUnit;
  description: string;
  specs: string;
  slug: string;
  meta_title: string;
  meta_description: string;
  og_title: string;
  og_description: string;
  image: string;
  image_alt: string;
  gallery_images?: ProductGalleryItem[];
  reviews_count?: number;
  rating_avg?: number | null;
  service_rating_avg?: number | null;
  packing_rating_avg?: number | null;
  reviews?: PublicProductReview[];
  reviews_meta?: PublicProductReviewsMeta;
  og_image: string;
  canonical_url: string;
  indexable: boolean;
  min_order_quantity: string | number;
  availability_note: string;
  updated_at: string;
};

export const PUBLIC_CATALOG_PER_PAGE = 12;

export type ProductPage = {
  data: Product[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    category_counts?: Partial<Record<ProductCategory, number>>;
  };
};

export type GuestQuotePayload = {
  customer_name: string;
  email: string;
  phone: string;
  location: string;
  requested_delivery_date: string | null;
  notes: string;
  terms_accepted: true;
  verification_code: string;
  website?: string;
  items: {
    product_id: number | null;
    name: string;
    quantity: number;
    unit: ProductUnit;
    notes: string;
  }[];
};

export type GuestQuoteCodePayload = {
  customer_name: string;
  email: string;
  website: string;
  elapsed_ms: number;
};

export type GuestQuoteCodeResponse = {
  cooldown_seconds: number;
  expires_in_seconds: number;
};

export type GuestQuoteResponse = { reference: string };

const localProductImages = [
  "/images/squid.jpg",
  "/images/crab.jpg",
  "/images/scallops.jpg",
  "/images/dried-fish.jpg",
];

export function productImageSrc(path: string): string {
  if (localProductImages.includes(path)) return path;
  if (/^\/?storage\/products\/[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(path)) {
    const normalized = path.startsWith("/") ? path : `/${path}`;
    return new URL(normalized, new URL(API_BASE_URL).origin).toString();
  }
  return "/images/squid.jpg";
}

export function formatRatingStars(rating: number): string {
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return "★".repeat(filled) + "☆".repeat(5 - filled);
}

export function visibleReviewPages(
  current: number,
  last: number,
): (number | "...")[] {
  if (last <= 7) {
    return Array.from({ length: Math.max(1, last) }, (_, idx) => idx + 1);
  }
  const picks = Array.from(
    new Set(
      [1, current - 1, current, current + 1, last].filter(
        (n) => n >= 1 && n <= last,
      ),
    ),
  ).sort((a, b) => a - b);

  const out: (number | "...")[] = [];
  for (const page of picks) {
    const prev = out[out.length - 1];
    if (typeof prev === "number" && page - prev > 1) {
      out.push("...");
    }
    out.push(page);
  }
  return out;
}

export function buildProductCarouselSlides(
  product: Pick<Product, "name" | "image" | "image_alt" | "gallery_images">,
): CarouselSlide[] {
  const cover: CarouselSlide = {
    src: productImageSrc(product.image),
    alt: product.image_alt?.trim() || product.name,
  };
  const extras = (product.gallery_images ?? []).slice(0, 7).map((entry) => ({
    src: productImageSrc(entry.image),
    alt: entry.image_alt?.trim() || product.name,
  }));

  return [cover, ...extras];
}

export async function getPublicProducts(
  options: {
    page?: number;
    perPage?: number;
    search?: string;
    category?: ProductCategory;
    signal?: AbortSignal;
  } = {},
): Promise<ProductPage> {
  const query = new URLSearchParams({
    page: String(Math.max(1, Math.trunc(options.page ?? 1))),
    per_page: String(
      Math.min(100, Math.max(1, options.perPage ?? PUBLIC_CATALOG_PER_PAGE)),
    ),
  });
  const hasSearch = Boolean(options.search?.trim());
  if (hasSearch) query.set("search", options.search!.trim());
  if (options.category) query.set("category", options.category);
  return publicApiRequest<ProductPage>(
    `${apiEndpoints.seafood}?${query.toString()}`,
    {
      ...(options.signal ? { signal: options.signal } : {}),
      ...(!hasSearch ? { revalidate: 60 } : {}),
    },
  );
}

export async function getPublicProduct(slug: string): Promise<Product> {
  const result = await publicApiRequest<{ data: Product }>(
    apiEndpoints.seafoodDetail(slug),
    { revalidate: 60 },
  );
  return result.data;
}

export async function getPublicProductReviews(
  slug: string,
  page = 1,
  signal?: AbortSignal,
): Promise<PublicProductReviewPage> {
  const query = new URLSearchParams({
    page: String(Math.max(1, Math.trunc(page))),
    per_page: String(PUBLIC_REVIEWS_PER_PAGE),
  });
  return publicApiRequest<PublicProductReviewPage>(
    `${apiEndpoints.seafoodReviews(slug)}?${query.toString()}`,
    signal ? { signal, revalidate: 30 } : { revalidate: 30 },
  );
}

export async function sendGuestQuoteCode(
  payload: GuestQuoteCodePayload,
): Promise<GuestQuoteCodeResponse> {
  const result = await publicApiRequest<{ data: GuestQuoteCodeResponse }>(
    apiEndpoints.quoteRequestSendCode,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return result.data;
}

export async function submitGuestQuote(
  payload: GuestQuotePayload,
): Promise<GuestQuoteResponse> {
  const result = await publicApiRequest<{ data: GuestQuoteResponse }>(
    apiEndpoints.quoteRequests,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return result.data;
}
