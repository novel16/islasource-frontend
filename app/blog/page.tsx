import { Suspense } from "react";
import { connection } from "next/server";
import { BlogFeed } from "@/components/blog-feed";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumb, ButtonLink, Eyebrow } from "@/components/ui/shared";
import {
  getPublicBlogPosts,
  PUBLIC_BLOG_PER_PAGE,
  type PublicBlogPage,
} from "@/lib/blog";
import { pageMetadata } from "@/lib/seo";
import {
  blogCollectionSchema,
  breadcrumbSchema,
} from "@/lib/structured-data";

export const metadata = pageMetadata(
  "Bantayan Island Seafood Blog, Catch & Buying Guides (Cebu)",
  "Fresh catch updates, Bantayan buwad buying guides, fishing boat stories, and Cebu Ceres Bus seafood delivery tips from IslaSource Seafoods.",
  "/blog",
);

export default function BlogPage() {
  return (
    <div className="shell page-content">
      <Breadcrumb current="Island blog" />
      <div className="catalog-heading">
        <div>
          <Eyebrow>FROM THE BOATS · BANTAYAN ISLAND</Eyebrow>
          <h1>
            Stories from
            <br />
            <em>the island catch.</em>
          </h1>
        </div>
        <p>
          Firsthand updates from Bantayan Island’s fishing boats, sun-drying
          racks, and local fisherfolk partners.
        </p>
      </div>
      <Suspense
        fallback={<p className="loading-text">Loading island stories…</p>}
      >
        <PublishedBlogFeed />
      </Suspense>
    </div>
  );
}

async function PublishedBlogFeed() {
  await connection();
  let blogPage: PublicBlogPage | null = null;
  try {
    blogPage = await getPublicBlogPosts({
      page: 1,
      perPage: PUBLIC_BLOG_PER_PAGE,
    });
  } catch {
    blogPage = null;
  }

  if (blogPage === null) {
    return (
      <div className="empty-state">
        <h2>Island stories are temporarily unavailable</h2>
        <p>Please check back in a little while.</p>
        <ButtonLink href="/blog" variant="outline">
          Try again
        </ButtonLink>
      </div>
    );
  }

  if (!blogPage.data.length && blogPage.meta.total === 0) {
    return (
      <div className="empty-state">
        <h2>Boat updates are on the way</h2>
        <p>
          We’ll be posting fresh photos and stories from Bantayan Island’s
          fishing boats soon. In the meantime, explore our seafood catalog.
        </p>
        <ButtonLink href="/seafood" arrow>
          Explore our seafood
        </ButtonLink>
      </div>
    );
  }

  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Island blog", path: "/blog" },
          ]),
          blogCollectionSchema(blogPage.data),
        ]}
      />
      <BlogFeed initialPage={blogPage} />
    </>
  );
}
