import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { JsonLd } from "@/components/json-ld";
import { ProductCard } from "@/components/product-card";
import { Reveal } from "@/components/ui/reveal";
import { Breadcrumb, ButtonLink, Eyebrow } from "@/components/ui/shared";
import { getPublicProducts, type ProductPage } from "@/lib/products";
import {
  SEAFOOD_CATEGORY_LIST,
  SEAFOOD_CATEGORY_PAGES,
  type SeafoodCategoryPageConfig,
  type SeafoodCategorySlug,
} from "@/lib/seafood-categories";
import {
  breadcrumbSchema,
  catalogCollectionSchema,
} from "@/lib/structured-data";

export function SeafoodCategoryPage({ slug }: { slug: SeafoodCategorySlug }) {
  const config = SEAFOOD_CATEGORY_PAGES[slug];

  return (
    <div className="shell page-content">
      <Breadcrumb
        current={config.label}
        parent={{ href: "/seafood", label: "Our seafood" }}
      />
      <div className="catalog-heading">
        <div>
          <Eyebrow>{config.eyebrow}</Eyebrow>
          <h1>
            {config.headingLead}
            <br />
            <em>{config.headingAccent}</em>
          </h1>
        </div>
        <p>{config.intro}</p>
      </div>
      <div className="catalog-toolbar">
        <nav className="filter-tabs" aria-label="Seafood categories">
          <Link href="/seafood">All seafood</Link>
          {SEAFOOD_CATEGORY_LIST.map((item) => {
            const active = item.slug === config.slug;
            return (
              <Link
                key={item.slug}
                href={item.path}
                aria-current={active ? "page" : undefined}
                className={active ? "selected" : undefined}
              >
                {item.shortLabel}
              </Link>
            );
          })}
        </nav>
        <ButtonLink href="/request-quote" variant="outline" arrow>
          Request a quote
        </ButtonLink>
      </div>

      <Suspense
        fallback={
          <p className="loading-text">
            Loading {config.label.toLowerCase()}…
          </p>
        }
      >
        <CategoryCatalogContent config={config} />
      </Suspense>

      <Reveal as="section" className="category-seo-notes">
        <div>
          <Eyebrow>DIRECT FROM BANTAYAN ISLAND, CEBU</Eyebrow>
          <h2>Sourcing &amp; Cebu delivery details</h2>
          <p>{config.sourcingNote}</p>
          <p>{config.deliverySummary}</p>
        </div>
        <div>
          <Eyebrow>POPULAR LOCAL SEARCHES</Eyebrow>
          <ul className="category-term-list">
            {config.localTerms.map((term) => (
              <li key={term}>{term}</li>
            ))}
          </ul>
          <ButtonLink href="/how-it-works" variant="text" arrow>
            See Cebu Bus &amp; Trucking delivery guide
          </ButtonLink>
        </div>
      </Reveal>

      <Reveal className="custom-request-banner">
        <div>
          <span className="eyebrow">LOOKING FOR ANOTHER CATCH OR BULK VOLUME?</span>
          <h2>Tell us what you need for Bantayan or Mainland Cebu.</h2>
          <p>
            Add a custom item to your request and our island partners will check
            current supply and pricing for you.
          </p>
        </div>
        <ButtonLink href="/request-quote#custom-item" variant="outline" arrow>
          Make a custom request
        </ButtonLink>
      </Reveal>
    </div>
  );
}

async function CategoryCatalogContent({
  config,
}: {
  config: SeafoodCategoryPageConfig;
}) {
  await connection();
  let catalogPage: ProductPage | null = null;
  try {
    catalogPage = await getPublicProducts({
      page: 1,
      perPage: 50,
      category: config.apiCategory,
    });
  } catch {
    catalogPage = null;
  }

  if (catalogPage === null) {
    return (
      <div className="empty-state">
        <h2>{config.label} listings are temporarily unavailable</h2>
        <p>Please try again in a little while.</p>
        <ButtonLink href={config.path} variant="outline">
          Try again
        </ButtonLink>
      </div>
    );
  }

  const totalMatches = catalogPage.meta.total;

  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Our seafood", path: "/seafood" },
            { name: config.label, path: config.path },
          ]),
          catalogCollectionSchema(catalogPage.data, totalMatches, {
            name: config.metaTitle,
            path: config.path,
            description: config.metaDescription,
          }),
        ]}
      />
      <p className="result-count">
        {totalMatches}{" "}
        {totalMatches === 1 ? "seafood option" : "seafood options"} in{" "}
        {config.label.toLowerCase()} · Price &amp; availability confirmed per
        request
      </p>
      {catalogPage.data.length > 0 ? (
        <div className="product-grid catalog-grid">
          {catalogPage.data.map((product, index) => (
            <ProductCard
              key={product.slug}
              product={product}
              stagger={index % 4}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>No {config.label.toLowerCase()} listed right now</h2>
          <p>
            Send us a custom quote request and we’ll check directly with our
            Bantayan Island suppliers.
          </p>
          <ButtonLink href="/request-quote#custom-item">
            Make a custom request
          </ButtonLink>
        </div>
      )}
    </>
  );
}
