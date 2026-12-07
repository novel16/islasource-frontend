import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Catalog } from "@/components/catalog";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumb, ButtonLink, Eyebrow } from "@/components/ui/shared";
import {
  getPublicProducts,
  PUBLIC_CATALOG_PER_PAGE,
  type ProductPage,
} from "@/lib/products";
import { SEAFOOD_CATEGORY_LIST } from "@/lib/seafood-categories";
import { pageMetadata } from "@/lib/seo";
import {
  breadcrumbSchema,
  catalogCollectionSchema,
} from "@/lib/structured-data";

export const metadata = pageMetadata(
  "Fresh, Dried & Frozen Bantayan Seafood Catalog (Cebu)",
  "Browse fresh lambay crabs, takab scallops, native shells & sun-dried Bantayan buwad. Sourced to order for Bantayan Island & Mainland Cebu. Free quote.",
  "/seafood",
);
export default function SeafoodPage() {
  return (
    <div className="shell page-content">
      <Breadcrumb current="Our seafood" />
      <div className="catalog-heading">
        <div>
          <Eyebrow>FRESH. FROZEN. DRIED.</Eyebrow>
          <h1>
            Good things
            <br />
            <em>from the seahorse.</em>
          </h1>
        </div>
        <p>
          Island favorites, sourced especially for you.
          <br />
          Pick what you love, tell us how much, and we’ll ask our local partners
          for a quote.
        </p>
      </div>
      <Suspense fallback={<p className="loading-text">Loading published seafood…</p>}>
        <PublishedCatalog />
      </Suspense>
      <nav
        className="catalog-category-links"
        aria-label="Dedicated seafood category pages"
      >
        <span>Browse dedicated Bantayan Island collections:</span>
        {SEAFOOD_CATEGORY_LIST.map((category) => (
          <Link key={category.slug} href={category.path}>
            {category.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

async function PublishedCatalog() {
  await connection();
  let catalogPage: ProductPage | null = null;
  try {
    catalogPage = await getPublicProducts({
      page: 1,
      perPage: PUBLIC_CATALOG_PER_PAGE,
    });
  } catch {
    catalogPage = null;
  }
  if (catalogPage === null) {
    return (
      <div className="empty-state">
        <h2>The seafood catalog is temporarily unavailable</h2>
        <p>Please try again in a little while.</p>
        <ButtonLink href="/seafood" variant="outline">Try again</ButtonLink>
      </div>
    );
  }
  if (!catalogPage.data.length && catalogPage.meta.total === 0) {
    return (
      <div className="empty-state">
        <h2>No seafood listings are published yet</h2>
        <p>Send us a custom request and we’ll check what our suppliers can source.</p>
        <ButtonLink href="/request-quote#custom-item">Make a custom request</ButtonLink>
      </div>
    );
  }
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Our seafood", path: "/seafood" },
          ]),
          catalogCollectionSchema(catalogPage.data, catalogPage.meta.total),
        ]}
      />
      <Catalog initialCatalog={catalogPage} />
    </>
  );
}
