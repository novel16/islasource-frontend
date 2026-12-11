import type { PublicBlogPostDetail, PublicBlogPostSummary } from "./blog";
import { productImageSrc, type Product } from "./products";
import { siteUrl } from "./seo";
import type { PublicSiteSettings } from "./site-settings";

export type JsonLdObject = Record<string, unknown>;

const DEFAULT_BUSINESS_NAME = "IslaSource Seafoods";
const DEFAULT_EMAIL = "islasource.support@gmail.com";
const DEFAULT_PHONE = "09924028116";

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function absoluteMediaUrl(path?: string | null): string {
  const resolved = productImageSrc(path ?? "");
  if (/^https?:\/\//i.test(resolved)) return resolved;
  return `${siteUrl}${resolved.startsWith("/") ? resolved : `/${resolved}`}`;
}

export function organizationSchema(
  settings?: Partial<
    Pick<
      PublicSiteSettings,
      "business_name" | "contact_email" | "contact_phone"
    >
  >,
): JsonLdObject {
  const name = settings?.business_name?.trim() || DEFAULT_BUSINESS_NAME;
  const email = settings?.contact_email?.trim() || DEFAULT_EMAIL;
  const phone = settings?.contact_phone?.trim() || DEFAULT_PHONE;

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name,
    url: siteUrl,
    logo: `${siteUrl}/icon.png`,
    email,
    ...(phone ? { telephone: phone } : {}),
    address: {
      "@type": "PostalAddress",
      addressLocality: "Bantayan Island",
      addressRegion: "Cebu",
      addressCountry: "PH",
    },
    areaServed: [
      "Bantayan Island, Cebu",
      "Cebu City",
      "Mainland Cebu",
      "Cebu Province",
    ],
  };
}

export function websiteSchema(businessName?: string): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    url: siteUrl,
    name: businessName?.trim() || DEFAULT_BUSINESS_NAME,
    publisher: { "@id": `${siteUrl}/#organization` },
  };
}

export function breadcrumbSchema(
  items: { name: string; path: string }[],
): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.path === "/" ? siteUrl : `${siteUrl}${item.path}`,
    })),
  };
}

export function catalogCollectionSchema(
  products: Pick<Product, "name" | "slug" | "image">[],
  totalCount?: number,
  options?: { name?: string; path?: string; description?: string },
): JsonLdObject {
  const path = options?.path || "/seafood";
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: options?.name || "Our seafood — Bantayan Island Seafood Catalog",
    ...(options?.description ? { description: options.description } : {}),
    url: `${siteUrl}${path}`,
    isPartOf: { "@id": `${siteUrl}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: totalCount ?? products.length,
      itemListElement: products.map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: product.name,
        url: `${siteUrl}/seafood/${product.slug}`,
        image: absoluteMediaUrl(product.image),
      })),
    },
  };
}

export function productSchema(
  product: Product,
  businessName?: string,
): JsonLdObject {
  const brandName = businessName?.trim() || DEFAULT_BUSINESS_NAME;
  const url = product.canonical_url || `${siteUrl}/seafood/${product.slug}`;
  const images = [
    absoluteMediaUrl(product.image),
    ...(product.gallery_images ?? []).map((g) => absoluteMediaUrl(g.image)),
  ].filter((img, idx, arr) => Boolean(img) && arr.indexOf(img) === idx);

  const hasVerifiedReviews =
    typeof product.reviews_count === "number" &&
    product.reviews_count > 0 &&
    product.rating_avg != null &&
    Number.isFinite(Number(product.rating_avg));

  // Google Product snippets require at least one of offers, review, or aggregateRating.
  // Never invent fake prices/offers on quote-on-request items: emit a clean WebPage schema
  // until verified published reviews exist, then upgrade automatically to Product + ratings.
  if (!hasVerifiedReviews) {
    return {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: product.name,
      description: product.meta_description || product.description,
      url,
      image: images,
      isPartOf: { "@id": `${siteUrl}/#website` },
      publisher: { "@id": `${siteUrl}/#organization` },
    };
  }

  const schema: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.meta_description || product.description,
    category: product.category,
    url,
    image: images,
    brand: {
      "@type": "Brand",
      name: brandName,
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: Number(Number(product.rating_avg).toFixed(1)),
      reviewCount: product.reviews_count,
      bestRating: 5,
      worstRating: 1,
    },
  };

  if (Array.isArray(product.reviews) && product.reviews.length > 0) {
    schema.review = product.reviews.slice(0, 10).map((r) => ({
      "@type": "Review",
      author: {
        "@type": "Person",
        name: r.masked_author,
      },
      reviewBody: r.comment,
      ...(r.published_at ? { datePublished: r.published_at } : {}),
      reviewRating: {
        "@type": "Rating",
        ratingValue: r.item_rating,
        bestRating: 5,
        worstRating: 1,
      },
    }));
  }

  return schema;
}

export function blogCollectionSchema(
  posts: PublicBlogPostSummary[],
): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Island blog & boat updates",
    url: `${siteUrl}/blog`,
    publisher: { "@id": `${siteUrl}/#organization` },
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: `${siteUrl}/blog/${post.slug}`,
      image: absoluteMediaUrl(post.cover_image),
      ...(post.published_at ? { datePublished: post.published_at } : {}),
      author: {
        "@type": "Person",
        name: post.author_name || DEFAULT_BUSINESS_NAME,
      },
    })),
  };
}

export function blogPostingSchema(post: PublicBlogPostDetail): JsonLdObject {
  const url = `${siteUrl}/blog/${post.slug}`;
  const images = [
    absoluteMediaUrl(post.cover_image),
    ...(post.gallery_images ?? []).map((g) => absoluteMediaUrl(g.image)),
  ].filter((img, idx, arr) => Boolean(img) && arr.indexOf(img) === idx);

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    articleSection: post.category,
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    image: images,
    ...(post.published_at ? { datePublished: post.published_at } : {}),
    ...(post.updated_at ? { dateModified: post.updated_at } : {}),
    author: {
      "@type": "Person",
      name: post.author_name || DEFAULT_BUSINESS_NAME,
    },
    publisher: { "@id": `${siteUrl}/#organization` },
  };
}

export function faqPageSchema(
  items: { q: string; a: string }[],
): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
}
