import { apiEndpoints, publicApiRequest } from "./api";
import {
  buildProductCarouselSlides,
  type CarouselSlide,
  type ProductGalleryItem,
} from "./products";

export const BLOG_CATEGORIES = [
  "Fresh Catch",
  "Boat Visit",
  "Fisherfolk Story",
  "Island Update",
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export type PublicBlogPostSummary = {
  id: number;
  title: string;
  slug: string;
  category: BlogCategory;
  excerpt: string;
  cover_image: string;
  cover_image_alt: string;
  author_name: string;
  published_at: string | null;
  updated_at: string;
};

export type PublicBlogPostDetail = PublicBlogPostSummary & {
  body: string;
  gallery_images?: ProductGalleryItem[];
  recent_posts?: PublicBlogPostSummary[];
};

export const PUBLIC_BLOG_PER_PAGE = 9;

export type PublicBlogPage = {
  data: PublicBlogPostSummary[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    category_counts?: Partial<Record<BlogCategory, number>>;
  };
};

export function buildBlogCarouselSlides(
  post: Pick<
    PublicBlogPostDetail,
    "title" | "cover_image" | "cover_image_alt" | "gallery_images"
  >,
): CarouselSlide[] {
  return buildProductCarouselSlides({
    name: post.title,
    image: post.cover_image,
    image_alt: post.cover_image_alt,
    gallery_images: post.gallery_images,
  });
}

export function splitStoryParagraphs(body: string): string[] {
  return body
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function formatBlogDate(iso: string | null): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "long",
  }).format(parsed);
}

export async function getPublicBlogPosts(
  options: {
    page?: number;
    perPage?: number;
    search?: string;
    category?: BlogCategory;
    signal?: AbortSignal;
  } = {},
): Promise<PublicBlogPage> {
  const query = new URLSearchParams({
    page: String(Math.max(1, Math.trunc(options.page ?? 1))),
    per_page: String(
      Math.min(100, Math.max(1, options.perPage ?? PUBLIC_BLOG_PER_PAGE)),
    ),
  });
  const hasSearch = Boolean(options.search?.trim());
  if (hasSearch) query.set("search", options.search!.trim());
  if (options.category) query.set("category", options.category);

  return publicApiRequest<PublicBlogPage>(
    `${apiEndpoints.blog}?${query.toString()}`,
    {
      ...(options.signal ? { signal: options.signal } : {}),
      ...(!hasSearch ? { revalidate: 60 } : {}),
    },
    "We couldn’t connect to the island blog right now. Please try again shortly.",
  );
}

export async function getPublicBlogPost(
  slug: string,
): Promise<PublicBlogPostDetail> {
  const result = await publicApiRequest<{ data: PublicBlogPostDetail }>(
    apiEndpoints.blogDetail(slug),
    { revalidate: 60 },
    "We couldn’t open this island story right now. Please try again shortly.",
  );
  return result.data;
}
