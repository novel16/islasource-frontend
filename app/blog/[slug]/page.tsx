import Link from "next/link";
import { Suspense, cache } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BlogPostCard } from "@/components/blog-feed";
import { JsonLd } from "@/components/json-ld";
import { ProductCard } from "@/components/product-card";
import { ProductGalleryCarousel } from "@/components/product-gallery-carousel";
import { Reveal } from "@/components/ui/reveal";
import { Breadcrumb, ButtonLink, Eyebrow } from "@/components/ui/shared";
import {
  buildBlogCarouselSlides,
  formatBlogDate,
  getPublicBlogPost,
  splitStoryParagraphs,
  type PublicBlogPostDetail,
} from "@/lib/blog";
import {
  getPublicProducts,
  productImageSrc,
  PublicApiError,
  type Product,
} from "@/lib/products";
import { SEAFOOD_CATEGORY_LIST } from "@/lib/seafood-categories";
import { pageMetadata } from "@/lib/seo";
import {
  blogPostingSchema,
  breadcrumbSchema,
} from "@/lib/structured-data";

const runtimeSlug = "__runtime__";
const getCachedBlogPost = cache((slug: string) => getPublicBlogPost(slug));

export function generateStaticParams() {
  return [{ slug: runtimeSlug }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (slug === runtimeSlug) return {};

  try {
    const post = await getCachedBlogPost(slug);
    const image = productImageSrc(post.cover_image);
    return pageMetadata(post.title, post.excerpt, `/blog/${post.slug}`, image);
  } catch {
    return { title: "Story unavailable", robots: { index: false } };
  }
}

export default function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="shell page-content">
          <p className="loading-text">Opening island story…</p>
        </div>
      }
    >
      <BlogPostDetails params={params} />
    </Suspense>
  );
}

async function BlogPostDetails({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const [postResult, featuredResult] = await Promise.allSettled([
    getCachedBlogPost(slug),
    getPublicProducts({ perPage: 4 }),
  ]);

  if (postResult.status === "rejected") {
    const error = postResult.reason;
    if (error instanceof PublicApiError && error.status === 404) notFound();
    return (
      <div className="shell page-content empty-state">
        <h1>This island story is temporarily unavailable</h1>
        <p>Please try again in a little while.</p>
        <ButtonLink href={`/blog/${slug}`} variant="outline">
          Try again
        </ButtonLink>
      </div>
    );
  }

  const post: PublicBlogPostDetail = postResult.value;
  const featuredProducts: Product[] =
    featuredResult.status === "fulfilled" ? featuredResult.value.data : [];

  const slides = buildBlogCarouselSlides(post);
  const paragraphs = splitStoryParagraphs(post.body);
  const dateLabel = formatBlogDate(post.published_at);
  const recent = post.recent_posts ?? [];

  return (
    <div className="shell page-content">
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Island blog", path: "/blog" },
            { name: post.title, path: `/blog/${post.slug}` },
          ]),
          blogPostingSchema(post),
        ]}
      />
      <Breadcrumb
        current={post.title}
        parent={{ href: "/blog", label: "Island blog" }}
      />
      <article className="product-detail blog-detail">
        <ProductGalleryCarousel
          slides={slides}
          categoryBadge={`${post.category} · Bantayan Island`}
          captionNote="Captured on Bantayan Island · Fresh from our partner boats"
        />
        <div className="product-detail-copy">
          <Eyebrow>
            {post.category.toUpperCase()}
            {dateLabel ? ` · ${dateLabel.toUpperCase()}` : ""}
          </Eyebrow>
          <h1>{post.title}</h1>
          <p className="blog-byline">
            By {post.author_name || "IslaSource Seafoods"} · Bantayan Island,
            Cebu
          </p>
          <div className="blog-story-paragraphs">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
          <div className="custom-request-banner blog-cta-banner">
            <div>
              <Eyebrow>SOURCED ON REQUEST</Eyebrow>
              <h2>Want fresh catch from Bantayan Island?</h2>
              <p>
                Choose your seafood and request a supplier-confirmed quotation
                for Bantayan Island or Mainland Cebu delivery.
              </p>
            </div>
            <ButtonLink href="/seafood" arrow>
              Browse seafood
            </ButtonLink>
          </div>
        </div>
      </article>

      {featuredProducts.length > 0 && (
        <section className="related-products">
          <Reveal className="section-heading">
            <div>
              <Eyebrow>SOURCED DIRECT FROM BANTAYAN ISLAND</Eyebrow>
              <h2>Shop featured island catch.</h2>
            </div>
            <ButtonLink href="/seafood" variant="outline" arrow>
              All seafood
            </ButtonLink>
          </Reveal>
          <div className="product-grid">
            {featuredProducts.map((product, index) => (
              <ProductCard
                key={product.slug}
                product={product}
                stagger={index % 4}
              />
            ))}
          </div>
          <nav
            className="catalog-category-links"
            aria-label="Browse seafood categories"
          >
            <span>Explore by collection:</span>
            {SEAFOOD_CATEGORY_LIST.map((category) => (
              <Link key={category.slug} href={category.path}>
                {category.label}
              </Link>
            ))}
          </nav>
        </section>
      )}

      {recent.length > 0 && (
        <section className="related-products">
          <Reveal className="section-heading">
            <div>
              <Eyebrow>MORE FROM THE BOATS</Eyebrow>
              <h2>Recent island updates.</h2>
            </div>
            <ButtonLink href="/blog" variant="outline">
              All stories
            </ButtonLink>
          </Reveal>
          <div className="product-grid blog-grid">
            {recent.map((item, index) => (
              <BlogPostCard key={item.id} post={item} stagger={index % 4} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
