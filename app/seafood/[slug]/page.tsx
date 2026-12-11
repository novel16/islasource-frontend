import { Suspense, cache } from "react";
import { connection } from "next/server";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import {
  buildProductCarouselSlides,
  formatRatingStars,
  getPublicProduct,
  getPublicProducts,
  productImageSrc,
  PublicApiError,
  type Product,
} from "@/lib/products";
import { categoryConfigForApiCategory } from "@/lib/seafood-categories";
import { BRAND_NAME, formatMetaTitle, pageMetadata, siteUrl } from "@/lib/seo";
import {
  defaultPublicSiteSettings,
  getPublicSiteSettings,
} from "@/lib/site-settings";
import { breadcrumbSchema, productSchema } from "@/lib/structured-data";
import { JsonLd } from "@/components/json-ld";
import { Reveal } from "@/components/ui/reveal";
import { Breadcrumb, ButtonLink, Eyebrow } from "@/components/ui/shared";
import { ProductGalleryCarousel } from "@/components/product-gallery-carousel";
import { ProductRequest } from "@/components/product-request";
import { ProductReviews } from "@/components/product-reviews";
import { ProductCard } from "@/components/product-card";
import { Icon } from "@/components/ui/icon";

const runtimeSlug = "__runtime__";
const getCachedProduct = cache((slug: string) => getPublicProduct(slug));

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
    const product = await getCachedProduct(slug);
    const title = formatMetaTitle(product.meta_title || product.name);
    const description = product.meta_description || product.description;
    const canonical =
      product.canonical_url || `${siteUrl}/seafood/${product.slug}`;
    const image = productImageSrc(product.og_image || product.image);
    const base = pageMetadata(
      title,
      description,
      `/seafood/${product.slug}`,
      image,
    );
    const socialBaseTitle = product.og_title
      ? formatMetaTitle(product.og_title)
      : title;
    const socialTitle = `${socialBaseTitle} | ${BRAND_NAME}`;
    const socialDescription = product.og_description || description;

    return {
      ...base,
      title,
      description,
      alternates: { canonical },
      robots: product.indexable ? undefined : { index: false, follow: false },
      openGraph: {
        ...base.openGraph,
        title: socialTitle,
        description: socialDescription,
        url: canonical,
        images: [{ url: image, alt: product.image_alt }],
      },
      twitter: {
        ...base.twitter,
        title: socialTitle,
        description: socialDescription,
        images: [image],
      },
    };
  } catch {
    return { title: "Seafood listing unavailable", robots: { index: false } };
  }
}

export default function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="shell page-content">
          <p className="loading-text">Opening seafood details…</p>
        </div>
      }
    >
      <ProductDetails params={params} />
    </Suspense>
  );
}

async function ProductDetails({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  let product: Product;
  try {
    product = await getCachedProduct(slug);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    return (
      <div className="shell page-content empty-state">
        <h1>Seafood details are temporarily unavailable</h1>
        <p>Please try again in a little while.</p>
        <ButtonLink href={`/seafood/${slug}`} variant="outline">Try again</ButtonLink>
      </div>
    );
  }

  if (product.slug !== slug) {
    permanentRedirect(`/seafood/${product.slug}`);
  }

  let related: Product[] = [];
  const [relatedResult, siteSettings] = await Promise.all([
    getPublicProducts({ perPage: 5 }).catch(() => null),
    getPublicSiteSettings().catch(() => defaultPublicSiteSettings),
  ]);
  if (relatedResult) {
    related = relatedResult.data
      .filter((item) => item.id !== product.id)
      .slice(0, 4);
  }

  const slides = buildProductCarouselSlides(product);
  const islandMinKg =
    siteSettings.island_min_kg > 0 ? siteSettings.island_min_kg : 3;
  const cebuMinKg =
    siteSettings.cebu_min_kg > 0 ? siteSettings.cebu_min_kg : 5;
  const categoryPage = categoryConfigForApiCategory(product.category);
  const breadcrumbItems = [
    { name: "Home", path: "/" },
    { name: "Our seafood", path: "/seafood" },
    ...(categoryPage
      ? [{ name: categoryPage.label, path: categoryPage.path }]
      : []),
    { name: product.name, path: `/seafood/${product.slug}` },
  ];
  return (
    <div className="shell page-content">
      <JsonLd
        data={[
          breadcrumbSchema(breadcrumbItems),
          productSchema(product, siteSettings.business_name),
        ]}
      />
      <Breadcrumb
        current={product.name}
        parent={{ href: "/seafood", label: "Our seafood" }}
      />
      <div className="product-detail">
        <ProductGalleryCarousel
          slides={slides}
          categoryBadge={`${product.category} · Bantayan Island`}
        />
        <div className="product-detail-copy">
          <Eyebrow>{product.category.toUpperCase()} · ISLAND SELECTION</Eyebrow>
          <h1>{product.name}</h1>
          {(product.reviews_count ?? 0) > 0 && product.rating_avg != null && (
            <div className="product-detail-rating">
              <span className="rating-stars-pill">
                <span className="rating-star">
                  {formatRatingStars(Number(product.rating_avg))}
                </span>{" "}
                <strong>{Number(product.rating_avg).toFixed(1)}</strong> / 5.0
              </span>
              <span>
                {product.reviews_count} verified buyer{" "}
                {product.reviews_count === 1 ? "review" : "reviews"}
              </span>
            </div>
          )}
          <p className="product-description">{product.description}</p>
          <div className="product-price-note">
            <strong>Price on request</strong>
            <span>
              <span className="status-dot" />
              {product.availability_note || "Availability confirmed by our partners"}
            </span>
          </div>
          <dl className="product-specs">
            <div>
              <dt>Specifications &amp; packing</dt>
              <dd>{product.specs || "Confirmed with the supplier for each request."}</dd>
            </div>
            <div>
              <dt>Order minimum</dt>
              <dd>
                {islandMinKg} kg total (Bantayan) · {cebuMinKg} kg total (Cebu)
                — mix &amp; match allowed
              </dd>
            </div>
            <div>
              <dt>Origin</dt>
              <dd>Bantayan Island, Cebu, Philippines</dd>
            </div>
            <div>
              <dt>Sourcing</dt>
              <dd>On request · supply is not guaranteed</dd>
            </div>
          </dl>
          <ProductRequest product={product} />
          <p className="product-delivery-note">
            <Icon name="truck" size={19} />
            Delivery fee and schedule included in your personal quotation.
          </p>
        </div>
      </div>
      <ProductReviews
        slug={product.slug}
        initialReviews={product.reviews ?? []}
        initialMeta={product.reviews_meta}
        ratingAvg={product.rating_avg ?? null}
        serviceRatingAvg={product.service_rating_avg ?? null}
        packingRatingAvg={product.packing_rating_avg ?? null}
      />
      {related.length > 0 && (
        <section className="related-products">
          <Reveal className="section-heading">
            <div>
              <Eyebrow>MAKE IT AN ISLAND SPREAD</Eyebrow>
              <h2>A few more good things.</h2>
            </div>
          </Reveal>
          <div className="product-grid">
            {related.map((item, index) => (
              <ProductCard key={item.id} product={item} stagger={index} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
